/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#15263d',
        muted: '#718096',
        canvas: '#f5f7fb',
        brand: '#635bdb',
        mint: '#dff6ed',
      },
      boxShadow: {
        soft: '0 12px 32px rgba(27, 44, 75, 0.07)',
      },
    },
  },
  plugins: [],
};
