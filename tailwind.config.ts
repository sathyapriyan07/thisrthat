import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        base: {
          950: '#05070a',
          900: '#0b1020',
        },
        glass: 'rgba(255,255,255,0.08)',
        border: 'rgba(255,255,255,0.12)',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(255,255,255,0.06), 0 20px 60px rgba(0,0,0,0.55)',
      },
      backdropBlur: {
        glass: '18px',
      },
    },
  },
  plugins: [],
} satisfies Config

