"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";

const THEME_KEY = "hg_theme";
const CURSOR_KEY = "hg_cursor_color";
const cursorColors = [
  { name: "Frost", value: "#f8fafc" },
  { name: "Lagoon", value: "#2dd4bf" },
  { name: "Sunlight", value: "#fbbf24" },
  { name: "Coral", value: "#fb7185" },
  { name: "Sky", value: "#38bdf8" },
];

function restoreAppearance() {
  const savedTheme = localStorage.getItem(THEME_KEY);
  const theme: Theme = savedTheme === "dark" || savedTheme === "light"
    ? savedTheme
    : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const savedColor = localStorage.getItem(CURSOR_KEY);
  const selectedColor = cursorColors.find((color) => color.value === savedColor) ?? cursorColors[0];

  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.cursorChoice = selectedColor.name.toLowerCase();
  document.documentElement.style.setProperty("--cursor-color", selectedColor.value);
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(THEME_KEY, theme);
}

function applyCursorColor(name: string, value: string) {
  document.documentElement.dataset.cursorChoice = name.toLowerCase();
  document.documentElement.style.setProperty("--cursor-color", value);
  localStorage.setItem(CURSOR_KEY, value);
}

export function AppearanceControls() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    restoreAppearance();
  }, []);

  return (
    <div className="fixed bottom-4 right-4 z-[100]">
      {isOpen ? (
        <section
          aria-label="Appearance settings"
          className="mb-3 w-64 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl shadow-slate-900/15"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Appearance</h2>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close appearance settings"
              className="grid h-8 w-8 place-items-center rounded-lg text-lg text-slate-500 hover:bg-slate-100"
            >
              ×
            </button>
          </div>

          <fieldset className="mt-4">
            <legend className="mb-2 text-xs font-semibold text-slate-600">Display mode</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["light", "dark"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => applyTheme(option)}
                  className={`appearance-mode-button appearance-mode-${option} rounded-lg border px-3 py-2 text-sm font-semibold capitalize transition`}
                >
                  {option === "light" ? "☼ Light" : "◐ Dark"}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-4">
            <legend className="mb-2 text-xs font-semibold text-slate-600">Pointer color</legend>
            <div className="flex items-center gap-2">
              {cursorColors.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => applyCursorColor(color.name, color.value)}
                  aria-label={`${color.name} pointer color`}
                  title={color.name}
                  className={`appearance-color-${color.name.toLowerCase()} grid h-8 w-8 place-items-center rounded-full border-2 border-slate-300 transition`}
                  style={{ backgroundColor: color.value }}
                >
                  <span className="appearance-color-check text-xs text-slate-900">✓</span>
                </button>
              ))}
            </div>
          </fieldset>
        </section>
      ) : null}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label="Open appearance settings"
        aria-expanded={isOpen}
        title="Appearance settings"
        className="ml-auto grid h-11 w-11 place-items-center rounded-full border border-slate-300 bg-white text-xl text-slate-800 shadow-lg shadow-slate-900/15 transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
      >
        ◐
      </button>
    </div>
  );
}