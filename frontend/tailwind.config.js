/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eef4fb',
          100: '#d4e3f4',
          500: '#4472C4',
          600: '#365a9f',
          700: '#1F4E78',
          800: '#163a5a',
        },
        success: { 500: '#70AD47', 600: '#5a8c39' },
        warning: { 500: '#F2A623', 600: '#c4851b' },
        error:   { 500: '#E24B4A', 600: '#b53d3c' },
        neutral: { 500: '#888780', 100: '#F5F5F5' },
      },
      fontFamily: {
        heading: ['Poppins', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"Roboto Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
