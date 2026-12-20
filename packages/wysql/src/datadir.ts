import { tar, untar, type TarEntry } from './tar.js'
import type { DumpTarCompressionOptions } from './interface.js'

type EmFS = typeof FS

/** The files of a data directory, with paths relative to it. */
export type DataDirFiles = TarEntry[]

/**
 * Reads a directory of the Emscripten filesystem. This is synchronous, and
 * the server's file operations all run on this thread, so the result is a
 * consistent point-in-time image even while the server is running.
 */
export function readDataDir(FS: EmFS, root: string): DataDirFiles {
  const files: DataDirFiles = []
  const walk = (dir: string) => {
    for (const entry of FS.readdir(dir)) {
      if (entry === '.' || entry === '..') continue
      const fullPath = dir + '/' + entry
      const stats = FS.stat(fullPath)
      const isFile = FS.isFile(stats.mode)
      files.push({
        name: fullPath.substring(root.length + 1),
        mode: stats.mode & 0o7777,
        type: isFile ? 'file' : 'directory',
        mtime: new Date(stats.mtime).getTime() / 1000,
        data: isFile
          ? FS.readFile(fullPath, { encoding: 'binary' })
          : new Uint8Array(0),
      })
      if (FS.isDir(stats.mode)) walk(fullPath)
    }
  }
  walk(root)
  return files
}

export function writeDataDir(FS: EmFS, root: string, files: DataDirFiles) {
  for (const file of files) {
    if (!file.name) continue
    const filePath = `${root}/${file.name}`
    if (file.type === 'directory') {
      FS.mkdirTree(filePath)
    } else {
      FS.mkdirTree(filePath.substring(0, filePath.lastIndexOf('/')))
      FS.writeFile(filePath, file.data)
      // mysqld refuses some files (e.g. keys) with loose permissions.
      if (file.mode) FS.chmod(filePath, file.mode & 0o7777)
    }
  }
}

async function pipe(
  data: Uint8Array,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  const piped = new Blob([data as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(piped).arrayBuffer())
}

export async function dumpTar(
  files: DataDirFiles,
  name: string,
  compression: DumpTarCompressionOptions = 'auto',
): Promise<File | Blob> {
  let data = tar(files)
  const zipped = compression !== 'none'
  if (zipped) data = await pipe(data, new CompressionStream('gzip'))
  const filename = name + (zipped ? '.tar.gz' : '.tar')
  const type = zipped ? 'application/x-gzip' : 'application/x-tar'
  return typeof File !== 'undefined'
    ? new File([data as BlobPart], filename, { type })
    : new Blob([data as BlobPart], { type })
}

export async function loadTar(file: Blob | File): Promise<DataDirFiles> {
  let data: Uint8Array = new Uint8Array(await file.arrayBuffer())
  // gzip magic number
  if (data[0] === 0x1f && data[1] === 0x8b) {
    data = await pipe(data, new DecompressionStream('gzip'))
  }
  return untar(data)
}
