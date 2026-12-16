import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        sapphire: {
          50:  '#eef2ff',
          100: '#e0e9ff',
          200: '#c3d3ff',
          300: '#9bb4fe',
          400: '#698bfb',
          500: '#3b5bf7',
          600: '#1a36ed',
          700: '#1427da',
          800: '#1721b1',
          900: '#19228b',
          950: '#121655',
        },
        blue: {
          950: '#0a0f3c',
        }
      },
      fontFamily: {
        sans: ['Pretendard', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
