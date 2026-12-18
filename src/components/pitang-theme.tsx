"use client";

import { Moon, Sun } from "lucide-react";
import { useThemeToggle } from "@/hooks/use-theme-toggle";
import "./pitang-theme.css";

export function PitangTheme() {
  const { toggleTheme } = useThemeToggle();
  return (
    <button type="button" className="pitang-theme" onClick={toggleTheme}>
      <span>
        <Moon aria-hidden="true" size={18} />
        <span className="sr-only">Ativar modo escuro</span>
      </span>
      <span>
        <Sun aria-hidden="true" size={18} />
        <span className="sr-only">Ativar modo claro</span>
      </span>
    </button>
  );
}
