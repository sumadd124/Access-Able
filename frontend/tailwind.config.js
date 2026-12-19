/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F7F5EE",
        surface: "#FAF8F3",
        forest: "#143629",
        "forest-hover": "#1D4A38",
        ink: "#1A1A1A",
        muted: "#5C635E",
        hairline: "#D8D4C8",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};
