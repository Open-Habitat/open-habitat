import { Component, lazy, type ReactNode, Suspense } from "react";
import { isFailedImport } from "../app/ChunkLoadBoundary";

let Renderer = lazy(() => import("./MarkdownRenderer"));

/** The words themselves, as the Suspense fallback and a failed load show them. */
function Plain({ text }: { text: string }) {
  return (
    <div className="ah-markdown" style={{ whiteSpace: "pre-wrap" }}>
      {text}
    </div>
  );
}

/**
 * The renderer is a lazy chunk, and a person's words must not depend on it:
 * with no connection a chunk never fetched cannot be had (an offline first
 * send is rendered before any reply has loaded it). A failed load shows the
 * plain words instead of replacing the app, and the next mount tries again,
 * because React.lazy keeps a rejection for good.
 */
class RendererFailure extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(error: unknown) {
    if (!isFailedImport(error)) throw error;
    Renderer = lazy(() => import("./MarkdownRenderer"));
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** `breaks` keeps every typed newline as a line break, for the person's own
 * messages; agent replies use ordinary Markdown soft breaks. `document` is a
 * Markdown file's preview, whose leading YAML frontmatter is metadata; in a
 * message a leading `---` stays the author's rule. */
export function Markdown({
  text,
  breaks = false,
  document = false,
}: {
  text: string;
  breaks?: boolean;
  document?: boolean;
}) {
  const plain = <Plain text={text} />;
  return (
    <RendererFailure fallback={plain}>
      <Suspense fallback={plain}>
        <Renderer text={text} breaks={breaks} document={document} />
      </Suspense>
    </RendererFailure>
  );
}
