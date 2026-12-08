import { createContext, type ReactNode, useContext, useState } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { PersonAvatar } from "../../../../web/src/components/Multiplayer";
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
  Quiet,
  Rail,
  type RailSection,
  type ShareRow,
  Strip,
  TakeBackCardView,
  useToast,
  WaitingCardView,
} from "./parts";
import {
  CONV,
  MSG,
  OPS,
  OSKARI_CONV,
  OTHER_CONV,
  OWN_MODEL,
  OWN_QUIET,
  P,
  SERVER_MODEL,
  SERVER_MODEL_2,
  T,
  type Who,
  WS,
} from "./text";

export type ColKey = "now" | "now1" | "1" | "2" | "12";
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
  /** Screen-level situation switch, shared by every column. */
  situations?: readonly string[];
  cols: Col[];
};

/** The screen-level situation (index into Screen.situations). */
export const Situation = createContext(0);
const useSituation = () => useContext(Situation);

const OWNER_RAIL: RailSection[] = [
  {
    title: T.sec.yours,
    rows: [{ id: "c-oma", title: OTHER_CONV, attention: "Vastaus" }],
  },
  { title: T.sec.quiet, rows: [{ id: "c-kirje", title: OWN_QUIET }] },
];

// ======================================================================
// 1 · Inviting, and the invite as the invitee sees it
// ======================================================================

function InviteOwnerNow({ lead, mp }: { lead?: string; mp?: boolean }) {
  const [open, setOpen] = useState(false);
  const [invited, setInvited] = useState<Who[]>([]);
  return (
    <Frame
      label={T.ownerEyes(P.aino.first)}
      rail={<Rail sections={OWNER_RAIL} />}
    >
      <section className="ah-conversation-frame mv-conv">
        <OwnerHead
          mp={mp}
          model={mp ? T.serverModel(SERVER_MODEL) : OWN_MODEL}
        />
        <Band
          members={invited.map((w) => ({
            who: w,
            state: "invited",
            role: "participant",
          }))}
          onOpen={() => setOpen(true)}
          onInvite={() => setOpen(true)}
        />
        <Feed>
          {mp ? <Line text={T.started(SERVER_MODEL)} /> : null}
          <Me text={MSG.ainoStart} />
          <Agent text={MSG.agentStart} />
        </Feed>
      </section>
      {open ? (
        <InvitePicker
          invited={invited}
          lead={lead}
          onInvite={(w) => setInvited((x) => [...x, w])}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </Frame>
  );
}

function InviteGuest({ variant }: { variant: "now" | "1" | "2" }) {
  const t = useText(multiplayerText);
  const [state, setState] = useState<"invite" | "joined" | "later">("invite");
  const toast = useToast();
  const shares: ShareRow[] =
    variant === "2"
      ? []
      : [
          {
            owner: "aino",
            invited: state === "invite",
            title: variant === "1" ? CONV : undefined,
          },
        ];
  const sections: RailSection[] =
    variant === "2"
      ? [
          {
            title: T.sec.yours,
            testId: "rail-yours",
            rows:
              state === "invite"
                ? [
                    {
                      id: "inv-aino",
                      title: `${T.invitesInTurn}: ${CONV}`,
                      mp: true,
                      note: P.aino.first,
                      attention: T.invitesInTurn,
                      selected: true,
                    },
                  ]
                : [],
          },
          {
            title: T.sec.quiet,
            rows: [
              ...(state === "joined"
                ? [{ id: "j-aino", title: CONV, mp: true, selected: true }]
                : []),
              { id: "v-oma", title: "Pihakirpputorin mainos" },
            ],
          },
        ]
      : [
          {
            title: T.sec.quiet,
            rows: [{ id: "v-oma", title: "Pihakirpputorin mainos" }],
          },
        ];
  return (
    <Frame
      label={T.guestEyes(P.ville.first)}
      railAlways
      rail={<Rail sections={sections} shares={shares} />}
    >
      {state === "invite" ? (
        <section className="ah-mp-invite" data-testid="shared-invite">
          <h1>{t.invitedBy(P.aino.name)}</h1>
          <p>
            <strong>{CONV}</strong>
          </p>
          {variant !== "now" ? (
            <p className="mv-invite-people" data-testid="invite-people">
              <span className="ah-mp-stack">
                <PersonAvatar subject={P.aino.subject} name={P.aino.name} />
                <PersonAvatar subject={P.maija.subject} name={P.maija.name} />
              </span>
              {T.alreadyIn}: {P.aino.first} ({t.roles.owner.toLowerCase()}),{" "}
              {P.maija.first}
            </p>
          ) : null}
          <p>
            {variant === "now" ? t.inviteWhose : T.inviteWhose1(P.aino.first)}
          </p>
          <p>{t.inviteNothing}</p>
          <div className="ah-mp-card-actions">
            <Button
              data-testid={`shared-join-${variant}`}
              size="page"
              label={t.join}
              onPress={() => setState("joined")}
            />
            <Button
              data-testid="shared-not-now"
              size="page"
              variant="secondary"
              label={t.notNow}
              onPress={() => {
                setState("later");
                toast("Ei nyt: kutsu jää odottamaan.");
              }}
            />
          </div>
        </section>
      ) : (
        <p className="ah-mp-invite" role="status">
          {state === "joined"
            ? "Liityit. Ensimmäinen näkymä on ruudussa 2."
            : "Kutsu jäi odottamaan sivupalkkiin."}
        </p>
      )}
    </Frame>
  );
}

function InviteSide() {
  const [invited, setInvited] = useState<Who[]>([]);
  const [query, setQuery] = useState("");
  const rest = (["ville", "maija", "oskari"] as Who[]).filter(
    (w) =>
      !invited.includes(w) &&
      P[w].name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <Frame
      label={T.ownerEyes(P.aino.first)}
      rail={<Rail sections={OWNER_RAIL} />}
    >
      <div className="mv-with-side">
        <div className="mv-main-col">
          <OwnerHead mp model={T.serverModel(SERVER_MODEL)} />
          <Feed>
            <Line text={T.started(SERVER_MODEL)} />
            <Me text={MSG.ainoStart} />
            <Agent text={MSG.agentStart} />
          </Feed>
        </div>
        <PeoplePanel>
          <PersonRow who="aino" sub={`${T.you} · omistaja`} />
          {invited.map((w) => (
            <PersonRow
              key={w}
              who={w}
              sub={T.waitingJoin}
              testId={`side-invited-${w}`}
            />
          ))}
          <label className="mv-search">
            <span>{T.addPerson}</span>
            <input
              data-testid="side-search"
              value={query}
              placeholder={T.searchPeople}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <ul className="mv-suggest">
            {rest.map((w) => (
              <li key={w}>
                <PersonAvatar subject={P[w].subject} name={P[w].name} />
                <span>{P[w].name}</span>
                <Button
                  data-testid={`side-invite-${w}`}
                  size="row"
                  variant="secondary"
                  label="Kutsu"
                  onPress={() => setInvited((x) => [...x, w])}
                />
              </li>
            ))}
          </ul>
          <p className="mv-side-note">{T.inviteLead1}</p>
        </PeoplePanel>
      </div>
    </Frame>
  );
}

const pair = (a: ReactNode, b: ReactNode) => (
  <div className="mv-stack">
    {a}
    {b}
  </div>
);

const S1: Screen = {
  id: "kutsu",
  title: "Kutsuminen ja kutsu",
  who: "Aino kutsuu · Ville näkee kutsun",
  phone: false,
  intro:
    "Ylempi kehys on omistajan (Aino), alempi kutsutun (Ville). Paina Kutsu ja Liity.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Kutsu missä tahansa keskustelussa ihmisriviltä. Kutsuttu näkee omistajan nimen Jaettu kanssasi -osiossa ja kutsusivun, jonka mukaan agentti käyttää omistajan mallia, kiintiötä ja yhteyksiä.",
      desk: () => pair(<InviteOwnerNow />, <InviteGuest variant="now" />),
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Sama ihmisrivi ja Kutsu, mutta vain moninpelissä. Teksti kertoo palvelimen mallista eikä omistajan yhteyksistä. Kutsusivu näyttää, ketkä ovat jo mukana; sivupalkissa näkyy keskustelun nimi.",
      desk: () =>
        pair(
          <InviteOwnerNow mp lead={T.inviteLead1} />,
          <InviteGuest variant="1" />,
        ),
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Kutsu tehdään keskustelun oikean reunan Ihmiset-paneelista hakemalla. Kutsu on kutsutulle tehtävä, joten se näkyy Sinun vuorosi -osiossa eikä erillisessä Jaettu kanssasi -osiossa.",
      desk: () => pair(<InviteSide />, <InviteGuest variant="2" />),
    },
  ],
};

