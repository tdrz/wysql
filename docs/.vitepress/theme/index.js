// .vitepress/theme/index.js
import { h } from 'vue'
// The theme with its own copy of the Inter font: the pages are cross-origin
// isolated (see config.mts), so fonts are not loaded from another site.
import DefaultTheme from 'vitepress/theme'
import './custom.css'
import HeroImage from '../../components/HeroImage.vue'

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'home-hero-image': () => h(HeroImage),
    })
  },
}
