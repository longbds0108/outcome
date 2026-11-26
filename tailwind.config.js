/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-display)'],
        sans: ['var(--font-body)'],
        mono: ['var(--font-mono)'],
      },
      colors: {
        ink: 'var(--ink)',
        'ink-2': 'var(--ink-2)',
        muted: 'var(--muted)',
        subtle: 'var(--subtle)',
        accent: 'var(--accent)',
        'accent-ink': 'var(--accent-ink)',
        'accent-hover': 'var(--accent-hover)',
        peer: 'var(--peer)',
        surface: 'var(--surface)',
        yes: 'var(--yes)',
        no: 'var(--no)',
        success: 'var(--success)',
        danger: 'var(--danger)',
        line: 'var(--border)',
        'line-strong': 'var(--border-strong)',
        well: 'var(--surface-2)',
      },
    },
  },
  plugins: [],
}
