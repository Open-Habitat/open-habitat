import { useState } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { OfferCard, OfferActions } from "../../../../web/src/components/OfferCard";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { PersonAvatar } from "../../../../web/src/components/Multiplayer";
import { Surface } from "../../../../web/src/components/Surface";
import "../../../../web/src/components/ViewSharingMenu.css";
import { model, other, people, person } from "./story";

export function Models({ value, choose }: { value: string; choose: (s: string) => void }) {
  return (
    <Surface className="chooser models" pad="none">
      <strong>Vaihda mallia</strong>
      {[model, other].map((name) => (
        <ControlButton
          key={name}
          data-go={name === other ? "sonnet" : "current"}
          size="row"
          variant="quiet"
          onPress={() => choose(name)}
        >
          <ModelChip model={name} compact />
          {name === value ? "✓" : ""}
        </ControlButton>
      ))}
    </Surface>
  );
}

export function Output({
  open,
  toggle,
  share,
  disabled,
  shared,
}: {
  open: boolean;
  toggle: () => void;
  share: () => void;
  disabled: boolean;
  shared: string[];
}) {
  const button = (route: string) => (
    <ControlButton
      data-go={route}
      data-sharing-open="true"
      size="row"
      variant="quiet"
      className="ah-offer-ib"
      aria-label="Jakaminen"
      onPress={share}
    >
      <Icon name={shared.length ? "users" : "lock"} />
      {route === "preview" ? "Jakaminen" : null}
    </ControlButton>
  );
  return (
    <>
      <OfferCard
        title="tarjoilu.csv"
        kind="csv"
        aria-label="Tiedosto tarjoilu.csv"
        data-testid="file-offer"
        facts={["CSV", "4 riviä", "1 kt"]}
        open={open}
        onToggle={toggle}
        actions={!disabled && <OfferActions label="tarjoilu.csv">{button("share")}</OfferActions>}
      />
      {open && (
        <Surface className="preview">
          <strong>tarjoilu.csv</strong>
          {!disabled && button("preview")}
          <table>
            <tbody>
              {[
                ["Tarjoilu", "Määrä"],
                ["Kahvi", "24"],
                ["Tee", "6"],
                ["Sämpylä", "30"],
              ].map(([a, b]) => (
                <tr key={a}>
                  <td>{a}</td>
                  <td>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Surface>
      )}
      {shared.length > 0 && <p>Jaettu: {shared.join(", ")}</p>}
    </>
  );
}

// A non-modal version of the sharing levels: leave both the reply and the
// message field usable while the person chooses and asks a side question.
export function Sharing({
  level,
  setLevel,
  selected,
  select,
  save,
}: {
  level: number;
  setLevel: (n: number) => void;
  selected: string[];
  select: (s: string[]) => void;
  save: () => void;
}) {
  const [query, search] = useState("");
  return (
    <Surface className="chooser ah-share-level-dialog" pad="none">
      <div className="ah-share-level-body">
        {level === 1 ? (
          <>
            <h2>Jakaminen</h2>
            <div className="ah-share-levels">
              <ControlButton variant="quiet" size="row" onPress={() => setLevel(0)}>
                <Icon name="lock" />
                Vain minä <span>✓</span>
              </ControlButton>
              <ControlButton variant="quiet" size="row" data-go="named" onPress={() => setLevel(2)}>
                <Icon name="users" />
                Valitut henkilöt <span>›</span>
              </ControlButton>
            </div>
          </>
        ) : (
          <>
            <div className="ah-share-step-head">
              <ControlButton
                variant="quiet"
                size="row"
                aria-label="Takaisin"
                onPress={() => setLevel(1)}
              >
                <Icon name="back" />
              </ControlButton>
              <h2>Valitut henkilöt</h2>
            </div>
            <div className="ah-share-chip-field">
              <input
                data-go="find"
                aria-label="Hae nimellä"
                placeholder="Hae nimellä"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <ul className="ah-share-people">
              {people
                .filter((name) => name.toLowerCase().includes(query.toLowerCase()))
                .map((name) => (
                  <li key={name}>
                    <label data-go={name === person ? "meeri" : undefined}>
                      <PersonAvatar subject={name} name={name} />
                      <span>{name}</span>
                      <input
                        type="checkbox"
                        checked={selected.includes(name)}
                        onChange={(e) =>
                          select(
                            e.target.checked ? [...selected, name] : selected.filter((s) => s !== name),
                          )
                        }
                      />
                    </label>
                  </li>
                ))}
            </ul>
            <footer className="ah-share-step-footer">
              <span>{selected.join(", ") || "Ei valintoja"}</span>
              <ControlButton variant="quiet" size="row" onPress={() => setLevel(0)}>
                Peruuta
              </ControlButton>
              <ControlButton
                variant="primary"
                size="row"
                data-go="save"
                isDisabled={!selected.length}
                onPress={save}
              >
                Jaa
              </ControlButton>
            </footer>
          </>
        )}
      </div>
    </Surface>
  );
}
