import { useLayoutEffect, useRef, useState } from "react";
import {
  silenceSeconds,
  type WorkPreview,
  workSilenceMs,
} from "../app/liveWork";
import { useText } from "../i18n";
import { liveWorkText } from "../text/liveWork";
import { toolDuration } from "./PiBlocks";

function OutputTail({ line }: { line: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const content = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const outer = box.current;
    const inner = content.current;
    if (!outer || !inner) return;
    const measure = () =>
      setOverflow(
        inner.getBoundingClientRect().width >
          outer.getBoundingClientRect().width,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);
  return (
    <span
      ref={box}
      className="ah-live-work-tail"
      data-overflow={overflow || undefined}
    >
      <span ref={content} className="ah-live-work-tail-text" dir="auto">
        {line}
      </span>
    </span>
  );
}

function OutputSilence({ since }: { since: number }) {
  const txt = useText(liveWorkText);
  const [now, setNow] = useState(Date.now);
  useLayoutEffect(() => {
    let timer: number;
    function tick() {
      const at = Date.now();
      setNow(at);
      const elapsed = at - since;
      timer = window.setTimeout(
        tick,
        elapsed < workSilenceMs
          ? Math.min(workSilenceMs, workSilenceMs - elapsed)
          : 1000 - (elapsed % 1000),
      );
    }
    tick();
    return () => window.clearTimeout(timer);
  }, [since]);
  const seconds = silenceSeconds(since, now);
  return seconds === undefined ? null : (
    <time
      className="ah-live-work-silence"
      data-testid="live-work-silence"
      dateTime={`PT${seconds}S`}
    >
      {txt.silence(toolDuration(seconds))}
    </time>
  );
}

export function LiveWorkLine({ preview }: { preview?: WorkPreview }) {
  const txt = useText(liveWorkText);
  return (
    <div
      className="ah-live-work-line"
      data-testid="live-work-line"
      data-kind={preview?.kind ?? "thinking"}
    >
      {preview?.kind === "output" ? (
        <OutputTail line={preview.line} />
      ) : preview?.kind !== "empty" ? (
        <span className="ah-live-work-main" dir="auto">
          {preview?.kind === "command"
            ? preview.command
              ? txt.command(preview.command)
              : preview.name
            : preview?.sentence
              ? txt.thought(preview.sentence)
              : txt.thinking}
        </span>
      ) : null}
      {(preview?.kind === "command" || preview?.kind === "output") &&
      preview.silenceSince !== undefined ? (
        <OutputSilence since={preview.silenceSince} />
      ) : null}
    </div>
  );
}