// ======================================================================
// 2 · Joining and the participant's first view
// ======================================================================

function guestHistory(joinedLine: boolean) {
  return (
    <>
      <Other who="aino" role="owner" text={MSG.ainoStart} time="14.02" />
      <Agent text={MSG.agentStart} time="14.03" />
      <Other who="maija" text={MSG.maijaAsk} time="14.06" />
      <Agent text={MSG.agentMaija} time="14.06" />
      {joinedLine ? <Line text={T.joinedLine} testId="joined-line" /> : null}
    </>
  );
}

function FirstView({
  variant,
  phone,
}: {
  variant: "now" | "1" | "2";
  phone?: boolean;
}) {
  const [info, setInfo] = useState(false);
  const rail =
    variant === "now" ? (
      <Rail
        sections={[
          {
            title: T.sec.quiet,
            rows: [{ id: "v-oma", title: "Pihakirpputorin mainos" }],
          },
        ]}
        shares={[{ owner: "aino" }]}
      />
    ) : (
      <Rail
        sections={[
          {
            title: T.sec.quiet,
            rows: [
              {
                id: "j-aino",
                title: CONV,
                mp: true,
                selected: true,
                note: P.aino.first,
              },
              { id: "v-oma", title: "Pihakirpputorin mainos" },
            ],
          },
        ]}
      />
    );
  return (
    <AsGuest>
      <Frame
        phone={phone}
        label={T.guestEyes(P.ville.first)}
        railAlways
        rail={rail}
      >
        <section
          className="ah-conversation-frame mv-conv"
          data-testid="shared-conversation"
        >
          {variant === "2" ? (
            <GuestHead people={[]}>
              <p className="mv-chips" data-testid="people-chips">
                {(["aino", "maija", "ville"] as Who[]).map((w) => (
                  <span key={w} className="mv-chip">
                    <PersonAvatar
                      subject={P[w].subject}
                      name={P[w].name}
                      presence={w === "maija" ? "away" : "here"}
                    />
                    {w === "ville" ? "Sinä" : P[w].first}
                    {w === "aino" ? <em>omistaja</em> : null}
                  </span>
                ))}
              </p>
            </GuestHead>
          ) : (
            <GuestHead people={["aino", "maija"]} />
          )}
          <Feed>{guestHistory(variant !== "now")}</Feed>
          <GuestComposer
            placeholder={variant === "2" ? T.writeAll : undefined}
            strip={
              variant === "now" ? (
                <Strip />
              ) : variant === "1" ? (
                <Strip
                  text={T.stripText1(
                    `${P.aino.first} ja ${P.maija.first}`,
                    P.aino.first,
                  )}
                />
              ) : (
                <div className="mv-info" data-testid="what-can">
                  <button
                    type="button"
                    data-testid="what-can-toggle"
                    aria-expanded={info}
                    onClick={() => setInfo((x) => !x)}
                  >
                    <Icon name="info" /> {T.whatCan}
                  </button>
                  {info ? <p>{T.whatCanBody(P.aino.first)}</p> : null}
                </div>
              )
            }
          />
        </section>
      </Frame>
    </AsGuest>
  );
}

const S2: Screen = {
  id: "liittyminen",
  title: "Liittyminen ja ensimmäinen näkymä",
  who: "Ville juuri liittyi",
  phone: true,
  intro:
    "Osallistujan ensimmäinen näkymä heti Liity-painalluksen jälkeen. Suurenna sarake, niin näet myös sivupalkin.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Keskustelu jää Jaettu kanssasi -osioon omistajan nimellä. Kentän yllä on tilanauha ”Vain teksti”.",
      desk: () => <FirstView variant="now" />,
      phone: () => <FirstView variant="now" phone />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Rivi siirtyy Hiljaiset- tai Käynnissä-osioon keskustelun nimellä ja moninpelin merkillä. Liittyminen näkyy rivinä, ja nauha kertoo, ketkä näkevät viestit.",
      desk: () => <FirstView variant="1" />,
      phone: () => <FirstView variant="1" phone />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Otsakkeessa on nimetyt ihmiset ja omistaja merkittynä. Nauhan tilalla on kysymys ”Mitä agentti voi tehdä pyynnöstäsi?”, ja vastaus avautuu siitä.",
      desk: () => <FirstView variant="2" />,
      phone: () => <FirstView variant="2" phone />,
    },
  ],
};

// ======================================================================
// 3 · A conversation with several people
// ======================================================================

type Said = {
  k: "me" | "agent" | "other";
  who?: Who;
  to?: Who;
  text: string;
  time: string;
};
const SAID: Said[] = [
  { k: "me", text: MSG.ainoStart, time: "14.02" },
  { k: "agent", text: MSG.agentStart, time: "14.03" },
  { k: "other", who: "ville", text: MSG.villeAsk, time: "14.05" },
  { k: "agent", to: "ville", text: MSG.agentVille, time: "14.05" },
  { k: "other", who: "maija", text: MSG.maijaAsk, time: "14.06" },
  { k: "agent", to: "maija", text: MSG.agentMaija, time: "14.06" },
];

