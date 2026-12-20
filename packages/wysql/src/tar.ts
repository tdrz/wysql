// A minimal tar (ustar) writer and reader for data directory dumps: regular
// files and directories, with names up to 255 bytes.

export interface TarEntry {
  /** Path relative to the archive root, '/' separated. */
  name: string
  type: 'file' | 'directory'
  /** Permission bits. */
  mode: number
  /** Modification time in seconds since the epoch. */
  mtime: number
  data: Uint8Array
}

const BLOCK = 512
const encoder = new TextEncoder()
const decoder = new TextDecoder()

function writeString(
  block: Uint8Array,
  offset: number,
  size: number,
  s: string,
) {
  const bytes = encoder.encode(s)
  if (bytes.length > size) throw new Error(`tar: '${s}' is too long`)
  block.set(bytes, offset)
}

function writeOctal(
  block: Uint8Array,
  offset: number,
  size: number,
  n: number,
) {
  writeString(block, offset, size, n.toString(8).padStart(size - 1, '0'))
}

function readString(block: Uint8Array, offset: number, size: number) {
  let end = offset
  while (end < offset + size && block[end] !== 0) end++
  return decoder.decode(block.subarray(offset, end))
}

function readOctal(block: Uint8Array, offset: number, size: number) {
  return parseInt(readString(block, offset, size).trim() || '0', 8)
}

/** Splits a long name into the ustar prefix and name fields. */
function splitName(name: string): [string, string] {
  if (encoder.encode(name).length <= 100) return ['', name]
  for (let i = name.indexOf('/'); i !== -1; i = name.indexOf('/', i + 1)) {
    const prefix = name.slice(0, i)
    const rest = name.slice(i + 1)
    if (
      encoder.encode(prefix).length <= 155 &&
      encoder.encode(rest).length <= 100
    ) {
      return [prefix, rest]
    }
  }
  throw new Error(`tar: the name '${name}' is too long`)
}

export function tar(entries: TarEntry[]): Uint8Array {
  let size = 2 * BLOCK // end of archive
  for (const e of entries) {
    size += BLOCK + Math.ceil(e.data.length / BLOCK) * BLOCK
  }
  const out = new Uint8Array(size)
  let pos = 0
  for (const e of entries) {
    const header = out.subarray(pos, pos + BLOCK)
    const isDir = e.type === 'directory'
    const [prefix, name] = splitName(isDir ? e.name + '/' : e.name)
    writeString(header, 0, 100, name)
    writeOctal(header, 100, 8, e.mode & 0o7777)
    writeOctal(header, 108, 8, 0)
    writeOctal(header, 116, 8, 0)
    writeOctal(header, 124, 12, isDir ? 0 : e.data.length)
    writeOctal(header, 136, 12, Math.floor(e.mtime))
    header.fill(0x20, 148, 156) // checksum field counts as spaces
    header[156] = isDir ? 0x35 : 0x30 // '5' : '0'
    writeString(header, 257, 6, 'ustar')
    writeString(header, 263, 2, '00')
    writeString(header, 345, 155, prefix)
    let sum = 0
    for (const byte of header) sum += byte
    writeString(header, 148, 8, sum.toString(8).padStart(6, '0') + '\0 ')
    pos += BLOCK
    if (!isDir) {
      out.set(e.data, pos)
      pos += Math.ceil(e.data.length / BLOCK) * BLOCK
    }
  }
  return out
}

export function untar(archive: Uint8Array): TarEntry[] {
  const entries: TarEntry[] = []
  let pos = 0
  while (pos + BLOCK <= archive.length) {
    const header = archive.subarray(pos, pos + BLOCK)
    pos += BLOCK
    if (header.every((byte) => byte === 0)) break
    const expected = readOctal(header, 148, 8)
    let sum = 0
    for (let i = 0; i < BLOCK; i++) {
      sum += i >= 148 && i < 156 ? 0x20 : header[i]
    }
    if (sum !== expected) throw new Error('tar: the archive is corrupted')
    const prefix = readString(header, 345, 155)
    const name = (prefix ? prefix + '/' : '') + readString(header, 0, 100)
    const size = readOctal(header, 124, 12)
    const typeflag = header[156]
    const data = archive.slice(pos, pos + size)
    pos += Math.ceil(size / BLOCK) * BLOCK
    const type =
      typeflag === 0x35
        ? 'directory'
        : typeflag === 0x30 || typeflag === 0
          ? 'file'
          : null
    if (!type) continue // links, extended headers, ...
    entries.push({
      name: name.replace(/^\.?\/+/, '').replace(/\/+$/, ''),
      type,
      mode: readOctal(header, 100, 8),
      mtime: readOctal(header, 136, 12),
      data,
    })
  }
  return entries
}
