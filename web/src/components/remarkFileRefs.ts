import type { Link, Root, RootContent, Text } from "mdast";
import { decodeDestination, parseLinkRef, webAddress } from "./fileRefs";

// A workspace-relative reference becomes ./path; a home or absolute one keeps
// its own form, which the link component reads again.
function linkURL(text: string, home?: string, exact = false): string | null {
  const ref = parseLinkRef(text, home, exact);
  if (!ref) return null;
  return ref.home ? text.trim() : `./${text.trim().replace(/^\.\//, "")}`;
}

// Work on Markdown nodes, never the source string: fences, existing links and
// inline code must not be scanned as prose (or produce nested anchors).
export default function remarkFileRefs(options?: { home?: string }) {
  const home = options?.home;
  return (tree: Root) => {
    function visit(node: Root | RootContent) {
      if (
        node.type === "link" ||
        node.type === "definition" ||
        node.type === "image"
      ) {
        const web = webAddress(node.url);
        if (web) node.url = web;
        // A destination is one name, spaces and all, however it was encoded.
        else
          node.url =
            linkURL(decodeDestination(node.url), home, true) ?? node.url;
        return;
      }
      if (node.type === "code" || node.type === "inlineCode") return;
      if (!("children" in node)) return;
      const children: RootContent[] = node.children;
      node.children = children.flatMap<RootContent>((child) => {
        if (child.type !== "text") {
          visit(child);
          return [child];
        }
        const parts: (Text | Link)[] = [];
        let offset = 0;
        for (const match of child.value.matchAll(/\S+/g)) {
          const word = match[0];
          const leading = word.match(/^[([“"']*/)?.[0].length ?? 0;
          const candidate = word.slice(leading).replace(/[)\],;.!?“”"']+$/, "");
          const web = webAddress(candidate);
          const file = web ? null : linkURL(candidate, home);
          if (!web && !file) continue;
          const start = match.index + leading;
          if (start > offset)
            parts.push({
              type: "text",
              value: child.value.slice(offset, start),
            });
          parts.push({
            type: "link",
            url: web ?? file ?? "",
            children: [{ type: "text", value: candidate }],
          });
          offset = start + candidate.length;
        }
        if (!parts.length) return [child];
        if (offset < child.value.length)
          parts.push({ type: "text", value: child.value.slice(offset) });
        return parts;
      }) as typeof node.children;
    }
    visit(tree);
  };
}
