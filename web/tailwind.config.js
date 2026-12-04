/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', "Segoe UI", "sans-serif"],
        mono: ['"IBM Plex Mono"', "Consolas", "Monaco", "monospace"],
      },
      colors: {
        dojo: {
          accent: "#3d9a7a",
          "accent-hover": "#4cb391",
          danger: "#d46565",
          pass: "#3d9a7a",
          fail: "#d46565",
        },
      },
    },
  },
  plugins: [],
};
