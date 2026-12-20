# wysql REPL

A REPL, or terminal, for use in the browser with wysql: an interactive
session with your WASM MySQL in the page. Ported from PGlite's
`pglite-repl`.

- Available as a React component and as a web component
- [CodeMirror](https://codemirror.net) for input editing, with MySQL syntax
- Auto complete, including table and column names from the database
- Input history (up and down keys)

## React

```tsx
import { WySQL } from '@tdrz/wysql'
import { Repl } from '@tdrz/wysql-repl'

const db = new WySQL()

function MyComponent() {
  return <Repl db={db} />
}
```

Props: `db` (required), `border`, `theme` (`'light' | 'dark' | 'auto'`),
`lightTheme`, `darkTheme` (React CodeMirror themes), `showTime`,
`disableUpdateSchema`.

## Web component

```html
<wysql-repl id="repl"></wysql-repl>

<script type="module">
  import { WySQL } from '@tdrz/wysql'
  import '@tdrz/wysql-repl/webcomponent'

  document.getElementById('repl').db = new WySQL()
</script>
```

## Development

`pnpm dev` serves the REPL at http://localhost:5173 (the dev server sends
the cross-origin isolation headers wysql needs). `pnpm test` drives it in
headless Chromium. Build `wysql` first (`pnpm build:all` in the repository
root).