function ManyFeed({
  variant,
  guest,
  extra,
}: {
  variant: "now" | "1" | "2";
  guest?: boolean;
  extra: Said[];
}) {
  const all = [...SAID, ...extra];
  const out: ReactNode[] = [];
  for (let i = 0; i < all.length; i++) {
    const s = all[i];
    const key = `${i}`;
    const me = (who?: Who) => (guest ? who === "ville" : who === undefined);
    if (s.k === "me" || s.k === "other") {
      const who = s.k === "me" ? "aino" : (s.who as Who);
      const next = all[i + 1];
      // Direction 2 draws a participant's request and the agent's answer as one pair.
      if (
        variant === "2" &&
        who !== "aino" &&
        next?.k === "agent" &&
        next.to === who
      ) {
        out.push(
          <li
            key={key}
            className="mv-pair"
            data-testid="request-pair"
            style={
              {
                "--mv-hue": `var(--ah-glyph-${who === "ville" ? 3 : 5})`,
              } as React.CSSProperties
            }
          >
            <ol className="ah-feed">
              {me(who) ? (
                <Me text={s.text} time={s.time} />
              ) : (
                <Other who={who} text={s.text} time={s.time} />
              )}
              <Agent text={next.text} time={next.time} />
            </ol>
            <p className="mv-pair-foot">
              <span className="mv-tag">{T.textOnly}</span>{" "}
              {T.pairWaits(P.aino.first)}
            </p>
          </li>,
        );
        i++;
        continue;
      }
      if (guest)
        out.push(
          who === "ville" ? (
            <Me key={key} text={s.text} time={s.time} />
          ) : (
            <Other
              key={key}
              who={who}
              role={who === "aino" ? "owner" : "participant"}
              text={s.text}
              time={s.time}
            />
          ),
        );
      else
        out.push(
          who === "aino" ? (
            <Me key={key} text={s.text} time={s.time} />
          ) : (
            <Other key={key} who={who} text={s.text} time={s.time} />
          ),
        );
      continue;
    }
    const above =
      variant === "1" && s.to ? (
        <p className="mv-replyto" data-testid="reply-to">
          <PersonAvatar subject={P[s.to].subject} name={P[s.to].name} />
          {guest && s.to === "ville"
            ? "Vastaus sinulle"
            : T.answerTo(P[s.to].first)}{" "}
          · <span className="mv-tag">{T.textOnly}</span>
        </p>
      ) : undefined;
    out.push(<Agent key={key} text={s.text} time={s.time} above={above} />);
  }
  return <Feed>{out}</Feed>;
}

function Many({
  variant,
  phone,
}: {
  variant: "now" | "1" | "2";
  phone?: boolean;
}) {
  const [extra, setExtra] = useState<Said[]>([]);
  if (phone)
    return (
      <AsGuest>
        <Frame phone label={T.guestEyes(P.ville.first)}>
          <section className="ah-conversation-frame mv-conv">
            <GuestHead people={["aino", "maija"]} />
            <ManyFeed variant={variant} guest extra={extra} />
            <GuestComposer
              strip={variant !== "2" ? <Strip /> : undefined}
              onSend={(text) =>
                setExtra((x) => [
                  ...x,
                  { k: "other", who: "ville", text, time: "14.12" },
                  {
                    k: "agent",
                    to: "ville",
                    text: "Kiitos, otin tämän huomioon.",
                    time: "14.12",
                  },
                ])
              }
            />
          </section>
        </Frame>
      </AsGuest>
    );
  const members: Member[] = [
    { who: "ville", state: "joined", role: "participant", here: true },
    { who: "maija", state: "joined", role: "participant" },
  ];
  return (
    <Frame
      label={T.ownerEyes(P.aino.first)}
      rail={<Rail sections={OWNER_RAIL} />}
    >
      <section className="ah-conversation-frame mv-conv">
        <OwnerHead
          mp={variant !== "now"}
          model={variant === "now" ? OWN_MODEL : T.serverModel(SERVER_MODEL)}
        />
        <Band members={members} onInvite={() => {}} />
        <ManyFeed variant={variant} extra={extra} />
        <OwnerComposer
          onSend={(text) =>
            setExtra((x) => [
              ...x,
              { k: "me", text, time: "14.12" },
              { k: "agent", text: "Selvä, jatkan tästä.", time: "14.12" },
            ])
          }
        />
      </section>
    </Frame>
  );
}

const S3: Screen = {
  id: "monen-kesken",
  title: "Keskustelu monen kesken",
  who: "Aino työpöydällä · Ville puhelimessa",
  phone: true,
  intro:
    "Kuka sanoi mitä, kenelle agentti vastasi ja että vastaus on vain tekstiä, kunnes omistaja sallii työkalut. Kirjoita kenttään, niin näet uuden viestin.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Muiden ihmisten viestit ovat vasemmalla nimen ja roolin kanssa. Agentin vastauksesta ei näe, kenelle se on, eikä sitä, että se on vain tekstiä.",
      desk: () => <Many variant="now" />,
      phone: () => <Many variant="now" phone />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Osallistujalle annetun vastauksen yllä on rivi ”Vastaus: Ville · vain teksti”. Muu keskustelu on ennallaan.",
      desk: () => <Many variant="1" />,
      phone: () => <Many variant="1" phone />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Osallistujan pyyntö ja agentin vastaus ovat yksi pari, jonka reunassa on pyytäjän väri. Parin alla kerrotaan, että työkaluja vaativa osa odottaa omistajaa.",
      desk: () => <Many variant="2" />,
      phone: () => <Many variant="2" phone />,
    },
  ],
};

// ======================================================================
// 4 · The owner's approval moment
// ======================================================================

