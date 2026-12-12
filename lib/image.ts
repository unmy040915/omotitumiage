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

/** 写真が読めなかった（壊れている・対応していない形式） */
export class ImageReadError extends Error {}

async function toBlobSource(file: File): Promise<Blob> {
  if (!isHeic(file)) return file
  try {
    const { default: heic2any } = await import('heic2any')
    const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 })
    return Array.isArray(out) ? out[0] : out
  } catch {
    throw new ImageReadError('HEIC を変換できませんでした')
  }
}

type Source = { draw: CanvasImageSource; width: number; height: number; release: () => void }

/** 画像を読み込む。createImageBitmap が使えない・失敗するブラウザでは <img> で読む */
async function load(blob: Blob): Promise<Source> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' })
      return { draw: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close() }
    } catch {
      // 下の <img> で読み直す
    }
  }
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return { draw: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) }
  } catch {
    URL.revokeObjectURL(url)
    throw new ImageReadError('画像を読み込めませんでした')
  }
}

/**
 * canvas に描き直して JPEG にする。描き直しで EXIF（位置情報など）は消える。
 * square を指定すると中央を正方形に切り抜く（アイコン用）。
 */
export async function shrinkImage(file: File, opts: { maxSide?: number; square?: number } = {}): Promise<Blob> {
  const src = await load(await toBlobSource(file))
  try {
    if (!src.width || !src.height) throw new ImageReadError('画像の大きさが 0 です')
    let sx = 0
    let sy = 0
    let sw = src.width
    let sh = src.height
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
      dw = Math.max(1, Math.round(sw * scale))
      dh = Math.max(1, Math.round(sh * scale))
    }
    const canvas = document.createElement('canvas')
    canvas.width = dw
    canvas.height = dh
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new ImageReadError('canvas が使えません')
    // JPEG は透明を持てない。白で塗っておかないと、透明な PNG の背景が黒くなる
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, dw, dh)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(src.draw, sx, sy, sw, sh, 0, 0, dw, dh)
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new ImageReadError('JPEG にできませんでした'))), 'image/jpeg', 0.8),
    )
  } finally {
    src.release()
  }
}
