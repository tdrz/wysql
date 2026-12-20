// Type of the Emscripten module factory in mysqld.js, which `pnpm wasm:build`
// puts next to this file. See src/mysqldMod.ts for the typed wrapper.
declare const MysqldModFactory: (moduleOverrides?: any) => Promise<any>
export default MysqldModFactory