function Approval({ variant }: { variant: "now" | "1" | "2" }) {
  const t = useText(multiplayerText);
  const [step, setStep] = useState<"wait" | "each" | "all" | "declined">(
    "wait",
  );
  const [answer, setAnswer] = useState<"allowed" | "denied" | "allow_all">();
  const [remember, setRemember] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [granted, setGranted] = useState<string[]>([]);
  const [second, setSecond] = useState(false);
  const [level, setLevel] = useState(0);
  const members: Member[] = [
    {
      who: "ville",
      state: "joined",
      role: "participant",
      here: true,
      remembered: variant === "1" ? granted.length : 0,
    },
    { who: "maija", state: "joined", role: "participant" },
  ];
  const opLabel = (id: string) => OPS.find((o) => o.id === id)?.label ?? id;
  const always = () => {
    setGranted(["test"]);
    setLevel(1);
    setStep("all");
  };
  const feed = (
    <Feed>
      <Other who="ville" text={MSG.villeTools} time="14.10" />
      <Agent text={MSG.agentTextOnly} time="14.10" />
      {step === "wait" ? (
        <WaitingCardView
          onAll={() => setStep("all")}
          onEach={() => setStep("each")}
          onDecline={() => setStep("declined")}
          labels={
            variant === "1"
              ? { all: T.allowAllRequest }
              : variant === "2"
                ? { all: T.allowOnce }
                : undefined
          }
          extra={
            variant === "1" ? (
              <Quiet testId="remember-open" onPress={() => setRemember(true)}>
                {T.rememberLink(P.ville.first)}
              </Quiet>
            ) : variant === "2" ? (
              <Button
                data-testid="allow-always"
                size="row"
                variant="secondary"
                label={T.allowAlways(P.ville.first, "npm test")}
                onPress={always}
              />
            ) : undefined
          }
        />
      ) : null}
      {step === "each" ? (
        <>
          <Line
            fact={{
              kind: "continue",
              mode: "approve_each",
              subject: P.ville.subject,
              display_name: P.ville.name,
            }}
          />
          <ApprovalCardView answer={answer} onAnswer={setAnswer} />
        </>
      ) : null}
      {step === "all" ? (
        <Line
          fact={{
            kind: "continue",
            mode: "tools",
            subject: P.ville.subject,
            display_name: P.ville.name,
          }}
        />
      ) : null}
      {step === "declined" ? (
        <Line
          fact={{
            kind: "declined",
            subject: P.ville.subject,
            display_name: P.ville.name,
          }}
        />
      ) : null}
      {step === "all" || answer === "allowed" || answer === "allow_all" ? (
        <Agent text={MSG.agentAfter} time="14.12" />
      ) : null}
      {granted.length ? (
        <Line
          text={T.rememberedLine(
            P.ville.first,
            granted.map(opLabel).join(", "),
          )}
          testId="remembered-line"
        />
      ) : null}
      {second ? (
        <>
          <Other
            who="ville"
            text="Lisää vielä Muu-kenttään merkkiraja ja aja testit uudestaan."
            time="14.15"
          />
          <Line
            text={T.usedRemembered("npm test", P.ville.first)}
            testId="used-remembered"
          />
          <Agent
            text="Merkkiraja on 200 ja testit menivät läpi (13/13)."
            time="14.16"
          />
        </>
      ) : null}
    </Feed>
  );
  return (
    <Frame
      label={T.ownerEyes(P.aino.first)}
      rail={
        <Rail
          sections={[
            {
              title: T.sec.yours,
              rows: [
                {
                  id: "c-mp",
                  title: CONV,
                  mp: variant !== "now",
                  attention: "Kysymys",
                  selected: true,
                },
              ],
            },
            ...OWNER_RAIL.slice(1),
          ]}
        />
      }
    >
      <div className={variant === "2" ? "mv-with-side" : undefined}>
        <section className="ah-conversation-frame mv-conv mv-main-col">
          <OwnerHead
            mp={variant !== "now"}
            model={variant === "now" ? OWN_MODEL : T.serverModel(SERVER_MODEL)}
          />
          <Band members={members} onInvite={() => {}} />
          {feed}
          {granted.length && !second ? (
            <div className="mv-sim">
              <Quiet testId="simulate-second" onPress={() => setSecond(true)}>
                Simuloi: Ville pyytää taas testejä
              </Quiet>
            </div>
          ) : null}
        </section>
        {variant === "2" ? (
          <PeoplePanel>
            <PersonRow who="aino" sub={`${T.you} · omistaja`} />
            <PersonRow who="ville" sub={T.ladder[level]}>
              <Ladder
                level={level}
                setLevel={(l) => {
                  setLevel(l);
                  if (l === 1 && !granted.length) setGranted(["test"]);
                  if (l === 0) setGranted([]);
                }}
              />
              {level === 1 ? (
                <p className="mv-side-note" data-testid="side-granted">
                  {granted.map(opLabel).join(", ") || "Ei valittuja toimia"}
                </p>
              ) : null}
            </PersonRow>
            <PersonRow who="maija" sub={T.ladder[0]} />
          </PeoplePanel>
        ) : null}
      </div>
      {remember ? (
        <Dlg
          title={T.rememberTitle(P.ville.first)}
          testId="remember-dialog"
          onClose={() => setRemember(false)}
          actions={
            <Button
              data-testid="remember-confirm"
              size="page"
              label={T.rememberConfirm}
              availability={
                picked.length
                  ? undefined
                  : {
                      state: "disabled",
                      reason: "Valitse vähintään yksi toimi.",
                    }
              }
              onPress={() => {
                setGranted(picked);
                setRemember(false);
                setStep("all");
              }}
            />
          }
        >
          <p className="mv-dlg-sub">{CONV}</p>
          <p>{T.rememberLead(P.ville.first)}</p>
          <div className="mv-ops">
            {OPS.map((o) => (
              <Checkbox
                key={o.id}
                data-testid={`op-${o.id}`}
                label={o.label}
                hint={o.hint}
                checked={picked.includes(o.id)}
                onChange={(c) =>
                  setPicked((x) =>
                    c ? [...x, o.id] : x.filter((y) => y !== o.id),
                  )
                }
              />
            ))}
          </div>
          <p className="mv-dlg-sub">{T.rememberScope}</p>
        </Dlg>
      ) : null}
    </Frame>
  );
}

