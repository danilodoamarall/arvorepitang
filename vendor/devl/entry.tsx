import { createRoot } from "react-dom/client";
import type { ComponentType } from "react";

// The same /preview root and demo props as Devl. Keep navigation and forms
// inside the prototype. These examples do not have production backends.
export function mount(Demo: ComponentType) {
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a[href]"))
      event.preventDefault();
  });
  document.addEventListener("submit", (event) => event.preventDefault());
  createRoot(document.querySelector("main")!).render(<Demo />);
}
