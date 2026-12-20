// Copies the wasm build (release/, filled by `pnpm wasm:build`) next to the
// TypeScript bundle and points the bundle at the copy.
import * as fs from 'fs/promises'
import * as path from 'path'

async function copyFiles(srcDir: string, destDir: string) {
  await fs.mkdir(destDir, { recursive: true })
  for (const file of await fs.readdir(srcDir)) {
    if (file.startsWith('.') || file.endsWith('.d.ts')) continue
    const srcFile = path.join(srcDir, file)
    if (!(await fs.stat(srcFile)).isFile()) continue
    await fs.copyFile(srcFile, path.join(destDir, file))
    console.log(`Copied ${srcFile} to ${destDir}`)
  }
}

async function findAndReplaceInDir(
  dir: string,
  find: RegExp,
  replace: string,
  extensions: string[],
) {
  for (const file of await fs.readdir(dir)) {
    if (!extensions.includes(path.extname(file))) continue
    const filePath = path.join(dir, file)
    const content = await fs.readFile(filePath, 'utf8')
    await fs.writeFile(filePath, content.replace(find, replace))
  }
}

async function main() {
  await copyFiles('./release', './dist')
  if (!(await fs.stat('./dist/mysqld.js').catch(() => null))) {
    throw new Error('release/mysqld.js is missing: run `pnpm wasm:build`')
  }
  // Only the bundle refers to ../release/; mysqld.js itself must stay as is.
  await findAndReplaceInDir('./dist', /\.\.\/release\//g, './', ['.ts'])
  for (const file of await fs.readdir('./dist')) {
    if (!/^index\.js(\.map)?$/.test(file)) continue
    const filePath = path.join('./dist', file)
    const content = await fs.readFile(filePath, 'utf8')
    await fs.writeFile(filePath, content.replace(/\.\.\/release\//g, './'))
  }
}

await main()
