import { createContext } from "react";

/** A workspace-relative file or trailing-slash directory a message names, with an optional line range. */
export interface FileRef {
  path: string;
  line?: number;
  end?: number;
  /** The path is a home (`~/…`) or absolute path, not relative to the
   * conversation's workspace; which workspace holds it, if any, is decided
   * when it opens, and a file in none of them opens read-only. */
  home?: true;
}

// A relative directory ends in a slash; a file has an extension, optionally followed
// by :line, :line-end or :line:column. URLs and paths that climb out (..)
// stay text; home and absolute paths are read by parseLinkRef.
//
// A path segment is words of letters (of any script), digits and _.@+-
// joined by single spaces, so `docs/Kokous muistio.md` and `Pöytäkirja.md`
// are names. Other punctuation stays out: it is what separates a path from
// the prose or the command around it.
const segment = /^[\p{L}\p{N}\p{M}_.@+-]+(?: [\p{L}\p{N}\p{M}_.@+-]+)*$/u;
const extension = /\.[A-Za-z][A-Za-z0-9]{0,9}$/;
const lines = /^:([1-9][0-9]{0,6})(?:([-:])([1-9][0-9]{0,6}))?$/;

/** A span of code with spaces in it is more often a command or a phrase than
 * one file name (`git add src/main.ts`, `src/a.ts and src/b.ts`,
 * `bin/tool --out a.txt`). It reads as one path only when it starts as a
 * path: no space before its first slash, or an explicit ./ or ~/. */
function oneName(path: string, rooted: boolean): boolean {
  if (!path.includes(" ")) return true;
  const slash = path.indexOf("/");
  if (!rooted && (slash < 0 || path.indexOf(" ") < slash)) return false;
  // A word with a space after it that is a file name of its own, or a word
  // that is an option, belongs to a command or a list.
  return !path.split("/").some((part) => {
    const words = part.split(" ");
    return (
      words.slice(0, -1).some((word) => extension.test(word)) ||
      words.some((word) => /^-[\p{L}-]/u.test(word))
    );
  });
}

/** Bare addresses are ambiguous with filenames. Recognise common web suffixes;
 * an explicit ./ always means a workspace path (including e.g. ./example.com).
 * Do not guess from an arbitrary extension: notes.txt and docs/asennus.md are files.
 */
export function webAddress(text: string): string | null {
  if (/^https?:\/\/[^\s]+$/i.test(text)) return text;
  if (
    /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|org|net|edu|gov|mil|int|io|ai|app|dev|cloud|online|site|info|biz|me|tv|xyz|tech|fi|se|no|dk|de|fr|uk|eu|us|ca|au|nz|jp|cn|in)(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/i.test(
      text,
    )
  )
    return `https://${text}`;
  return null;
}

function parse(
  text: string,
  exact: boolean,
  rooted: boolean,
  bare = false,
): FileRef | null {
  const trimmed = text.trim();
  if (trimmed.length > 1100) return null;
  // The domain rule holds for the first word, whatever follows it.
  if (webAddress(trimmed.split(" ", 1)[0])) return null;
  // GitHub-style Markdown anchors are another common model output form.
  const normalized = trimmed.replace(
    /#L([1-9][0-9]{0,6})(?:-L?([1-9][0-9]{0,6}))?$/,
    (_, start, end) => `:${start}${end ? `-${end}` : ""}`,
  );
  const colon = normalized.indexOf(":");
  const named = colon < 0 ? normalized : normalized.slice(0, colon);
  // A leading ./ is allowed, but dot segments are not path components.
  const dotted = named.startsWith("./");
  const path = dotted ? named.slice(2) : named;
  if (!path || path.length > 1024) return null;
  const parts = path.split("/");
  const directory = parts.at(-1) === "";
  if (directory) parts.pop();
  if (
    !parts.length ||
    parts.some((part) => part === "." || part === ".." || !segment.test(part))
  )
    return null;
  if (!exact && !oneName(path, rooted || dotted)) return null;
  if (directory) return colon < 0 ? { path } : null;
  // A Markdown destination below the home names a file by itself
  // (`[profile](~/.profile)`); elsewhere an extension is what tells a file
  // from a word, a command or one of the app's own addresses (`/help`).
  if (!extension.test(path) && !bare) return null;
  if (colon < 0) return { path };
  const m = lines.exec(normalized.slice(colon));
  if (!m) return null;
  const line = Number(m[1]);
  const end = m[2] === "-" && m[3] ? Number(m[3]) : undefined;
  if (end && end < line) return { path, line };
  return { path, line, ...(end ? { end } : {}) };
}

