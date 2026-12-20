// .vitepress/theme/index.js
// The theme with its own copy of the Inter font: the pages are cross-origin
// isolated (see config.mts), so fonts are not loaded from another site.
import DefaultTheme from 'vitepress/theme'
import './custom.css'

export default {
  extends: DefaultTheme,
}
