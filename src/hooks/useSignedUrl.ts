import { useEffect, useState } from 'react'
import { createMediaUrl } from '../lib/media'

type SignedUrlState = {
  path: string
  url: string | null
  failed: boolean
}

// Resolves a private Storage object path to a short-lived signed URL.
export function useSignedUrl(path: string | null | undefined, expiresIn = 3600) {
  const [result, setResult] = useState<SignedUrlState | null>(null)

  useEffect(() => {
    if (!path) return

    let cancelled = false
    createMediaUrl(path, expiresIn)
      .then((signedUrl) => {
        if (!cancelled) setResult({ path, url: signedUrl, failed: false })
      })
      .catch((err) => {
        console.error('Could not create media URL:', err)
        if (!cancelled) setResult({ path, url: null, failed: true })
      })

    return () => {
      cancelled = true
    }
  }, [path, expiresIn])

  // Only trust the result if it belongs to the path being rendered.
  const current = path && result?.path === path ? result : null
  return { url: current?.url ?? null, failed: current?.failed ?? false }
}
