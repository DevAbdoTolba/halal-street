import { flushSync } from "react-dom";

// Take the old snapshot before resetting the scroll position. The new screen
// must already be mounted when the browser takes the second snapshot.
let screen = 0;
export function moveScreen(update: () => void, back = false) {
  const id = ++screen;
  const commit = () => {
    if (id !== screen) return;
    flushSync(update);
    window.scrollTo({ top: 0, behavior: "instant" });
    const title = document.querySelector<HTMLElement>("main h1");
    if (title && !document.querySelector("dialog[open], .won:focus")) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return commit();
  if (!document.startViewTransition) {
    commit();
    document.querySelector("main")?.animate(
      [
        { opacity: 0.55, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 180, easing: "ease-out" },
    );
    return;
  }
  document.documentElement.dataset.direction = back ? "back" : "forward";
  const transition = document.startViewTransition(commit);
  // A second navigation can skip an in-flight animation.
  void transition.ready.catch(() => {});
}
