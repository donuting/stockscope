import js from '@eslint/js'
import globals from 'globals'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      // package.json has an `overrides` entry because this plugin's peer range stops at ESLint 9,
      // though it runs correctly on 10. Drop it once a release lists ^10.
      jsxA11y.flatConfigs.strict,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: {
      // Checks props on the app's wrappers as if written on the native element.
      'jsx-a11y': {
        components: {
          Button: 'button',
          TextInput: 'input',
          QuantityInput: 'input',
        },
      },
    },
  },
  {
    files: ['**/*.test.{js,jsx}', 'src/test/**', 'scripts/**'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
])
