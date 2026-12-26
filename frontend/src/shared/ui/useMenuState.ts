import { useState, type MouseEvent } from 'react';

/** Open state for a Menu, so its owner can also open it, e.g. on right-click. */
export function useMenuState() {
  const [open, setOpen] = useState(false);
  return {
    open,
    setOpen,
    /** Use as onContextMenu on the item the menu belongs to. */
    openFromContextMenu: (event: MouseEvent) => {
      event.preventDefault();
      setOpen(true);
    },
  };
}

export type MenuState = ReturnType<typeof useMenuState>;
