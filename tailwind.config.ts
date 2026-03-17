import type { Config } from 'tailwindcss'

export default {
  content: [
    './index.html',
    './src/**/*.{ts,tsx,js,jsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['Outfit', 'Noto Sans JP', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['DM Sans', 'Noto Sans JP', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        primary: {
          50: '#eef5f9',
          100: '#d4e5ef',
          200: '#a9cce0',
          300: '#7eb2d0',
          400: '#5399c1',
          500: '#2D4A5E',
          600: '#264050',
          700: '#1f3543',
          800: '#182a35',
          900: '#111f28',
          950: '#0a141a',
        },
        accent: {
          50: '#fdf8ef',
          100: '#f9edd5',
          200: '#f0d9a8',
          300: '#e5c37a',
          400: '#d4ab5a',
          500: '#C9A96E',
          600: '#b8944f',
          700: '#9a7a3e',
          800: '#7c6132',
          900: '#5e4926',
          950: '#40311a',
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
} satisfies Config
