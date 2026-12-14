import { Upload } from 'tus-js-client'
import { supabase } from './supabase'

export const MEDIA_BUCKET = 'media'
export const MAX_MEDIA_BYTES = 50 * 1024 * 1024 // matches the bucket's file_size_limit

export type MediaKind = 'image' | 'video' | 'audio'

// Some Android pickers hand over files with an empty MIME type, so fall back
// to the extension before deciding what the file is.
const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
  avif: 'image/avif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  ogv: 'video/ogg',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  aac: 'audio/aac',
  opus: 'audio/ogg',
}

export function mediaTypeForFile(file: File) {
  if (file.type) return file.type.split(';')[0]
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return MIME_BY_EXTENSION[extension] ?? 'application/octet-stream'
}

export function mediaKindForFile(file: File): MediaKind | null {
  const type = mediaTypeForFile(file)
  if (type.startsWith('image/')) return 'image'
  if (type.startsWith('video/')) return 'video'
  if (type.startsWith('audio/')) return 'audio'
  return null
}

function randomId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function extensionFor(file: File) {
  const fromName = file.name.includes('.') ? file.name.split('.').pop() : ''
  if (fromName && fromName.length <= 5) return `.${fromName.toLowerCase()}`
  const subtype = mediaTypeForFile(file).split('/')[1] || 'bin'
  return `.${subtype}`
}

export async function uploadChatMedia(
  userId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  const { data } = await supabase.auth.getSession()
  const accessToken = data.session?.access_token

  // Resumable uploads survive flaky mobile connections: the file travels in
  // small chunks that are retried and resumed instead of failing as a whole.
  if (supabaseUrl && anonKey && accessToken) {
    try {
      return await uploadResumable(file, {
        supabaseUrl,
        anonKey,
        accessToken,
        userId,
        onProgress,
      })
    } catch (err) {
      console.warn('Resumable upload failed, falling back to a standard upload:', err)
    }
  }

  return uploadStandard(userId, file)
}

type ResumableOptions = {
  supabaseUrl: string
  anonKey: string
  accessToken: string
  userId: string
  onProgress?: (percent: number) => void
}

function uploadResumable(file: File, options: ResumableOptions): Promise<string> {
  const path = `${options.userId}/${randomId()}${extensionFor(file)}`

  return new Promise((resolve, reject) => {
    const upload = new Upload(file, {
      endpoint: `${options.supabaseUrl}/storage/v1/upload/resumable`,
      retryDelays: [0, 1000, 3000, 5000, 10000],
      headers: {
        authorization: `Bearer ${options.accessToken}`,
        apikey: options.anonKey,
        'x-upsert': 'false',
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      metadata: {
        bucketName: MEDIA_BUCKET,
        objectName: path,
        contentType: mediaTypeForFile(file),
        cacheControl: '3600',
      },
      // Supabase requires a chunk size that is a multiple of 256 KB.
      chunkSize: 512 * 1024,
      onError: (error) => reject(error instanceof Error ? error : new Error(String(error))),
      onProgress: (sent, total) => {
        if (total > 0) options.onProgress?.(Math.round((sent / total) * 100))
      },
      onSuccess: () => resolve(path),
    })
    upload.start()
  })
}

async function uploadStandard(userId: string, file: File) {
  const path = `${userId}/${randomId()}${extensionFor(file)}`
  const contentType = mediaTypeForFile(file)

  let lastError: { message: string; statusCode?: string } | null = null
  for (let attempt = 0; attempt < 3; attempt++) {
    const { error } = await supabase.storage
      .from(MEDIA_BUCKET)
      .upload(path, file, { contentType, upsert: false })

    if (!error) return path

    // A retry after a lost response can find the object already uploaded.
    if (error.statusCode === '409' || /already exists/i.test(error.message)) {
      return path
    }

    lastError = error
    if (!isNetworkError(error)) break
    await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)))
  }

  throw new Error(
    isNetworkError(lastError)
      ? 'Upload failed. Check your connection and try again.'
      : lastError?.message ?? 'Upload failed',
  )
}

function isNetworkError(error: { message?: string } | null | undefined) {
  return /fetch|network|timeout|connection|abort/i.test(error?.message ?? '')
}

export async function createMediaUrl(path: string, expiresIn = 3600) {
  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(path, expiresIn)
  if (error) throw error
  return data.signedUrl
}

export async function deleteChatMedia(path: string) {
  const { error } = await supabase.storage.from(MEDIA_BUCKET).remove([path])
  if (error) throw error
}

export function formatDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

// Downscales and re-encodes a photo before it is uploaded. Phone cameras
// easily produce 3–12 MB files, which fail or crawl on mobile uplinks.
export async function compressImage(
  file: File,
  { maxDimension = 1600, quality = 0.82 }: { maxDimension?: number; quality?: number } = {},
): Promise<File> {
  const type = mediaTypeForFile(file)
  if (!type.startsWith('image/')) return file
  // Canvas would drop animation (GIF) or vector sharpness (SVG).
  if (type === 'image/gif' || type === 'image/svg+xml') return file

  try {
    let bitmap: ImageBitmap
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      bitmap = await createImageBitmap(file)
    }

    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size <= 512 * 1024) {
      bitmap.close()
      return file
    }

    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) {
      bitmap.close()
      return file
    }
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality),
    )
    if (!blob || blob.size >= file.size) return file

    const extension =
      blob.type === 'image/webp' ? 'webp' : blob.type === 'image/jpeg' ? 'jpg' : 'png'
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image'
    return new File([blob], `${baseName}.${extension}`, { type: blob.type })
  } catch (err) {
    // Unsupported format (e.g. HEIC): fall back to the original file.
    console.warn('Could not compress image:', err)
    return file
  }
}
