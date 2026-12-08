/** Scroll an element into view and briefly outline it (used by search results). */
export function flashElement(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.remove("flash");
  void el.offsetWidth; // restart the animation if it is already running
  el.classList.add("flash");
  window.setTimeout(() => el.classList.remove("flash"), 1700);
}
