/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './webapp/index.html',
    './webapp/app.js',
    './webapp/app-hrd.js',
    './webapp/supabase-adapter.js'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif']
      },
      colors: {
        brand: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
          950: '#450a0a'
        },
        slate: {
          50: '#f7f7f8',
          100: '#efefef',
          200: '#e2e2e4',
          300: '#cccccc',
          400: '#9ca0a6',
          500: '#666666',
          600: '#4b4b4f',
          700: '#333336',
          800: '#222224',
          900: '#141416',
          950: '#0a0a0b'
        }
      }
    }
  },
  plugins: []
};
