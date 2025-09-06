
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./{App,components,services,types}.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'brand-neon': '#39FF14',
        'brand-dark': '#1A1A1A',
        'brand-light': '#F5F5F5',
        'brand-gray': '#2C2C2C',
        'brand-gray-light': '#444444',
      },
      boxShadow: {
        'neon': '0 0 5px #39FF14, 0 0 10px #39FF14',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: 0, transform: 'translateY(10px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        }
      }
    },
  },
  plugins: [],
}
