import { startTransition, useEffect, useState } from "react";

// A retained page can mount hundreds of rows in the same commit as the
// selection. Commit the new conversation's shell first and give the browser
// a frame before starting that work. Only presentation is deferred; the
// conversation's reads, composer and action checks keep their own state.
// Call from a view keyed to the conversation, so leaving discards this work.
export function useTranscriptOpening(hasRetainedEntries: boolean) {
  const [retainedOnMount] = useState(hasRetainedEntries);
  const [present, setPresent] = useState(!retainedOnMount);
  useEffect(() => {
    if (present) return;
    let next: number | undefined;
    const frame = requestAnimationFrame(() => {
      next = requestAnimationFrame(() => {
        startTransition(() => setPresent(true));
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (next !== undefined) cancelAnimationFrame(next);
    };
  }, [present]);
  return { presentTranscript: present, retainedOnMount };
}
