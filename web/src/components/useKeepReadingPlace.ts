import { type RefObject, useEffect } from "react";

// When the column changes width the text reflows; the line the reader was at
// stays at the same height, and a reader at the bottom stays at the bottom.
// A file link that opened the editor is the preferred anchor while visible.
// A panel shown over the conversation takes the column out of layout
// (display: none here or on an ancestor). A stream without a box measures as
// nothing and reads as "at the bottom", and the browser may drop its scroll
// offset, so the place is neither recorded nor restored then; it is put back
// when the stream is laid out again, whatever its width.
export function useKeepReadingPlace(column: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const host = column.current;
    if (!host || typeof ResizeObserver === "undefined") return;
    let stream: HTMLElement | null = null;
    let anchor: { el: Element; top: number } | null = null;
    let bottom = false;
    let width: number | undefined;
    let hidden = false;
    const record = () => {
      if (
        !stream?.getClientRects().length ||
        stream.hasAttribute("data-positioning-history")
      )
        return;
      const box = stream.getBoundingClientRect();
      bottom = stream.scrollHeight - stream.scrollTop - stream.clientHeight < 4;
      const opened = stream.querySelector(".ah-file-link-opened");
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.bottom > box.top && r.top < box.bottom;
      };
      const el =
        opened && visible(opened)
          ? opened
          : Array.from(
              stream.querySelectorAll(
                ".ah-markdown > *, .ah-user-message, .ah-pi-tool, section, p, li",
              ),
            ).find((n) => n.getBoundingClientRect().bottom > box.top + 8);
      anchor = el
        ? { el, top: el.getBoundingClientRect().top - box.top }
        : null;
    };
    const restore = (entries: ResizeObserverEntry[]) => {
      if (!stream) return;
      // An opening has no reading place yet, even if its rows have boxes.
      if (stream.hasAttribute("data-positioning-history")) {
        width = undefined;
        anchor = null;
        bottom = false;
        return;
      }
      if (!stream.getClientRects().length) {
        hidden = true;
        return;
      }
      const shownAgain = hidden;
      hidden = false;
      // Padding and scrollbars can reflow text without changing the border box.
      const nextWidth = entries[0].contentRect.width;
      // The conversation owns vertical following (composer/status changes).
      // Restoring an older anchor on height-only resizes fights that owner.
      if (width === undefined || (nextWidth === width && !shownAgain)) {
        width = nextWidth;
        record();
        return;
      }
      width = nextWidth;
      if (bottom && !stream.querySelector("[data-reading-intro]"))
        stream.scrollTop = stream.scrollHeight;
      else if (anchor?.el.isConnected) {
        const top =
          anchor.el.getBoundingClientRect().top -
          stream.getBoundingClientRect().top;
        stream.scrollTop += top - anchor.top;
      }
      record();
    };
    const sizes = new ResizeObserver(restore);
    const attach = () => {
      const next = host.querySelector<HTMLElement>(".ah-conversation-stream");
      if (next === stream) return;
      stream?.removeEventListener("scroll", record);
      sizes.disconnect();
      stream = next;
      if (!stream) return;
      width = undefined;
      hidden = false;
      stream.addEventListener("scroll", record, { passive: true });
      sizes.observe(stream);
      record();
    };
    const changes = new MutationObserver(attach);
    changes.observe(host, { childList: true, subtree: true });
    attach();
    return () => {
      changes.disconnect();
      sizes.disconnect();
      stream?.removeEventListener("scroll", record);
    };
  }, [column]);
}
