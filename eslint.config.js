import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import tseslint from 'typescript-eslint'

const browserGlobals = Object.fromEntries(
  [
    'window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage',
    'console', 'alert', 'confirm', 'prompt', 'setTimeout', 'clearTimeout',
    'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
    'queueMicrotask', 'URL', 'URLSearchParams', 'Blob', 'File', 'FileReader',
    'FormData', 'Headers', 'Request', 'Response', 'fetch', 'Event', 'CustomEvent',
    'MouseEvent', 'KeyboardEvent', 'PointerEvent', 'TouchEvent', 'FocusEvent',
    'DragEvent', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement',
    'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLButtonElement', 'HTMLDivElement',
    'HTMLCanvasElement', 'StorageEvent', 'MutationObserver', 'ResizeObserver',
    'IntersectionObserver', 'DOMParser', 'XMLSerializer', 'Image', 'atob', 'btoa',
  ].map((name) => [name, 'readonly']),
)

// Formatting diurus Prettier → pakai set "essential" (hanya pencegah bug) agar tidak bentrok.
export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/essential'],
  {
    files: ['app/**/*.{js,ts,tsx,vue}', 'core/**/*.{js,ts,tsx,vue}', 'modules/**/*.{js,ts,tsx,vue}', 'shared/**/*.{js,ts,tsx,vue}', 'env.d.ts'],
    languageOptions: { globals: browserGlobals },
  },
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    rules: {
      'vue/multi-word-component-names': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  // Skrip Node (scripts/, *.config.*) memakai global Node.
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts}'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
    rules: { 'no-console': 'off' },
  }
)
