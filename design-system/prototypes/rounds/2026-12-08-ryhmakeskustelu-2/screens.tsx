import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Icon } from "../../../../web/src/components/Icon";
import { Composer } from "../../../../web/src/components/Conversation";
import {
  PersonAvatar,
  SharedCard,
  SharedViewer,
} from "../../../../web/src/components/Multiplayer";
import { Button, Checkbox } from "../../../../web/src/components/Primitives";
import { useText } from "../../../../web/src/i18n";
import { multiplayerText } from "../../../../web/src/text/multiplayer";
import {
  Agent,
  ApprovalCardView,
  AsGuest,
  Band,
  Dlg,
  Feed,
  Frame,
  GuestComposer,
  GuestHead,
  InvitePicker,
  Line,
  type Member,
  Me,
  MpMark,
  Other,
  OwnerComposer,
  OwnerHead,
  PeoplePanel,
  PersonRow,
  Rail,
  type RailSection,
  Strip,
  useToast,
} from "./parts";
import {
  CONV,
  CONV2,
  MSG,
  NAME,
  NAMES,
  OPS,
  OSKARI_CONV,
  P,
  SERVER_MODEL,
  T,
  type Who,
  WS,
} from "./text";

export type ColKey = "now" | "1" | "2" | "12";
export type Col = {
  key: ColKey;
  name: string;
  diff: string;
  desk: () => ReactNode;
  phone?: () => ReactNode;
};
export type Screen = {
  id: string;
  title: string;
  who: string;
  phone: boolean;
  intro: string;
  situations?: readonly string[];
  cols: Col[];
};
type V = "now" | "1" | "2";

export const Situation = createContext(0);
const useSituation = () => useContext(Situation);

const hue = (w: Who) =>
  ({ aino: 1, ville: 3, maija: 5, oskari: 7 })[w] as number;

/** Small avatar row (production PersonAvatar). */
function Faces({
  who,
  here = ["aino", "ville"],
}: {
  who: Who[];
  here?: Who[];
}) {
  return (
    <span className="ah-mp-stack">
      {who.map((w) => (
        <PersonAvatar
          key={w}
          subject={P[w].subject}
          name={P[w].name}
          presence={here.includes(w) ? "here" : "away"}
        />
      ))}
    </span>
  );
}

/** Measures an element's height and prints it, so header heights compare. */
function Height({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(() =>
      setH(Math.round(el.getBoundingClientRect().height)),
    );
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return (
    <>
      <div ref={ref} className="mv-measured">
        {children}
      </div>
      <p className="mv-measure" data-testid="head-height">
        {label}: {h} px
      </p>
    </>
  );
}

// ======================================================================
// 1 · Name
// ======================================================================

function Spot({ cap, children }: { cap: string; children: ReactNode }) {
  return (
    <figure className="mv-spot">
      <figcaption>{cap}</figcaption>
      <div>{children}</div>
    </figure>
  );
}

function NameSpots({ now }: { now?: boolean }) {
  const sit = useSituation();
  const n = NAMES[sit] ?? NAME;
  const toast = useToast();
  const t = useText(multiplayerText);
  return (
    <div className="mv-spots" data-testid={now ? "name-now" : "name-new"}>
      <Spot cap="Työtilan otsake">
        <div className="mv-wsactions">
          <Button
            size="row"
            variant="secondary"
            label="Uusi keskustelu"
            onPress={() => toast(T.notInRound)}
          />
          {now ? (
            <span className="mv-muted">Ei omaa painiketta</span>
          ) : (
            <Button
              data-testid="name-new-button"
              size="row"
              variant="secondary"
              label={n.newBtn}
              onPress={() => toast(`${n.newBtn}: avaa kutsuikkunan (ruutu 4).`)}
            />
          )}
        </div>
      </Spot>
      <Spot cap="Kutsu (omistaja)">
        <strong className="mv-spot-title">
          {now ? t.inviteTitle : n.inviteTo}
        </strong>
        <p className="mv-muted">
          {now
            ? "Ihmisrivin Kutsu jokaisessa keskustelussa."
            : `Keskustelun otsakkeessa Kutsu, ja keskustelu merkitään: `}
          {now ? null : <MpMarkNamed label={n.short} />}
        </p>
      </Spot>
      <Spot cap="Sivupalkki (kutsuttu)">
        {now ? (
          <p className="mv-railmini">
            <span className="mv-railhead">{T.sec.shared}</span>
            <span className="mv-railrow">
              <PersonAvatar subject="share:aino" name={P.aino.name} />
              {P.aino.name} <span className="ah-mp-badge">{t.inviteBadge}</span>
            </span>
          </p>
        ) : (
          <p className="mv-railmini">
            <span className="mv-railhead">{T.sec.invites}</span>
            <span className="mv-railrow">
              <Icon name="mail" />
              {n.invited(P.aino.first)}
            </span>
          </p>
        )}
      </Spot>
      <Spot cap="Asetukset">
        {now ? (
          <p className="mv-muted">
            Kokeilut: <strong>Muut ihmiset keskustelussa</strong>. Puheessa,
            issueissa ja suunnitelmissa ”moninpeli” / ”multiplayer”.
          </p>
        ) : (
          <p className="mv-muted">
            Kokeilut: <strong>{n.setting}</strong>. Ylläpito:{" "}
            <strong>{n.modelSetting}</strong> <code>{SERVER_MODEL}</code>{" "}
            (palvelimen avain).
          </p>
        )}
      </Spot>
      {now ? null : (
        <p className="mv-namewhy" data-testid="name-why">
          <strong>
            {n.fi} / {n.en}.
          </strong>{" "}
          {n.why}
        </p>
      )}
    </div>
  );
}

function MpMarkNamed({ label }: { label: string }) {
  return (
    <span className="mv-mpmark">
      <Icon name="users" />
      {label}
    </span>
  );
}

const S1: Screen = {
  id: "nimi",
  title: "Nimi",
  who: "Neljä paikkaa, joissa nimi näkyy",
  phone: false,
  intro:
    "Kolme ehdokasta nimeksi. Valitse ehdokas yläpuolelta, niin näet sen painikkeessa, kutsussa, sivupalkissa ja asetuksissa. Johtava ehdokas on ensimmäinen, ja sitä käytetään sivun muissa ruuduissa.",
  situations: NAMES.map((n) => `${n.fi} / ${n.en}`),
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Käyttöliittymässä ei ole yhtä nimeä: kokeilu on ”Muut ihmiset keskustelussa”, kutsu on ”Kutsu keskusteluun” ja kutsuttu näkee ”Jaettu kanssasi”. Puheessa nimi on moninpeli.",
      desk: () => <NameSpots now />,
    },
    {
      key: "12",
      name: "Ehdokkaat",
      diff: "Johtava ehdokas Ryhmäkeskustelu / Group conversation: tuttu, ei sekoitu Jaa-linkkeihin eikä Jaettu kanssasi -osioon, ja lyhyt muoto ”Ryhmä” mahtuu sivupalkkiin.",
      desk: () => <NameSpots />,
    },
  ],
};

// ======================================================================
// 2 · Pending invitations in the rail
// ======================================================================

type Invite = { id: string; owner: Who; conv: string; at: string };
const INVITES: Invite[] = [
  { id: "i1", owner: "aino", conv: CONV, at: "14.20" },
  { id: "i2", owner: "aino", conv: CONV2, at: "14.26" },
];

const GUEST_OWN: RailSection = {
  title: T.sec.yours,
  rows: [{ id: "v-own", title: "Pihakirpputorin mainos", attention: "Vastaus" }],
};
const GUEST_QUIET: RailSection = {
  title: T.sec.quiet,
  rows: [{ id: "v-q", title: "Vuokrasopimuksen tarkistus" }],
};

