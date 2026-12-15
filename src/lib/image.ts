import { compressImage } from './media'

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Could not read that photo'))
    reader.readAsDataURL(file)
  })
}

// Shrinks a phone photo before turning it into a data URL, so the love frame
// and memory photos stay small enough for localStorage-free day-to-day use
// and load instantly.
export async function photoToDataUrl(file: File, maxDimension = 1400) {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a photo from your phone')
  }
  const compressed = await compressImage(file, {
    maxDimension,
    quality: 0.78,
  })
  return readFileAsDataUrl(compressed)
}
