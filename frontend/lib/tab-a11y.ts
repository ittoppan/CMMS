import type { KeyboardEvent } from "react";

/**
 * Move focus and selection for a horizontal roving tablist.
 * Call from each tab button's onKeyDown with its index in `keys`.
 */
export function handleTabKeyDown<T extends string>(
  event: KeyboardEvent<HTMLButtonElement>,
  keys: readonly T[],
  index: number,
  onChange: (key: T) => void
): void {
  let next: number;
  switch (event.key) {
    case "ArrowRight":
      next = (index + 1) % keys.length;
      break;
    case "ArrowLeft":
      next = (index - 1 + keys.length) % keys.length;
      break;
    case "Home":
      next = 0;
      break;
    case "End":
      next = keys.length - 1;
      break;
    default:
      return;
  }

  const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
  event.preventDefault();
  onChange(keys[next]);
  tabs?.[next]?.focus();
}
