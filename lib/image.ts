'use client'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const OK_TYPES = ['image/jpeg', 'image/png', 'image/heic', 'image/heif']

function isHeic(file: File) {
  return /image\/hei[cf]/.test(file.type) || /\.hei[cf]$/i.test(file.name)
}

export function checkImage(file: File): 'IMAGE_TOO_LARGE' | 'IMAGE_TYPE' | null {
  if (file.size > MAX_UPLOAD_BYTES) return 'IMAGE_TOO_LARGE'
  if (!OK_TYPES.includes(file.type) && !isHeic(file)) return 'IMAGE_TYPE'
  return null
}

async function toBlobSource(file: File): Promise<Blob> {
  if (!isHeic(file)) return file
  const { default: heic2any } = await import('heic2any')
  const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 })
  return Array.isArray(out) ? out[0] : out
}

/**
 * canvas に描き直して JPEG にする。描き直しで EXIF（位置情報など）は消える。
 * square を指定すると中央を正方形に切り抜く（アイコン用）。
 */
export async function shrinkImage(file: File, opts: { maxSide?: number; square?: number } = {}): Promise<Blob> {
  const src = await toBlobSource(file)
  const bitmap = await createImageBitmap(src, { imageOrientation: 'from-image' })
  let sx = 0
  let sy = 0
  let sw = bitmap.width
  let sh = bitmap.height
  let dw: number
  let dh: number
  if (opts.square) {
    const side = Math.min(sw, sh)
    sx = (sw - side) / 2
    sy = (sh - side) / 2
    sw = sh = side
    dw = dh = opts.square
  } else {
    const max = opts.maxSide ?? 1280
    const scale = Math.min(1, max / Math.max(sw, sh))
    dw = Math.round(sw * scale)
    dh = Math.round(sh * scale)
  }
  const canvas = document.createElement('canvas')
  canvas.width = dw
  canvas.height = dh
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, dw, dh)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', 0.8),
  )
}
