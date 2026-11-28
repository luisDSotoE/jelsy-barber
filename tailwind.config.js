/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'var(--jb-ink)',
        coal: 'var(--jb-coal)',
        steel: 'var(--jb-steel)',
        brand: 'var(--jb-red)',
        'brand-deep': 'var(--jb-red-deep)',
        cream: 'var(--jb-cream)',
        brass: 'var(--jb-brass)',
      },
      fontFamily: {
        display: ['var(--jb-font-display)', 'Impact', 'sans-serif'],
        condensed: ['var(--jb-font-condensed)', 'Impact', 'sans-serif'],
        sans: ['var(--jb-font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--jb-font-mono)', 'monospace'],
      },
    },
  },
  plugins: [],
}
