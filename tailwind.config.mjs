/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        dark: {
          bg: 'rgb(var(--surface-shell-rgb) / <alpha-value>)',
          surface: 'rgb(var(--surface-page-rgb) / <alpha-value>)',
          card: 'rgb(var(--surface-card-rgb) / <alpha-value>)',
          raised: 'rgb(var(--surface-raised-rgb) / <alpha-value>)',
          border: 'var(--border-hairline)',
          'border-strong': 'var(--border-strong)',
          text: 'rgb(var(--text-main-rgb) / <alpha-value>)',
          secondary: 'rgb(var(--text-body-rgb) / <alpha-value>)',
          muted: 'rgb(var(--text-muted-rgb) / <alpha-value>)',
        },
        // Lime / olive brand scale (Grit-style accent)
        brand: {
          50: '#f3f8ea',
          100: '#e3efcf',
          200: '#cce3a8',
          300: '#bfdd94',
          400: '#b2d680',
          500: '#83a94b',
          600: '#4d7a1c',
          700: '#3d6316',
          neon: '#a6ff4d',
        },
        accent: {
          blue: '#3b82f6',
          cyan: '#06b6d4',
          amber: '#f59e0b',
          rose: '#f43f5e',
          purple: '#8b5cf6',
          lime: '#b2d680',
        },
      },
      fontFamily: {
        sans: [
          'Manrope',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
