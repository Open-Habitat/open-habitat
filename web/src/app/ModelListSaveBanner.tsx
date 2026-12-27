import { ControlButton } from "../components/ControlElements";
import { WarningBanner } from "../components/WarningBanner";
import { useText } from "../i18n";
import { quickModelChoiceText } from "../text/quickModelChoice";
import { useQuickModelList } from "./quickModelList";

// The editor stays alive when you leave Models, so a save that later fails
// also needs to speak outside that page.
export function ModelListSaveBanner() {
  const t = useText(quickModelChoiceText);
  const { failure, retrying, retry, discard } = useQuickModelList();
  if (!failure) return null;
  if (retrying)
    return (
      <WarningBanner
        data-testid="model-list-save-failed"
        data-state="retrying"
        tone="progress"
        placement="page"
      >
        {t.retrying}
      </WarningBanner>
    );
  return (
    <WarningBanner
      data-testid="model-list-save-failed"
      data-state={failure}
      tone="danger"
      placement="page"
      actions={
        <>
          <ControlButton
            size="inline"
            data-testid="model-list-retry"
            onPress={retry}
          >
            {t.retry}
          </ControlButton>
          <ControlButton
            size="inline"
            variant="quiet"
            data-testid="model-list-discard"
            onPress={discard}
          >
            {t.discard}
          </ControlButton>
        </>
      }
    >
      {failure === "conflict" ? t.saveConflict : t.saveError}
    </WarningBanner>
  );
}
