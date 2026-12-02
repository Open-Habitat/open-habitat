import { createContext } from "react";

/** A workspace-relative file or trailing-slash directory a message names, with an optional line range. */
export interface FileRef {
  path: string;
  line?: number;
  end?: number;
  /** The path is a home (`~/…`) or absolute path, not relative to the
   * conversation's workspace; which workspace holds it, if any, is decided
   * when it opens. */
  home?: true;
}

// A relative directory ends in a slash; a file has an extension, optionally followed
// by :line, :line-end or :line:column. Absolute paths, home paths, URLs and
// paths that climb out (..) stay text: the browser never names anything
// outside the workspace, and the daemon checks again.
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

function parse(text: string, exact: boolean, rooted: boolean): FileRef | null {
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
  if (!extension.test(path)) return null;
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
 * parseFileRef reads it, or a path in the person's home given as `~/…` or as
 * an absolute path below `home`. Only the home's own paths become links, so
 * an absolute path elsewhere (another person's home, the system) stays text;
 * the browser still names only a workspace and a path inside it when it
 * opens one, and the daemon resolves it there. */
export function parseLinkRef(
  text: string,
  home?: string,
  exact = false,
): FileRef | null {
  const trimmed = text.trim();
  let rest: string | undefined;
  if (trimmed.startsWith("~/")) rest = trimmed.slice(2);
  else if (home?.startsWith("/") && trimmed.startsWith(`${home}/`))
    rest = trimmed.slice(home.length + 1);
  if (rest === undefined) return parse(text, exact, false);
  if (rest.startsWith("./") || rest.startsWith("/")) return null;
  const inner = parse(rest, exact, true);
  if (!inner) return null;
  return { ...inner, path: `~/${inner.path}`, home: true };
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
 * editor last (it keeps a mark); null where the editor is not offered (no
 * editor, a phone), and links then stay plain code. */
export interface FileLinks {
  /** False when the link cannot open here (a home path in none of the
   * person's workspaces); the link then says so beside itself. */
  open: (ref: FileRef, text: string) => boolean | undefined;
  opened?: string;
  /** The workspace whose files these links open. */
  workspace?: string;
  /** The person's home directory, when known, so absolute paths in it link. */
  home?: string;
}
export const FileLinkContext = createContext<FileLinks | null>(null);
/** The same home on its own: the Markdown parse depends on it, and a context
 * that changes with every opened link would re-parse every reply. */
export const FileLinkHome = createContext<string | undefined>(undefined);
