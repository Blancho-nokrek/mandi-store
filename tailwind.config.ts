import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "sky-primary": "#0EA5E9",
        "sky-dark": "#0284C7",
        "sky-soft": "#E0F2FE",
        "page-bg": "#F1F5F9",
        "card-surface": "#FFFFFF",
        "card-border": "#E2E8F0",
        "flash-accent": "#F97316",
        "ink-primary": "#0F172A",
        "ink-secondary": "#475569",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)",
        "card-hover":
          "0 10px 25px -5px rgba(14, 165, 233, 0.14), 0 4px 10px -4px rgba(15, 23, 42, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
