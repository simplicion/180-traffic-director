/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'IBM Plex Sans', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        border: 'var(--border)',
        input: 'var(--input)',
        ring: 'var(--ring)',
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        primary: {
          DEFAULT: 'rgb(var(--primary-rgb) / <alpha-value>)',
          dark: 'rgb(var(--primary-dark-rgb) / <alpha-value>)',
          foreground: 'var(--primary-foreground, #ffffff)',
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#388cff',
          500: '#1a77ff',
          600: '#0060fd',
          700: '#004ce0',
          800: '#0035b2',
          900: '#012474',
          950: '#000d2b',
        },
        violet: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#388cff',
          500: '#1a77ff',
          600: '#0060fd',
          700: '#004ce0',
          800: '#0035b2',
          900: '#012474',
          950: '#000d2b',
        },
        secondary: {
          DEFAULT: 'var(--secondary)',
          foreground: 'var(--secondary-foreground)',
        },
        muted: {
          DEFAULT: 'var(--muted)',
          foreground: 'var(--muted-foreground)',
        },
        card: {
          DEFAULT: 'var(--card)',
          foreground: 'var(--card-foreground)',
        },
        obsidian: {
          base: '#090a0f',
          surface: '#101117',
          elevated: '#151620',
          highlight: '#1c1d2b',
        },
      },
      boxShadow: {
        '180-glow': '0 0 35px -5px rgba(0, 96, 253, 0.25)',
        'emerald-glow': '0 0 30px -5px rgba(0, 96, 253, 0.20)',
        'obsidian-card': '0 0 40px rgba(0, 0, 0, 0.5)',
      },
    },
  },
  plugins: [],
};