/** Reads text as a workspace-relative file reference. `exact` says the text
 * is known to be one name (a Markdown link's destination, a listed file), so
 * spaces need no further sign that it is a path. */
export function parseFileRef(text: string, exact = false): FileRef | null {
  return parse(text, exact, false);
}

/** A file reference as a conversation link: workspace-relative as
 * parseFileRef reads it, or a path the person names on the server, given as
 * `~/…` or as an absolute path (one below `home` reads as `~/…`). Whether it
 * opens is the kernel's decision under the person's own Unix user: a
 * workspace file opens in the editor, any other file the person may read in
 * a read-only viewer, and the daemon says when they may not read it. */
export function parseLinkRef(
  text: string,
  home?: string,
  exact = false,
): FileRef | null {
  const trimmed = text.trim();
  let rest: string | undefined;
  let root = "~/";
  if (trimmed.startsWith("~/")) rest = trimmed.slice(2);
  else if (home?.startsWith("/") && trimmed.startsWith(`${home}/`))
    rest = trimmed.slice(home.length + 1);
  else if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    rest = trimmed.slice(1);
    root = "/";
  }
  if (rest === undefined) return parse(text, exact, false);
  if (rest.startsWith("./") || rest.startsWith("/")) return null;
  const inner = parse(rest, exact, true, exact && root === "~/");
  if (!inner) return null;
  return { ...inner, path: `${root}${inner.path}`, home: true };
}

/** Resolve a relative Markdown destination against the previewed file: a
 * workspace file's path is workspace-relative, and a read-only viewer's is a
 * home or absolute path. A home or absolute destination keeps its own form; a
 * relative one is joined to the document's folder and normalized, so `./` and
 * `../` name the file the author meant without crossing above the root. */
export function resolveDocumentRef(
  text: string,
  documentPath: string,
): FileRef | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//"))
    return null;
  if (trimmed.startsWith("/") || trimmed.startsWith("~/"))
    return parseLinkRef(trimmed, undefined, true);
  let rootPrefix: string;
  let basePath: string;
  if (documentPath.startsWith("~/")) {
    rootPrefix = "~/";
    basePath = documentPath.slice(2);
  } else if (documentPath.startsWith("/")) {
    rootPrefix = "/";
    basePath = documentPath.slice(1);
  } else {
    rootPrefix = "";
    basePath = documentPath;
  }
  const base = basePath.split("/").slice(0, -1);
  const normalized = trimmed.replace(
    /#L([1-9][0-9]{0,6})(?:-L?([1-9][0-9]{0,6}))?$/,
    (_, start, end) => `:${start}${end ? `-${end}` : ""}`,
  );
  const colon = normalized.indexOf(":");
  const named = colon < 0 ? normalized : normalized.slice(0, colon);
  const suffix = colon < 0 ? "" : normalized.slice(colon);
  if (!named) return null;
  const directory = named.endsWith("/");
  const parts = [...base];
  for (const part of named.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (!parts.length) return null;
      parts.pop();
      continue;
    }
    if (!segment.test(part)) return null;
    parts.push(part);
  }
  if (!parts.length) return null;
  const path = parts.join("/");
  if (path.length > 1024) return null;
  const inner = parse(
    `${path}${directory ? "/" : ""}${suffix}`,
    true,
    true,
    true,
  );
  return inner
    ? {
        ...inner,
        path: `${rootPrefix}${inner.path}`,
        ...(rootPrefix ? { home: true } : {}),
      }
    : null;
}

/** A Markdown link destination as the name it stands for: the renderer
 * percent-encodes spaces and non-ASCII letters, and an author may have. */
export function decodeDestination(url: string): string {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
}

/** How a recognised file link is opened, and which link text opened the
 * editor last (it keeps a mark); null outside a workspace conversation, and
 * links then stay plain code. */
export interface FileLinks {
  open: (ref: FileRef, text: string) => void;
  opened?: string;
  /** The workspace whose files these links open. */
  workspace?: string;
  /** The person's home directory, when known, so absolute paths in it link. */
  home?: string;
  /** False where no editor is offered here: only home and absolute links,
   * which open read-only, are links then. Absent means an editor. */
  editor?: boolean;
}
export const FileLinkContext = createContext<FileLinks | null>(null);
/** The same home on its own: the Markdown parse depends on it, and a context
 * that changes with every opened link would re-parse every reply. */
export const FileLinkHome = createContext<string | undefined>(undefined);

/** The file whose rendered preview is on screen. Outside a workspace there is
 * no workspace root for relative links or images, so preview resolution uses
 * the document's own folder instead. */
export interface FileDocument {
  path: string;
  image?: (path: string) => Promise<Blob>;
}
export const FileDocumentContext = createContext<FileDocument | null>(null);
