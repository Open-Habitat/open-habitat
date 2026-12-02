import type { Meta, StoryObj } from "@storybook/react";
import { Callout } from "./Callout";
import { ControlButton } from "./ControlElements";
import { Surface } from "./Surface";

// design.md, Pinnat ja huomautukset: the card box and the notice box. The
// copy is synthetic.
const action = (label: string) => (
  <ControlButton size="row" variant="secondary">
    {label}
  </ControlButton>
);
const grid = { display: "grid", gap: 14, maxWidth: 640 } as const;

const meta = {
  title: "Production/Surface and Callout",
  component: Surface,
  decorators: [
    (Story) => (
      <div style={{ margin: 24 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Surface>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Levels: a card, a block inside another surface, a box over content. */
export const Levels: Story = {
  render: () => (
    <div style={grid}>
      <Surface>
        <strong>Kortti</strong>
        <p style={{ margin: "6px 0 0" }}>Yksi asia: keskustelu tai katsaus.</p>
        <Surface level="sunken" pad="row" style={{ marginTop: 9 }}>
          Lainaus kortin sisällä
        </Surface>
      </Surface>
      <Surface level="floating">Kelluva pinta, esimerkiksi selitys</Surface>
      <Surface level="floating" pad="row" size="small">
        Pieni kelluva ilmoitus (8 px kulma)
      </Surface>
    </div>
  ),
};

/** States: selected, attention and pending; the words inside say why. */
export const States: Story = {
  render: () => (
    <div style={grid}>
      <Surface state="selected" size="small">
        Valittu ruutu
      </Surface>
      <Surface state="attention">Uusi vastaus</Surface>
      <Surface level="sunken" pad="row" state="pending">
        Linkin viesti odottaa päätöstäsi
      </Surface>
    </div>
  ),
};

/** A card of rows that pad themselves, with lines between them. */
export const Divided: Story = {
  render: () => (
    <Surface pad="none" divided style={{ maxWidth: 640 }}>
      <div style={{ padding: "12px 14px" }}>Ensimmäinen rivi</div>
      <div style={{ padding: "12px 14px" }}>Toinen rivi</div>
      <div style={{ padding: "12px 14px" }}>Kolmas rivi</div>
    </Surface>
  ),
};

/** The five notice tones, each with at most one action. */
export const Callouts: Story = {
  render: () => (
    <div style={grid}>
      <Callout tone="neutral" title="Yhteys palvelimen Giteaan">
        Repot haetaan Giteasta tämän palvelimen kautta.
      </Callout>
      <Callout
        tone="info"
        title="Uusi asetus"
        action={action("Avaa asetukset")}
      >
        Äänen voi nyt valita keskustelukohtaisesti.
      </Callout>
      <Callout tone="ok">Yhteys palautui.</Callout>
      <Callout
        tone="warning"
        title="Avain vanhenee 3 päivän päästä"
        action={action("Uusi avain")}
      >
        Uusi avain, jotta agentti saa yhä hakea repoja.
      </Callout>
      <Callout
        tone="danger"
        title="Gitea-yhteys katkesi"
        action={action("Yhdistä uudelleen")}
      >
        Repoja ei voi hakea ennen kuin yhteys palautuu.
      </Callout>
    </div>
  ),
};
