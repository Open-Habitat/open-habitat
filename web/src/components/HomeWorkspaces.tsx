import { useRef, useState } from "react";
import type { ReturnConversation } from "./ReturnView";

export type HomeConversation = ReturnConversation & {
  workspaceId: string;
  revision?: string;
  status?: import("../app/railNow").ConversationStatus;
};

/** Keep feedback in the owning page even while optimistic archive hides its
 * last row. */
export function useCardArchiveAction(
  onArchive?: (id: string) => Promise<boolean>,
) {
  const [errorId, setErrorId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const archive = useRef(onArchive);
  archive.current = onArchive;
  return {
    errorId,
    pendingId,
    run: onArchive
      ? (id: string) => {
          setErrorId(null);
          setPendingId(id);
          const action = archive.current;
          if (!action) {
            setPendingId(null);
            return;
          }
          void action(id).then((ok) => {
            setPendingId(null);
            if (!ok) setErrorId(id);
          });
        }
      : undefined,
  };
}
