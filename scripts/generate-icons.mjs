import { mkdir, writeFile } from 'node:fs/promises'
import { deflateSync } from 'node:zlib'

const outputDirectory = new URL('../public/icons/', import.meta.url)

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type)
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])))
  return Buffer.concat([length, typeBuffer, data, crc])
}

function insideRoundedSquare(x, y, size, inset, radius) {
  const left = inset
  const right = size - inset - 1
  const top = inset
  const bottom = size - inset - 1
  if (x >= left + radius && x <= right - radius) return y >= top && y <= bottom
  if (y >= top + radius && y <= bottom - radius) return x >= left && x <= right
  const cx = x < left + radius ? left + radius : right - radius
  const cy = y < top + radius ? top + radius : bottom - radius
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2
}

function makeIcon(size, maskable = false) {
  const pixels = Buffer.alloc(size * size * 4)
  const teal = [20, 125, 114]
  const mint = [235, 248, 244]
  const white = [255, 255, 255]
  const gold = [255, 190, 92]
  const inset = maskable ? 0 : Math.round(size * 0.045)
  const radius = maskable ? 0 : Math.round(size * 0.21)
  const cx = size * 0.48
  const cy = size * 0.47
  const clockRadius = size * (maskable ? 0.255 : 0.285)

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4
      let color = mint
      if (insideRoundedSquare(x, y, size, inset, radius)) color = teal

      const distance = Math.hypot(x - cx, y - cy)
      if (distance <= clockRadius) color = white
      if (distance >= clockRadius * 0.79 && distance <= clockRadius * 0.9) color = teal

      // 12時方向の針と、右向きのスタート矢印。
      const handWidth = size * 0.024
      if (Math.abs(x - cx) <= handWidth && y >= cy - clockRadius * 0.56 && y <= cy + handWidth) {
        color = teal
      }
      const arrowX = cx + clockRadius * 0.1
      const arrowHalfHeight = clockRadius * 0.38
      if (x >= arrowX && x <= arrowX + clockRadius * 0.58) {
        const progress = (x - arrowX) / (clockRadius * 0.58)
        if (Math.abs(y - cy) <= arrowHalfHeight * (1 - progress)) color = gold
      }

      pixels[offset] = color[0]
      pixels[offset + 1] = color[1]
      pixels[offset + 2] = color[2]
      pixels[offset + 3] = 255
    }
  }

  const rows = []
  for (let y = 0; y < size; y += 1) {
    rows.push(Buffer.from([0]), pixels.subarray(y * size * 4, (y + 1) * size * 4))
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8
  header[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

await mkdir(outputDirectory, { recursive: true })
for (const [name, size, maskable] of [
  ['favicon-32.png', 32, false],
  ['apple-touch-icon.png', 180, false],
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
]) {
  await writeFile(new URL(name, outputDirectory), makeIcon(size, maskable))
}
