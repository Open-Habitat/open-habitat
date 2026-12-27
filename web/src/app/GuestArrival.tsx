import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useReceivedShares } from "./internalShares";
import { readShares, type Share } from "./multiplayer";

/** A guest with no AI account and only what others shared comes straight to
 * it: one received output opens itself, one shared conversation opens itself,
 * and several open the outputs page where they are listed. Without anything
 * shared the onboarding stays on screen. */
export function GuestArrival() {
  const navigate = useNavigate();
  const location = useLocation();
  const sharing = useReceivedShares();
  const [shares, setShares] = useState<Share[]>();
  // A person who explicitly leaves their shares to set up AI is not
  // arriving. Do not send them straight back before they can start.
  const arrival =
    !location.state?.onboardingRequested &&
    (location.pathname === "/" || location.pathname === "/workspaces");
  useEffect(() => {
    if (!arrival) return;
    const controller = new AbortController();
    void readShares(controller.signal)
      .then((view) => {
        if (!controller.signal.aborted) setShares(view.shares);
      })
      .catch(() => {
        if (!controller.signal.aborted) setShares([]);
      });
    return () => controller.abort();
  }, [arrival]);
  const received = sharing?.list?.received;
  useEffect(() => {
    if (!arrival || !received || !shares) return;
    const target =
      received.length === 1
        ? `/shares?received=${received[0].id}`
        : received.length > 1
          ? "/shares"
          : shares.length === 1
            ? `/shared/${shares[0].share_id}`
            : shares.length > 1
              ? "/shares"
              : undefined;
    if (target && target !== `${location.pathname}${location.search}`)
      void navigate(target, { replace: true });
  }, [arrival, received, shares, navigate, location.pathname, location.search]);
  return null;
}
