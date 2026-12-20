import rootConfig from '../../eslint.config.js'
import pluginReactHooks from 'eslint-plugin-react-hooks'

export default [
  {
    ignores: ['dist/**', 'dist-webcomponent/**'],
  },
  ...rootConfig,
  {
    plugins: {
      'react-hooks': pluginReactHooks,
    },
    rules: {
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/rules-of-hooks': 'error',
    },
  },
]
