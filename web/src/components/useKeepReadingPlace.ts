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
    let fileLink: Element | null = null;
    let bottom = false;
    let width: number | undefined;
    let hidden = false;
    const contentWidth = (el: HTMLElement) => {
      const { paddingLeft, paddingRight } = getComputedStyle(el);
      return (
        el.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)
      );
    };
    const record = () => {
      if (
        !stream?.getClientRects().length ||
        stream.hasAttribute("data-positioning-history")
      )
        return;
      const measured = contentWidth(stream);
      // A scroll event can arrive after the new layout but before its resize
      // notification. Don't replace the old reading place with that jump.
      if (width !== undefined && measured !== width) return;
      // History positioning may have ended without resizing the stream.
      width = measured;
      const box = stream.getBoundingClientRect();
      bottom = stream.scrollHeight - stream.scrollTop - stream.clientHeight < 4;
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.bottom > box.top && r.top < box.bottom;
      };
      const el =
        fileLink && stream.contains(fileLink) && visible(fileLink)
          ? fileLink
          : Array.from(stream.querySelectorAll(".ah-feed > li")).find(visible);
      anchor = el
        ? { el, top: el.getBoundingClientRect().top - box.top }
        : null;
    };
    const captureFileLink = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest(".ah-file-link");
      if (!link || !stream?.contains(link)) return;
      // Capture the exact copy the reader activated, before React opens and
      // reflows the split. The opened mark arrives after the file read and
      // can identify several copies of the same path.
      fileLink = link;
      record();
    };
    const restore = () => {
      if (!stream) return;
      // An opening has no reading place yet, even if its rows have boxes.
      if (stream.hasAttribute("data-positioning-history")) {
        width = undefined;
        anchor = null;
        fileLink = null;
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
      const nextWidth = contentWidth(stream);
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
      stream?.removeEventListener("click", captureFileLink, true);
      sizes.disconnect();
      stream = next;
      fileLink = null;
      if (!stream) return;
      width = undefined;
      hidden = false;
      stream.addEventListener("scroll", record, { passive: true });
      stream.addEventListener("click", captureFileLink, true);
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
      stream?.removeEventListener("click", captureFileLink, true);
    };
  }, [column]);
}