function InvitesNow({ sit }: { sit: number }) {
  const t = useText(multiplayerText);
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <div className="mv-rail-only" data-testid="invites-now">
      <Rail sections={[GUEST_OWN, GUEST_QUIET]} />
      <nav className="ah-mp-rail mv-rail-pad" aria-label={t.sharedWithYou}>
        <h2>{t.sharedWithYou}</h2>
        {INVITES.map((i) => (
          // biome-ignore lint/a11y/useValidAnchor: simulated navigation.
          <a
            key={i.id}
            href="#"
            data-testid={`now-invite-${i.id}`}
            onClick={(e) => {
              e.preventDefault();
              setOpened(i.id);
            }}
          >
            <PersonAvatar subject={`share:${i.owner}`} name={P[i.owner].name} />
            <span>{P[i.owner].name}</span>
            <span className="ah-mp-badge">{t.inviteBadge}</span>
          </a>
        ))}
      </nav>
      {opened ? (
        <div className="mv-opened" data-testid="now-opened">
          {sit === 1 && opened === "i2" ? (
            <>
              <strong>{t.unavailable}</strong>
              <p>{t.unavailableDetail}</p>
            </>
          ) : (
            <>
              <strong>{t.invitedBy(P.aino.name)}</strong>
              <p>
                Kumpi kutsu tämä oli? Nimi näkyy vasta kutsusivulla:{" "}
                {INVITES.find((i) => i.id === opened)?.conv}.
              </p>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function InvitesOwnSection({ sit }: { sit: number }) {
  const toast = useToast();
  const [joined, setJoined] = useState<string[]>([]);
  const [later, setLater] = useState<string[]>([]);
  const [staleSeen, setStaleSeen] = useState(false);
  useEffect(() => {
    setStaleSeen(false);
    if (sit !== 1) return;
    const id = setTimeout(() => setStaleSeen(true), 8000);
    return () => clearTimeout(id);
  }, [sit]);
  const live = INVITES.filter(
    (i) =>
      !joined.includes(i.id) &&
      !later.includes(i.id) &&
      !(sit === 1 && i.id === "i2"),
  );
  const joinedRows = INVITES.filter((i) => joined.includes(i.id)).map((i) => ({
    id: `j-${i.id}`,
    title: i.conv,
    mp: true,
    note: P[i.owner].first,
  }));
  return (
    <div className="mv-rail-only" data-testid="invites-1">
      <section className="mv-invites" aria-label={T.sec.invites}>
        {live.length || (sit === 1 && !staleSeen) || later.length ? (
          <h2 className="ah-rail-section-head">
            {T.sec.invites} {live.length ? <span>{live.length}</span> : null}
          </h2>
        ) : null}
        <ul>
          {live.map((i) => (
            <li key={i.id} className="mv-invite-row" data-testid="invite-row">
              <Icon name="mail" />
              <span className="mv-invite-text">
                <strong>{T.inviteRow(P[i.owner].first, i.conv)}</strong>
                <span>
                  {T.invitedYou} · {i.at}
                </span>
              </span>
              <span className="mv-invite-actions">
                <Button
                  data-testid={`join-${i.id}`}
                  size="row"
                  variant="secondary"
                  label={T.join}
                  onPress={() => {
                    setJoined((x) => [...x, i.id]);
                    toast(`Liityit: ${i.conv}. Rivi on nyt Hiljaiset-osiossa.`);
                  }}
                />
                <Button
                  data-testid={`later-${i.id}`}
                  size="row"
                  variant="quiet"
                  label={T.notNow}
                  onPress={() => setLater((x) => [...x, i.id])}
                />
              </span>
            </li>
          ))}
          {sit === 1 && !staleSeen ? (
            <li className="mv-invite-row mv-stale" data-testid="stale-row">
              <Icon name="archive" />
              <span className="mv-invite-text">
                <strong>{T.inviteRow(P.aino.first, CONV2)}</strong>
                <span>{T.staleArchived(P.aino.first)}</span>
              </span>
              <button
                type="button"
                className="mv-x"
                aria-label="Poista listalta"
                data-testid="stale-dismiss"
                onClick={() => setStaleSeen(true)}
              >
                <Icon name="cross" />
              </button>
            </li>
          ) : null}
          {later.length ? (
            <li className="mv-invite-later">
              {later.length} kutsua odottaa · <em>Ei nyt</em> siirsi ne tänne
            </li>
          ) : null}
        </ul>
      </section>
      <Rail
        sections={[
          GUEST_OWN,
          { ...GUEST_QUIET, rows: [...joinedRows, ...GUEST_QUIET.rows] },
        ]}
      />
    </div>
  );
}

function InvitesAsTurn({ sit }: { sit: number }) {
  const toast = useToast();
  const [joined, setJoined] = useState<string[]>([]);
  const [gone, setGone] = useState(false);
  useEffect(() => setGone(false), [sit]);
  const live = INVITES.filter(
    (i) => !joined.includes(i.id) && !(sit === 1 && i.id === "i2"),
  );
  return (
    <div className="mv-rail-only" data-testid="invites-2">
      <section className="ah-now mv-rail-pad" aria-label={T.sec.yours}>
        <h2 className="ah-rail-section-head">{T.sec.yours}</h2>
        <ul className="mv-invite-cards">
          {live.map((i) => (
            <li key={i.id} className="mv-invite-card" data-testid="invite-card">
              <span className="mv-invite-kicker">
                <Icon name="users" /> Kutsu {NAME.fi.toLowerCase()}un
              </span>
              <strong>{i.conv}</strong>
              <span className="mv-invite-from">
                <PersonAvatar subject={P[i.owner].subject} name={P[i.owner].name} />
                {P[i.owner].first} kutsui sinut {i.at} · mukana{" "}
                {i.id === "i1" ? "Aino, Maija" : "Aino"}
              </span>
              <Button
                data-testid={`card-join-${i.id}`}
                size="row"
                variant="secondary"
                label={T.join}
                onPress={() => {
                  setJoined((x) => [...x, i.id]);
                  toast(`Liityit: ${i.conv}.`);
                }}
              />
            </li>
          ))}
        </ul>
        {sit === 1 && !gone ? (
          <p className="mv-gone" data-testid="invite-gone" role="status">
            Yksi kutsu poistui: {T.staleArchived(P.aino.first)}{" "}
            <button
              type="button"
              className="mv-linkbtn"
              data-testid="invite-gone-ok"
              onClick={() => setGone(true)}
            >
              Selvä
            </button>
          </p>
        ) : null}
      </section>
      <Rail
        sections={[
          { ...GUEST_OWN, title: "" },
          {
            ...GUEST_QUIET,
            rows: [
              ...INVITES.filter((i) => joined.includes(i.id)).map((i) => ({
                id: `j-${i.id}`,
                title: i.conv,
                mp: true,
                note: P[i.owner].first,
              })),
              ...GUEST_QUIET.rows,
            ],
          },
        ]}
      />
    </div>
  );
}

function InviteRail({ variant, phone }: { variant: V; phone?: boolean }) {
  const sit = useSituation();
  return (
    <Frame
      phone={phone}
      label={`${T.guestEyes(P.ville.first)} · sivupalkki`}
      testId={`invites-frame-${variant}`}
    >
      {variant === "now" ? (
        <InvitesNow key={sit} sit={sit} />
      ) : variant === "1" ? (
        <InvitesOwnSection key={sit} sit={sit} />
      ) : (
        <InvitesAsTurn key={sit} sit={sit} />
      )}
    </Frame>
  );
}

const S2: Screen = {
  id: "kutsut",
  title: "Kutsut sivupalkissa",
  who: "Ville, jonka Aino kutsui kahteen keskusteluun",
  phone: true,
  intro:
    "Kaksi kutsua samalta ihmiseltä, ja toinen tilanne, jossa Aino on arkistoinut toisen keskustelun. Avaa kutsu tai liity, niin näet mitä tapahtuu.",
  situations: T.scenario2,
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Jaettu kanssasi näyttää kutsujan nimen ja merkin Kutsu, joten kaksi Ainon kutsua ovat samannäköiset. Vanhentunut kutsu jää listaan ja avautuu ilmoitukseen ”Keskustelu ei ole saatavilla”.",
      desk: () => <InviteRail variant="now" />,
      phone: () => <InviteRail variant="now" phone />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Kutsut on oma osio ylimpänä. Rivillä on kirjekuori, ”Aino: keskustelun nimi”, ”kutsui sinut · aika” sekä Liity ja Ei nyt. Vanhentunut kutsu näyttää syyn hetken ja poistuu itsestään.",
      desk: () => <InviteRail variant="1" />,
      phone: () => <InviteRail variant="1" phone />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Kutsu on Sinun vuorosi -osiossa korttina, jossa ovat keskustelun nimi, kutsuja, mukana olevat ja Liity. Vanhentunut kutsu ei näy, ja sen tilalla on yksi rivi syystä.",
      desk: () => <InviteRail variant="2" />,
      phone: () => <InviteRail variant="2" phone />,
    },
  ],
};

// ======================================================================
// 3 · The whole rail as one scroll area; which conversation is current
// ======================================================================

const MANY_YOURS = [
  { id: "y1", title: "Jäsenkirjeen luonnos", attention: "Vastaus" },
  { id: "y2", title: "Budjettitaulukon kaavat", attention: "Kysymys" },
];
const MANY_RUNNING = [
  { id: "c-mp", title: CONV, mp: true, activity: "working" as const },
  { id: "r2", title: "Kuvagalleria kevääksi", activity: "working" as const },
];
const MANY_QUIET = [
  CONV2,
  "Vuosikokouksen pöytäkirja",
  "Saunavuorojen varauslista",
  "Uutiskirjeen pohja",
  "Kesäleirin ilmoitus",
  "Tilinpäätöksen liitteet",
  "Avustushakemus 2027",
  "Sivujen saavutettavuus",
  "Kuvien pakkaus",
  "Yhteystietolomake",
].map((title, i) => ({ id: `q${i}`, title }));
const MANY_WS = [
  "kylayhdistys-sivut",
  "talkoot-2027",
  "jasenrekisteri",
  "uutiskirje",
  "kesateatteri",
  "saunavuorot",
  "kirjanpito-apu",
  "avustukset",
  "kuvapankki",
  "lomakepohjat",
  "vuosikertomus",
  "kotisivu-vanha",
];

type Sec = { id: string; title: string; body: ReactNode; count: number };

function WsList() {
  return (
    <ul className="mv-ws">
      {MANY_WS.map((w) => (
        <li key={w}>
          <Icon name="folder" />
          <code>{w}</code>
        </li>
      ))}
    </ul>
  );
}

function sectionsFor(current: string, strong: boolean): Sec[] {
  const mark = (rows: { id: string }[]) =>
    rows.map((r) => ({ ...r, selected: r.id === current }));
  const rail = (title: string, rows: Parameters<typeof mark>[0]) => (
    <Rail
      sections={[{ title: "", rows: mark(rows) as RailSection["rows"] }]}
    />
  );
  void strong;
  return [
    { id: "yours", title: T.sec.yours, body: rail("", MANY_YOURS), count: 2 },
    {
      id: "running",
      title: T.sec.running,
      body: rail("", MANY_RUNNING),
      count: 2,
    },
    { id: "quiet", title: T.sec.quiet, body: rail("", MANY_QUIET), count: 10 },
    { id: "ws", title: T.sec.workspaces, body: <WsList />, count: 12 },
  ];
}

function OneScrollRail({ variant }: { variant: V }) {
  const [current, setCurrent] = useState("c-mp");
  const box = useRef<HTMLDivElement>(null);
  const secs = sectionsFor(current, variant !== "now");
  const jump = (id: string) => {
    const root = box.current;
    const el = root?.querySelector(`[data-sec="${id}"]`) as HTMLElement | null;
    if (root && el) root.scrollTop = el.offsetTop - (variant === "2" ? 74 : 0);
  };
  const pick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest(
      "[data-testid^='agent-item-'] a",
    );
    if (!a) return;
    e.preventDefault();
    const id = a
      .closest("[data-testid^='agent-item-']")
      ?.getAttribute("data-testid")
      ?.slice("agent-item-".length);
    if (id) setCurrent(id);
  };
  const title =
    [...MANY_YOURS, ...MANY_RUNNING, ...MANY_QUIET].find(
      (r) => r.id === current,
    )?.title ?? current;
  const mp = current === "c-mp";
  if (variant === "now")
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: simulated navigation.
      <div className="mv-split" onClickCapture={pick} data-testid="rail-split">
        <div className="mv-split-part" style={{ maxHeight: 132 }}>
          <h2 className="ah-rail-section-head">{T.sec.invites}</h2>
          <p className="mv-railrow mv-railrow-pad">
            <PersonAvatar subject="share:oskari" name={P.oskari.name} />
            {P.oskari.name} <span className="ah-mp-badge">Kutsu</span>
          </p>
          {secs.slice(0, 2).map((s) => (
            <section key={s.id}>
              <h2 className="ah-rail-section-head">{s.title}</h2>
              {s.body}
            </section>
          ))}
        </div>
        <div className="mv-split-part" style={{ maxHeight: 150 }}>
          <h2 className="ah-rail-section-head">{secs[2].title}</h2>
          {secs[2].body}
        </div>
        <div className="mv-split-part" style={{ maxHeight: 120 }}>
          <h2 className="ah-rail-section-head">{secs[3].title}</h2>
          {secs[3].body}
        </div>
        <ConvFoot title={title} mp={mp} variant="now" />
      </div>
    );
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: simulated navigation.
    <div
      className={`mv-onescroll mv-onescroll-${variant}`}
      onClickCapture={pick}
      data-testid={`rail-one-${variant}`}
    >
      <div className="mv-onescroll-box" ref={box}>
        {variant === "2" ? (
          <div className="mv-pinned" data-testid="rail-pinned">
            <nav className="mv-jumps" aria-label="Siirry osioon">
              {[
                { id: "invites", title: T.sec.invites, count: 1 },
                ...secs,
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`jump-${s.id}`}
                  onClick={() => jump(s.id)}
                >
                  {s.title} <span>{s.count}</span>
                </button>
              ))}
            </nav>
            <p className="mv-here">
              <span className="mv-here-k">{T.youAreHere}</span>
              {mp ? <Icon name="users" /> : null}
              <strong>{title}</strong>
            </p>
          </div>
        ) : null}
        <section data-sec="invites">
          <h2 className="ah-rail-section-head mv-sticky">{T.sec.invites}</h2>
          <p className="mv-railrow mv-railrow-pad">
            <Icon name="mail" /> Oskari: {OSKARI_CONV}
          </p>
        </section>
        {secs.map((s) => (
          <section key={s.id} data-sec={s.id}>
            <h2 className="ah-rail-section-head mv-sticky">
              {s.title} <span className="mv-count">{s.count}</span>
            </h2>
            {s.body}
          </section>
        ))}
      </div>
      <ConvFoot title={title} mp={mp} variant={variant} />
    </div>
  );
}