function Ladder({
  level,
  setLevel,
}: {
  level: number;
  setLevel: (l: number) => void;
}) {
  return (
    <div className="mv-ladder" role="radiogroup" aria-label="Työkalut">
      {T.ladder.map((l, i) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={level === i}
          data-testid={`ladder-${i}`}
          title={T.ladderHint[i]}
          onClick={() => setLevel(i)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

const S4: Screen = {
  id: "hyvaksynta",
  title: "Omistajan hyväksyntä",
  who: "Aino; agentti pysähtyi Villen pyyntöön",
  phone: false,
  intro:
    "Villen pyyntö tarvitsee työkaluja. Kertahyväksyntä on tuotannossa; muistettu hyväksyntä on suunnitelma (multiplayer-remember-tool-approval).",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Kortti: Salli kaikki, Hyväksy yksitellen tai Älä salli. Joka pyyntö kysytään erikseen; pysyvä vaihtoehto on vain Täydet oikeudet.",
      desk: () => <Approval variant="now" />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Kortin painike on nimeltään ”Salli kaikki tälle pyynnölle”, ja kortin linkki ”Muista hyväksyntä henkilölle Ville…” avaa vahvistuksen. Siinä valitaan rajatut toimet, eikä mitään ole valittu valmiiksi. Muistettu hyväksyntä näkyy ihmisrivillä.",
      desk: () => <Approval variant="1" />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Kortissa on ”Salli aina henkilölle Ville: npm test”, kun kutsu kuuluu tarkistettuihin toimiin. Ihmiset-paneelissa on kolmiportainen valinta: Vain teksti, Muistetut toimet ja Täydet oikeudet.",
      desk: () => <Approval variant="2" />,
    },
  ],
};

// ======================================================================
// 5 · Giving and taking back full rights
// ======================================================================

function Rights({ variant }: { variant: "now" | "2" }) {
  const t = useText(multiplayerText);
  const [panel, setPanel] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [full, setFull] = useState(false);
  const [took, setTook] = useState(false);
  const members: Member[] = [
    {
      who: "ville",
      state: "joined",
      role: full ? "full_rights" : "participant",
      here: true,
    },
    { who: "maija", state: "joined", role: "participant" },
  ];
  const give = () => {
    setFull(true);
    setTook(false);
    setConfirm(false);
  };
  const takeBack = () => {
    setFull(false);
    setTook(true);
    setPanel(false);
  };
  return (
    <Frame
      label={T.ownerEyes(P.aino.first)}
      rail={<Rail sections={OWNER_RAIL} />}
    >
      <div className={variant === "2" ? "mv-with-side" : undefined}>
        <section className="ah-conversation-frame mv-conv mv-main-col">
          <OwnerHead mp model={T.serverModel(SERVER_MODEL)} />
          <Band
            members={members}
            onOpen={() => setPanel(true)}
            onInvite={() => setPanel(true)}
          />
          <Feed>
            <Other
              who="ville"
              text={MSG.villeAsk}
              time="14.05"
              role={full ? "full_rights" : "participant"}
            />
            <Agent text={MSG.agentVille} time="14.05" />
            {full || took ? (
              <Line
                fact={{
                  kind: "membership",
                  event: "full_rights_given",
                  subject: P.ville.subject,
                  display_name: P.ville.name,
                }}
              />
            ) : null}
            {full || took ? (
              <Other
                who="ville"
                role="full_rights"
                text="Käynnistä esikatselu ja tuonti, niin katson lomaketta puhelimella."
                time="14.20"
              />
            ) : null}
            {full || took ? (
              <Agent
                text="Esikatselu on osoitteessa `localhost:5173`, ja tuonti seuraa uusia ilmoittautumisia."
                time="14.24"
              />
            ) : null}
            {took ? (
              <Line
                fact={{
                  kind: "membership",
                  event: "full_rights_taken",
                  subject: P.ville.subject,
                  display_name: P.ville.name,
                }}
              />
            ) : null}
            {took ? <TakeBackCardView /> : null}
          </Feed>
        </section>
        {variant === "2" ? (
          <PeoplePanel>
            <PersonRow who="aino" sub={`${T.you} · omistaja`} />
            <PersonRow who="ville" sub={full ? T.ladder[2] : T.ladder[0]}>
              <Ladder
                level={full ? 2 : 0}
                setLevel={(l) =>
                  l === 2 ? setConfirm(true) : full ? takeBack() : undefined
                }
              />
            </PersonRow>
            <PersonRow who="maija" sub={T.ladder[0]} />
          </PeoplePanel>
        ) : null}
      </div>
      {panel && variant === "now" ? (
        <Dlg
          title={t.people}
          testId="people-panel"
          onClose={() => setPanel(false)}
        >
          <p>{t.panelLead}</p>
          <ul className="ah-mp-list">
            {members.map((m) => (
              <li key={m.who} data-testid="people-member">
                <PersonAvatar
                  subject={P[m.who].subject}
                  name={P[m.who].name}
                  presence={m.here ? "here" : "away"}
                />
                <span className="ah-mp-person">
                  <strong>{P[m.who].name}</strong>
                  <span>
                    {t.roles[m.role]} ·{" "}
                    {m.here ? t.states.here : t.states.joined}
                  </span>
                </span>
                <span className="ah-mp-row-actions">
                  {m.role === "participant" ? (
                    <Button
                      data-testid={`people-full-rights-${m.who}`}
                      size="row"
                      variant="secondary"
                      label={t.giveFull}
                      onPress={() => {
                        setPanel(false);
                        setConfirm(true);
                      }}
                    />
                  ) : null}
                  {m.role === "full_rights" ? (
                    <Button
                      data-testid="people-take-back"
                      size="row"
                      variant="danger-subtle"
                      label={t.takeBack}
                      onPress={takeBack}
                    />
                  ) : null}
                  <Button
                    data-testid={`people-remove-${m.who}`}
                    size="row"
                    variant="danger-subtle"
                    label={t.remove}
                    onPress={() => setPanel(false)}
                  />
                </span>
              </li>
            ))}
          </ul>
        </Dlg>
      ) : null}
      {confirm ? (
        <Dlg
          title={t.confirmTitle(P.ville.name)}
          testId="full-rights-confirm"
          onClose={() => setConfirm(false)}
          actions={
            <Button
              data-testid="full-rights-confirm-give"
              size="page"
              variant="danger"
              label={t.confirm}
              onPress={give}
            />
          }
        >
          <p>{t.confirmLead}</p>
          <ul className="ah-mp-lent">
            {t.lent.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <p>{t.confirmAfter}</p>
        </Dlg>
      ) : null}
    </Frame>
  );
}

const S5: Screen = {
  id: "taydet-oikeudet",
  title: "Täydet oikeudet ja takaisinotto",
  who: "Aino antaa ja ottaa pois",
  phone: false,
  intro:
    "Vahvistus kertoo, mitä lainataan. Takaisinotto tapahtuu heti, ja kortti tarjoaa käynnissä olevien prosessien pysäyttämistä (Jari 21.11.: Heti ja Kortti).",
  cols: [
    {
      key: "now1",
      name: "Tuotanto; suunta 1 ennallaan",
      diff: "Avaa ihmisrivi → Anna täydet oikeudet → vahvista → avaa ihmisrivi uudelleen → Ota oikeudet pois. Kortti tulee keskusteluun.",
      desk: () => <Rights variant="now" />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Sama vahvistus ja kortti, mutta oikeudet valitaan paneelin kolmiportaisesta valinnasta (Vain teksti, Muistetut toimet, Täydet oikeudet). Paluu Vain tekstiin on takaisinotto.",
      desk: () => <Rights variant="2" />,
    },
  ],
};

// ======================================================================
// 6 · Where shared conversations live in the rail; "Sinun vuorosi"
// ======================================================================

function guestSections(
  variant: "now" | "1" | "2",
  sit: number,
): { sections: RailSection[]; shares: ShareRow[] } {
  const own = {
    title: T.sec.yours,
    testId: "rail-yours",
    rows: [
      { id: "v-own", title: "Pihakirpputorin mainos", attention: "Vastaus" },
    ],
  };
  const quiet = [{ id: "v-q", title: "Vuokrasopimuksen tarkistus" }];
  if (variant === "now")
    return {
      sections: [own, { title: T.sec.quiet, rows: quiet }],
      shares: [{ owner: "aino" }, { owner: "oskari", invited: true }],
    };
  const row = { id: "g-aino", title: CONV, mp: true, note: P.aino.first };
  const shares: ShareRow[] = [
    { owner: "oskari", invited: true, title: OSKARI_CONV },
  ];
  if (sit === 0)
    return {
      sections: [
        own,
        {
          title: T.sec.running,
          testId: "rail-running",
          rows: [
            {
              ...row,
              activity: "waiting_background" as const,
              note: T.waitsOwner(P.aino.first),
            },
          ],
        },
        { title: T.sec.quiet, rows: quiet },
      ],
      shares,
    };
  if (sit === 1 && variant === "2")
    return {
      sections: [
        {
          ...own,
          rows: [
            { ...row, attention: T.answeredYou, note: T.answeredYou },
            ...own.rows,
          ],
        },
        { title: T.sec.quiet, rows: quiet },
      ],
      shares,
    };
  return {
    sections: [own, { title: T.sec.quiet, rows: [row, ...quiet] }],
    shares,
  };
}

function ownerSections(variant: "now" | "1" | "2", sit: number): RailSection[] {
  const row = { id: "o-mp", title: CONV, mp: variant !== "now" };
  const yours = {
    title: T.sec.yours,
    testId: "owner-yours",
    rows: [
      ...(sit === 0 ? [{ ...row, attention: "Kysymys" }] : []),
      { id: "c-oma", title: OTHER_CONV, attention: "Vastaus" },
    ],
  };
  return [
    yours,
    {
      title: T.sec.quiet,
      rows: [...(sit !== 0 ? [row] : []), { id: "c-kirje", title: OWN_QUIET }],
    },
  ];
}

function RailView({
  variant,
  phone,
}: {
  variant: "now" | "1" | "2";
  phone?: boolean;
}) {
  const sit = useSituation();
  const g = guestSections(variant, sit);
  const guest = (
    <Frame
      phone={phone}
      label={`${T.guestEyes(P.ville.first)} · sivupalkki`}
      testId={`rail-guest-${variant}`}
    >
      <div className="mv-rail-only">
        <Rail sections={g.sections} shares={g.shares} />
      </div>
    </Frame>
  );
  if (phone) return guest;
  return (
    <div className="mv-stack mv-stack-rails">
      {guest}
      <Frame
        label={`${T.ownerEyes(P.aino.first)} · sivupalkki`}
        testId={`rail-owner-${variant}`}
      >
        <div className="mv-rail-only">
          <Rail sections={ownerSections(variant, sit)} />
        </div>
      </Frame>
    </div>
  );
}

const S6: Screen = {
  id: "sivupalkki",
  title: "Sivupalkki ja Sinun vuorosi",
  who: "Villen ja Ainon sivupalkit",
  phone: true,
  intro:
    "Avoin kohta: osallistujan oma vuoro ei saa johtua omistajan odottavista kysymyksistä. Vaihda tilannetta yläpuolelta; jokainen sarake näyttää saman tilanteen.",
  situations: T.scenario,
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Kutsut ja liitytyt keskustelut ovat Jaettu kanssasi -osiossa omistajan nimellä, ilman keskustelun nimeä ja tilaa. Ainon rivi ei kerro, että mukana on muita.",
      desk: () => <RailView variant="now" />,
      phone: () => <RailView variant="now" phone />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Vain kutsut jäävät Jaettu kanssasi -osioon. Liitytty keskustelu on Käynnissä tai Hiljaiset, nimellä ja merkillä. Omistajan odotus näkyy Käynnissä-osiossa merkinnällä ”Odottaa omistajaa”. Villen vuoroksi se ei tule koskaan, koska siitä ei ole tietoa.",
      desk: () => <RailView variant="1" />,
      phone: () => <RailView variant="1" phone />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Kuten 1, mutta host antaa katsojakohtaisen tiedon ”vastaus sinulle”. Kun agentti vastaa Villen omaan viestiin, keskustelu on Villen vuorolla. Omistajan kysymys ei ole koskaan Villen vuoro.",
      desk: () => <RailView variant="2" />,
      phone: () => <RailView variant="2" phone />,
    },
  ],
};

// ======================================================================
// 7 · Starting a conversation as multiplayer, and its model
// ======================================================================

function Start({ variant }: { variant: "now" | "1" | "2" }) {
  // The start dialog is open at first, so each direction's model choice is
  // visible without pressing anything.
  const [dlg, setDlg] = useState(variant !== "now");
  const [started, setStarted] = useState(false);
  const [chosen, setChosen] = useState<Who[]>(["ville"]);
  const [model, setModel] = useState(SERVER_MODEL);
  const [invite, setInvite] = useState(false);
  const toast = useToast();
  if (variant === "now")
    return (
      <Frame
        label={T.ownerEyes(P.aino.first)}
        rail={<Rail sections={OWNER_RAIL} />}
      >
        <WsHead onNew={() => toast(T.notInRound)} />
        <section className="ah-conversation-frame mv-conv">
          <OwnerHead title={OTHER_CONV} model={OWN_MODEL} />
          <Band members={[]} onInvite={() => setInvite(true)} />
          <Feed>
            <Me text="Siistitään talkoolista: yhdistä päällekkäiset nimet." />
            <Agent text="Yhdistin kolme päällekkäistä nimeä. Lista on nyt `data/talkoot.csv`." />
          </Feed>
          <OwnerComposer
            model={OWN_MODEL}
            before={
              <p className="mv-problem" data-testid="now-problem">
                <Icon name="warning" /> {T.inviteAnywhere}
              </p>
            }
          />
        </section>
        {invite ? (
          <InvitePicker
            invited={[]}
            onInvite={() => setInvite(false)}
            onClose={() => setInvite(false)}
          />
        ) : null}
      </Frame>
    );
  return (
    <Frame
      label={T.ownerEyes(P.aino.first)}
      rail={
        <Rail
          sections={
            started
              ? [
                  {
                    title: T.sec.yours,
                    rows: [
                      {
                        id: "new-mp",
                        title: "Uusi moninpeli",
                        mp: true,
                        selected: true,
                      },
                    ],
                  },
                  ...OWNER_RAIL,
                ]
              : OWNER_RAIL
          }
        />
      }
    >
      <WsHead onNew={() => toast(T.notInRound)} onMp={() => setDlg(true)} />
      {started ? (
        <section className="ah-conversation-frame mv-conv">
          <OwnerHead title="Uusi moninpeli" mp model={T.serverModel(model)} />
          <Band
            members={chosen.map((w) => ({
              who: w,
              state: "invited",
              role: "participant",
            }))}
            onInvite={() => {}}
          />
          <Feed>
            <Line text={T.started(model)} />
          </Feed>
          <OwnerComposer
            model={variant === "1" ? model : undefined}
            before={
              variant === "2" ? (
                <p className="mv-fixed-model" data-testid="fixed-model">
                  <Icon name="lock" /> {T.serverModel(SERVER_MODEL)}
                </p>
              ) : undefined
            }
          />
        </section>
      ) : (
        <p className="mv-empty">Paina otsakkeen Moninpeli-painiketta.</p>
      )}
      {dlg ? (
        <Dlg
          title={T.whoInvite}
          testId="start-dialog"
          onClose={() => setDlg(false)}
          actions={
            <Button
              data-testid="start-confirm"
              size="page"
              label={T.start}
              onPress={() => {
                setStarted(true);
                setDlg(false);
              }}
            />
          }
        >
          <ul className="ah-mp-list">
            {(["ville", "maija", "oskari"] as Who[]).map((w) => (
              <li key={w}>
                <PersonAvatar subject={P[w].subject} name={P[w].name} />
                <Checkbox
                  data-testid={`start-pick-${w}`}
                  label={P[w].name}
                  checked={chosen.includes(w)}
                  onChange={(c) =>
                    setChosen((x) => (c ? [...x, w] : x.filter((y) => y !== w)))
                  }
                />
              </li>
            ))}
          </ul>
          {variant === "1" ? (
            <fieldset className="mv-models" data-testid="start-models">
              <legend>{T.modelLabel}</legend>
              {[SERVER_MODEL, SERVER_MODEL_2].map((m) => (
                <label key={m}>
                  <input
                    type="radio"
                    name="mv-model"
                    data-testid={`start-model-${m}`}
                    checked={model === m}
                    onChange={() => setModel(m)}
                  />
                  <span>
                    {m === SERVER_MODEL ? `${m} (${T.defaultModel})` : m}
                  </span>
                </label>
              ))}
              <p className="mv-dlg-sub">{T.modelServerNote}</p>
            </fieldset>
          ) : (
            <p className="mv-fixed-model" data-testid="start-fixed">
              <Icon name="lock" /> {T.modelLabel}: {SERVER_MODEL}.{" "}
              {T.modelFixedNote}
            </p>
          )}
        </Dlg>
      ) : null}
    </Frame>
  );
}

/** The workspace head's action column (round 5, direction 1 Sanana), reduced. */
function WsHead({ onNew, onMp }: { onNew: () => void; onMp?: () => void }) {
  return (
    <div className="mv-wshead" data-testid="ws-head">
      <span className="mv-wsname">{WS}</span>
      <span className="mv-wsactions">
        <ControlButton
          size="row"
          variant="primary"
          data-testid="ws-new"
          onPress={onNew}
        >
          <Icon name="plus" />
          {T.newConversation}
        </ControlButton>
        {onMp ? (
          <ControlButton
            size="row"
            variant="secondary"
            data-testid="mp-start"
            onPress={onMp}
          >
            <Icon name="users" />
            {T.multiplayer}
          </ControlButton>
        ) : null}
      </span>
    </div>
  );
}

const S7: Screen = {
  id: "aloitus",
  title: "Aloitus moninpelinä ja malli",
  who: "Aino aloittaa",
  phone: false,
  intro:
    "Jari 7.12.: moninpeli käyttää vain ylläpitäjän asettamaa palvelimen avainta ja palvelimen mallivalintoja, ei omistajan omaa tunnusta. Painike on kierroksen 5 suunta 1 Sanana.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Moninpeli-painiketta ei ole. Kutsu toimii missä tahansa keskustelussa, ja osallistujan vuorot käyttävät omistajan omaa mallia ja tunnusta.",
      desk: () => <Start variant="now" />,
    },
    {
      key: "1",
      name: "Paikat",
      diff: "Moninpeli-painike → Ketä kutsut ja Malli. Mallit ovat ylläpitäjän sallimia, ja oletus on valittuna. Keskustelussa mallin voi vaihtaa vain niiden välillä.",
      desk: () => <Start variant="1" />,
    },
    {
      key: "2",
      name: "Ihmiset yhdessä",
      diff: "Moninpeli-painike → vain Ketä kutsut. Malli on ylläpitäjän kiinnittämä eikä valittavissa; kentän yllä näkyy lukko ja mallin nimi.",
      desk: () => <Start variant="2" />,
    },
  ],
};

