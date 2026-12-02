import {
  createElement,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import "./Surface.css";

/** Where the box sits: a card in the page, a block inside another surface,
 * or a box floating over other content. */
export type SurfaceLevel = "card" | "sunken" | "floating";
/** The box's own padding. `row` is for a compact inset block; `none` when
 * the content brings its own (rows, a head bar). */
export type SurfacePad = "card" | "row" | "none";
/** A state the box itself carries. The mark and the words inside still say
 * why; the box only makes the card findable. */
export type SurfaceState = "selected" | "attention" | "pending";

type Tag =
  | "div"
  | "section"
  | "article"
  | "aside"
  | "li"
  | "form"
  | "fieldset"
  | "header"
  | "figure"
  | "p";

export type SurfaceProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  as?: Tag;
  level?: SurfaceLevel;
  pad?: SurfacePad;
  state?: SurfaceState;
  /** A line between the children, for a card of rows that pad themselves. */
  divided?: boolean;
  /** A small box (a picker tile, a floating note) keeps the 8 px corner;
   * a card keeps 10 px. */
  size?: "small";
  "data-testid"?: string;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
};

/** The one card box (design.md, Pinnat ja huomautukset): background, border,
 * corner, padding and shadow come from here and from nowhere else, so a
 * view chooses a level and a state rather than drawing a box of its own.
 * `className` is for the content's layout, not for another box. */
export function Surface({
  as = "div",
  level = "card",
  pad = "card",
  state,
  divided,
  size,
  className,
  children,
  ...rest
}: SurfaceProps) {
  return createElement(
    as,
    {
      ...rest,
      className: className ? `ah-surface ${className}` : "ah-surface",
      // Namespaced: a component keeps data-state and the like for its own
      // meaning (tests and explain mode read them).
      "data-surface": level,
      "data-surface-pad": pad,
      "data-surface-state": state,
      "data-surface-divided": divided ? "" : undefined,
      "data-surface-size": size,
    },
    children,
  );
}
