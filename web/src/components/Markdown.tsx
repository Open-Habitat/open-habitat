import { Component, type ReactNode, useEffect, useState } from "react";
import { isFailedImport } from "../app/ChunkLoadBoundary";

type RendererModule = typeof import("./MarkdownRenderer");
type Result = { module: RendererModule } | { error: unknown };
let ready: RendererModule | undefined;
let rendererLoad: Promise<RendererModule> | undefined;

function loadRenderer() {
  // Share the code load across replies. A failed load is not cached by the
  // component: a later mount may get another chance, for example after going online.
  rendererLoad ??= import("./MarkdownRenderer").then(
    (module) => {
      ready = module;
      return module;
    },
    (error: unknown) => {
      rendererLoad = undefined;
      throw error;
    },
  );
  return rendererLoad;
}

// Start the chunk alongside the history read, not after its first reply mounts.
export function preloadMarkdown() {
  void loadRenderer().catch(() => {
    // The Markdown view owns failed loads and the plain fallback.
  });
}

function Plain({ text, pending }: { text: string; pending?: boolean }) {
  return (
    <div
      className="ah-markdown"
      data-opening-layout-pending={pending || undefined}
      style={{ whiteSpace: "pre-wrap" }}
    >
      {text}
    </div>
  );
}

/** A nested preview can also fail to load. Keep the person's words in view. */
class RendererFailure extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(error: unknown) {
    if (!isFailedImport(error)) throw error;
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
  const [result, setResult] = useState<Result | undefined>(() =>
    ready ? { module: ready } : undefined,
  );
  useEffect(() => {
    if (result) return;
    let mounted = true;
    // A reply already has readable text; it need not suspend. In particular,
    // do not keep the provisional height for a Suspense reveal delay once
    // the renderer is available and the opening transcript can be positioned.
    void loadRenderer().then(
      (module) => {
        if (mounted) setResult({ module });
      },
      (error: unknown) => {
        if (mounted) setResult({ error });
      },
    );
    return () => {
      mounted = false;
    };
  }, [result]);
  if (!result) return <Plain text={text} pending />;
  if ("error" in result) {
    if (!isFailedImport(result.error)) throw result.error;
    return <Plain text={text} />;
  }
  const Renderer = result.module.default;
  return (
    <RendererFailure fallback={<Plain text={text} />}>
      <Renderer text={text} breaks={breaks} document={document} />
    </RendererFailure>
  );
}
