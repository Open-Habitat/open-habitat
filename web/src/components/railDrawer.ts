import { createContext, useContext } from "react";

/** Closes the phone drawer when a rail row opens a panel instead of a page. */
export const RailDrawerContext = createContext<() => void>(() => {});
export const useDismissRailDrawer = () => useContext(RailDrawerContext);
