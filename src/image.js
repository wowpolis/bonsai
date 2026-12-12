import { crc32 } from 'node:zlib'
import sharp from 'sharp'

const width = 864
const height = 1156
const magic = Buffer.from('89504e470d0a1a0a', 'hex')

export async function sprite(bytes) {
  if (!bytes.subarray(0, 8).equals(magic)) throw new Error('Provide a PNG image.')
  let ended = false
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset)
    const end = offset + length + 8
    if (end + 4 > bytes.length) throw new Error('Incomplete PNG image.')
    const type = bytes.toString('latin1', offset + 4, offset + 8)
    if (offset === 8 && (type !== 'IHDR' || length !== 13)) throw new Error('Invalid PNG header.')
    if (crc32(bytes.subarray(offset + 4, end)) !== bytes.readUInt32BE(end))
      throw new Error('Damaged PNG. Export the image again.')
    if (type === 'acTL') throw new Error('Use a still PNG without animation.')
    offset = end + 4
    if (type === 'IEND') {
      ended = length === 0 && offset === bytes.length
      break
    }
  }
  if (!ended) throw new Error('Incomplete PNG or unexpected trailing data.')
  const w = bytes.readUInt32BE(16)
  const h = bytes.readUInt32BE(20)
  if (
    Math.abs(w / width - 1) > 0.25 ||
    Math.abs(h / height - 1) > 0.25 ||
    Math.abs(w / h / (width / height) - 1) > 0.12
  )
    throw new Error(`Received ${w} × ${h}. Use 864 × 1156 px (±25% per side, ±12% aspect ratio).`)
  const source = sharp(bytes, { limitInputPixels: 2_000_000, failOn: 'warning' })
  const { orientation } = await source.metadata()
  if (orientation && orientation >= 5)
    throw new Error('Export the sprite upright without a rotation tag.')
  const pixels = await source.autoOrient().toColourspace('srgb').ensureAlpha().raw().toBuffer()
  let left = w,
    top = h,
    right = -1,
    bottom = -1,
    visible = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (pixels.readUInt8((y * w + x) * 4 + 3) < 8) continue
      visible++
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
  }
  const cw = right - left + 1,
    ch = bottom - top + 1
  if (visible < w * h * 0.005 || cw < w / 6 || ch < h / 5)
    throw new Error('The visible sprite is empty or too small.')
  const scale = Math.min(
    (width * 0.96) / cw,
    (height * 0.92) / ch,
    (height * 0.97) / Math.hypot(cw, ch)
  )
  if (scale > 2.5) throw new Error('Too much empty space. Enlarge the artwork before publishing.')
  const artwork = await sharp(pixels, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left, top, width: cw, height: ch })
    .resize(Math.round(cw * scale), Math.round(ch * scale), { fit: 'fill' })
    .png()
    .toBuffer()
  const main = await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
    .composite([{ input: artwork, gravity: 'centre' }])
    .png({ compressionLevel: 9 })
    .toBuffer()
  const thumb = await sharp(main).resize(144).png().toBuffer()
  return { sprite: main.toString('base64'), thumb: thumb.toString('base64') }
}