/** The bottom of the frame: the open conversation's composer, which in
 * direction 1 names the conversation and who reads it. */
function ConvFoot({
  title,
  mp,
  variant,
}: {
  title: string;
  mp: boolean;
  variant: V;
}) {
  return (
    <div className="mv-convfoot" data-testid={`convfoot-${variant}`}>
      <p className="mv-convfoot-title">
        {mp && variant !== "now" ? <Icon name="users" /> : null}
        <strong>{title}</strong>
      </p>
      <div className="mv-fakefield">
        {variant === "1"
          ? T.writeTo(title)
          : "Kirjoita viesti…"}
      </div>
      {variant === "1" && mp ? (
        <p className="mv-seen">
          <Faces who={["aino", "ville", "maija"]} />{" "}
          {T.seenBy("Aino (sinä), Ville, Maija")}
        </p>
      ) : null}
    </div>
  );
}

function RailScroll({ variant }: { variant: V }) {
  return (
    <Frame
      label={`${T.ownerEyes(P.aino.first)} · sivupalkki`}
      testId={`rail-frame-${variant}`}
    >
      <OneScrollRail variant={variant} />
    </Frame>
  );
}

const S3: Screen = {
  id: "sivupalkki",
  title: "Sivupalkki yhtenä vierityksenä",
  who: "Aino, jolla on paljon keskusteluja ja työtiloja",
  phone: false,
  intro:
    "Vieritä sivupalkkia ja valitse toinen keskustelu: alareunan kenttä seuraa valintaa. Puhelimen valikko on oma työnsä (phone-rail-nav-crowds-lists), joten tämä ruutu on vain työpöydälle.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Osiot vierivät erikseen. Kun keskusteluja on paljon, jokaisesta jää ohut siivu, jota ei voi suurentaa. Avoin keskustelu erottuu vain taustavärillä, ja kenttä ei kerro, mihin keskusteluun kirjoitat.",
      desk: () => <RailScroll variant="now" />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Koko sivupalkki vierii yhtenä, ja osioiden otsikot jäävät yläreunaan vierittäessä. Avoimella rivillä on vahva reuna. Kentässä lukee keskustelun nimi, ja ryhmäkeskustelussa sen alla näkyy, ketkä viestin näkevät.",
      desk: () => <RailScroll variant="1" />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Koko sivupalkki vierii yhtenä. Yläreunaan on kiinnitetty osiolista määrineen (klikkaus siirtää osioon) ja avoin keskustelu, joten se näkyy, vaikka sen rivi olisi vierinyt pois.",
      desk: () => <RailScroll variant="2" />,
    },
  ],
};

// ======================================================================
// 4 · Invite button and the invite moment (owner)
// ======================================================================

type Inv = { who: Who; state: "joined" | "invited"; here?: boolean };

