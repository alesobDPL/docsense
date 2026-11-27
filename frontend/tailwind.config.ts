import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    colors: {
      current: "currentColor",
      bg: "var(--bg)",
      surface: "var(--surface)",
      side: "var(--side)",
      line: "var(--line)",
      "line-strong": "var(--line-strong)",
      ink: "var(--ink)",
      "ink-2": "var(--ink-2)",
      muted: "var(--muted)",
      hl: "var(--hl)",
      "hl-soft": "var(--hl-soft)",
      "hl-ink": "var(--hl-ink)",
      focus: "var(--focus)",
      grid: "var(--grid)",
      "viewer-bg": "var(--viewer-bg)",
      paper: "var(--paper)",
      "chart-surface": "var(--chart-surface)",
      danger: "var(--danger)",
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-geist)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
      fontSize: {
        xs: ["12px", "1.4"],
        ui: ["13px", "1.4"],
        sm: ["14px", "1.4"],
        body: ["15px", "1.6"],
        title: ["18px", { lineHeight: "1.4", letterSpacing: "-0.02em" }],
        heading: ["24px", { lineHeight: "1.4", letterSpacing: "-0.02em" }],
      },
      borderRadius: {
        control: "6px",
        card: "8px",
        panel: "10px",
        full: "999px",
      },
      brightness: {
        paper: "var(--paper-brightness)",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        pop: "var(--shadow-pop)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" } },
        "fade-out": { to: { opacity: "0" } },
      },
      animation: {
        "fade-in": "fade-in 200ms ease-out",
        "fade-out": "fade-out 200ms ease-in",
      },
    },
  },
} satisfies Config;
