import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";

/** What the conversation knows of one turn's browser card: a candidate whose
 * output has not been read yet, a candidate that turned out to have no visit,
 * or a card with visits. */
export type BrowserCardState = "pending" | "none" | "visits";

type Listener = () => void;

/** The order of the conversation's browser cards, by history, so the newest
 * one can be chosen before scrolling has read every card. */
class BrowserCardOrder {
  private entries = new Map<number, BrowserCardState>();
  private listeners = new Set<Listener>();
  private version = 0;

  set(order: number, state: BrowserCardState) {
    if (this.entries.has(order) && this.entries.get(order) === state) return;
    this.entries.set(order, state);
    this.changed();
  }

  remove(order: number) {
    if (!this.entries.delete(order)) return;
    this.changed();
  }

  private changed() {
    this.version++;
    for (const listener of this.listeners) listener();
  }

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  snapshot = () => this.version;

  /** The highest order among cards that can still be a visit, with this
   * card's own current state taking precedence over its stored one. */
  newestOrder(self: { order: number; state: BrowserCardState }) {
    let newest = -Infinity;
    for (const [order, state] of this.entries) {
      if (order === self.order || state === "none") continue;
      if (order > newest) newest = order;
    }
    if (self.state !== "none" && self.order > newest) newest = self.order;
    return newest;
  }
}

const OrderContext = createContext<BrowserCardOrder | undefined>(undefined);
const noSubscribe = () => () => {};
const zero = () => 0;

/** Gives one conversation's timeline the order of its browser cards. */
export function BrowserCardOrderProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [order] = useState(() => new BrowserCardOrder());
  return (
    <OrderContext.Provider value={order}>{children}</OrderContext.Provider>
  );
}

/** Whether this card is the conversation's newest browser card. A card that
 * has not been read yet still counts, so one above it cannot show the action
 * and two never appear when it finishes reading. Without a provider (a
 * standalone card) it is its own newest. */
export function useNewestBrowserCard({
  order,
  candidate,
  state,
}: {
  order?: number;
  candidate: boolean;
  state: BrowserCardState;
}): boolean {
  const registry = useContext(OrderContext);
  useLayoutEffect(() => {
    if (!registry || order === undefined || !candidate) return;
    registry.set(order, state);
  }, [registry, order, candidate, state]);
  useLayoutEffect(() => {
    if (!registry || order === undefined || !candidate) return;
    return () => registry.remove(order);
  }, [registry, order, candidate]);
  useSyncExternalStore(
    registry ? registry.subscribe : noSubscribe,
    registry ? registry.snapshot : zero,
    registry ? registry.snapshot : zero,
  );
  if (state !== "visits") return false;
  if (!registry || order === undefined) return true;
  return registry.newestOrder({ order, state }) === order;
}