// ======================================================================
// 8 · A participant attaches a screenshot
// ======================================================================

const SHOT = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="320" viewBox="0 0 180 320"><rect width="180" height="320" rx="14" fill="#f4f1ea"/><rect x="14" y="20" width="120" height="12" rx="3" fill="#2d2a26"/><rect x="14" y="52" width="152" height="26" rx="5" fill="#fff" stroke="#c9c2b6"/><rect x="14" y="92" width="152" height="26" rx="5" fill="#fff" stroke="#c9c2b6"/><rect x="14" y="132" width="70" height="12" rx="3" fill="#7a736a"/><rect x="14" y="152" width="14" height="14" rx="3" fill="#fff" stroke="#7a736a"/><rect x="36" y="154" width="80" height="10" rx="3" fill="#7a736a"/><rect x="14" y="176" width="14" height="14" rx="3" fill="#fff" stroke="#7a736a"/><rect x="36" y="178" width="70" height="10" rx="3" fill="#7a736a"/><rect x="0" y="232" width="180" height="88" fill="#d9d4ca"/><rect x="14" y="214" width="152" height="30" rx="6" fill="#3a6ea5"/></svg>',
)}`;

function Shot({ variant }: { variant: "now" | "1" }) {
  // Direction: a screenshot is already staged, so the preview shows at once.
  const [staged, setStaged] = useState(variant === "1");
  const [sent, setSent] = useState<{ text: string }[]>([]);
  const [noImages, setNoImages] = useState(false);
  const toast = useToast();
  const strip =
    variant === "now" ? (
      <Strip />
    ) : (
      <div className="mv-shotbar">
        <Strip />
        {staged ? (
          <figure className="mv-shot-preview" data-testid="shot-preview">
            <img
              src={SHOT}
              alt="Kuvakaappaus: ilmoittautumislomake puhelimessa"
            />
            <figcaption>
              {T.shotVisible}
              <Button
                data-testid="shot-remove"
                size="row"
                variant="quiet"
                label={T.shotRemove}
                onPress={() => setStaged(false)}
              />
            </figcaption>
          </figure>
        ) : null}
        <div className="mv-shotrow">
          <Button
            data-testid="shot-add"
            size="row"
            variant="secondary"
            label={T.screenshot}
            availability={
              noImages
                ? { state: "disabled", reason: T.noImages }
                : staged
                  ? { state: "disabled", reason: "Yksi kuva kerrallaan." }
                  : undefined
            }
            onPress={() => setStaged(true)}
          />
          {noImages ? (
            <span className="mv-dlg-sub" data-testid="no-images">
              {T.noImages}
            </span>
          ) : (
            <span className="mv-dlg-sub">{T.screenshotHint}</span>
          )}
        </div>
      </div>
    );
  return (
    <AsGuest>
      <Frame
        label={T.guestEyes(P.ville.first)}
        rail={
          <Rail
            sections={[
              {
                title: T.sec.quiet,
                rows: [{ id: "g-aino", title: CONV, mp: true, selected: true }],
              },
            ]}
          />
        }
      >
        <section className="ah-conversation-frame mv-conv">
          <GuestHead people={["aino", "maija"]} />
          <Feed>
            <Other who="aino" role="owner" text={MSG.ainoStart} time="14.02" />
            <Agent text={MSG.agentStart} time="14.03" />
            {sent.map((s, i) => (
              <li key={`${i}-${s.text}`}>
                <article
                  className="ah-message ah-mp-message"
                  data-testid="sent-shot"
                >
                  <header>
                    <PersonAvatar
                      subject={P.ville.subject}
                      name={P.ville.name}
                    />
                    <strong>{P.ville.name} (Sinä)</strong>
                    <time>14.14</time>
                  </header>
                  <div className="ah-prose">
                    <img
                      className="mv-shot-sent"
                      src={SHOT}
                      alt="Kuvakaappaus: ilmoittautumislomake puhelimessa"
                    />
                    <p className="ah-mp-text">{s.text}</p>
                  </div>
                </article>
              </li>
            ))}
            {sent.length ? <Agent text={MSG.agentShot} time="14.15" /> : null}
          </Feed>
          <GuestComposer
            strip={strip}
            onSend={(text) => {
              if (variant === "1" && staged) {
                setSent((x) => [...x, { text }]);
                setStaged(false);
              } else toast(T.notInRound);
            }}
          />
          <div className="mv-sim">
            {variant === "now" ? (
              <Quiet testId="paste-now" onPress={() => toast(T.pasteNothing)}>
                {T.pasteImage}
              </Quiet>
            ) : (
              <>
                <Quiet
                  testId="paste-1"
                  onPress={() => !noImages && setStaged(true)}
                >
                  {T.pasteImage}
                </Quiet>
                <Quiet
                  testId="send-shot"
                  onPress={() => {
                    if (staged) {
                      setSent((x) => [...x, { text: MSG.villeShot }]);
                      setStaged(false);
                    }
                  }}
                >
                  Simuloi: lähetä kuvateksti
                </Quiet>
                <Quiet
                  testId="toggle-no-images"
                  onPress={() => {
                    setNoImages((x) => !x);
                    setStaged(false);
                  }}
                >
                  {noImages ? "Malli tukee kuvia" : T.modelNoImages}
                </Quiet>
              </>
            )}
          </div>
        </section>
      </Frame>
    </AsGuest>
  );
}

const S8: Screen = {
  id: "kuvakaappaus",
  title: "Osallistujan kuvakaappaus",
  who: "Ville liittää kuvan",
  phone: false,
  intro:
    "Suunnitelma multiplayer-participant-images: yksi kuvakaappaus kerrallaan, esikatselu ennen lähetystä, ei työkaluja eikä pääsyä kenenkään tiedostoihin.",
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Osallistujan kenttä on pelkkää tekstiä: liitepainiketta ei ole, eikä liitetty kuva tee mitään.",
      desk: () => <Shot variant="now" />,
    },
    {
      key: "12",
      name: "Kuvakaappaus (molemmissa)",
      diff: "Kentän yllä on Kuvakaappaus-painike, ja liittäminen toimii. Esikatselussa lukee, kenelle kuva näkyy. Kuva lähtee viestin mukana, ja sen voi poistaa ennen lähetystä. Jos malli ei ota kuvia vastaan, painike on pois käytöstä ja syy näkyy.",
      desk: () => <Shot variant="1" />,
    },
  ],
};

// ======================================================================
// 9 · Removal and "not available"
// ======================================================================

function RemovedGuest({ variant }: { variant: "now" | "1" }) {
  const t = useText(multiplayerText);
  const sit = useSituation();
  const [gone, setGone] = useState(false);
  const toast = useToast();
  const shares: ShareRow[] =
    variant === "now" ? [{ owner: "aino" }] : sit === 2 && !gone ? [] : [];
  const rows =
    variant === "1" && sit === 2
      ? [
          {
            id: "g-aino",
            title: CONV,
            mp: true,
            selected: true,
            note: T.unreachable,
          },
        ]
      : variant === "1" && !gone
        ? [
            {
              id: "g-aino",
              title: CONV,
              mp: true,
              selected: true,
              note: T.reasons[sit].toLowerCase(),
            },
          ]
        : [];
  const title =
    sit === 0
      ? T.removedTitle(P.aino.first)
      : sit === 1
        ? T.archivedTitle(P.aino.first)
        : T.offlineTitle(P.aino.first);
  const body =
    sit === 0
      ? T.removedBody
      : sit === 1
        ? T.archivedBody
        : T.offlineBody(P.aino.first);
  return (
    <Frame
      label={T.guestEyes(P.ville.first)}
      railAlways
      rail={
        <Rail
          sections={[
            {
              title: T.sec.quiet,
              rows: [
                ...rows,
                { id: "v-q", title: "Vuokrasopimuksen tarkistus" },
              ],
            },
          ]}
          shares={shares}
        />
      }
    >
      {variant === "now" ? (
        <div className="ah-mp-invite" data-testid="shared-unavailable">
          <h1>{t.unavailable}</h1>
          <p>{t.unavailableDetail}</p>
          {/* biome-ignore lint/a11y/useValidAnchor: simulated navigation. */}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              toast(T.notInRound);
            }}
          >
            {t.toAll}
          </a>
        </div>
      ) : (
        <div
          className="ah-mp-invite"
          data-testid="shared-unavailable-1"
          data-reason={sit}
        >
          <h1>{title}</h1>
          {sit !== 2 ? (
            <p className="mv-dlg-sub">{T.at(sit === 0 ? "14.32" : "15.05")}</p>
          ) : null}
          <p>{body}</p>
          <div className="ah-mp-card-actions">
            {sit === 2 ? (
              <Button
                data-testid="unavail-retry"
                size="page"
                variant="secondary"
                label={t.retry}
                onPress={() => toast("Luetaan uudelleen…")}
              />
            ) : (
              <Button
                data-testid="unavail-dismiss"
                size="page"
                variant="secondary"
                label={T.dismiss}
                availability={
                  gone
                    ? { state: "disabled", reason: "Poistettu listalta." }
                    : undefined
                }
                onPress={() => setGone(true)}
              />
            )}
            {/* biome-ignore lint/a11y/useValidAnchor: simulated navigation. */}
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                toast(T.notInRound);
              }}
            >
              {t.toAll}
            </a>
          </div>
        </div>
      )}
    </Frame>
  );
}

function RemovedOwner() {
  const [removed, setRemoved] = useState(false);
  return (
    <Frame
      label={T.ownerEyes(P.aino.first)}
      rail={<Rail sections={OWNER_RAIL} />}
    >
      <section className="ah-conversation-frame mv-conv">
        <OwnerHead mp model={T.serverModel(SERVER_MODEL)} />
        <Band
          members={
            removed
              ? [{ who: "maija", state: "joined", role: "participant" }]
              : [
                  {
                    who: "ville",
                    state: "joined",
                    role: "participant",
                    here: true,
                  },
                  { who: "maija", state: "joined", role: "participant" },
                ]
          }
          onInvite={() => {}}
        />
        <Feed>
          <Other who="ville" text={MSG.villeAsk} time="14.05" />
          <Agent text={MSG.agentVille} time="14.05" />
          {removed ? (
            <Line
              fact={{
                kind: "membership",
                event: "removed",
                subject: P.ville.subject,
                display_name: P.ville.name,
              }}
            />
          ) : null}
          {removed ? <TakeBackCardView removed /> : null}
        </Feed>
        {!removed ? (
          <div className="mv-sim">
            <Quiet testId="owner-remove" onPress={() => setRemoved(true)}>
              Ihmiset › Ville › Poista keskustelusta
            </Quiet>
          </div>
        ) : null}
      </section>
    </Frame>
  );
}

const S9: Screen = {
  id: "poisto",
  title: "Poisto ja ”ei saatavilla”",
  who: "Aino poistaa · Ville näkee",
  phone: false,
  intro:
    "Omistajan puoli on sama kuin takaisinotossa (kortti tarjoaa prosessien pysäyttämistä). Osallistujan näkymä riippuu siitä, miksi keskustelu katosi; vaihda syytä yläpuolelta.",
  situations: T.reasons,
  cols: [
    {
      key: "now",
      name: "Tuotanto",
      diff: "Yksi yleinen näkymä: ”Keskustelu ei ole saatavilla”, ja syyksi kolme vaihtoehtoa. Rivi jää Jaettu kanssasi -osioon, kunnes seuraava luku (20 s) poistaa sen.",
      desk: () => pair(<RemovedOwner />, <RemovedGuest variant="now" />),
    },
    {
      key: "12",
      name: "Syy näkyviin (molemmissa)",
      diff: "Näkymä kertoo todellisen syyn ja ajan: poistettu, arkistoitu tai omistajan palvelu ei käynnissä. Kahdessa ensimmäisessä rivi jää sivupalkkiin syyn kanssa, kunnes Ville poistaa sen listalta. Katkoksessa näkyy ”Yritä uudelleen”, eikä riviä poisteta.",
      desk: () => pair(<RemovedOwner />, <RemovedGuest variant="1" />),
    },
  ],
};

export const SCREENS: Screen[] = [S1, S2, S3, S4, S5, S6, S7, S8, S9];
