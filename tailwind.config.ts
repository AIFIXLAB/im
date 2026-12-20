import type { Config } from "tailwindcss";

// IM brand tokens (Additional Requirements §1 — orange is the current brand direction)
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#FF5A00", 600: "#E64F00", 700: "#C44300", secondary: "#FF8A00", light: "#FFF2E9" },
        surface: "#F8F9FB",
        ink: { DEFAULT: "#202124", muted: "#5F6368", soft: "#9AA0A6" },
        line: "#ECEEF1",
        success: { DEFAULT: "#22A06B", light: "#E6F6EF" },
        danger: { DEFAULT: "#E53935", light: "#FDECEC" },
        warn: { DEFAULT: "#F5A524", light: "#FFF6E5" },
        info: { DEFAULT: "#2F80ED", light: "#EAF2FE" },
        purple: { DEFAULT: "#9B51E0", light: "#F3EAFC" },
      },
      fontFamily: { sans: ["var(--font-prompt)", "var(--font-inter)", "system-ui", "sans-serif"] },
      borderRadius: { xl: "14px", "2xl": "18px", "3xl": "24px" },
      boxShadow: {
        card: "0 1px 2px rgba(16,24,40,.04), 0 4px 12px rgba(16,24,40,.06)",
        float: "0 8px 24px rgba(255,90,0,.25)",
      },
    },
  },
  plugins: [],
};
export default config;
