import { type ReactNode, useEffect, useRef, useState } from "react";
import { formatDate, useText } from "../i18n";
import { siteTextCopy } from "../text/siteText";
import { ControlButton } from "./ControlElements";
import { Checkbox } from "./Primitives";
import { Surface } from "./Surface";
import "./SiteText.css";

// Keep administrator text plain: no active links, HTML, or external images.
export function SiteTextBody({ text }: { text: string }) {
  return (
    <div className="ob-site-body" data-testid="site-text-body">
      {text}
    </div>
  );
}

export function SiteTextCard({
  text,
  read,
  onRead,
  action,
  problem,
  preview = false,
}: {
  text: string;
  read: boolean;
  onRead: (read: boolean) => void;
  action: ReactNode;
  problem?: string;
  preview?: boolean;
}) {
  const t = useText(siteTextCopy);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!preview) heading.current?.focus({ preventScroll: true });
  }, [preview]);
  return (
    <section className="ah-onboarding-step" data-testid="site-text-step">
      <header>
        <h1 ref={heading} tabIndex={-1}>
          {t.title}
        </h1>
        <p>{t.introduction}</p>
      </header>
      <Surface pad="card" className="s-card">
        <SiteTextBody text={text} />
      </Surface>
      <p className="s-desc">{t.limit}</p>
      <Checkbox
        label={t.acknowledge}
        data-testid="site-text-read"
        checked={read}
        onChange={onRead}
      />
      {problem && (
        <p role="alert" data-testid="site-text-ack-problem">
          {problem}
        </p>
      )}
      <div className="ah-onboarding-actions">
        <span />
        {action}
      </div>
    </section>
  );
}

export function SiteTextPreview({
  text,
  label,
  onNext,
}: {
  text: string;
  label: string;
  onNext: () => void;
}) {
  const [read, setRead] = useState(false);
  return (
    <SiteTextCard
      preview
      text={text}
      read={read}
      onRead={setRead}
      action={
        <ControlButton
          variant="primary"
          size="page"
          isDisabled={!read}
          onPress={onNext}
        >
          {label}
        </ControlButton>
      }
    />
  );
}

export function SiteTextReadOnly({
  text,
  acknowledgedAt,
}: {
  text: string;
  acknowledgedAt?: string;
}) {
  const t = useText(siteTextCopy);
  return (
    <Surface
      as="section"
      pad="card"
      className="s-card ob-site-details"
      data-testid="account-site-text"
    >
      <p className="s-desc">{t.beforeOwn}</p>
      <h3 className="s-h3">{t.title}</h3>
      <SiteTextBody text={text} />
      <p className="s-desc">{t.reach}</p>
      <p className="s-desc">{t.limit}</p>
      {acknowledgedAt && (
        <p className="s-desc" data-testid="site-text-acknowledged">
          {t.acknowledged(
            formatDate(new Date(acknowledgedAt), {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          )}
        </p>
      )}
    </Surface>
  );
}
