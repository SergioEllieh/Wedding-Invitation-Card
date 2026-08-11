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
          DEFAULT: "#F4EDE2", // dark warm taupe — main text
          50: "#F4EDE2",
          100: "#EFE5D2",
          300: "#E8D5B7",
          500: "#C9A84C", // antique gold
          700: "#8B7D6B", // warm taupe
          900: "#5F584F",
        },
        paper: {
          DEFAULT: "#F4EDE2", // warm ivory — main background
          dim: "#EFE5D2", // pearl ivory — paper texture
        },
        brass: {
          DEFAULT: "#D4AF37", // champagne gold
          light: "#E8D5B7", // soft champagne
          dark: "#C9A84C", // antique gold
        },
        signet: {
          DEFAULT: "#C9A84C", // antique gold
          light: "#E8D5B7",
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
