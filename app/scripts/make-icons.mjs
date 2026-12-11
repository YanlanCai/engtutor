// 產生 PWA 圖示（純 Node，無相依套件）：藍底白色 "E"。
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

function png(size, { maskable }) {
  const bg = [47, 111, 237]
  const fg = [255, 255, 255]
  const pad = maskable ? 0.3 : 0.24 // maskable 圖示需留安全區
  const radius = maskable ? 0 : size * 0.22
  const x0 = size * (pad + 0.06), x1 = size * (1 - pad - 0.02)
  const y0 = size * pad, y1 = size * (1 - pad)
  const bar = (y1 - y0) * 0.2
  const stem = (x1 - x0) * 0.3
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      // 圓角外透明
      const cx = Math.min(x, size - 1 - x), cy = Math.min(y, size - 1 - y)
      const outside = radius > 0 && cx < radius && cy < radius && (radius - cx) ** 2 + (radius - cy) ** 2 > radius ** 2
      const inE =
        x >= x0 && x <= x1 && y >= y0 && y <= y1 &&
        (x <= x0 + stem ||
          y <= y0 + bar ||
          y >= y1 - bar ||
          (Math.abs(y - (y0 + y1) / 2) <= bar / 2 && x <= x1 - (x1 - x0) * 0.12))
      const c = inE ? fg : bg
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; raw[o + 3] = outside ? 0 : 255
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('public/icons', { recursive: true })
writeFileSync('public/icons/icon-192.png', png(192, { maskable: false }))
writeFileSync('public/icons/icon-512.png', png(512, { maskable: false }))
writeFileSync('public/icons/maskable-512.png', png(512, { maskable: true }))
writeFileSync('public/icons/apple-touch-icon.png', png(180, { maskable: true }))
console.log('icons written')
