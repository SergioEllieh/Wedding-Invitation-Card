import type { Config } from "tailwindcss";

/**
 * Design tokens — see /src/styles/tokens.md for the rationale.
 * Palette: deep botanical ink + antique brass + burgundy signature accent + warm ivory paper.
 * Deliberately avoids the generic cream/terracotta AI-default pairing.
 */
const config: Config = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#14301F", // deep botanical green-black — primary dark surface
          50: "#E7ECE8",
          100: "#C7D3C9",
          300: "#6F8A75",
          500: "#2C4A34",
          700: "#1B2E20",
          900: "#0E1C13",
        },
        paper: {
          DEFAULT: "#FBF7EF", // warm ivory — primary light surface
          dim: "#F1EAD9",
        },
        brass: {
          DEFAULT: "#B08D57", // antique brass — structural accent (rules, labels, icons)
          light: "#D8C39B",
          dark: "#8A6A3B",
        },
        signet: {
          DEFAULT: "#6B2737", // burgundy wax-seal — reserved for the one signature moment
          light: "#8C3A4B",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "serif"],
        script: ["var(--font-script)", "cursive"],
        body: ["var(--font-body)", "sans-serif"],
      },
      letterSpacing: {
        widest2: "0.35em",
      },
      backgroundImage: {
        "grain": "url('/textures/grain.png')",
      },
      keyframes: {
        "seal-crack": {
          "0%": { transform: "scale(1) rotate(0deg)" },
          "40%": { transform: "scale(1.06) rotate(-2deg)" },
          "100%": { transform: "scale(0) rotate(8deg)", opacity: "0" },
        },
        "vine-draw": {
          from: { strokeDashoffset: "1" },
          to: { strokeDashoffset: "0" },
        },
      },
      animation: {
        "seal-crack": "seal-crack 700ms cubic-bezier(0.7,0,0.3,1) forwards",
      },
    },
  },
  plugins: [],
};

export default config;
