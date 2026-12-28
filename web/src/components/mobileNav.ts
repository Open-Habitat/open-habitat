import { createContext, useContext } from "react";

/** The shell's phone drawer, for a page that carries its own menu control
 * instead of the toolbar's. */
export type MobileNavigation = {
  open: () => void;
  close: () => void;
  expanded: boolean;
  /** Conversations waiting for the person, shown on the menu button. */
  badge?: number;
};

export const MobileNavigationContext = createContext<
  MobileNavigation | undefined
>(undefined);

export const useMobileNavigation = () => useContext(MobileNavigationContext);
