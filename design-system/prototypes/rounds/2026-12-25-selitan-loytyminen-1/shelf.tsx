import { Icon } from "../../../../web/src/components/Icon";
import { Menu } from "../../../../web/src/components/Overlays";
import "../../../../web/src/components/Settings.css";
import "../../../../web/src/components/AccountSheet.css";
import { T } from "./text";

// Production's account menu, drawn with its own Menu and classes: Account.tsx
// itself brings in the live browser viewer, which the round builder cannot
// bundle (issue quite-steady-army). The theme, work and sound rows are left out.
const NAME = "Aino Testaaja";

function Who({ compact }: { compact?: boolean }) {
  return (
    <span className="ah-account-presentation">
      <span className="ah-account-avatar" aria-hidden="true">A</span>
      <span className={compact ? "ah-rail-identity" : "ah-account-details"}>
        <strong>{compact ? "Aino" : NAME}</strong>
        {compact ? null : <span className="ah-account-email">aino@example.invalid</span>}
      </span>
    </span>
  );
}

export function Shelf({ phone, tour, onAction }: { phone: boolean; tour: boolean; onAction: (id: string) => void }) {
  return (
    <div className="ah-account-shelf" data-account-controls>
      <Menu
        sheet={phone}
        label="Tilivalikko"
        triggerLabel="Tilivalikko, Aino"
        triggerPresentation="account"
        trigger={<span className="ah-account-trigger"><Who compact /></span>}
        heading={<Who />}
        popoverClassName="ah-account-menu"
        placement="top start"
        items={[
          { id: "settings", label: "Asetukset", icon: <Icon name="gear" />, section: "Sivut" },
          tour
            ? { id: "tour", label: T.tour, icon: <Icon name="explain" />, section: "Apu" }
            : { id: "explain", label: "Selitä tämä näkymä", icon: <Icon name="explain" />, section: "Apu" },
          { id: "feedback", label: "Palaute Habitatista…", icon: <Icon name="message" />, section: "Apu" },
          { id: "logout", label: "Kirjaudu ulos…", icon: <Icon name="logout" />, danger: true },
        ]}
        onAction={onAction}
      />
    </div>
  );
}
