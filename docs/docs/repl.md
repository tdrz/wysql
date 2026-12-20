---
outline: [2, 3]
---

<script setup>
import { defineClientComponent } from 'vitepress'

const Repl = defineClientComponent(() => {
  return import('../components/Repl.vue')
})
</script>

<style scoped>
  .repl {
    height: 350px;
  }
</style>

# wysql REPL Component

A REPL, or terminal, for use in the browser with wysql, allowing you to have an interactive session with your WASM MySQL in the page.

This is the REPL with a full MySQL server embedded in the page:

<ClientOnly>
  <Repl class="repl" />
</ClientOnly>

## Features:

- Available as both a [React.js](#react-component) component and a [Web Component](#web-component)
- [CodeMirror](https://codemirror.net) for input editing, with MySQL syntax
- Auto complete, including table and column names from the database
- Input history (up and down keys)

## React Component

```bash
npm install @tdrz/wysql-repl
```

then to include in a page:

```tsx
import { WySQL } from '@tdrz/wysql'
import { Repl } from '@tdrz/wysql-repl'

const db = new WySQL()

function MyComponent() {
  return (
    <>
      <Repl db={db} />
    </>
  )
}
```

The props for the `<Repl>` component are described by this interface:

```ts
// The theme to use, auto is auto-switching based on the system
type ReplTheme = 'light' | 'dark' | 'auto'

interface ReplProps {
  db: WySQLInterface // wysql db instance
  border?: boolean // Outer border on the component, defaults to false
  lightTheme?: Extension
  darkTheme?: Extension
  theme?: ReplTheme // Defaults to "auto"
  showTime?: boolean // Show how long each query took, defaults to false
  disableUpdateSchema?: boolean // Don't reload the schema used by auto complete after each query
}
```

The `lightTheme` and `darkTheme` should be instances of a [React CodeMirror](https://uiwjs.github.io/react-codemirror/) theme.

## Web Component

Although the wysql REPL is built with React, it's also available as a web component for easy inclusion in any page or any other framework.

```html
<!-- Include the Repl web component in your page -->
<wysql-repl id="repl"></wysql-repl>

<script type="module">
  import { WySQL } from '@tdrz/wysql'
  import '@tdrz/wysql-repl/webcomponent'

  // Create a wysql instance
  const db = new WySQL()

  // Retrieve the Repl element
  const repl = document.getElementById('repl')

  // REPL to your wysql instance
  repl.db = db
</script>
```

The element takes the properties `db`, `lightTheme` and `darkTheme`, and the attributes `theme`, `border`, `show-time` and `disable-update-schema`.

### With Vue.js

The REPL Web Component can be used with Vue.js:

```vue
<script setup>
import { WySQL } from '@tdrz/wysql'
import '@tdrz/wysql-repl/webcomponent'

const db = new WySQL()
</script>
<template>
  <wysql-repl :db="db" />
</template>
```

Keep the instance out of Vue's reactivity: as a plain constant like here, or in a `shallowRef`, not in a `ref` or in `reactive` state.

You will also need to configure Vue to ignore the `wysql-` prefix:

```ts
app.config.compilerOptions.isCustomElement = (tag) => {
  return tag.startsWith('wysql-')
}
```

See the [Vue docs for more details](https://vuejs.org/api/application.html#app-config-compileroptions-iscustomelement).
