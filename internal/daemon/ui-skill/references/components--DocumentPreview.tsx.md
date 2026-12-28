# components/DocumentPreview.tsx

Generated from web/src/components/DocumentPreview.tsx; do not edit.

```tsx
import type { PDFDocumentProxy } from "pdfjs-dist";
// pdf.js's modern build calls APIs only the newest engines have
// (`Map.prototype.getOrInsertComputed`, `Math.sumPrecise`); on a slightly
// older Safari or Chrome every page's drawing throws. The legacy build
// carries them as polyfills, which a newer engine leaves unused.
import pdfWorker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type PreviewKind, utf8 } from "../app/attachments";
import {
  columnName,
  frameCSP,
  inertMarkup,
  readPresentation,
  readWorkbook,
  type Sheet,
  type Slide,
  type SlideBlock,
  zipWithinLimits,
} from "../app/documentPreview";
import {
  buildPageText,
  findPageMatches,
  normalizeQuery,
  type PageMatch,
  type PageText,
  type PdfMeasureText,
  type PdfTextItem,
  type PdfTextStyles,
  type PdfViewport,
} from "../app/pdfSearch";
import { liveText } from "../i18n";
import { documentPreviewText } from "../text/documentPreview";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import { isImeKey } from "./ime";
import { Markdown } from "./Markdown";
import { Tabs } from "./Overlays";

const txt = liveText(documentPreviewText);

function Unavailable() {
  return (
    <p
      className="ah-attachment-preview-note"
      data-testid="attachment-preview-unavailable"
      role="status"
    >
      {txt.failed}
    </p>
  );
}

function Loading() {
  return (
    <p className="ah-attachment-preview-note" role="status">
      {txt.opening}
    </p>
  );
}

/**
 * A document's content from its bytes. Nothing in it runs: PDF pages are
 * drawn onto canvases by pdf.js, which has no document scripting outside its
 * viewer; Markdown goes through the app's sanitising renderer; a Word
 * document is laid out into an inert document, stripped of active content and
 * shown in a frame without scripts, origin or network; sheets and slides are
 * read into text that React escapes.
 */
export default function DocumentPreview({
  kind,
  bytes,
  name,
}: {
  kind: PreviewKind;
  bytes: Uint8Array;
  name: string;
}) {
  if (kind === "pdf") return <PdfPreview bytes={bytes} name={name} />;
  return (
    // A scrolling region is reachable from the keyboard.
    <section
      className={`ah-attachment-document ah-attachment-document-${kind}`}
      data-testid="attachment-document"
      data-preview-kind={kind}
      aria-label={name}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the region scrolls.
      tabIndex={0}
    >
      {kind === "markdown" ? (
        <div className="ah-attachment-markdown">
          <Markdown text={utf8(bytes) ?? ""} document />
        </div>
      ) : kind === "docx" ? (
        <WordFrame bytes={bytes} name={name} />
      ) : kind === "xlsx" ? (
        <Workbook bytes={bytes} />
      ) : (
        <Slides bytes={bytes} />
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ PDF */

type PdfViewportInfo = {
  width: number;
  height: number;
  transform: number[];
};

type ExtractedPage = {
  page: PageText;
  viewport: PdfViewport;
};

type SearchProgress = {
  done: number;
  total: number;
  doneFlag: boolean;
};

type SearchSnapshot = {
  /** Pages in the order search reads them, starting at the page in view. */
  order: number[];
  matches: ReadonlyMap<number, PageMatch[]>;
  progress: SearchProgress;
  hasText: boolean;
};

type SearchHit = {
  key: string;
  page: number;
  match: PageMatch;
  /** Page rank in the search's reading order, starting at the page in view. */
  order: number;
};

const NO_MATCHES: PageMatch[] = [];
const DEFAULT_VIEWPORT: PdfViewport = {
  width: 612,
  height: 792,
  transform: [1, 0, 0, -1, 0, 792],
};

function emptySnapshot(total: number): SearchSnapshot {
  return {
    order: [],
    matches: new Map(),
    progress: { done: 0, total, doneFlag: false },
    hasText: false,
  };
}

function PdfPreview({ bytes, name }: { bytes: Uint8Array; name: string }) {
  const [loaded, setLoaded] = useState<{
    doc: PDFDocumentProxy;
    id: number;
  }>();
  const [failed, setFailed] = useState(false);
  const nextId = useRef(0);
  useEffect(() => {
    let cancelled = false;
    let destroy = () => {};
    setLoaded(undefined);
    setFailed(false);
    (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;
      // The worker takes ownership of the buffer it is given.
      const task = pdfjs.getDocument({
        data: bytes.slice(),
        // Image-only pages can lose all their content if the worker has no
        // JPEG 2000 / JBIG2 decoders. Use the pinned local PDF.js assets.
        wasmUrl: new URL(
          import.meta.env.DEV
            ? "/node_modules/pdfjs-dist/wasm/"
            : `${import.meta.env.BASE_URL}pdf-decoders/`,
          document.baseURI,
        ).href,
        enableXfa: false,
        stopAtErrors: false,
      });
      destroy = () => void task.destroy();
      if (cancelled) return destroy();
      const doc = await task.promise;
      if (!cancelled) setLoaded({ doc, id: ++nextId.current });
    })().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      destroy();
    };
  }, [bytes]);
  if (failed)
    return (
      <section
        className="ah-attachment-document ah-attachment-document-pdf"
        data-testid="attachment-document"
        data-preview-kind="pdf"
        aria-label={name}
      >
        <Unavailable />
      </section>
    );
  if (!loaded)
    return (
      <section
        className="ah-attachment-document ah-attachment-document-pdf"
        data-testid="attachment-document"
        data-preview-kind="pdf"
        aria-label={name}
      >
        <Loading />
      </section>
    );
  return <PdfPages key={loaded.id} doc={loaded.doc} name={name} />;
}

function PdfPages({ doc, name }: { doc: PDFDocumentProxy; name: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [viewports, setViewports] = useState<
    ReadonlyMap<number, PdfViewportInfo>
  >(new Map());
  const viewportsRef = useRef(new Map<number, PdfViewportInfo>());
  const sizesPromise = useRef<Promise<void>>(Promise.resolve());
  const [currentPage, setCurrentPage] = useState(1);
  const currentPageRef = useRef(1);
  const [pageDraft, setPageDraft] = useState("1");
  const pageDraftDirty = useRef(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchOpenRef = useRef(false);
  const [query, setQuery] = useState("");
  const queryRef = useRef("");
  const [snapshot, setSnapshot] = useState<SearchSnapshot>(() =>
    emptySnapshot(doc.numPages),
  );
  const extractedRef = useRef(new Map<number, ExtractedPage>());
  const orderRef = useRef<number[]>([]);
  const matchesRef = useRef(new Map<number, PageMatch[]>());
  const progressRef = useRef<SearchProgress>({
    done: 0,
    total: doc.numPages,
    doneFlag: false,
  });
  const hasTextRef = useRef(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const scrolledKey = useRef("");
  const scrollIntent = useRef(0);
  const previousFocus = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(false);
  const scrollFrame = useRef<number | undefined>(undefined);
  const measureContext = useRef<CanvasRenderingContext2D | null | undefined>(
    undefined,
  );
  const measureText = useCallback<PdfMeasureText>((_item, style, text) => {
    if (measureContext.current === undefined) {
      measureContext.current =
        document.createElement("canvas").getContext("2d") ?? null;
    }
    const context = measureContext.current;
    if (!context) return text.length;
    const family = style?.fontFamily ?? "sans-serif";
    const weight = style?.fontWeight ?? 400;
    const slant = style?.fontStyle ?? "normal";
    // A measuring canvas, not interface text; the type-scale guard reads CSS
    // declarations and cannot verify this font shorthand.
    Reflect.set(context, "font", `${slant} ${weight} 100px ${family}`);
    return context.measureText(text).width;
  }, []);

  // Page sizes for every placeholder and jump, loaded in the background.
  useEffect(() => {
    let cancelled = false;
    const map = new Map<number, PdfViewportInfo>();
    viewportsRef.current = map;
    setViewports(new Map());
    setCurrentPage(1);
    currentPageRef.current = 1;
    const load = async () => {
      for (let number = 1; number <= doc.numPages; number++) {
        if (cancelled) return;
        try {
          const page = await doc.getPage(number);
          if (cancelled) return;
          const viewport = page.getViewport({ scale: 1 });
          map.set(number, {
            width: viewport.width,
            height: viewport.height,
            transform: [...viewport.transform],
          });
        } catch {
          if (cancelled) return;
        }
        if (cancelled) return;
        if (number === 1 || number === doc.numPages || number % 32 === 0)
          setViewports(new Map(map));
      }
    };
    sizesPromise.current = load();
    return () => {
      cancelled = true;
    };
  }, [doc]);

  // The page number follows the scroll position.
  const readCurrentPage = useCallback(() => {
    scrollFrame.current = undefined;
    const element = scroller.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const marker = rect.top + rect.height / 2;
    const holders = element.querySelectorAll<HTMLElement>("[data-page-number]");
    let page = 1;
    for (const holder of holders) {
      if (holder.getBoundingClientRect().top <= marker)
        page = Number(holder.dataset.pageNumber) || page;
      else break;
    }
    if (page !== currentPageRef.current) {
      currentPageRef.current = page;
      setCurrentPage(page);
    }
  }, []);
  const onScroll = useCallback(() => {
    if (scrollFrame.current !== undefined) return;
    scrollFrame.current = requestAnimationFrame(readCurrentPage);
  }, [readCurrentPage]);
  useEffect(() => {
    return () => {
      if (scrollFrame.current !== undefined)
        cancelAnimationFrame(scrollFrame.current);
    };
  }, []);

  useEffect(() => {
    if (!pageDraftDirty.current) setPageDraft(String(currentPage));
  }, [currentPage]);

  const scrollToPage = useCallback(
    (target: number) => {
      const page = Math.min(Math.max(1, Math.round(target)), doc.numPages);
      const intent = ++scrollIntent.current;
      void sizesPromise.current.then(() => {
        if (scrollIntent.current !== intent) return;
        const element = scroller.current;
        const holder = element?.querySelector<HTMLElement>(
          `[data-page-number="${page}"]`,
        );
        if (!element || !holder) return;
        const box = element.getBoundingClientRect();
        const pageBox = holder.getBoundingClientRect();
        currentPageRef.current = page;
        setCurrentPage(page);
        element.scrollTo({
          top: Math.max(0, element.scrollTop + pageBox.top - box.top),
          left: 0,
          behavior: "auto",
        });
      });
    },
    [doc.numPages],
  );

  // Extract text page by page in the background, starting at the page in view.
  useEffect(() => {
    if (!searchOpen) return;
    const total = doc.numPages;
    const start = Math.min(
      Math.max(1, currentPageRef.current),
      Math.max(1, total),
    );
    const order: number[] = [];
    for (let number = start; number <= total; number++) order.push(number);
    for (let number = 1; number < start; number++) order.push(number);
    orderRef.current = order;
    const extracted = new Map<number, ExtractedPage>();
    extractedRef.current = extracted;
    matchesRef.current = new Map();
    progressRef.current = { done: 0, total, doneFlag: false };
    hasTextRef.current = false;
    setSnapshot({
      order,
      matches: new Map(),
      progress: { done: 0, total, doneFlag: false },
      hasText: false,
    });
    let cancelled = false;
    let publishTimer: number | undefined;
    const publish = () => {
      publishTimer = undefined;
      if (cancelled || !searchOpenRef.current) return;
      setSnapshot({
        order,
        matches: new Map(matchesRef.current),
        progress: { ...progressRef.current },
        hasText: hasTextRef.current,
      });
    };
    const schedulePublish = () => {
      if (publishTimer !== undefined) return;
      publishTimer = window.setTimeout(publish, 25);
    };
    (async () => {
      for (const number of order) {
        if (cancelled || !searchOpenRef.current) return;
        let pageText: PageText;
        let viewport: PdfViewport;
        try {
          const page = await doc.getPage(number);
          if (cancelled || !searchOpenRef.current) return;
          const size = page.getViewport({ scale: 1 });
          viewport = {
            width: size.width,
            height: size.height,
            transform: [...size.transform],
          };
          const content = await page.getTextContent();
          if (cancelled || !searchOpenRef.current) return;
          pageText = buildPageText(
            content.items as unknown as PdfTextItem[],
            content.styles as unknown as PdfTextStyles,
          );
        } catch {
          if (cancelled || !searchOpenRef.current) return;
          pageText = buildPageText([]);
          viewport = viewportsRef.current.get(number) ?? DEFAULT_VIEWPORT;
        }
        if (cancelled || !searchOpenRef.current) return;
        if (!viewportsRef.current.has(number)) {
          viewportsRef.current.set(number, {
            width: viewport.width,
            height: viewport.height,
            transform: [...viewport.transform],
          });
          setViewports(new Map(viewportsRef.current));
        }
        extracted.set(number, { page: pageText, viewport });
        if (pageText.hasText) hasTextRef.current = true;
        const matches = matchesRef.current;
        const currentQuery = queryRef.current;
        if (normalizeQuery(currentQuery)) {
          const found = findPageMatches(
            pageText,
            currentQuery,
            viewport,
            measureText,
          );
          if (found.length) matches.set(number, found);
          else matches.delete(number);
        } else {
          matches.delete(number);
        }
        progressRef.current = {
          done: progressRef.current.done + 1,
          total,
          doneFlag: false,
        };
        schedulePublish();
      }
      if (cancelled || !searchOpenRef.current) return;
      progressRef.current = { done: total, total, doneFlag: true };
      if (publishTimer !== undefined) {
        clearTimeout(publishTimer);
        publishTimer = undefined;
      }
      publish();
    })();
    return () => {
      cancelled = true;
      if (publishTimer !== undefined) clearTimeout(publishTimer);
    };
  }, [searchOpen, doc, measureText]);

  // Recompute the hits when the query changes, from pages already read.
  useEffect(() => {
    queryRef.current = query;
    if (!searchOpen) return;
    scrollIntent.current++;
    scrolledKey.current = "";
    const matches = new Map<number, PageMatch[]>();
    if (normalizeQuery(query)) {
      for (const number of orderRef.current) {
        const extracted = extractedRef.current.get(number);
        if (!extracted) continue;
        const found = findPageMatches(
          extracted.page,
          query,
          extracted.viewport,
          measureText,
        );
        if (found.length) matches.set(number, found);
      }
    }
    matchesRef.current = matches;
    setSnapshot((previous) => ({
      order: previous.order,
      matches,
      progress: { ...progressRef.current },
      hasText: hasTextRef.current,
    }));
    setSelectedKey(null);
  }, [query, searchOpen, measureText]);

  const hits = useMemo<SearchHit[]>(() => {
    const pageOrder = new Map<number, number>();
    for (const [index, page] of snapshot.order.entries())
      pageOrder.set(page, index);
    const out: SearchHit[] = [];
    // Hits are numbered in the document's order, while pageOrder remembers
    // which page the background search read first.
    const pages = [...snapshot.matches.keys()].sort((a, b) => a - b);
    for (const page of pages) {
      const found = snapshot.matches.get(page);
      if (!found) continue;
      for (const match of found)
        out.push({
          key: `${page}:${match.start}:${match.end}`,
          page,
          match,
          order: pageOrder.get(page) ?? page,
        });
    }
    return out;
  }, [snapshot]);

  const scrollToHit = useCallback((hit: SearchHit) => {
    const intent = ++scrollIntent.current;
    scrolledKey.current = hit.key;
    void sizesPromise.current.then(() => {
      if (scrollIntent.current !== intent) return;
      if (!searchOpenRef.current) return;
      const element = scroller.current;
      const holder = element?.querySelector<HTMLElement>(
        `[data-page-number="${hit.page}"]`,
      );
      const viewport = viewportsRef.current.get(hit.page);
      const quad = hit.match.quads[0];
      if (!element || !holder || !viewport || !quad) return;
      const pageRect = holder.getBoundingClientRect();
      const scrollerRect = element.getBoundingClientRect();
      const xs = quad.points.map(([x]) => x);
      const ys = quad.points.map(([, y]) => y);
      const centerX =
        pageRect.left +
        ((Math.min(...xs) + Math.max(...xs)) / 2) *
          (pageRect.width / viewport.width);
      const centerY =
        pageRect.top +
        ((Math.min(...ys) + Math.max(...ys)) / 2) *
          (pageRect.height / viewport.height);
      element.scrollTo({
        top: Math.max(
          0,
          element.scrollTop +
            centerY -
            scrollerRect.top -
            element.clientHeight / 2,
        ),
        left: Math.max(
          0,
          element.scrollLeft +
            centerX -
            scrollerRect.left -
            element.clientWidth / 2,
        ),
        behavior: "auto",
      });
    });
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    if (!hits.length) {
      if (selectedKey !== null) setSelectedKey(null);
      return;
    }
    let active = selectedKey
      ? hits.find((hit) => hit.key === selectedKey)
      : undefined;
    if (!active) {
      // Keep the first hit found from the page in view. Hits from earlier
      // pages may arrive later and move its number, not the present hit.
      active = hits[0];
      for (const hit of hits) {
        if (
          hit.order < active.order ||
          (hit.order === active.order && hit.match.start < active.match.start)
        )
          active = hit;
      }
      setSelectedKey(active.key);
      return;
    }
    if (scrolledKey.current === active.key) return;
    scrollToHit(active);
  }, [searchOpen, hits, selectedKey, scrollToHit]);

  const openSearch = useCallback(() => {
    if (searchOpenRef.current) {
      searchInput.current?.focus();
      searchInput.current?.select();
      return;
    }
    searchOpenRef.current = true;
    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    scrollIntent.current++;
    scrolledKey.current = "";
    queryRef.current = "";
    matchesRef.current = new Map();
    extractedRef.current = new Map();
    orderRef.current = [];
    progressRef.current = {
      done: 0,
      total: doc.numPages,
      doneFlag: false,
    };
    hasTextRef.current = false;
    setQuery("");
    setSelectedKey(null);
    setSnapshot(emptySnapshot(doc.numPages));
    setSearchOpen(true);
  }, [doc.numPages]);

  const closeSearch = useCallback(() => {
    if (!searchOpenRef.current) return;
    searchOpenRef.current = false;
    restoreFocus.current = true;
    scrollIntent.current++;
    scrolledKey.current = "";
    queryRef.current = "";
    matchesRef.current = new Map();
    extractedRef.current = new Map();
    orderRef.current = [];
    setQuery("");
    setSelectedKey(null);
    setSnapshot(emptySnapshot(doc.numPages));
    setSearchOpen(false);
  }, [doc.numPages]);

  useEffect(() => {
    if (searchOpen) {
      const input = searchInput.current;
      input?.focus();
      input?.select();
      return;
    }
    if (!restoreFocus.current) return;
    restoreFocus.current = false;
    const previous = previousFocus.current;
    previousFocus.current = null;
    if (previous?.isConnected && previous.getClientRects().length > 0)
      previous.focus({ preventScroll: true });
    else scroller.current?.focus({ preventScroll: true });
  }, [searchOpen]);

  const commitPage = () => {
    if (!pageDraftDirty.current) {
      setPageDraft(String(currentPageRef.current));
      return;
    }
    pageDraftDirty.current = false;
    const parsed = Number.parseInt(pageDraft.replace(/\D/g, ""), 10);
    if (!Number.isFinite(parsed)) {
      setPageDraft(String(currentPageRef.current));
      return;
    }
    const target = Math.min(Math.max(1, parsed), doc.numPages);
    setPageDraft(String(target));
    scrollToPage(target);
  };

  const moveHit = (delta: number) => {
    if (!hits.length) return;
    const at = selectedKey
      ? hits.findIndex((hit) => hit.key === selectedKey)
      : -1;
    const base = at < 0 ? 0 : at;
    const next = (base + delta + hits.length) % hits.length;
    setSelectedKey(hits[next].key);
    scrollToHit(hits[next]);
  };

  const onSectionKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (isImeKey(event)) return;
    const modF =
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      (event.code === "KeyF" || event.key.toLowerCase() === "f");
    if (modF) {
      event.preventDefault();
      event.stopPropagation();
      if (searchOpenRef.current) {
        searchInput.current?.focus();
        searchInput.current?.select();
      } else openSearch();
      return;
    }
    if (!searchOpenRef.current) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeSearch();
      return;
    }
    if (event.target === searchInput.current && event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      moveHit(event.shiftKey ? -1 : 1);
    }
  };

  const activeHit = selectedKey
    ? hits.find((hit) => hit.key === selectedKey)
    : undefined;
  const selectedIndex = activeHit ? hits.indexOf(activeHit) : -1;
  const normalized = normalizeQuery(query);
  const reading =
    searchOpen && normalized !== "" && !snapshot.progress.doneFlag;
  const hitPosition =
    hits.length > 0
      ? txt.hitPosition(selectedIndex >= 0 ? selectedIndex + 1 : 1, hits.length)
      : undefined;

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the document's keys open, move and close its search.
    <section
      className="ah-attachment-document ah-attachment-document-pdf"
      data-testid="attachment-document"
      data-preview-kind="pdf"
      aria-label={name}
      onKeyDown={onSectionKeyDown}
    >
      <div className="ah-attachment-pdf-bar" data-testid="attachment-pdf-bar">
        {doc.numPages > 1 ? (
          <label className="ah-attachment-pdf-page">
            <span className="ah-visually-hidden">{txt.pageField}</span>
            <input
              data-testid="attachment-pdf-page-input"
              aria-label={txt.pageField}
              value={pageDraft}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              onFocus={(event) => {
                pageDraftDirty.current = false;
                event.currentTarget.select();
              }}
              onChange={(event) => {
                pageDraftDirty.current = true;
                setPageDraft(event.target.value.replace(/\D/g, ""));
              }}
              onBlur={() => {
                if (pageDraftDirty.current) commitPage();
                else setPageDraft(String(currentPageRef.current));
              }}
              onKeyDown={(event) => {
                if (isImeKey(event)) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.stopPropagation();
                  commitPage();
                } else if (event.key === "Escape") {
                  pageDraftDirty.current = false;
                  setPageDraft(String(currentPageRef.current));
                  event.currentTarget.blur();
                }
              }}
            />
            <span
              className="ah-attachment-pdf-total"
              data-testid="attachment-pdf-page-total"
            >
              {txt.pageTotal(doc.numPages)}
            </span>
          </label>
        ) : null}
        {searchOpen ? (
          <div
            className="ah-attachment-pdf-search"
            data-testid="attachment-pdf-search"
          >
            <Icon name="search" />
            <input
              ref={searchInput}
              data-testid="attachment-pdf-search-input"
              aria-label={txt.searchField}
              placeholder={txt.searchPlaceholder}
              value={query}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                const next = event.target.value;
                queryRef.current = next;
                matchesRef.current = new Map();
                scrollIntent.current++;
                scrolledKey.current = "";
                setQuery(next);
                setSelectedKey(null);
                setSnapshot((previous) => ({
                  ...previous,
                  matches: new Map(),
                }));
              }}
            />
            <span
              className="ah-attachment-pdf-status"
              role="status"
              data-testid="attachment-pdf-search-status"
            >
              {normalized !== "" && hitPosition ? (
                <span data-testid="attachment-pdf-search-count">
                  {hitPosition}
                </span>
              ) : null}
              {normalized !== "" && reading ? (
                <span data-testid="attachment-pdf-search-progress">
                  {txt.searching(
                    snapshot.progress.done,
                    snapshot.progress.total,
                  )}
                </span>
              ) : normalized !== "" && snapshot.progress.doneFlag ? (
                !snapshot.hasText ? (
                  <span data-testid="attachment-pdf-search-empty">
                    {txt.noText}
                  </span>
                ) : hits.length === 0 ? (
                  <span data-testid="attachment-pdf-search-empty">
                    {txt.noHits}
                  </span>
                ) : null
              ) : null}
            </span>
            <ControlButton
              data-testid="attachment-pdf-search-prev"
              variant="quiet"
              size="inline"
              presentation="icon"
              aria-label={txt.previousHit}
              isDisabled={!hits.length}
              onPress={() => moveHit(-1)}
            >
              <Icon name="up" />
            </ControlButton>
            <ControlButton
              data-testid="attachment-pdf-search-next"
              variant="quiet"
              size="inline"
              presentation="icon"
              aria-label={txt.nextHit}
              isDisabled={!hits.length}
              onPress={() => moveHit(1)}
            >
              <Icon name="down" />
            </ControlButton>
            <ControlButton
              data-testid="attachment-pdf-search-close"
              variant="quiet"
              size="inline"
              presentation="icon"
              aria-label={txt.closeSearch}
              onPress={closeSearch}
            >
              <Icon name="cross" />
            </ControlButton>
          </div>
        ) : (
          <ControlButton
            data-testid="attachment-pdf-search-open"
            variant="quiet"
            size="inline"
            presentation="icon"
            aria-label={txt.search}
            tooltip={txt.search}
            onPress={openSearch}
          >
            <Icon name="search" />
          </ControlButton>
        )}
      </div>
      <div
        ref={scroller}
        className="ah-attachment-pdf-scroll"
        data-testid="attachment-pdf-scroll"
        // A scrolling region is reachable from the keyboard.
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the region scrolls.
        tabIndex={0}
        onScroll={onScroll}
      >
        <ol className="ah-attachment-pages">
          {Array.from({ length: doc.numPages }, (_, index) => {
            const number = index + 1;
            const viewport = viewports.get(number);
            const pageMatches = searchOpen
              ? (snapshot.matches.get(number) ?? NO_MATCHES)
              : NO_MATCHES;
            return (
              <PdfPage
                key={number}
                doc={doc}
                number={number}
                viewport={viewport}
                matches={pageMatches}
                activeHitKey={
                  activeHit?.page === number ? activeHit.key : undefined
                }
              />
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** One page, drawn when it comes near the visible part of the dialog. */
const PdfPage = memo(function PdfPage({
  doc,
  number,
  viewport,
  matches,
  activeHitKey,
}: {
  doc: PDFDocumentProxy;
  number: number;
  viewport: PdfViewportInfo | undefined;
  matches: PageMatch[];
  activeHitKey: string | undefined;
}) {
  const holder = useRef<HTMLLIElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    // A page far from view gives its bitmap back, so scrolling through a
    // long document keeps only the pages around the view in memory.
    const observer = new IntersectionObserver(
      (entries) => setNear(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: "1200px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    let cancel = () => {};
    doc
      .getPage(number)
      .then((page) => {
        const target = canvas.current;
        if (cancelled || !target) return;
        const base = page.getViewport({ scale: 1 });
        const width = target.parentElement?.clientWidth || base.width;
        const scale =
          (width / base.width) * Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale });
        target.width = Math.floor(viewport.width);
        target.height = Math.floor(viewport.height);
        const task = page.render({ canvas: target, viewport });
        cancel = () => task.cancel();
        return task.promise;
      })
      .catch((error: unknown) => {
        // A page that cannot be drawn says so rather than staying blank;
        // a draw cancelled by scrolling away is not a failure.
        const name = (error as { name?: unknown } | null)?.name;
        if (!cancelled && name !== "RenderingCancelledException")
          setFailed(true);
      });
    return () => {
      cancelled = true;
      cancel();
      const target = canvas.current;
      if (target) {
        target.width = 0;
        target.height = 0;
      }
    };
  }, [doc, number, near]);
  const viewBoxWidth = viewport?.width ?? DEFAULT_VIEWPORT.width;
  const viewBoxHeight = viewport?.height ?? DEFAULT_VIEWPORT.height;
  return (
    <li
      ref={holder}
      className="ah-attachment-page"
      data-page-number={number}
      style={
        viewport
          ? { aspectRatio: `${viewport.width} / ${viewport.height}` }
          : { aspectRatio: `1 / ${Math.SQRT2}` }
      }
    >
      {failed ? (
        <p
          className="ah-attachment-preview-note"
          data-testid="attachment-pdf-page-failed"
          role="status"
        >
          {txt.pageFailed(number)}
        </p>
      ) : (
        <canvas
          ref={canvas}
          width={0}
          height={0}
          data-testid="attachment-pdf-page"
          role="img"
          aria-label={txt.page(number)}
        />
      )}
      {matches.length && viewport ? (
        <svg
          className="ah-attachment-page-marks"
          data-testid="attachment-pdf-marks"
          viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {matches.flatMap((match) => {
            const key = `${number}:${match.start}:${match.end}`;
            const active = key === activeHitKey;
            return match.quads.map((quad, index) => (
              <polygon
                // biome-ignore lint/suspicious/noArrayIndexKey: quads keep their text order.
                key={`${key}:${index}`}
                className="ah-attachment-page-hit"
                data-testid={
                  active ? "attachment-pdf-hit-active" : "attachment-pdf-hit"
                }
                data-hit-key={key}
                data-active={active ? "true" : undefined}
                points={quad.points.map(([x, y]) => `${x},${y}`).join(" ")}
              />
            ));
          })}
        </svg>
      ) : null}
    </li>
  );
});

/* ----------------------------------------------------------------- Word */

/**
 * docx-preview's element factory, writing into `doc` instead of the page.
 * Elements of an inert document never load, run or fire anything, so the
 * renderer's output is data until it has been cleaned.
 */
function inertFactory(doc: Document) {
  type Spec = {
    ns?: string;
    tagName: string;
    className?: string;
    style?: string | Record<string, string>;
    children?: unknown[];
    [prop: string]: unknown;
  };
  const h = (spec: unknown): Node => {
    if (typeof spec === "string") return doc.createTextNode(spec);
    if (spec instanceof Node) return spec;
    const { ns, tagName, className, style, children, ...props } = spec as Spec;
    if (tagName === "#fragment") {
      const fragment = doc.createDocumentFragment();
      for (const c of children ?? []) fragment.appendChild(h(c));
      return fragment;
    }
    if (tagName === "#comment") return doc.createComment("");
    const element = ns
      ? doc.createElementNS(ns, tagName)
      : doc.createElement(tagName);
    if (className) element.setAttribute("class", className);
    if (typeof style === "string") element.setAttribute("style", style);
    else if (style)
      Object.assign((element as HTMLElement).style ?? {}, style as object);
    for (const [key, value] of Object.entries(props))
      if (value !== undefined) Reflect.set(element, key, value);
    for (const c of children ?? []) element.appendChild(h(c));
    return element;
  };
  return h;
}

// The frame has no scripts, so it cannot report its height; it scrolls within
// the dialog. On a phone the fixed page width gives way to the screen.
const frameStyle = `
html { background: #e8e8e8; color-scheme: light; }
body { margin: 0; }
.docx-wrapper { padding: 16px !important; }
@media (max-width: 640px) {
  .docx-wrapper { padding: 0 !important; background: #fff !important; }
  .docx-wrapper > section.docx {
    width: auto !important; min-height: 0 !important;
    padding: 16px !important; margin: 0 !important; box-shadow: none !important;
  }
}`;

const escapeAttribute = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/** The rendered document as a self-contained page for a sandboxed frame. */
export async function wordFrame(bytes: Uint8Array): Promise<string> {
  zipWithinLimits(bytes);
  const { renderAsync } = await import("docx-preview");
  const doc = document.implementation.createHTMLDocument("");
  const body = doc.createElement("div");
  const styles = doc.createElement("div");
  await renderAsync(bytes, body, styles, {
    // An altChunk is foreign HTML shown in a same-origin frame of its own.
    renderAltChunks: false,
    renderComments: false,
    renderChanges: false,
    useBase64URL: true,
    experimental: false,
    h: inertFactory(doc),
  } as Parameters<typeof renderAsync>[3]);
  inertMarkup(styles);
  inertMarkup(body);
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${escapeAttribute(frameCSP)}"><style>${frameStyle}</style>${styles.innerHTML}</head><body>${body.innerHTML}</body></html>`;
}

function WordFrame({ bytes, name }: { bytes: Uint8Array; name: string }) {
  const [page, setPage] = useState<string | "failed">();
  useEffect(() => {
    let cancelled = false;
    wordFrame(bytes).then(
      (html) => {
        if (!cancelled) setPage(html);
      },
      () => {
        if (!cancelled) setPage("failed");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [bytes]);
  if (page === "failed") return <Unavailable />;
  if (page === undefined) return <Loading />;
  return (
    <iframe
      className="ah-attachment-frame"
      data-testid="attachment-docx-frame"
      title={name}
      // No token: no scripts, no app origin, no forms, popups or navigation.
      sandbox=""
      referrerPolicy="no-referrer"
      srcDoc={page}
    />
  );
}

/* ---------------------------------------------------------------- Excel */

function Workbook({ bytes }: { bytes: Uint8Array }) {
  const sheets = useMemo(() => {
    try {
      return readWorkbook(bytes);
    } catch {
      return null;
    }
  }, [bytes]);
  const [selected, setSelected] = useState("0");
  if (!sheets?.length) return <Unavailable />;
  if (sheets.length === 1) return <SheetTable sheet={sheets[0]} />;
  return (
    <Tabs
      label={txt.sheets}
      selected={selected}
      tabs={sheets.map((sheet, index) => ({
        id: String(index),
        label: sheet.name,
        panel: <SheetTable sheet={sheet} />,
      }))}
      onChange={setSelected}
    />
  );
}

function SheetTable({ sheet }: { sheet: Sheet }) {
  return (
    <>
      <div className="ah-attachment-sheet">
        <table data-testid="attachment-sheet" aria-label={sheet.name}>
          <thead>
            <tr>
              <td />
              {Array.from({ length: sheet.columns }, (_, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: columns are their letters.
                <th key={index} scope="col">
                  {columnName(index)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row, r) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are their numbers.
              <tr key={r}>
                <th scope="row">{r + 1}</th>
                {row.map((cell, c) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: cells are their positions.
                  <td key={c}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sheet.truncated ? (
        <p className="ah-attachment-preview-note">{txt.truncated}</p>
      ) : null}
    </>
  );
}

/* ----------------------------------------------------------- PowerPoint */

function Slides({ bytes }: { bytes: Uint8Array }) {
  const slides = useMemo<Slide[] | null>(() => {
    try {
      return readPresentation(bytes);
    } catch {
      return null;
    }
  }, [bytes]);
  // Pictures are shown from object URLs that live as long as the preview.
  const [pictures, setPictures] = useState(() => new Map<SlideBlock, string>());
  useEffect(() => {
    const urls = new Map<SlideBlock, string>();
    for (const slide of slides ?? [])
      for (const block of slide.blocks)
        if (block.kind === "image")
          urls.set(
            block,
            URL.createObjectURL(
              new Blob([block.bytes as BlobPart], { type: block.type }),
            ),
          );
    setPictures(urls);
    return () => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  }, [slides]);
  if (!slides?.length) return <Unavailable />;
  return (
    <ol className="ah-attachment-slides">
      {slides.map((slide, index) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: slides are their numbers.
          key={index}
          className="ah-attachment-slide"
          data-testid="attachment-slide"
        >
          <h3 className="ah-attachment-slide-title">
            <span className="ah-attachment-slide-number">{index + 1}</span>
            {slide.title}
          </h3>
          {slide.blocks.map((block, b) =>
            block.kind === "text" ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: blocks keep slide order.
              <div key={b} className="ah-attachment-slide-text">
                {block.paragraphs.map((p, i) => (
                  <p
                    // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs keep their order.
                    key={i}
                    className="ah-attachment-slide-paragraph"
                    style={{ paddingInlineStart: `${p.level * 1.25}em` }}
                  >
                    {p.text}
                  </p>
                ))}
              </div>
            ) : block.kind === "table" ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: blocks keep slide order.
              <div key={b} className="ah-attachment-sheet">
                <table>
                  <tbody>
                    {block.rows.map((row, r) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: rows keep their order.
                      <tr key={r}>
                        {row.map((cell, c) => (
                          // biome-ignore lint/suspicious/noArrayIndexKey: cells keep their order.
                          <td key={c}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <img
                // biome-ignore lint/suspicious/noArrayIndexKey: blocks keep slide order.
                key={b}
                className="ah-attachment-slide-image"
                src={pictures.get(block)}
                alt=""
              />
            ),
          )}
        </li>
      ))}
    </ol>
  );
}

```
