import { useEffect, useState } from "react";
import { useText } from "../i18n";
import { imageViewerText } from "../text/imageViewer";
import { ControlButton } from "./ControlElements";
import "./ImageViewer.css";

export function BlobImageViewer({ blob, name }: { blob: Blob; name: string }) {
  const [source, setSource] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    setSource({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return source?.blob === blob ? (
    <ImageViewer key={source.url} src={source.url} name={name} />
  ) : null;
}

/** Only inert image sources belong here, never an SVG blob on the app origin. */
export function ImageViewer({
  src,
  name,
  imageClassName,
}: {
  src: string;
  name: string;
  imageClassName?: string;
}) {
  const t = useText(imageViewerText);
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number }>();
  return (
    <figure className="ah-image-viewer" data-testid="image-viewer">
      <header>
        <ControlButton
          size="row"
          data-testid="image-size-toggle"
          aria-pressed={full}
          onPress={() => setFull(!full)}
        >
          {full ? t.fit : t.full}
        </ControlButton>
        {size ? (
          <span>
            {size.w} × {size.h}
          </span>
        ) : null}
      </header>
      <section
        className="ah-image-viewport"
        data-testid="image-viewport"
        data-full={full || undefined}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard scrolling at full size.
        tabIndex={0}
        aria-label={name}
      >
        {failed ? (
          <p role="status" data-testid="editor-preview-failed">
            {t.failed}
          </p>
        ) : (
          // biome-ignore lint/a11y/noNoninteractiveElementInteractions: load/error events, not user interactions.
          <img
            src={src}
            className={imageClassName}
            alt={name}
            data-testid="editor-preview-image"
            onLoad={(event) =>
              setSize({
                w: event.currentTarget.naturalWidth,
                h: event.currentTarget.naturalHeight,
              })
            }
            onError={() => setFailed(true)}
          />
        )}
      </section>
    </figure>
  );
}