function InviteNow() {
  const [open, setOpen] = useState(true);
  const [invited, setInvited] = useState<Who[]>(["maija"]);
  return (
    <Frame label={T.ownerEyes(P.aino.first)}>
      <section className="ah-conversation-frame mv-conv">
        <OwnerHead />
        <Band
          members={[
            { who: "ville", state: "joined", role: "participant", here: true },
            ...invited.map(
              (w): Member => ({ who: w, state: "invited", role: "participant" }),
            ),
          ]}
          onOpen={() => setOpen(true)}
          onInvite={() => setOpen(true)}
        />
        <Feed>
          <Me text={MSG.ainoStart} />
          <Agent text={MSG.agentStartShort} />
        </Feed>
      </section>
      {open ? (
        <InvitePicker
          invited={["ville", ...invited]}
          onInvite={(w) => setInvited((x) => [...x, w])}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </Frame>
  );
}

function CompactOwnerHead({
  people,
  onInvite,
  onPeople,
  extra,
}: {
  people: Who[];
  onInvite?: () => void;
  onPeople?: () => void;
  extra?: ReactNode;
}) {
  return (
    <header className="mv-chead" data-testid="compact-head">
      <span className="mv-chead-title">
        <Icon name="users" />
        <strong>{CONV}</strong>
        <code>{WS}</code>
      </span>
      {onPeople ? (
        <button
          type="button"
          className="mv-chead-people"
          data-testid="head-people"
          onClick={onPeople}
        >
          <Icon name="users" /> {T.peopleTitle} {people.length}
        </button>
      ) : (
        <Faces who={people} here={["aino", "ville"]} />
      )}
      {onInvite ? (
        <Button
          data-testid="head-invite"
          size="row"
          variant="secondary"
          label="Kutsu"
          onPress={onInvite}
        />
      ) : null}
      {extra}
    </header>
  );
}

function InviteDialog1({
  list,
  onAdd,
  onClose,
}: {
  list: Inv[];
  onAdd: (w: Who) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const others = (["ville", "maija", "oskari"] as Who[]).filter(
    (w) =>
      !list.some((m) => m.who === w) &&
      P[w].name.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <Dlg title={NAME.inviteTo} testId="invite1" onClose={onClose}>
      <p className="mv-dlg-sub">
        Kutsutut näkevät koko keskustelun liityttyään, myös aiemmat viestit.
        Agentti vastaa heille palvelimen mallilla (<code>{SERVER_MODEL}</code>
        ). Tiedostosi ja yhteytesi eivät ole heidän käytössään.
      </p>
      <h3 className="mv-h3">Mukana</h3>
      <ul className="ah-mp-list">
        <li>
          <PersonAvatar subject={P.aino.subject} name={P.aino.name} presence="here" />
          <span className="ah-mp-person">
            <strong>{P.aino.name}</strong>
            <span>sinä · omistaja</span>
          </span>
        </li>
        {list.map((m) => (
          <li key={m.who} data-testid={`in-${m.who}`}>
            <PersonAvatar
              subject={P[m.who].subject}
              name={P[m.who].name}
              presence={m.state === "invited" ? "invited" : m.here ? "here" : "away"}
            />
            <span className="ah-mp-person">
              <strong>{P[m.who].name}</strong>
              <span>
                {m.state === "invited"
                  ? T.invitedNotJoined
                  : m.here
                    ? T.here
                    : T.away("20 min")}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <h3 className="mv-h3">Kutsu lisää</h3>
      <label className="mv-search">
        Hae nimellä
        <input
          data-testid="invite1-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Hae palvelimen käyttäjistä"
        />
      </label>
      <ul className="ah-mp-list">
        {others.map((w) => (
          <li key={w}>
            <PersonAvatar subject={P[w].subject} name={P[w].name} />
            <span className="ah-mp-person">
              <strong>{P[w].name}</strong>
            </span>
            <span className="ah-mp-row-actions">
              <Button
                data-testid={`invite1-add-${w}`}
                size="row"
                variant="secondary"
                label="Kutsu"
                onPress={() => onAdd(w)}
              />
            </span>
          </li>
        ))}
        {!others.length ? (
          <li className="mv-muted">Ei muita palvelimen käyttäjiä.</li>
        ) : null}
      </ul>
    </Dlg>
  );
}

function InviteP() {
  const [open, setOpen] = useState(true);
  const [list, setList] = useState<Inv[]>([
    { who: "ville", state: "joined", here: true },
    { who: "maija", state: "invited" },
  ]);
  const [sent, setSent] = useState<Who | null>(null);
  return (
    <Frame label={T.ownerEyes(P.aino.first)}>
      <section className="ah-conversation-frame mv-conv">
        <CompactOwnerHead
          people={["aino", ...list.map((m) => m.who)]}
          onInvite={() => setOpen(true)}
        />
        <Feed>
          <Me text={MSG.ainoStart} />
          <Agent text={MSG.agentStartShort} />
          {sent ? (
            <Line
              text={`Kutsuit henkilön ${P[sent].name}. Hän näkee kutsun sivupalkin Kutsut-osiossa.`}
            />
          ) : null}
        </Feed>
        <OwnerComposer />
      </section>
      {open ? (
        <InviteDialog1
          list={list}
          onAdd={(w) => {
            setList((x) => [...x, { who: w, state: "invited" }]);
            setSent(w);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </Frame>
  );
}

function SidePeople({
  list,
  onAdd,
  children,
}: {
  list: Inv[];
  onAdd?: (w: Who) => void;
  children?: ReactNode;
}) {
  const [q, setQ] = useState("");
  const others = (["ville", "maija", "oskari"] as Who[]).filter(
    (w) =>
      !list.some((m) => m.who === w) &&
      (!q || P[w].name.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <PeoplePanel>
      <PersonRow who="aino" sub="sinä · omistaja" />
      {list.map((m) => (
        <PersonRow
          key={m.who}
          who={m.who}
          sub={
            m.state === "invited"
              ? T.invitedNotJoined
              : m.here
                ? T.here
                : T.away("20 min")
          }
        />
      ))}
      {onAdd ? (
        <>
          <label className="mv-search">
            Lisää ihminen
            <input
              data-testid="side-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Hae nimellä"
            />
          </label>
          <ul className="mv-suggest">
            {others.map((w) => (
              <li key={w}>
                <PersonAvatar subject={P[w].subject} name={P[w].name} />
                <span>{P[w].name}</span>
                <Button
                  data-testid={`side-add-${w}`}
                  size="row"
                  variant="secondary"
                  label="Kutsu"
                  onPress={() => onAdd(w)}
                />
              </li>
            ))}
          </ul>
          <p className="mv-side-note">
            Kutsutut näkevät koko keskustelun. Agentti käyttää palvelimen mallia.
          </p>
        </>
      ) : null}
      {children}
    </PeoplePanel>
  );
}

function InviteSide() {
  const [list, setList] = useState<Inv[]>([
    { who: "ville", state: "joined", here: true },
    { who: "maija", state: "invited" },
  ]);
  return (
    <Frame label={T.ownerEyes(P.aino.first)}>
      <div className="mv-with-side">
        <section className="ah-conversation-frame mv-conv mv-main-col">
          <CompactOwnerHead
            people={["aino", ...list.map((m) => m.who)]}
            onPeople={() => {}}
          />
          <Feed>
            <Me text={MSG.ainoStart} />
            <Agent text={MSG.agentStartShort} />
          </Feed>
          <OwnerComposer />
        </section>
        <SidePeople
          list={list}
          onAdd={(w) => setList((x) => [...x, { who: w, state: "invited" }])}
        />
      </div>
    </Frame>
  );
}

const S4: Screen = {
  id: "kutsu",
  title: "Kutsu ja kutsuhetki",
  who: "Aino kutsuu; Ville on mukana, Maija kutsuttu",
  phone: false,
  intro:
    "Kutsu Oskari. Ikkunasta tai paneelista näkee, ketkä ovat jo mukana ja kuka ei ole vielä liittynyt.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Kutsu on ihmisrivillä otsakkeen alla. Ikkuna listaa palvelimen käyttäjät ja merkitsee kutsutut, mutta ei kerro, kuka on paikalla, eikä sitä, että kutsuttu näkee aiemmat viestit.",
      desk: () => <InviteNow />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Kutsu on otsakkeen rivillä kasvojen vieressä. Ikkunassa ovat ensin Mukana (tila: paikalla, poissa, ei vielä liittynyt), sitten haku ja Kutsu lisää. Kutsun jälkeen keskusteluun tulee rivi siitä, missä kutsuttu sen näkee.",
      desk: () => <InviteP />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Kutsu ei avaa ikkunaa: Ihmiset-paneelissa ovat mukana olevat tiloineen ja niiden alla haku, josta kutsu lähtee suoraan.",
      desk: () => <InviteSide />,
    },
  ],
};

// ======================================================================
// 5 · Messages with several people
// ======================================================================

type Said =
  | { k: "aino" | "ville" | "maija" | "oskari"; text: string; time: string }
  | { k: "agent"; to: Who; text: string; short: string; time: string };

const HIST: Said[] = [
  { k: "aino", text: MSG.ainoStart, time: "14.02" },
  {
    k: "agent",
    to: "aino",
    text: MSG.agentStartLong,
    short: MSG.agentStartShort,
    time: "14.03",
  },
  { k: "ville", text: MSG.villeAsk, time: "14.05" },
  {
    k: "agent",
    to: "ville",
    text: MSG.agentVilleLong,
    short: MSG.agentVilleShort,
    time: "14.05",
  },
  { k: "maija", text: MSG.maijaAgent, time: "14.06" },
  {
    k: "agent",
    to: "maija",
    text: MSG.agentMaija,
    short: MSG.agentMaija,
    time: "14.06",
  },
];

function FoldAgent({
  s,
  viewer,
  variant,
}: {
  s: Extract<Said, { k: "agent" }>;
  viewer: Who;
  variant: V;
}) {
  const [open, setOpen] = useState(false);
  const lines = s.text.split("\n").filter(Boolean).length;
  const long = lines > 2;
  if (variant === "now") return <Agent text={s.text} time={s.time} />;
  const to =
    s.to === viewer ? T.answerToYou : T.answerTo(P[s.to].first);
  const above = (
    <p className="mv-replyto" data-testid="reply-to">
      <PersonAvatar subject={P[s.to].subject} name={P[s.to].name} />
      {to}
    </p>
  );
  return (
    <Agent
      text={open || !long ? s.text : s.short}
      time={s.time}
      above={
        <>
          {above}
          {long ? (
            <button
              type="button"
              className="mv-fold"
              data-testid={`fold-toggle-${s.time}`}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? T.showLess : T.showAll(lines)}
            </button>
          ) : null}
        </>
      }
    />
  );
}

function PairFeed({
  hist,
  viewer,
  guest,
}: {
  hist: Said[];
  viewer: Who;
  guest: boolean;
}) {
  const out: ReactNode[] = [];
  for (let i = 0; i < hist.length; i++) {
    const s = hist[i];
    if (s.k === "agent") continue;
    const next = hist[i + 1];
    const human = humanItem(s, viewer, guest, `h${i}`);
    if (next?.k === "agent") {
      out.push(
        <li
          key={`p${i}`}
          className="mv-pair"
          data-testid="request-pair"
          style={
            { "--mv-hue": `var(--ah-glyph-${hue(s.k as Who)})` } as React.CSSProperties
          }
        >
          <ol className="ah-feed">
            {human}
            <PairAnswer s={next} />
          </ol>
        </li>,
      );
      i++;
    } else out.push(human);
  }
  return <>{out}</>;
}

function PairAnswer({ s }: { s: Extract<Said, { k: "agent" }> }) {
  const [open, setOpen] = useState(false);
  const long = s.text.split("\n").filter(Boolean).length > 2;
  if (!long || open)
    return (
      <Agent
        text={s.text}
        time={s.time}
        above={
          long ? (
            <button
              type="button"
              className="mv-fold"
              onClick={() => setOpen(false)}
            >
              {T.showLess}
            </button>
          ) : undefined
        }
      />
    );
  return (
    <li>
      <button
        type="button"
        className="mv-agentline"
        data-testid={`pair-open-${s.time}`}
        onClick={() => setOpen(true)}
      >
        <Icon name="agent" />
        <span>
          <strong>Agentti:</strong> {s.short}
        </span>
        <span className="mv-agentline-open">{T.open}</span>
      </button>
    </li>
  );
}

function humanItem(
  s: Exclude<Said, { k: "agent" }>,
  viewer: Who,
  guest: boolean,
  key: string,
): ReactNode {
  const who = s.k as Who;
  if (!guest && who === "aino")
    return <Me key={key} text={s.text} time={s.time} />;
  return (
    <Other
      key={key}
      who={who}
      text={s.text}
      time={s.time}
      role={who === "aino" ? "owner" : "participant"}
    />
  );
  void viewer;
}

function MsgFeed({
  hist,
  viewer,
  guest,
  variant,
  top,
}: {
  hist: Said[];
  viewer: Who;
  guest: boolean;
  variant: V;
  top?: ReactNode;
}) {
  if (variant === "2")
    return (
      <Feed>
        {top}
        <PairFeed hist={hist} viewer={viewer} guest={guest} />
      </Feed>
    );
  return (
    <Feed>
      {top}
      {hist.map((s, i) =>
        s.k === "agent" ? (
          <li key={`${i}`} className="mv-li">
            <ol className="ah-feed">
              <FoldAgent s={s} viewer={viewer} variant={variant} />
            </ol>
          </li>
        ) : (
          humanItem(s, viewer, guest, `${i}`)
        ),
      )}
    </Feed>
  );
}

function CatchUpCard({ onClose }: { onClose?: () => void }) {
  return (
    <li>
      <section className="mv-catchup" data-testid="catch-up">
        <header>
          <Icon name="recap" />
          <strong>{T.catchUpTitle(6)}</strong>
          {onClose ? (
            <button
              type="button"
              className="mv-x"
              aria-label={T.close}
              data-testid="catch-up-close"
              onClick={onClose}
            >
              <Icon name="cross" />
            </button>
          ) : null}
        </header>
        <ul>
          {MSG.catchUp.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <p className="mv-side-note">{T.catchUpNote}</p>
      </section>
    </li>
  );
}

function Messages({ variant, phone }: { variant: V; phone?: boolean }) {
  // Desktop: Ville mid-conversation. Phone: Oskari, who just joined.
  const viewer: Who = phone ? "oskari" : "ville";
  const [hist, setHist] = useState<Said[]>(HIST);
  const [catchUp, setCatchUp] = useState(variant === "1" && !!phone);
  const [sheet, setSheet] = useState<"idle" | "making" | "open">(
    variant === "2" && phone ? "open" : "idle",
  );
  useEffect(() => {
    if (sheet !== "making") return;
    const id = setTimeout(() => setSheet("open"), 900);
    return () => clearTimeout(id);
  }, [sheet]);
  const send = (text: string) =>
    setHist((h) => [
      ...h,
      { k: viewer, text, time: "14.12" },
      {
        k: "agent",
        to: viewer,
        text: "Kiitos, otin tämän huomioon. Lomakkeen muutokset odottavat Ainon päätöstä.",
        short: "Kiitos, otin tämän huomioon.",
        time: "14.12",
      },
    ]);
  return (
    <AsGuestOf who={viewer}>
      <Frame phone={phone} label={T.guestEyes(P[viewer].first)}>
        <section className="ah-conversation-frame mv-conv">
          <GuestHead people={["aino", "ville", "maija", "oskari"]}>
            {variant === "2" ? (
              <p className="mv-head-actions">
                <Button
                  data-testid="catch-up-ask"
                  size="row"
                  variant="secondary"
                  label={sheet === "making" ? T.catchUpMaking : T.catchUpBtn}
                  onPress={() => setSheet("making")}
                />
              </p>
            ) : undefined}
          </GuestHead>
          {sheet === "open" ? (
            <section className="mv-sheet" data-testid="catch-up-sheet">
              <header>
                <strong>{T.catchUpSide}</strong>
                <button
                  type="button"
                  className="mv-x"
                  aria-label={T.close}
                  data-testid="catch-up-sheet-close"
                  onClick={() => setSheet("idle")}
                >
                  <Icon name="cross" />
                </button>
              </header>
              <ul>
                {MSG.catchUp.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              <p className="mv-side-note">{T.catchUpNote}</p>
            </section>
          ) : null}
          <MsgFeed
            hist={hist}
            viewer={viewer}
            guest
            variant={variant}
            top={
              catchUp ? (
                <CatchUpCard onClose={() => setCatchUp(false)} />
              ) : undefined
            }
          />
          <GuestComposer onSend={send} />
        </section>
      </Frame>
    </AsGuestOf>
  );
}

/** SharedViewer for any participant (parts' AsGuest is Ville). */
function AsGuestOf({ who, children }: { who: Who; children: ReactNode }) {
  if (who === "ville") return <AsGuest>{children}</AsGuest>;
  return <GuestCtx who={who}>{children}</GuestCtx>;
}

function GuestCtx({ who, children }: { who: Who; children: ReactNode }) {
  return (
    <SharedViewer.Provider
      value={{
        subject: P[who].subject,
        owner: P.aino.name,
        share: "sexampleexampleexampleexample",
        agentId: "pi:example",
        revision: "r1",
      }}
    >
      {children}
    </SharedViewer.Provider>
  );
}

const S5: Screen = {
  id: "viestit",
  title: "Viestit monen kesken",
  who: "Ville työpöydällä kesken keskustelun · Oskari puhelimessa juuri liittyneenä",
  phone: true,
  intro:
    "Omat ja muiden viestit, kenelle agentti vastasi, pitkien vastausten taittaminen ja kooste myöhemmin liittyvälle. Avaa taitettu vastaus tai kirjoita viesti.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Omat viestit oikealla ja muiden vasemmalla nimen ja roolin kanssa (main, multiplayer-message-bubbles). Agentin vastaukset näkyvät kokonaan, eikä niistä näe, kenelle ne ovat. Myöhemmin liittyvä saa koko historian.",
      desk: () => <Messages variant="now" />,
      phone: () => <Messages variant="now" phone />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Vastauksen yllä on ”Vastaus: Ville” (sinulle: ”Vastaus sinulle”), ja pitkä vastaus on taitettu ensimmäiseen virkkeeseen. Liittyvä näkee ensin koosteen aiemmista viesteistä.",
      desk: () => <Messages variant="1" />,
      phone: () => <Messages variant="1" phone />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Ihmisen viesti ja agentin vastaus ovat pari ihmisen värisellä reunalla, ja vastaus on yhden rivin tiivistelmä, jonka voi avata. Otsakkeen Mitä on tapahtunut? tekee koosteen pyynnöstä.",
      desk: () => <Messages variant="2" />,
      phone: () => <Messages variant="2" phone />,
    },
  ],
};

// ======================================================================
// 6 · Addressing
// ======================================================================

type AddrMsg =
  | { k: Who; text: string; time: string; to?: Who | "agent" | "people" }
  | { k: "agent"; text: string; time: string }
  | { k: "line"; text: string };

const ADDR_BASE: AddrMsg[] = [
  { k: "aino", text: MSG.ainoStart, time: "14.02", to: "agent" },
  { k: "agent", text: MSG.agentStartShort, time: "14.03" },
];

function addrHist(variant: V): AddrMsg[] {
  if (variant === "now")
    return [
      ...ADDR_BASE,
      { k: "maija", text: MSG.maijaToVille, time: "14.08" },
      { k: "agent", text: MSG.agentWrong, time: "14.08" },
      { k: "ville", text: MSG.villeToMaija, time: "14.09" },
    ];
  if (variant === "1")
    return [
      ...ADDR_BASE,
      {
        k: "maija",
        text: `@Ville ${MSG.maijaToVille.replace("Ville, ", "")}`,
        time: "14.08",
        to: "ville",
      },
      {
        k: "ville",
        text: `@Maija ${MSG.villeToMaija}`,
        time: "14.09",
        to: "maija",
      },
      {
        k: "maija",
        text: "@agentti onko lasten määrän raja jo tehty?",
        time: "14.10",
        to: "agent",
      },
      {
        k: "agent",
        text: "Tarkistin: ruokavaliot ovat valintoina (`sivut/kevatjuhla.md`), mutta lasten määrällä ei ole vielä ylärajaa. En muuttanut mitään.",
        time: "14.10",
      },
    ];
  return [
    ...ADDR_BASE,
    { k: "maija", text: MSG.maijaToVille, time: "14.08", to: "ville" },
    { k: "line", text: T.agentLeft(P.ville.first) },
    { k: "ville", text: MSG.villeToMaija, time: "14.09", to: "maija" },
    { k: "line", text: T.agentLeft(P.maija.first) },
    {
      k: "maija",
      text: "Onko lasten määrän raja jo tehty?",
      time: "14.10",
    },
    {
      k: "agent",
      text: "Tarkistin: ruokavaliot ovat valintoina (`sivut/kevatjuhla.md`), mutta lasten määrällä ei ole vielä ylärajaa. En muuttanut mitään.",
      time: "14.10",
    },
  ];
}

const allee = (to: Who | "agent" | "people") =>
  to === "agent"
    ? T.toAgent
    : to === "people"
      ? `${T.toPeople} · ${T.agentSilent}`
      : `${T.toPerson(P[to].first)} · ${T.agentSilent}`;

function AddrFeed({ hist, variant }: { hist: AddrMsg[]; variant: V }) {
  return (
    <Feed>
      {hist.map((m, i) => {
        const key = `${i}`;
        if (m.k === "line") return <Line key={key} text={m.text} testId="agent-left" />;
        if (m.k === "agent") return <Agent key={key} text={m.text} time={m.time} />;
        const tag =
          variant === "1" && m.to ? (
            <p className="mv-addr" data-testid="addr-tag" data-to={m.to}>
              {m.to === "agent" ? <Icon name="agent" /> : <Icon name="users" />}
              {allee(m.to)}
            </p>
          ) : null;
        if (m.k === "aino")
          return (
            <li key={key}>
              <ol className="ah-feed">
                <Me text={m.text} time={m.time} />
              </ol>
              {tag}
            </li>
          );
        return (
          <Other key={key} who={m.k} text={m.text} time={m.time}>
            {tag}
          </Other>
        );
      })}
    </Feed>
  );
}

const MENTIONABLE: { id: Who | "agent"; label: string; sub: string }[] = [
  { id: "agent", label: "agentti", sub: "Agentti vastaa ja voi tehdä töitä" },
  { id: "ville", label: "Ville", sub: "Ville Koski · paikalla" },
  { id: "maija", label: "Maija", sub: "Maija Rinne · poissa 12 min" },
];

function MentionComposer({
  variant,
  onSend,
}: {
  variant: "1" | "2";
  onSend: (text: string, to: Who | "agent" | "people" | undefined) => void;
}) {
  const [draft, setDraft] = useState("");
  const [target, setTarget] = useState<"agent" | "people">("people");
  const m = /(^|\s)@(\w*)$/.exec(draft);
  const q = m?.[2].toLowerCase() ?? "";
  const hits = m ? MENTIONABLE.filter((x) => x.label.toLowerCase().startsWith(q)) : [];
  const mentioned = MENTIONABLE.find((x) =>
    new RegExp(`(^|\\s)@${x.label}\\b`, "i").test(draft),
  );
  const to: Who | "agent" | "people" =
    mentioned?.id ?? (variant === "1" ? target : "people");
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    onSend(text, variant === "1" ? to : mentioned?.id);
    setDraft("");
  };
  const before = (
    <>
      {hits.length ? (
        <ul className="mv-mentions" role="listbox" data-testid="mention-list">
          {hits.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                data-testid={`mention-${h.id}`}
                onClick={() =>
                  setDraft(draft.replace(/@(\w*)$/, `@${h.label} `))
                }
              >
                {h.id === "agent" ? (
                  <Icon name="agent" />
                ) : (
                  <PersonAvatar subject={P[h.id].subject} name={P[h.id].name} />
                )}
                <strong>@{h.label}</strong>
                <span>{h.sub}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {variant === "1" ? (
        <p className="mv-target" data-testid="addr-target">
          <span>Viesti menee:</span>
          {mentioned ? (
            <strong data-testid="addr-target-label">
              {mentioned.id === "agent"
                ? T.toAgent
                : `${T.toPerson(mentioned.label)} · ${T.agentSilent}`}
            </strong>
          ) : (
            <span className="mv-seg" role="radiogroup" aria-label="Kenelle">
              {(["people", "agent"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={target === k}
                  data-testid={`addr-${k}`}
                  onClick={() => setTarget(k)}
                >
                  {k === "agent" ? T.toAgent : `${T.toPeople}`}
                </button>
              ))}
            </span>
          )}
        </p>
      ) : (
        <p className="mv-target mv-muted">{T.mentionHint}</p>
      )}
    </>
  );
  return (
    <ComposerWrap draft={draft} setDraft={setDraft} send={send} before={before} />
  );
}

function ComposerWrap({
  draft,
  setDraft,
  send,
  before,
}: {
  draft: string;
  setDraft: (s: string) => void;
  send: () => void;
  before?: ReactNode;
}) {
  return (
    <Composer
      value={draft}
      onChange={setDraft}
      activity="idle"
      selectedWorkingMode="follow_up"
      editorAvailability={{ state: "enabled" }}
      idlePlaceholder="Kirjoita viesti, @ osoittaa"
      beforeField={before}
      onSendNow={send}
      onSteer={send}
      onFollowUp={send}
      onModeChange={() => {}}
    />
  );
}

function Addressing({ variant }: { variant: V }) {
  const [hist, setHist] = useState<AddrMsg[]>(() => addrHist(variant));
  const send = (text: string, to: Who | "agent" | "people" | undefined) => {
    const add: AddrMsg[] = [{ k: "aino", text, time: "14.12", to }];
    if (variant === "1") {
      if (to === "agent")
        add.push({ k: "agent", text: "Selvä, katson sitä.", time: "14.12" });
    } else if (variant === "2") {
      if (to && to !== "agent" && to !== "people")
        add.push({ k: "line", text: T.agentLeft(P[to].first) });
      else add.push({ k: "agent", text: "Selvä, katson sitä.", time: "14.12" });
    }
    setHist((h) => [...h, ...add]);
  };
  return (
    <Frame label={T.ownerEyes(P.aino.first)}>
      <section className="ah-conversation-frame mv-conv">
        <CompactOwnerHead people={["aino", "ville", "maija"]} />
        {variant !== "now" ? (
          <p className="mv-rule" data-testid="addr-rule">
            {variant === "1" ? T.addrRule1 : T.addrRule2}
          </p>
        ) : null}
        <AddrFeed hist={hist} variant={variant} />
        {variant === "now" ? (
          <OwnerComposer
            onSend={(text) =>
              setHist((h) => [
                ...h,
                { k: "aino", text, time: "14.12" },
                { k: "agent", text: "Selvä, teen sen.", time: "14.12" },
              ])
            }
          />
        ) : (
          <MentionComposer variant={variant} onSend={send} />
        )}
      </section>
    </Frame>
  );
}

const S6: Screen = {
  id: "osoittaminen",
  title: "Osoittaminen",
  who: "Aino; Maija kysyy Villeltä",
  phone: false,
  intro:
    "Maija kysyy Villeltä tilavarauksesta. Kirjoita kenttään @, niin näet osoitelistan. Lähetä viesti ihmiselle ja agentille ja katso, vastaako agentti.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Agentti ottaa jokaisen viestin tehtäväksi. Maijan kysymys Villelle saa agentin tekemään tilavarauslomaketta.",
      desk: () => <Addressing variant="now" />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Kenttä kertoo ennen lähetystä, kenelle viesti menee: Ihmisille tai Agentille, tai @-nimen mukaan. Ryhmässä oletus on Ihmisille, ja viestin alla lukee ”Villelle · Agentti ei vastaa”.",
      desk: () => <Addressing variant="1" />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Kentässä ei ole valintaa. @-nimi auttaa, mutta agentti päättää itse. Kun se jättää viestin ihmisille, siitä tulee yksi rivi. Kysymykseen ”onko tämä tehty?” se tarkistaa eikä rakenna.",
      desk: () => <Addressing variant="2" />,
    },
  ],
};

// ======================================================================
// 7 · Live status
// ======================================================================

const PHASES = [
  { typing: ["ville"] as Who[], agent: null },
  {
    typing: [] as Who[],
    agent: { for: "ville" as Who, what: "muokkaa sivut/kevatjuhla.md" },
  },
  {
    typing: ["ville", "maija"] as Who[],
    agent: { for: "ville" as Who, what: "ajaa npm test" },
  },
  { typing: [] as Who[], agent: null },
];

function usePhase() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % PHASES.length), 3500);
    return () => clearInterval(id);
  }, []);
  return [PHASES[i], () => setI((x) => (x + 1) % PHASES.length)] as const;
}

function typingText(ws: Who[]) {
  if (ws.length === 2) return T.bothTyping(P[ws[0]].first, P[ws[1]].first);
  return ws.length ? T.typing(P[ws[0]].first) : "";
}

function StatusLine({ phase, viewer }: { phase: (typeof PHASES)[number]; viewer: Who }) {
  const ty = phase.typing.filter((w) => w !== viewer);
  return (
    <div className="mv-statusline" data-testid="status-line" role="status">
      <span className="mv-st-agent" data-on={!!phase.agent || undefined}>
        <Icon name="agent" />
        {phase.agent
          ? T.agentWorksFor(
              phase.agent.for === viewer ? "sinun pyyntösi" : P[phase.agent.for].first,
              phase.agent.what,
            )
          : T.agentFree}
      </span>
      {ty.length ? (
        <span className="mv-st-typing">
          <span className="mv-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {typingText(ty)}
        </span>
      ) : null}
    </div>
  );
}

function LiveSide({ phase, viewer }: { phase: (typeof PHASES)[number]; viewer: Who }) {
  const people: Who[] = ["aino", "ville", "maija"];
  return (
    <PeoplePanel testId="live-panel">
      <div className="mv-person mv-agent-row" data-testid="live-agent">
        <span className="mv-agent-ico">
          <Icon name="agent" />
        </span>
        <span className="mv-person-text">
          <strong>Agentti</strong>
          <span>
            {phase.agent
              ? `Työskentelee ${phase.agent.for === viewer ? "sinun" : `${P[phase.agent.for].first}n`} pyynnöstä: ${phase.agent.what}`
              : "Vapaa"}
          </span>
        </span>
      </div>
      {people.map((w) => (
        <PersonRow
          key={w}
          who={w}
          sub={
            w === viewer
              ? "sinä"
              : phase.typing.includes(w)
                ? "Kirjoittaa…"
                : w === "maija"
                  ? T.away("12 min")
                  : T.here
          }
        />
      ))}
    </PeoplePanel>
  );
}

function Live({ variant, phone }: { variant: V; phone?: boolean }) {
  const [phase, next] = usePhase();
  const t = useText(multiplayerText);
  const sim = (
    <button type="button" className="mv-sim" data-testid="live-next" onClick={next}>
      Seuraava tila (simuloitu, vaihtuu itsestään)
    </button>
  );
  if (phone) {
    const viewer: Who = "ville";
    return (
      <AsGuest>
        <Frame phone label={T.guestEyes(P.ville.first)}>
          <section className="ah-conversation-frame mv-conv">
            <GuestHead people={["aino", "ville", "maija"]} />
            {variant === "2" ? (
              <p className="mv-livechips" data-testid="live-chips">
                {(["aino", "maija"] as Who[]).map((w) => (
                  <span key={w} className="mv-chip">
                    <PersonAvatar subject={P[w].subject} name={P[w].name} presence={w === "aino" ? "here" : "away"} />
                    {P[w].first}{" "}
                    <em>
                      {phase.typing.includes(w)
                        ? "kirjoittaa…"
                        : w === "maija"
                          ? "poissa"
                          : "paikalla"}
                    </em>
                  </span>
                ))}
                <span className="mv-chip">
                  <Icon name="agent" /> Agentti{" "}
                  <em>{phase.agent ? "työskentelee" : "vapaa"}</em>
                </span>
              </p>
            ) : null}
            <MsgFeed hist={HIST.slice(0, 4)} viewer={viewer} guest variant="now" />
            {variant === "1" ? <StatusLine phase={phase} viewer={viewer} /> : null}
            <GuestComposer
              strip={
                variant === "now" ? (
                  <div className="ah-mp-strip" role="status">
                    <div className="ah-mp-strip-row">
                      <span>{t.stripTextOnly}</span>
                    </div>
                    {phase.agent ? (
                      <div className="ah-mp-strip-row">
                        <span>{t.stripRunning}</span>
                      </div>
                    ) : null}
                  </div>
                ) : undefined
              }
            />
            {sim}
          </section>
        </Frame>
      </AsGuest>
    );
  }
  const head =
    variant === "now" ? (
      <>
        <OwnerHead />
        <Band
          members={[
            { who: "ville", state: "joined", role: "participant", here: true },
            { who: "maija", state: "joined", role: "participant" },
          ]}
          onInvite={() => {}}
        />
      </>
    ) : (
      <CompactOwnerHead people={["aino", "ville", "maija"]} onInvite={variant === "1" ? () => {} : undefined} onPeople={variant === "2" ? () => {} : undefined} />
    );
  const conv = (
    <section className={`ah-conversation-frame mv-conv${variant === "2" ? " mv-main-col" : ""}`}>
      {head}
      <MsgFeed hist={HIST.slice(0, 4)} viewer="aino" guest={false} variant="now" />
      {variant === "1" ? <StatusLine phase={phase} viewer="aino" /> : null}
      {variant === "now" && phase.agent ? (
        <p className="mv-nowrun">Otsakkeessa: Työskentelee</p>
      ) : null}
      <OwnerComposer />
      {sim}
    </section>
  );
  return (
    <Frame label={T.ownerEyes(P.aino.first)}>
      {variant === "2" ? (
        <div className="mv-with-side">
          {conv}
          <LiveSide phase={phase} viewer="aino" />
        </div>
      ) : (
        conv
      )}
    </Frame>
  );
}

const S7: Screen = {
  id: "tila",
  title: "Läsnäolo ja tila",
  who: "Aino työpöydällä · Ville puhelimessa",
  phone: true,
  intro:
    "Tila vaihtuu itsestään muutaman sekunnin välein: Ville kirjoittaa, agentti työskentelee Villen pyynnöstä, kaksi kirjoittaa, kaikki hiljaa. Painike vaihtaa tilan heti.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Omistaja näkee paikalla olevien määrän ihmisrivillä, ja kirjoittaminen näkyy vain suljetussa paneelissa. Osallistuja näkee kasvojen vihreät pisteet, ja nauhassa lukee ”Agentti työskentelee” kertomatta, kenen pyynnöstä.",
      desk: () => <Live variant="now" />,
      phone: () => <Live variant="now" phone />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Kentän yllä on yksi tilarivi molemmille: agentin työ (kenen pyynnöstä ja mitä) ja kuka kirjoittaa. Läsnäolo näkyy otsakkeen kasvoissa.",
      desk: () => <Live variant="1" />,
      phone: () => <Live variant="1" phone />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Ihmiset-paneelissa jokaisella ihmisellä ja agentilla on oma rivi elävällä tilalla. Puhelimessa samat tiedot ovat siruina otsakkeen alla.",
      desk: () => <Live variant="2" />,
      phone: () => <Live variant="2" phone />,
    },
  ],
};

// ======================================================================
// 8 · The participant's status box
// ======================================================================

function TurnRow({ sit, variant }: { sit: number; variant: "1" | "2" }) {
  const [stopped, setStopped] = useState(false);
  useEffect(() => setStopped(false), [sit]);
  if (sit === 3) return null;
  if (stopped)
    return (
      <p className="mv-turn" data-testid="turn-row">
        {T.stopped}
      </p>
    );
  if (sit === 0)
    return (
      <div className="mv-turn" data-testid="turn-row" data-mine="true">
        <span className="mv-turn-main">
          <Icon name="agent" />
          {T.turnYours}
        </span>
        <Button
          data-testid="stop-mine"
          size="row"
          variant="secondary"
          label={T.stopMine}
          onPress={() => setStopped(true)}
        />
        <span className="mv-turn-hint">{T.stopMineHint}</span>
      </div>
    );
  if (sit === 1)
    return (
      <div className="mv-turn" data-testid="turn-row">
        <span className="mv-turn-main">
          <Icon name="agent" />
          {T.turnOwner(P.aino.first)}
        </span>
        <span className="mv-turn-hint">{T.stopOther(P.aino.first)}</span>
      </div>
    );
  return (
    <div className="mv-turn" data-testid="turn-row">
      <span className="mv-turn-main">
        <Icon name="clock" />
        {T.turnWaiting(P.aino.first)}
      </span>
      <span className="mv-turn-hint">
        Agentti vastasi sinulle tekstillä.{variant === "2" ? "" : " Aino näkee pyyntösi."}
      </span>
    </div>
  );
}

function NowStrip({ sit }: { sit: number }) {
  const t = useText(multiplayerText);
  const [sent, setSent] = useState(false);
  useEffect(() => setSent(false), [sit]);
  return (
    <div className="ah-mp-strip" data-testid="shared-strip" data-mode="text_only" role="status">
      <div className="ah-mp-strip-row">
        <span>{t.stripTextOnly}</span>
      </div>
      {sit === 2 ? (
        <div className="ah-mp-strip-row">{t.stripWaiting(1)}</div>
      ) : null}
      {sit === 0 || sit === 1 ? (
        <div className="ah-mp-strip-row">
          <span>{t.stripRunning}</span>
          <Button
            data-testid="shared-stop"
            size="row"
            variant="secondary"
            label={sent ? t.stopSent : t.stripStop}
            availability={sent ? { state: "disabled", reason: t.stopSent } : undefined}
            onPress={() => setSent(true)}
          />
        </div>
      ) : null}
    </div>
  );
}

function RightsLine() {
  const [open, setOpen] = useState(false);
  return (
    <div className="mv-rights" data-testid="rights-line">
      <p>
        <Icon name="info" /> {T.rights1(P.aino.first)}{" "}
        <button
          type="button"
          className="mv-linkbtn"
          data-testid="rights-more"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Vähemmän" : "Mitä voin tehdä?"}
        </button>
      </p>
      {open ? (
        <ul>
          {T.canDoList(P.aino.first).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ParticipantBox({ variant, phone }: { variant: V; phone?: boolean }) {
  const sit = useSituation();
  const feed = <MsgFeed hist={HIST.slice(0, 4)} viewer="ville" guest variant="now" />;
  if (variant === "2" && !phone)
    return (
      <AsGuest>
        <Frame label={T.guestEyes(P.ville.first)}>
          <div className="mv-with-side">
            <section className="ah-conversation-frame mv-conv mv-main-col">
              <GuestHead people={["aino", "ville", "maija"]} />
              {feed}
              <GuestComposer />
            </section>
            <PeoplePanel testId="guest-panel">
              <div className="mv-person mv-agent-row">
                <span className="mv-agent-ico">
                  <Icon name="agent" />
                </span>
                <span className="mv-person-text">
                  <strong>Agentti</strong>
                  <span>{sit === 3 ? "Vapaa" : ""}</span>
                </span>
              </div>
              <TurnRow sit={sit} variant="2" />
              <h4 className="mv-h4">{T.canDo}</h4>
              <ul className="mv-cando">
                {T.canDoList(P.aino.first).map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              <PersonRow who="aino" sub="omistaja · paikalla" />
              <PersonRow who="maija" sub={T.away("12 min")} />
            </PeoplePanel>
          </div>
        </Frame>
      </AsGuest>
    );
  return (
    <AsGuest>
      <Frame phone={phone} label={T.guestEyes(P.ville.first)}>
        <section className="ah-conversation-frame mv-conv">
          <GuestHead people={["aino", "ville", "maija"]} />
          {variant === "1" ? <RightsLine /> : null}
          {variant === "2" && phone ? (
            <details className="mv-cando-phone" data-testid="cando-phone">
              <summary>{T.canDo}</summary>
              <ul className="mv-cando">
                {T.canDoList(P.aino.first).map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </details>
          ) : null}
          {feed}
          <GuestComposer
            strip={
              variant === "now" ? (
                <NowStrip sit={sit} />
              ) : (
                <TurnRow sit={sit} variant={variant} />
              )
            }
          />
        </section>
      </Frame>
    </AsGuest>
  );
}

const S8: Screen = {
  id: "osallistujan-tila",
  title: "Osallistujan tilalaatikko",
  who: "Ville",
  phone: true,
  intro:
    "Vaihda tilannetta yläpuolelta: agentti vastaa Villelle, agentti tekee Ainon pyyntöä, Villen pyyntö odottaa Ainoa tai agentti on vapaa. Kokeile pysäyttämistä.",
  situations: T.scenario8,
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Yksi laatikko: ”Vain teksti: …”, ”Agentti työskentelee” ja ”Pysäytä vuoro” samassa. Pysäytä näkyy myös, kun agentti tekee Ainon pyyntöä, eikä kerro, kenen työn se pysäyttää.",
      desk: () => <ParticipantBox variant="now" />,
      phone: () => <ParticipantBox variant="now" phone />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Oikeudet ovat otsakkeen alla yhtenä rauhallisena lauseena (Mitä voin tehdä? avaa listan). Vuoron tila on kentän yllä: oma vastaus pysäytetään omalla painikkeella, ja Ainon työstä kerrotaan, että vain hän voi pysäyttää sen.",
      desk: () => <ParticipantBox variant="1" />,
      phone: () => <ParticipantBox variant="1" phone />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Oikeudet ovat paneelissa listana Mitä voit tehdä, ja vuoron tila on agentin rivillä. Kentän yllä ei ole laatikkoa. Puhelimessa vuoro on kentän yllä ja oikeudet avattavana rivinä.",
      desk: () => <ParticipantBox variant="2" />,
      phone: () => <ParticipantBox variant="2" phone />,
    },
  ],
};

// ======================================================================
// 9 · Permissions per conversation
// ======================================================================

function PermsNow() {
  const [answer, setAnswer] = useState<"allowed" | "denied" | "allow_all">();
  const [second, setSecond] = useState(false);
  return (
    <Frame label={T.ownerEyes(P.aino.first)}>
      <section className="ah-conversation-frame mv-conv">
        <OwnerHead />
        <Band members={[{ who: "ville", state: "joined", role: "participant", here: true }]} />
        <Feed>
          <Other who="ville" text="Aja testit, niin nähdään että lomake toimii." time="14.10" />
          <ApprovalCardView answer={answer} onAnswer={setAnswer} />
          {answer === "allow_all" ? (
            <Line text="Salli kaikki koskee vain tätä Villen pyyntöä." />
          ) : null}
          {second ? (
            <>
              <Other who="ville" text="Aja testit uudestaan." time="14.14" />
              <ApprovalCardView onAnswer={() => setSecond(false)} />
            </>
          ) : null}
        </Feed>
        <button type="button" className="mv-sim" data-testid="perm-second" onClick={() => setSecond(true)}>
          Ville pyytää uudestaan (simuloitu)
        </button>
      </section>
    </Frame>
  );
}

function PermsCard() {
  const [state, setState] = useState<"ask" | "confirm" | "conv" | "once" | "no">("ask");
  const [second, setSecond] = useState(false);
  const toast = useToast();
  return (
    <Frame label={T.ownerEyes(P.aino.first)}>
      <section className="ah-conversation-frame mv-conv">
        <CompactOwnerHead
          people={["aino", "ville", "maija"]}
          extra={
            state === "conv" ? (
              <span className="mv-allowed" data-testid="allowed-chip">
                <Icon name="shield" /> Sallittu: <code>npm test</code>
                <button
                  type="button"
                  className="mv-linkbtn"
                  data-testid="allowed-revoke"
                  onClick={() => {
                    setState("ask");
                    toast("Sallinta peruttu. Seuraava pyyntö kysyy taas.");
                  }}
                >
                  {T.revoke}
                </button>
              </span>
            ) : undefined
          }
        />
        <Feed>
          <Other who="ville" text="Aja testit, niin nähdään että lomake toimii." time="14.10" />
          <li>
            <SharedCard testId="perm-card" state={state} tone={state === "ask" || state === "confirm" ? "attention" : "neutral"} title="Agentti haluaa ajaa komennon" subtitle={`Pyytäjä: ${P.ville.name}`}>
              <pre className="ah-mp-args">npm test -- lomake</pre>
              {state === "ask" ? (
                <div className="mv-card-actions">
                  <Button data-testid="perm-once" size="row" variant="secondary" label={T.allowOnce} onPress={() => setState("once")} />
                  <Button data-testid="perm-conv" size="row" variant="secondary" label={T.allowConv} onPress={() => setState("confirm")} />
                  <Button data-testid="perm-deny" size="row" variant="quiet" label={T.deny} onPress={() => setState("no")} />
                </div>
              ) : null}
              {state === "confirm" ? (
                <div className="mv-confirm" data-testid="perm-confirm">
                  <p>
                    Agentti saa ajaa <code>npm test</code> kenen tahansa tämän
                    keskustelun ihmisen pyynnöstä kysymättä, kunnes perut sen.
                    Muut komennot kysyvät edelleen.
                  </p>
                  <div className="mv-card-actions">
                    <Button data-testid="perm-conv-ok" size="row" variant="secondary" label={T.allowConv} onPress={() => setState("conv")} />
                    <Button size="row" variant="quiet" label="Peruuta" onPress={() => setState("ask")} />
                  </div>
                </div>
              ) : null}
              {state === "once" ? <p className="mv-muted">Sallittu kerran.</p> : null}
              {state === "no" ? <p className="mv-muted">Ei sallittu. Agentti kertoi Villelle.</p> : null}
              {state === "conv" ? <p className="mv-muted">Sallittu tässä keskustelussa.</p> : null}
            </SharedCard>
          </li>
          {state === "conv" ? (
            <Line text={`Sallit tässä keskustelussa: ajaa testit (npm test). Koskee kaikkia keskustelun ihmisiä.`} />
          ) : null}
          {second ? (
            <>
              <Other who="maija" text="Aja testit vielä kerran." time="14.14" />
              {state === "conv" ? (
                <Line testId="used-allowed" text="Agentti ajoi npm test kysymättä (sallittu tässä keskustelussa). Pyytäjä: Maija." />
              ) : (
                <Line text="Agentti kysyy taas: sallinta ei ole voimassa." />
              )}
            </>
          ) : null}
        </Feed>
        <button type="button" className="mv-sim" data-testid="perm-second" onClick={() => setSecond(true)}>
          Maija pyytää samaa (simuloitu)
        </button>
      </section>
    </Frame>
  );
}

function PermsLadder() {
  const [level, setLevel] = useState(1);
  const [ops, setOps] = useState<string[]>(["read"]);
  const [asked, setAsked] = useState(true);
  return (
    <Frame label={T.ownerEyes(P.aino.first)}>
      <div className="mv-with-side">
        <section className="ah-conversation-frame mv-conv mv-main-col">
          <CompactOwnerHead people={["aino", "ville", "maija"]} onPeople={() => {}} />
          <Feed>
            <Other who="ville" text="Aja testit, niin nähdään että lomake toimii." time="14.10" />
            {asked && !(level === 2 || (level === 1 && ops.includes("test"))) ? (
              <li>
                <SharedCard testId="perm-card2" tone="attention" title="Agentti haluaa ajaa komennon" subtitle={`Pyytäjä: ${P.ville.name}`}>
                  <pre className="ah-mp-args">npm test -- lomake</pre>
                  <div className="mv-card-actions">
                    <Button data-testid="perm2-once" size="row" variant="secondary" label={T.allowOnce} onPress={() => setAsked(false)} />
                    <Button
                      data-testid="perm2-add"
                      size="row"
                      variant="secondary"
                      label="Lisää valittuihin toimiin"
                      onPress={() => {
                        setLevel(1);
                        setOps((o) => [...o, "test"]);
                      }}
                    />
                    <Button size="row" variant="quiet" label={T.deny} onPress={() => setAsked(false)} />
                  </div>
                </SharedCard>
              </li>
            ) : (
              <Line text="Agentti ajoi npm test: sallittu tämän keskustelun valituissa toimissa." />
            )}
          </Feed>
          <OwnerComposer />
        </section>
        <PeoplePanel testId="perm-panel">
          <h4 className="mv-h4">{T.convRights}</h4>
          <div className="mv-ladder" role="radiogroup" aria-label={T.convRights}>
            {T.ladder.map((l, i) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={level === i}
                data-testid={`ladder-${i}`}
                onClick={() => setLevel(i)}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="mv-side-note">{T.ladderHint[level]}</p>
          {level === 1 ? (
            <div className="mv-ops">
              {OPS.map((o) => (
                <Checkbox
                  key={o.id}
                  data-testid={`op-${o.id}`}
                  checked={ops.includes(o.id)}
                  onChange={(v: boolean) =>
                    setOps((x) => (v ? [...x, o.id] : x.filter((y) => y !== o.id)))
                  }
                  label={o.label}
                  hint={o.hint}
                />
              ))}
            </div>
          ) : null}
          <p className="mv-side-note">Koskee kaikkia keskustelun ihmisiä. Muistetaan, kunnes muutat.</p>
          <PersonRow who="ville" sub={T.here} />
          <PersonRow who="maija" sub={T.away("12 min")} />
        </PeoplePanel>
      </div>
    </Frame>
  );
}

const S9: Screen = {
  id: "oikeudet",
  title: "Oikeudet keskustelulle",
  who: "Aino; Ville ja Maija pyytävät testejä",
  phone: false,
  intro:
    "Ville pyytää ajamaan testit. Salli ja anna sitten Maijan pyytää samaa: muistetaanko lupa?",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Hyväksyntä koskee yhtä pyyntöä. Salli kaikki on voimassa vain osallistujan seuraavaan viestiin asti, joten sama kysymys tulee uudestaan.",
      desk: () => <PermsNow />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Kortissa on Salli kerran, Salli tässä keskustelussa ja Älä salli. Keskustelulle annettu lupa vahvistetaan ja näkyy otsakkeessa merkkinä, josta sen voi perua. Käytöstä tulee rivi.",
      desk: () => <PermsCard />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Paneelissa on keskustelun pysyvä taso: Vain teksti, Valitut toimet (rastit) tai Täydet oikeudet. Kortin Lisää valittuihin toimiin lisää komennon listaan, ja kortti poistuu.",
      desk: () => <PermsLadder />,
    },
  ],
};

// ======================================================================
// 10 · Compact header
// ======================================================================

function Headers({ variant, phone }: { variant: V; phone?: boolean }) {
  const t = useText(multiplayerText);
  const guest = (
    <AsGuest>
      <Frame phone={phone} label={T.guestEyes(P.ville.first)} testId={`head-guest-${variant}`}>
        <section className="ah-conversation-frame mv-conv">
          <Height label="Otsake">
            {variant === "now" ? (
              <GuestHead people={["aino", "ville", "maija"]} />
            ) : (
              <header className="mv-chead" data-testid="compact-guest">
                <span className="mv-chead-title">
                  <Icon name="users" />
                  <strong>{CONV}</strong>
                  <span className="mv-muted">{P.aino.first}n</span>
                </span>
                {variant === "1" ? (
                  <Faces who={["aino", "ville", "maija"]} />
                ) : (
                  <button type="button" className="mv-chead-people">
                    <Icon name="users" /> {T.peopleTitle} 3
                  </button>
                )}
              </header>
            )}
          </Height>
          <MsgFeed hist={HIST.slice(0, 3)} viewer="ville" guest variant="now" />
          <GuestComposer
            strip={variant === "now" ? <Strip /> : undefined}
          />
        </section>
      </Frame>
    </AsGuest>
  );
  if (phone) return guest;
  return (
    <div className="mv-stack">
      <Frame label={T.ownerEyes(P.aino.first)} testId={`head-owner-${variant}`}>
        <section className="ah-conversation-frame mv-conv">
          <Height label="Otsake">
            {variant === "now" ? (
              <>
                <OwnerHead />
                <Band
                  members={[
                    { who: "ville", state: "joined", role: "participant", here: true },
                    { who: "maija", state: "joined", role: "participant" },
                  ]}
                  onInvite={() => {}}
                />
              </>
            ) : (
              <CompactOwnerHead
                people={["aino", "ville", "maija"]}
                onInvite={variant === "1" ? () => {} : undefined}
                onPeople={variant === "2" ? () => {} : undefined}
              />
            )}
          </Height>
          <MsgFeed hist={HIST.slice(0, 3)} viewer="aino" guest={false} variant="now" />
          <OwnerComposer />
        </section>
      </Frame>
      {guest}
      <span hidden>{t.people}</span>
    </div>
  );
}

const S10: Screen = {
  id: "otsake",
  title: "Tiivis otsake",
  who: "Aino ja Ville",
  phone: true,
  intro:
    "Otsakkeen korkeus on mitattu kunkin kehyksen alle. Tavoite on yksi rivi molemmille.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Omistajalla on yläpalkki ja sen alla ihmisrivi. Osallistujalla on otsikko, omistajan ja työtilan rivi sekä kasvot, ja kentän yllä vielä nauha.",
      desk: () => <Headers variant="now" />,
      phone: () => <Headers variant="now" phone />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Yksi rivi: ryhmän merkki, otsikko, työtila (osallistujalla omistajan nimi), kasvot ja omistajalla Kutsu. Nauha poistuu (ruutu 8).",
      desk: () => <Headers variant="1" />,
      phone: () => <Headers variant="1" phone />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Yksi rivi: otsikko ja Ihmiset 3 -painike, joka avaa paneelin. Kasvot ja Kutsu ovat paneelissa.",
      desk: () => <Headers variant="2" />,
      phone: () => <Headers variant="2" phone />,
    },
  ],
};

// ======================================================================
// 11 · The owner is notified when a participant writes
// ======================================================================

function Notify({ variant }: { variant: V }) {
  const [wrote, setWrote] = useState(false);
  const toast = useToast();
  const [mode, setMode] = useState<"all" | "mention">("all");
  const write = () => {
    setWrote(true);
    if (variant === "1") toast(T.sound);
    if (variant === "2" && mode === "all") toast(T.sound);
  };
  const row = { id: "n-mp", title: CONV, mp: variant !== "now" };
  const sections: RailSection[] =
    variant === "now"
      ? [
          { title: T.sec.yours, rows: [{ id: "n-own", title: CONV2, attention: "Vastaus", selected: true }] },
          {
            title: wrote ? T.sec.running : T.sec.quiet,
            rows: [{ ...row, activity: wrote ? ("working" as const) : undefined }],
          },
        ]
      : variant === "1"
        ? [
            {
              title: T.sec.yours,
              rows: [
                ...(wrote ? [{ ...row, attention: T.newFrom(P.ville.first), note: "1 uusi" }] : []),
                { id: "n-own", title: CONV2, attention: "Vastaus", selected: true },
              ],
            },
            ...(wrote ? [] : [{ title: T.sec.quiet, rows: [row] }]),
          ]
        : [
            { title: T.sec.yours, rows: [{ id: "n-own", title: CONV2, attention: "Vastaus", selected: true }] },
            { title: T.sec.quiet, rows: [{ ...row, note: wrote ? `${P.ville.first} kirjoitti` : undefined }] },
          ];
  return (
    <div className="mv-stack">
      <Frame label={`${T.ownerEyes(P.aino.first)} · toisessa keskustelussa`} testId={`notify-${variant}`}>
        <div className="mv-rail-only">
          {variant === "2" ? (
            <div className="mv-bell" data-testid="bell">
              <Icon name="bell" />
              {wrote && mode === "all" ? (
                <span className="mv-bell-item" data-testid="bell-item">
                  <PersonAvatar subject={P.ville.subject} name={P.ville.name} />
                  <span>
                    <strong>{P.ville.first} kirjoitti</strong> keskusteluun {CONV}:{" "}
                    ”{MSG.villeAsk.slice(0, 40)}…”
                  </span>
                </span>
              ) : (
                <span className="mv-muted">Ei uutta</span>
              )}
            </div>
          ) : null}
          <Rail sections={sections} />
          {variant === "2" ? (
            <div className="mv-notify-mode" role="radiogroup" aria-label={T.notifySetting}>
              <span>{T.notifySetting} ({CONV}):</span>
              {(["all", "mention"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  data-testid={`notify-${m}`}
                  onClick={() => setMode(m)}
                >
                  {m === "all" ? "Kaikista viesteistä" : "Vain kun minut mainitaan"}
                </button>
              ))}
            </div>
          ) : null}
          <button type="button" className="mv-sim" data-testid="notify-write" onClick={write}>
            {T.simulateWrite} (simuloitu)
          </button>
          {variant === "now" && wrote ? (
            <p className="mv-side-note mv-rail-pad">
              Rivi siirtyy Käynnissä-osioon, koska agentti alkaa vastata Villelle. Ääntä
              ei kuulu, eikä rivi kerro, kuka kirjoitti. (Ei tarkistettu
              livenä.)
            </p>
          ) : null}
        </div>
      </Frame>
      <Frame label={`${T.ownerEyes(P.aino.first)} · avaa ryhmäkeskustelun`}>
        <section className="ah-conversation-frame mv-conv">
          <CompactOwnerHead people={["aino", "ville", "maija"]} />
          <Feed>
            <Me text={MSG.ainoStart} />
            <Agent text={MSG.agentStartShort} />
            {wrote && variant !== "now" ? (
              <li>
                <p className="mv-divider" data-testid="new-divider">
                  {T.newMsgs(1)}
                </p>
              </li>
            ) : null}
            {wrote ? <Other who="ville" text={MSG.villeAsk} time="14.31" /> : null}
          </Feed>
        </section>
      </Frame>
    </div>
  );
}

const S11: Screen = {
  id: "ilmoitus",
  title: "Omistajalle ilmoitus",
  who: "Aino on toisessa keskustelussa, kun Ville kirjoittaa",
  phone: false,
  intro:
    "Paina Ville kirjoittaa viestin. Ylempi kehys on Ainon sivupalkki, alempi sama ryhmäkeskustelu avattuna.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Osallistujan viesti käynnistää agentin, joten rivi siirtyy Käynnissä-osioon. Ääntä ei kuulu, eikä rivi kerro, kuka kirjoitti.",
      desk: () => <Notify variant="now" />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Rivi nousee Sinun vuorosi -osioon merkinnällä ”Ville kirjoitti · 1 uusi”, ja kuuluu lyhyt merkkiääni (enintään kerran kahdessa minuutissa). Keskustelussa uudet viestit erottaa viiva.",
      desk: () => <Notify variant="1" />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Ilmoitus tulee kelloon viestin alun kanssa, ja rivi jää Hiljaiset-osioon merkinnällä ”Ville kirjoitti”. Keskustelukohtainen valinta: kaikista viesteistä tai vain kun minut mainitaan.",
      desk: () => <Notify variant="2" />,
    },
  ],
};

export const SCREENS: Screen[] = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11];
void MpMark;
void Strip;
