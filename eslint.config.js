import prettier from 'eslint-config-prettier'
import vue from 'eslint-plugin-vue'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

const browserGlobals = [
  'window',
  'document',
  'navigator',
  'location',
  'history',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'FileReader',
  'File',
  'Blob',
  'FormData',
  'HTMLElement',
  'alert',
]

export default defineConfig(
  globalIgnores(['**/dist/**', '**/coverage/**', 'docs/**']),
  tseslint.configs.strict,
  vue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
    rules: {
      'vue/no-v-html': 'error',
      'vue/block-lang': ['error', { script: { lang: 'ts' } }],
      'vue/component-api-style': ['error', ['script-setup']],
    },
  },
  {
    // The shared core must work with any framework, on the server and in the browser.
    files: ['packages/core/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex:
                '^(vue|vue-.*|@vue/.*|pinia|element-plus|react|react-.*|@react.*|next|@angular/.*|rxjs|axios)(/.*)?$',
              message: 'packages/core must not depend on a frontend framework or browser library.',
            },
            {
              regex: '(^|/)apps/',
              message: 'packages/core must not import from an app.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...['globalThis', 'self', ...browserGlobals].map((name) => ({
          name,
          message: 'packages/core must not use browser APIs.',
        })),
      ],
    },
  },
  prettier,
)
