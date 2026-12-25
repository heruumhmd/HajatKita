import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx}",
    "./src/context/**/*.{js,ts,jsx,tsx}",
    "./src/hooks/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        xs: "400px",
      },
      colors: {
        background: "var(--bg-canvas)",
        foreground: "var(--text-primary)",
        // Warm Editorial Nusantara Semantic Tokens
        alabaster: {
          DEFAULT: "#FAF8F5",
          50: "#FDFCFA",
          100: "#FAF8F5",
          200: "#F3EFE8",
          300: "#E6DFD3",
          400: "#D5CBB8",
        },
        soga: {
          50: "#F8ECE9",
          100: "#F1D7D1",
          200: "#E2AFA4",
          300: "#CE8272",
          400: "#B25B49",
          500: "#8C3B2B",
          600: "#732F22",
          700: "#5C251B",
          800: "#471C14",
          900: "#33140E",
        },
        "indigo-batik": {
          50: "#EDF2F7",
          100: "#D9E4EF",
          200: "#B4C9DE",
          300: "#86A6C5",
          400: "#557CA3",
          500: "#1E3A5F",
          600: "#182F4D",
          700: "#13253D",
          800: "#0E1C2E",
          900: "#0A1421",
        },
        champagne: {
          50: "#FBF5E8",
          100: "#F5E7C8",
          200: "#E8CF9A",
          300: "#D6B26B",
          400: "#C29B52",
          500: "#9E7830",
          600: "#855F22",
          700: "#6B4B1B",
          800: "#533A15",
          900: "#3D2A0F",
        },
        ink: {
          DEFAULT: "#1C1917",
          muted: "#57534E",
          subtle: "#78716C",
        },
        // Remap legacy palette keys to Warm Editorial Nusantara so unmigrated references stay cohesive
        pastel: {
          50: "#F8ECE9",
          100: "#F1D7D1",
          200: "#E6DFD3",
          300: "#D5CBB8",
          400: "#B25B49",
          500: "#8C3B2B",
          600: "#732F22",
          700: "#5C251B",
          800: "#471C14",
          900: "#33140E",
        },
        gold: {
          50: "#FDFBF7",
          100: "#FBF5E8",
          200: "#F5E7C8",
          300: "#E8CF9A",
          400: "#C29B52",
          500: "#9E7830",
          600: "#855F22",
          700: "#6B4B1B",
        },
        rose: {
          50: "#F8ECE9",
          100: "#F1D7D1",
          200: "#E2AFA4",
          400: "#B25B49",
          500: "#8C3B2B",
          600: "#732F22",
          700: "#5C251B",
        },
        card: {
          DEFAULT: "var(--bg-surface)",
          foreground: "var(--text-primary)",
        },
        popover: {
          DEFAULT: "var(--bg-surface)",
          foreground: "var(--text-primary)",
        },
        primary: {
          DEFAULT: "#8C3B2B",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#F3EFE8",
          foreground: "#1C1917",
        },
        muted: {
          DEFAULT: "#F3EFE8",
          foreground: "#57534E",
        },
        accent: {
          DEFAULT: "#FBF5E8",
          foreground: "#855F22",
        },
        destructive: {
          DEFAULT: "#991B1B",
          foreground: "#FFFFFF",
        },
        border: "var(--border-subtle)",
        input: "var(--border-strong)",
        ring: "#8C3B2B",
      },
      borderRadius: {
        "3xl": "1.25rem",
        "2xl": "1rem",
        xl: "0.75rem",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        display: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      boxShadow: {
        "editorial-sm": "0 1px 2px 0 rgba(28, 25, 23, 0.05)",
        "editorial-md": "0 4px 12px -2px rgba(28, 25, 23, 0.07), 0 2px 4px -2px rgba(28, 25, 23, 0.04)",
        "editorial-lg": "0 12px 28px -6px rgba(28, 25, 23, 0.10), 0 4px 10px -4px rgba(28, 25, 23, 0.05)",
        "subtle-sm": "0 1px 2px 0 rgba(28, 25, 23, 0.05)",
        "subtle-md": "0 4px 12px -2px rgba(28, 25, 23, 0.07), 0 2px 4px -2px rgba(28, 25, 23, 0.04)",
        "subtle-lg": "0 12px 28px -6px rgba(28, 25, 23, 0.10), 0 4px 10px -4px rgba(28, 25, 23, 0.05)",
        "pastel-sm": "0 1px 3px 0 rgba(140, 59, 43, 0.06)",
        "pastel-md": "0 6px 18px -4px rgba(140, 59, 43, 0.08)",
        "pastel-glow": "0 4px 16px -2px rgba(140, 59, 43, 0.10)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 180ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
