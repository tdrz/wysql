# Debugging wysql

Building a `debug` version of wysql allows you to debug both the TypeScript and WASM parts of the project.

You can run an interactive debug session either in Chrome or in Visual Studio Code.

## Using Visual Studio Code

### Prerequisites

- Visual Studio Code with [WebAssembly DWARF Debugging](https://marketplace.visualstudio.com/items?itemName=ms-vscode.wasm-dwarf-debugging) extension installed

## Using Chrome

### Prerequisites

- Chrome browser
- [C/C++ DevTools Support (DWARF) Chrome extension](https://goo.gle/wasm-debugging-extension).

## Running the DEBUG build

`$ pnpm build:all:debug`

This step will create a `mysqld.wasm` build that is unoptimized and contains the debug information and assertions, as well as a non-minified version of the wysql javascript frontend. You can now use this build to run interactive debug sessions.

For example, you can start the `JavaScript Debug Terminal` inside VSCode and run some of the wysql tests.

From the folder `packages/wysql`:

`$ vitest tests/basic.test.ts`

## Reading the server log

Without a debug build, the `debug` option prints the log of the MySQL server to the console, and `onStderr` hands you each of its lines:

```ts
const db = await WySQL.create({ debug: 1 })
```

When the server cannot start or exits unexpectedly, the last lines of its log are part of the error message.
