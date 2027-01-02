import {
  createContext,
  isValidElement,
  memo,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import ReactMarkdown, {
  type Components,
  type ExtraProps,
  type Options,
} from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { attachmentURL } from "../app/attachments";
import { liveText, useLanguage } from "../i18n";
import { imageViewerText } from "../text/imageViewer";
import { markdownRendererText } from "../text/markdownRenderer";
import { AttachmentPreview } from "./AttachmentPreview";
import { ControlButton, ExternalLink, IconButton } from "./ControlElements";
import { CopyMessageBox, splitCopyMessage } from "./CopyMessageBox";
import {
  decodeDestination,
  FileDocumentContext,
  FileLinkContext,
  FileLinkHome,
  type FileLinks,
  type FileRef,
  parseLinkRef,
  resolveDocumentRef,
  webAddress,
} from "./fileRefs";
import { splitFrontmatter } from "./frontmatter";
import { Icon } from "./Icon";
import { YamlPreview } from "./YamlPreview";
import "./MarkdownBlockPreview.css";
import { MermaidDiagram } from "./MermaidDiagram";
import { OutputBox } from "./OutputBox";
import rehypeStableText from "./rehypeStableText";
import remarkBreaks from "./remarkBreaks";
import remarkFileRefs from "./remarkFileRefs";

const txt = liveText(markdownRendererText);
const imageTxt = liveText(imageViewerText);
const InsideLink = createContext(false);

// Do not broaden this with the sanitizer's default schema: host content is untrusted.
const schema = {
  tagNames: [
    "img",
    "p",
    "br",
    "strong",
    "em",
    "del",
    "blockquote",
    "hr",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "a",
    "pre",
    "code",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "input",
    "sup",
  ],
  attributes: {
    img: ["src", "alt"],
    a: ["href", "title"],
    code: [["className", /^language-[a-zA-Z0-9_+-]+$/]],
    ol: ["start"],
    th: ["align"],
    td: ["align"],
    input: ["type", "checked", "disabled"],
  },
  protocols: { href: ["http", "https", "mailto"] },
};

function safeUrl(url: string): string {
  // Refuse control characters and protocol-relative URLs even if a parser normalizes them.
  if (
    Array.from(url).some(
      (char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127,
    ) ||
    url.includes("\\") ||
    url.startsWith("//")
  )
    return "";
  if (/^(https?:|mailto:)/i.test(url)) return url;
  if (/^(\/[^/]|\/$|#|\.\/|\.\.\/|~\/)/.test(url)) return url;
  return "";
}

// The parser gives each fence its own source range; counting fence-like lines
// across the whole answer misclassifies backticks inside code and open streams.
function fenceComplete(source: string, start?: number, end?: number): boolean {
  if (start === undefined || end === undefined) return false;
  const block = source.slice(start, end);
  const opening = /^ {0,3}(`{3,}|~{3,})[^\n]*\n/.exec(block);
  if (!opening) return false;
  const mark = opening[1][0];
  const width = opening[1].length;
  const last = block.trimEnd().split("\n").at(-1) ?? "";
  const closing = /^ {0,3}(`+|~+)\s*$/.exec(last);
  return !!closing && closing[1][0] === mark && closing[1].length >= width;
}

function MarkdownCode({
  text,
  language,
  complete,
}: {
  text: string;
  language?: string;
  complete: boolean;
}) {
  const [preview, setPreview] = useState(false);
  const eligible = language === "markdown" || language === "md";
  const rendered = eligible && preview;
  return (
    <figure className="ah-markdown-code">
      <OutputBox
        text={text}
        language={
          language === "bash" || language === "sh"
            ? "shell"
            : language === "py"
              ? "python"
              : language
        }
        copyLabel={txt.copyCode}
        complete={complete}
        detect={!language}
        actions={
          eligible ? (
            <IconButton
              size="inline"
              variant="quiet"
              data-testid="markdown-preview-toggle"
              aria-label={rendered ? txt.showSource : txt.showPreview}
              aria-pressed={rendered}
              onPress={() => setPreview(!preview)}
            >
              <Icon name="eye" />
            </IconButton>
          ) : undefined
        }
        rendered={rendered ? <MarkdownBlockPreview text={text} /> : undefined}
      />
    </figure>
  );
}

function MarkdownBlockPreview({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.replace(/\n$/, "").split("\n").length > 10;
  return (
    <div
      className="ah-markdown-block-preview"
      data-testid="markdown-block-preview"
    >
      <div
        className="ah-markdown-block-document"
        data-collapsed={(long && !expanded) || undefined}
      >
        <MarkdownRenderer text={text} document />
      </div>
      {long ? (
        <ControlButton
          size="inline"
          variant="quiet"
          data-testid="markdown-preview-expand"
          aria-expanded={expanded}
          onPress={() => setExpanded(!expanded)}
        >
          {expanded ? txt.showLess : txt.showAll}
        </ControlButton>
      ) : null}
    </div>
  );
}

// Inline code that names a workspace file opens it in the editor beside the
// conversation, where one is offered; elsewhere it stays code.
function InlineCode({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  const links = useContext(FileLinkContext);
  const doc = useContext(FileDocumentContext);
  const insideLink = useContext(InsideLink);
  const text = typeof children === "string" ? children : "";
  const web = !insideLink && !className ? webAddress(text) : null;
  if (web)
    return (
      <code>
        <ExternalLink href={web} target="_blank" rel="noopener noreferrer">
          {children}
        </ExternalLink>
      </code>
    );
  const ref =
    links && !className && text ? parseLinkRef(text, links.home) : null;
  // Workspace documents name files from the workspace root in backticks,
  // unlike Markdown link destinations, which resolve beside the document.
  const workspaceDoc =
    !!doc && !doc.path.startsWith("/") && !doc.path.startsWith("~/");
  const resolved =
    ref && doc && !ref.home && !workspaceDoc
      ? resolveDocumentRef(text, doc.path)
      : ref;
  if (!links || !resolved || (links.editor === false && !resolved.home))
    return <code className={className}>{children}</code>;
  return <InlineFileLink links={links} fileRef={resolved} text={text} />;
}

function InlineFileLink({
  links,
  fileRef: ref,
  text,
}: {
  links: FileLinks;
  fileRef: FileRef;
  text: string;
}) {
  const where = ref.line
    ? ref.end
      ? txt.lines(ref.line, ref.end)
      : txt.line(ref.line)
    : "";
  return (
    <code className="ah-file-link-code">
      <a
        className={`ah-file-link${links.opened === text ? " ah-file-link-opened" : ""}`}
        href={`#${encodeURIComponent(text)}`}
        title={txt.openInEditor(`${ref.path}${where}`)}
        onClick={(event) => {
          event.preventDefault();
          links.open(ref, text);
        }}
      >
        {text}
      </a>
    </code>
  );
}

function MarkdownLink({
  href,
  children,
  title,
}: {
  href?: string;
  children?: ReactNode;
  title?: string;
}) {
  const links = useContext(FileLinkContext);
  const doc = useContext(FileDocumentContext);
  // The destination arrives percent-encoded; the file's name is what it says.
  const name = href ? decodeDestination(href) : "";
  const ref = name
    ? doc
      ? resolveDocumentRef(name, doc.path)
      : parseLinkRef(name, links?.home, true)
    : null;
  const label = (
    <FileLinkContext.Provider value={null}>
      <InsideLink.Provider value={true}>{children}</InsideLink.Provider>
    </FileLinkContext.Provider>
  );
  if (ref) {
    // Never navigate a workspace file URL on the app origin, even when the
    // editor is unavailable (e.g. on a phone).
    if (!links || (links.editor === false && !ref.home)) return label;
    return (
      <a
        href={`#${encodeURIComponent(name)}`}
        className={`ah-file-link${links.opened === name ? " ah-file-link-opened" : ""}`}
        title={txt.openInEditor(name)}
        onClick={(event) => {
          event.preventDefault();
          links.open(ref, name);
        }}
      >
        {label}
      </a>
    );
  }
  if (!href) return label;
  if (href.startsWith("#"))
    return (
      <ExternalLink href={href} title={title}>
        {label}
      </ExternalLink>
    );
  const attachment = attachmentURL.test(href);
  // An unrecognized local destination is not a URL on the application origin.
  // Only actual web/mail destinations and host-issued attachments may leave it.
  if (!attachment && !/^(?:https?:\/\/|mailto:)/i.test(href)) return label;
  return (
    <ExternalLink
      href={href}
      title={title}
      download={
        attachment && typeof children === "string" ? children : undefined
      }
      target="_blank"
      rel="noopener noreferrer"
    >
      {label}
    </ExternalLink>
  );
}

/** An attached image in Markdown opens in the preview dialog, not a raw tab. */
function AttachmentImage({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ControlButton
        data-testid="attachment-open"
        className="ah-markdown-attachment"
        variant="quiet"
        size="inline"
        aria-label={txt.openAttachment(alt)}
        onPress={() => setOpen(true)}
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          style={{ maxWidth: "100%", maxHeight: 240 }}
        />
      </ControlButton>
      {open ? (
        <AttachmentPreview
          attachment={{ image: true, name: alt, url: src, source: "" }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/** A local image in a previewed file, loaded through the editor's or the
 * read-only viewer's existing image route. An attachment keeps its own dialog;
 * nowhere else may an image fetch anything. */
function DocumentImage({ src, alt }: { src: string; alt: string }) {
  const doc = useContext(FileDocumentContext);
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "ready"; url: string }
    | { kind: "unavailable" }
  >({ kind: "loading" });
  const load = doc?.image;
  useEffect(() => {
    if (!load) {
      setState({ kind: "unavailable" });
      return;
    }
    const ref = resolveDocumentRef(decodeDestination(src), doc?.path ?? "");
    if (!ref) {
      setState({ kind: "unavailable" });
      return;
    }
    let url: string | undefined;
    let active = true;
    setState({ kind: "loading" });
    load(ref.path).then(
      (blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setState({ kind: "ready", url });
      },
      () => {
        if (active) setState({ kind: "unavailable" });
      },
    );
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [load, src, doc?.path]);
  if (state.kind === "ready")
    return (
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: load/error events, not user interactions.
      <img
        src={state.url}
        alt={alt}
        loading="lazy"
        style={{ maxWidth: "100%", maxHeight: 240 }}
        onError={() => setState({ kind: "unavailable" })}
      />
    );
  if (state.kind === "loading" || !doc) return <span>{alt}</span>;
  return (
    <span
      className="ah-markdown-image-unavailable"
      data-testid="markdown-image-unavailable"
      role="status"
    >
      {imageTxt.failed}
    </span>
  );
}

// The reply source, for telling a finished fence from one still streaming.
const SourceContext = createContext("");

function MarkdownPre({
  children,
  node,
}: ExtraProps & { children?: ReactNode }) {
  const text = useContext(SourceContext);
  if (isValidElement<{ className?: string; children?: unknown }>(children)) {
    const language = children.props.className?.match(
      /^language-([a-zA-Z0-9_+-]+)$/,
    )?.[1];
    const content = children.props.children;
    if (typeof content === "string") {
      const complete = fenceComplete(
        text,
        node?.position?.start?.offset,
        node?.position?.end?.offset,
      );
      if (language === "message")
        return <CopyMessageBox message={splitCopyMessage(content)} />;
      const code = (
        <MarkdownCode text={content} language={language} complete={complete} />
      );
      return language === "mermaid" ? (
        <MermaidDiagram source={content} complete={complete} fallback={code} />
      ) : (
        code
      );
    }
  }
  return <pre>{children}</pre>;
}

// React compares component types by identity. Components created per render
// would remount every code block, link and inline code on each re-render of a
// reply, replacing the DOM under a selection and resetting hover state.
const components: Components = {
  img: ({ src, alt }) =>
    typeof src === "string" && attachmentURL.test(src) ? (
      <AttachmentImage src={src} alt={alt || txt.attachment} />
    ) : typeof src === "string" && src ? (
      <DocumentImage src={src} alt={alt ?? ""} />
    ) : (
      <span>{alt}</span>
    ),
  a: ({ href, children, title }) => (
    <MarkdownLink href={href} title={title}>
      {children}
    </MarkdownLink>
  ),
  pre: MarkdownPre,
  code: ({ className, children }) => (
    <InlineCode className={className}>{children}</InlineCode>
  ),
  table: ({ children }) => (
    // A table wider than the reply scrolls inside this wrapper; it is
    // focusable so a keyboard user can scroll it with the arrow keys. A group
    // rather than a region: a landmark per table would crowd landmark
    // navigation in a long conversation.
    // biome-ignore lint/a11y/useSemanticElements: a scroll wrapper, not a form fieldset.
    <div
      className="ah-markdown-table"
      role="group"
      aria-label={txt.table}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the wrapper scrolls.
      tabIndex={0}
    >
      <table>{children}</table>
    </div>
  ),
  th: ({ children, node, style }) => (
    <th className={cellClass(node)} style={style}>
      {children}
    </th>
  ),
  td: ({ children, node, style }) => (
    <td className={cellClass(node)} style={style}>
      {children}
    </td>
  ),
};

// A short cell (a date, an amount, a one-word header) keeps its value on one
// line: the table layout would otherwise break "11-10" at its hyphen to give
// a long column a few more pixels. Longer cells wrap normally.
const shortCell = 16;
type HastLike = { type?: string; value?: unknown; children?: HastLike[] };
function hastText(node: HastLike | undefined): string {
  if (!node) return "";
  if (node.type === "text" && typeof node.value === "string") return node.value;
  return (node.children ?? []).map(hastText).join("");
}
function cellClass(node: HastLike | undefined) {
  return hastText(node).trim().length <= shortCell
    ? "ah-markdown-cell-short"
    : undefined;
}
const plainPlugins = [remarkGfm, remarkFileRefs];
const breakPlugins = [remarkGfm, remarkBreaks, remarkFileRefs];
// Where the home is known, absolute paths in it read as `~/` references.
const homePlugins = new Map<string, Options["remarkPlugins"]>();
function remarkPlugins(
  breaks: boolean,
  home?: string,
): Options["remarkPlugins"] {
  if (!home) return breaks ? breakPlugins : plainPlugins;
  const key = `${breaks ? 1 : 0}${home}`;
  let plugins = homePlugins.get(key);
  if (!plugins) {
    plugins = [
      remarkGfm,
      ...(breaks ? [remarkBreaks] : []),
      [remarkFileRefs, { home }],
    ];
    homePlugins.set(key, plugins);
  }
  return plugins;
}
const rehypePlugins: Options["rehypePlugins"] = [
  [rehypeSanitize, schema],
  rehypeStableText,
];

// A settled reply re-renders with its parent (clock ticks, live updates of
// other turns); unchanged text needs no new parse.
const MarkdownRenderer = memo(function MarkdownRenderer({
  text,
  breaks = false,
  document = false,
}: {
  text: string;
  breaks?: boolean;
  document?: boolean;
}) {
  // Its buttons and captions are read when it renders, and nothing else would
  // render it again when the person changes the language.
  useLanguage();
  const home = useContext(FileLinkHome);
  const { frontmatter, body } = document
    ? splitFrontmatter(text)
    : { frontmatter: null, body: text };
  return (
    <div className="ah-markdown">
      {frontmatter ? <YamlPreview text={frontmatter.raw} frontmatter /> : null}
      <SourceContext.Provider value={body}>
        <ReactMarkdown
          remarkPlugins={remarkPlugins(breaks, home)}
          rehypePlugins={rehypePlugins}
          skipHtml
          urlTransform={safeUrl}
          components={components}
        >
          {body}
        </ReactMarkdown>
      </SourceContext.Provider>
    </div>
  );
});
export default MarkdownRenderer;
