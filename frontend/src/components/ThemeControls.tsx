import { Check, Moon, Palette, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useThemeStore, type ThemeName } from "../stores/themeStore";

const themes: { id: ThemeName; label: string }[] = [
  { id: "aurora", label: "Aurora" },
  { id: "glass-horizon", label: "Glass Horizon" },
];

export function ThemeControls() {
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const theme = useThemeStore((state) => state.theme);
  const mode = useThemeStore((state) => state.mode);
  const setTheme = useThemeStore((state) => state.setTheme);
  const setMode = useThemeStore((state) => state.setMode);

  useEffect(() => {
    if (!isThemeMenuOpen) return;
    const closeOutside = (event: PointerEvent | FocusEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setIsThemeMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [isThemeMenuOpen]);

  return (
    <div className="theme-controls" aria-label="Appearance settings">
      <div ref={menu} className="theme-menu-wrap" onKeyDown={event => {
        if (event.key === "Escape" && isThemeMenuOpen) {
          setIsThemeMenuOpen(false);
          trigger.current?.focus();
        }
      }}>
        <button
          ref={trigger}
          aria-expanded={isThemeMenuOpen}
          aria-label={`Choose theme. Current theme: ${themes.find((item) => item.id === theme)?.label}`}
          className="theme-menu-trigger"
          onClick={() => setIsThemeMenuOpen((open) => !open)}
          title="Choose a theme"
          type="button"
        >
          <Palette aria-hidden="true" size={16} />
        </button>
        {isThemeMenuOpen && (
          <div className="theme-menu" role="group" aria-label="Theme">
            {themes.map((item) => (
              <button
                aria-pressed={theme === item.id}
                className="theme-menu__option"
                key={item.id}
                onClick={() => {
                  setTheme(item.id);
                  setIsThemeMenuOpen(false);
                  trigger.current?.focus();
                }}
                type="button"
              >
                <span>{item.label}</span>
                {theme === item.id && <Check aria-hidden="true" size={15} />}
              </button>
            ))}
          </div>
        )}
      </div>
      <div aria-label="Color mode" className="mode-toggle" role="group">
        <button
          aria-label="Light"
          aria-pressed={mode === "light"}
          className={`mode-toggle__option${mode === "light" ? " is-active" : ""}`}
          onClick={() => setMode("light")}
          type="button"
        >
          <Sun aria-hidden="true" size={15} />
          <span>Light</span>
        </button>
        <button
          aria-label="Dark"
          aria-pressed={mode === "dark"}
          className={`mode-toggle__option${mode === "dark" ? " is-active" : ""}`}
          onClick={() => setMode("dark")}
          type="button"
        >
          <Moon aria-hidden="true" size={15} />
          <span>Dark</span>
        </button>
      </div>
    </div>
  );
}
