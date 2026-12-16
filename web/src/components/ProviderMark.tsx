import "./ProviderMark.css";
import type { ReactNode } from "react";
import { type BrandedProvider, routeGlyphProvider } from "./modelPresentation";

/** Decorative artwork; the surrounding control already names the model or route. */
export function ProviderMark({
  provider,
  size,
  mono,
}: {
  provider: BrandedProvider;
  size?: number;
  mono?: boolean;
}) {
  return (
    <span
      className="provider-mark"
      data-provider={provider}
      data-mono={mono || undefined}
      aria-hidden="true"
      style={size === undefined ? undefined : { height: size }}
    />
  );
}

/** Where only a route is meant, the mark stands alone without a tier. */
export function RouteProviderMark({
  route,
  size,
  fallback,
}: {
  route: string;
  size: number;
  fallback: ReactNode;
}) {
  const provider = routeGlyphProvider(route);
  return provider === "unknown" ? (
    fallback
  ) : (
    <ProviderMark provider={provider} size={size} />
  );
}
