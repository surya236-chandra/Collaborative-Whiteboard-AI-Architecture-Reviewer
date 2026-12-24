/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: ["selector", '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Playfair Display"', '"Cormorant Garamond"', "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"]
      },
      colors: {
        canvas: "rgb(var(--bg-canvas-rgb) / <alpha-value>)",
        surface: "rgb(var(--bg-surface-rgb) / <alpha-value>)",
        elevated: "rgb(var(--bg-elevated-rgb) / <alpha-value>)",
        ink: "rgb(var(--text-primary-rgb) / <alpha-value>)",
        muted: "rgb(var(--text-secondary-rgb) / <alpha-value>)",
        vermilion: "rgb(var(--accent-vermilion-rgb) / <alpha-value>)",
        sea: "rgb(var(--accent-sea-rgb) / <alpha-value>)",
        amberwarm: "rgb(var(--accent-amber-rgb) / <alpha-value>)"
      }
    }
  },
  plugins: []
};
