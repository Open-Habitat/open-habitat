// Synthetic content for WhatsApp and Signal round 2. Every person, number,
// group and message is invented. The owner, phones and connect texts carry
// over from round 1; the chats are the morning's unread set the agent goes
// through in the "Viestien läpikäynti" conversation.

export const HOST = 'habitat.example.org';
export const OWNER = 'Aino Virtanen';
export const DAY = 'torstai 10.12.2026 klo 8.05';

export type AppId = 'whatsapp' | 'signal';
export const APPS: AppId[] = ['whatsapp', 'signal'];
/** What the agent does with a chat when it goes through the messages. */
export type Plan = 'noise' | 'draft' | 'leave';
export type ReadMode = 'self' | 'chosen' | 'all';

/** One message inside a chat. voice/image: what Habitat shows instead of plain text. */
export type Line = {
  who: string;
  at: string;
  text?: string;
  voice?: {len: string; transcript: string};
  image?: {alt: string; described: string};
  mine?: boolean;
};

export type Chat = {
  id: string;
  app: AppId;
  name: string;
  /** Allative of the name: Vastaus Mikolle. */
  to: string;
  kind: 'yksityinen' | 'ryhmä' | 'yritys';
  members?: number;
  at: string;
  /** Earlier messages, before the unread ones; shown greyed in the draft view. */
  before?: Line[];
  unread: Line[];
  /** The agent's one-line core of what is new. */
  core: string;
  plan: Plan;
  why?: string;
  draft?: string;
  chips?: string[];
};

export const APP: Record<AppId, {name: string; mark: string; tone: 0 | 1 | 2 | 3; phone: string}> = {
  whatsapp: {name: 'WhatsApp', mark: 'W', tone: 2, phone: '+358 40 ••• 4471'},
  signal: {name: 'Signal', mark: 'S', tone: 1, phone: '+358 50 ••• 8820'},
};

/** Newest first: the order the list shows and the agent goes through. */
export const CHATS: Chat[] = [
  {
    id: 'mikko', app: 'whatsapp', name: 'Mikko Laine', to: 'Mikolle', kind: 'yksityinen', at: '7.58',
    before: [{who: 'Aino', at: 'ti 18.20', text: 'Laita se tarjous tänne kun saat sen', mine: true}],
    unread: [
      {who: 'Mikko', at: '7.56', text: 'Huomenta!'},
      {who: 'Mikko', at: '7.57', text: 'Ehditkö katsoa remonttitarjouksen?'},
      {who: 'Mikko', at: '7.58', text: 'Urakoitsija haluaa vastauksen perjantaihin mennessä'},
    ],
    core: 'Kysyy remonttitarjouksesta; urakoitsija haluaa vastauksen perjantaihin mennessä.',
    plan: 'draft',
    draft: 'Huomenta! Katsoin tarjouksen: 14 200 €, työt viikoilla 3–6. Se on vähän yli budjetin, joten kysyn vielä keittiökaapeista. Vastaan urakoitsijalle torstaina.',
    chips: ['Lyhyemmin', 'Sano että soitan illalla'],
  },
  {
    id: 'sami', app: 'signal', name: 'Sami Korhonen', to: 'Samille', kind: 'yksityinen', at: '7.41',
    unread: [
      {who: 'Sami', at: '7.40', text: 'Treenit siirtyy torstaille klo 18, käykö?'},
      {who: 'Sami', at: '7.41', image: {alt: 'Kuva', described: 'Käsin kirjoitettu settilista, yhdeksän kappaletta; kolmas on yliviivattu.'}},
    ],
    core: 'Treenit torstaina klo 18; lähetti kuvan uudesta settilistasta.',
    plan: 'draft',
    draft: 'Käy, torstaina olen vapaa klo 17 jälkeen. Settilista näyttää hyvältä. Tuon vahvistimen.',
    chips: ['Lyhyemmin', 'Kysy kuka tuo rummut'],
  },
  {
    id: 'talkkari', app: 'whatsapp', name: 'Kotitalkkari Esimerkki', to: 'Kotitalkkarille', kind: 'yritys', at: '7.30',
    unread: [{who: 'Kotitalkkari', at: '7.30', text: 'Tiedote: vesikatko pe 11.12. klo 9–12 rapuissa A–C. Tähän viestiin ei voi vastata.'}],
    core: 'Tiedote: vesikatko pe 11.12. klo 9–12.',
    plan: 'noise', why: 'tiedote, ei vastattavaa',
  },
  {
    id: 'liisa', app: 'whatsapp', name: 'Liisa Virtanen', to: 'Liisalle', kind: 'yksityinen', at: '7.12',
    before: [{who: 'Liisa', at: 'eilen', text: 'Sunnuntaina sitten!'}],
    unread: [{who: 'Liisa', at: '7.12', voice: {len: '0.38', transcript: 'Moi, käykö sunnuntaina kahdelta vai siirretäänkö lauantaille, kun Eetulla on se synttärijuttu sunnuntaina? Kerro kumpi.'}}],
    core: 'Ääniviesti: sunnuntaina klo 14 vai lauantaina?',
    plan: 'draft',
    draft: 'Sunnuntai klo 14 käy hyvin, kalenteri on tyhjä. Nähdään silloin!',
    chips: ['Ehdota lauantaita'],
  },
  {
    id: 'koivukuja', app: 'whatsapp', name: 'As Oy Koivukuja', to: 'ryhmään As Oy Koivukuja', kind: 'ryhmä', members: 23, at: '7.05',
    unread: [
      {who: 'Hanna', at: 'ke 22.10', text: 'Saunavuorot vaihtuvat tammikuussa, lista on ilmoitustaululla'},
      {who: 'Jussi', at: 'ke 22.14', text: 'Onko lauantain yhteisvuoro edelleen klo 17?'},
      {who: 'Pekka', at: '7.05', text: '@Aino tuotko sen saunan avaimen hallitukselle torstaina?'},
    ],
    core: '14 uutta: saunavuorot vaihtuvat tammikuussa. Pekka kysyi sinulta saunan avaimesta.',
    plan: 'leave', why: 'Pekka kysyi sinulta ryhmässä; ryhmään agentti ei luonnostele itse',
  },
  {
    id: 'kuoro', app: 'signal', name: 'Kuoron hallitus', to: 'ryhmään Kuoron hallitus', kind: 'ryhmä', members: 6, at: 'ke 21.40',
    unread: [
      {who: 'Noora', at: 'ke 21.32', text: 'Kevään konserttipäiväksi ehdotettu 18.4.'},
      {who: 'Sanna', at: 'ke 21.40', text: 'Käy mulle, laitan salivarauksen vetämään'},
    ],
    core: '5 uutta: konserttipäiväksi ehdotettu 18.4. Sinulta ei kysytty mitään.',
    plan: 'noise', why: 'ryhmä, ei kysymyksiä sinulle',
  },
  {
    id: 'noora', app: 'signal', name: 'Noora Heikkinen', to: 'Nooralle', kind: 'yksityinen', at: 'ke 20.15',
    unread: [{who: 'Noora', at: 'ke 20.15', text: 'Kiitos kuvista! 😊'}],
    core: 'Kiitti kuvista.',
    plan: 'leave', why: 'kiitos, ei kysymystä; vastaatko itse',
  },
];

export const byId = Object.fromEntries(CHATS.map((c) => [c.id, c])) as Record<string, Chat>;
export const PHONE_REPLY = {id: 'liisa', at: '8.09', text: 'Sunnuntai käy! 👍'};
export const GROUP_SUMMARY = 'Taloyhtiön ryhmässä tuli yöllä 14 viestiä. Pääasia: saunavuorot vaihtuvat tammikuussa, ja uusi lista on ilmoitustaululla. Jussi kysyi lauantain yhteisvuorosta, eikä kukaan vastannut vielä. Sinulta Pekka kysyi klo 7.05, tuotko saunan avaimen hallitukselle torstaina. Siihen en luonnostellut vastausta, koska ryhmään en kirjoita itse; pyydä luonnos, jos haluat.';

export function rewrite(text: string, instruction: string): {text: string; said: string} | undefined {
  const i = instruction.toLowerCase();
  if (/lyhy/.test(i)) {
    const next = text
      .replace('Katsoin tarjouksen: 14 200 €, työt viikoilla 3–6. Se on vähän yli budjetin, joten kysyn vielä keittiökaapeista.', 'Tarjous 14 200 €, vähän yli budjetin; kysyn vielä kaapeista.')
      .replace(' Settilista näyttää hyvältä.', '')
      .replace(', torstaina olen vapaa klo 17 jälkeen', '');
    if (next === text) return {text, said: 'Viesti on jo niin lyhyt kuin se voi olla menettämättä asiaa.'};
    return {text: next, said: 'Lyhensin viestin chattimittaan: jätin pois sivulauseet. Muokkauksesi säilyivät.'};
  }
  if (/soitan/.test(i)) {
    const next = text.replace('Vastaan urakoitsijalle torstaina.', 'Soitan sinulle illalla, niin sovitaan vastaus urakoitsijalle.');
    return next === text ? {text, said: 'Luonnos lupaa jo soiton.'} : {text: next, said: 'Vaihdoin lopun: lupaat soittaa illalla, ja vastaus urakoitsijalle sovitaan puhelussa.'};
  }
  if (/rummu/.test(i)) {
    return {text: `${text} Kuka tuo rummut?`, said: 'Lisäsin kysymyksen rummuista loppuun.'};
  }
  if (/lauanta/.test(i)) {
    const next = text.replace('Sunnuntai klo 14 käy hyvin, kalenteri on tyhjä.', 'Lauantai sopii paremmin, jos Eetun juhlat ovat sunnuntaina. Käykö klo 14?');
    return next === text ? {text, said: 'Luonnos ehdottaa jo lauantaita.'} : {text: next, said: 'Ehdotin lauantaita klo 14 Eetun juhlien takia.'};
  }
  return undefined;
}

export const ASK_PASS = 'Käydään aamun viestit läpi';
export const ASK_GROUP = 'Mitä taloyhtiön ryhmässä puhuttiin?';
export const NOT_KNOWN = 'Tämä prototyyppi osaa luonnosten ohjeet (siruina kentän yllä), viestien läpikäynnin ja taloyhtiön ryhmän tiivistelmän. Oikea agentti tekisi minkä tahansa näistä pyynnöstä.';

// ---------- Round 1's connect flow, carried over ----------

export type ConnectText = {
  linkPath: string;
  deviceName: string;
  tile: string;
  scope: string;
  risk: string;
  qrSteps: string;
  phoneLink: string;
  phoneLinkAction?: string;
  pairCode?: string;
  modes: {id: ReadMode; name: string; line: string; recommended?: boolean}[];
  chats: {id: string; name: string; kind: 'yksityinen' | 'ryhmä' | 'yritys'; last: string; at: string}[];
  errors: {id: string; label: string; pill: string; title: string; body: string; action?: string}[];
  disconnect: string;
};

export const CONNECT: Record<AppId, ConnectText> = {
  whatsapp: {
    deviceName: `Habitat (${HOST})`,
    linkPath: 'WhatsApp › Asetukset › Linkitetyt laitteet › Linkitä laite',
    tile: 'Viestit linkitettynä laitteena',
    scope: 'Habitat liitetään WhatsAppiin linkitettynä laitteena, kuten WhatsApp Web. Agentti lukee vain keskustelut, jotka valitset seuraavaksi, luonnostelee vastauksia, ja viesti lähtee nimelläsi vasta, kun hyväksyt sen.',
    risk: 'WhatsApp ei tue tätä virallisesti. Tili voidaan rajoittaa, ja yhteys voi katketa WhatsAppin muutoksiin.',
    qrSteps: 'Avaa puhelimessa WhatsApp › Asetukset › Linkitetyt laitteet › Linkitä laite ja skannaa koodi.',
    phoneLink: 'Tällä puhelimella et voi skannata omaa näyttöäsi. Linkitä puhelinnumerolla: WhatsApp näyttää ilmoituksen, johon kirjoitat tämän koodin.',
    phoneLinkAction: 'Linkitä puhelinnumerolla',
    pairCode: 'KQ7M-2XRT',
    modes: [
      {id: 'chosen', name: 'Valitut keskustelut', line: 'Agentti lukee vain alla valitsemasi keskustelut ja ryhmät. Uudet keskustelut eivät tule mukaan itsestään.', recommended: true},
      {id: 'all', name: 'Kaikki yksityiset keskustelut', line: 'Agentti lukee jokaisen yksityisen keskustelun uudet viestit, myös tuntemattomilta. Ryhmät vain valittuina.'},
      {id: 'self', name: 'Vain viestit itsellesi', line: 'Agentti lukee ja vastaa vain omaan keskusteluusi (Viesti itselle). Viestien läpikäyntiä ei silloin ole.'},
    ],
    chats: [
      {id: 'mikko', name: 'Mikko Laine', kind: 'yksityinen', last: 'Ehditkö katsoa remonttitarjouksen?', at: '7.58'},
      {id: 'liisa', name: 'Liisa Virtanen', kind: 'yksityinen', last: 'Sunnuntaina sitten!', at: 'eilen'},
      {id: 'koivukuja', name: 'As Oy Koivukuja', kind: 'ryhmä', last: 'Saunavuorot vaihtuvat tammikuussa', at: 'ke'},
      {id: 'talkkari', name: 'Kotitalkkari Esimerkki', kind: 'yritys', last: 'Tiedote: vesikatko', at: 'ma'},
    ],
    errors: [
      {id: 'phone', label: 'Puhelin poissa', pill: 'Puhelin poissa verkosta', title: 'Puhelin ei ole ollut verkossa 12 päivään', body: 'Viestit kulkevat yhä, mutta WhatsApp irrottaa linkitetyt laitteet, jos puhelin on poissa verkosta noin 14 päivää. Avaa WhatsApp puhelimessa, niin yhteys jatkuu.'},
      {id: 'expired', label: 'Linkki päättyi', pill: 'Linkki päättyi', title: 'WhatsApp irrotti Habitatin', body: 'Laite poistettiin puhelimen Linkitetyt laitteet -listalta tai WhatsApp kirjasi sen ulos. Agentti ei lue eikä lähetä mitään ennen kuin linkität uudelleen; valintasi säilyvät.', action: 'Linkitä uudelleen'},
      {id: 'conflict', label: 'Toinen istunto', pill: 'Pysäytetty', title: 'Sama linkki on käytössä muualla', body: 'WhatsApp kertoi, että toinen yhteys käyttää samaa linkitettyä laitetta. Habitat pysähtyi kilpailemisen sijaan. Linkitä uudelleen, jos tämä Habitat on se, jota haluat käyttää.', action: 'Linkitä uudelleen'},
      {id: 'unknown', label: 'Lähetys epävarma', pill: 'Yhdistetty', title: 'Viestin lähetys Mikolle jäi epävarmaksi', body: 'Yhteys katkesi kesken lähetyksen klo 8.12. Habitat ei tiedä, menikö viesti perille, eikä lähetä sitä uudelleen itsestään. Katso puhelimesta, näkyykö viesti keskustelussa.', action: 'Lähetä uudelleen'},
    ],
    disconnect: 'Habitat kirjautuu ulos WhatsAppista, ja laite katoaa puhelimen Linkitetyt laitteet -listalta. Avaimet ja valinnat poistetaan palvelimelta. Viestien läpikäynti -keskustelu jää sinulle.',
  },
  signal: {
    deviceName: 'Habitat',
    linkPath: 'Signal › Asetukset › Linkitetyt laitteet',
    tile: 'Viestit linkitettynä laitteena (signal-cli)',
    scope: 'Habitat liitetään Signaliin linkitettynä laitteena. Agentti lukee vain keskustelut, jotka valitset seuraavaksi, luonnostelee vastauksia, ja viesti lähtee tämän Signal-tilin nimellä vasta, kun hyväksyt sen.',
    risk: 'Signal ei tue tätä virallisesti, ja yhteys voi katketa Signalin muutoksiin. Palvelimen signal-cli pitää päivittää noin kolmen kuukauden välein.',
    qrSteps: 'Avaa puhelimessa Signal › Asetukset › Linkitetyt laitteet › + ja skannaa koodi.',
    phoneLink: 'Signal linkittää laitteen vain QR-koodilla, jota et voi skannata samalla puhelimella. Avaa tämä sivu tietokoneella tai tabletilla.',
    modes: [
      {id: 'chosen', name: 'Valitut keskustelut', line: 'Linkität oman numerosi. Agentti lukee vain alla valitsemasi keskustelut ja ryhmät, ja vastaukset lähtevät nimelläsi hyväksynnälläsi.', recommended: true},
      {id: 'all', name: 'Kaikki yksityiset keskustelut', line: 'Agentti lukee jokaisen yksityisen keskustelun uudet viestit, myös tuntemattomilta. Ryhmät vain valittuina.'},
      {id: 'self', name: 'Erillinen numero agentille', line: 'Linkität agentin oman Signal-numeron. Omat keskustelusi eivät näy sille, joten läpikäynnissä on vain agentin numeroon tulleet viestit.'},
    ],
    chats: [
      {id: 'sami', name: 'Sami Korhonen', kind: 'yksityinen', last: 'Treenit siirtyy torstaille, käykö?', at: '7.41'},
      {id: 'noora', name: 'Noora Heikkinen', kind: 'yksityinen', last: 'Kiitos kuvista', at: 'ke'},
      {id: 'kuoro', name: 'Kuoron hallitus', kind: 'ryhmä', last: 'Kevään konserttipäivä?', at: 'ke'},
    ],
    errors: [
      {id: 'phone', label: 'Puhelin poissa', pill: 'Yhdistetty', title: 'Puhelin ei ole ollut verkossa 9 päivään', body: 'Linkitetty laite toimii ilman puhelinta, mutta Signal irrottaa laitteen, jota ei käytetä 30 päivään. Habitat pitää laitteen käytössä niin kauan kuin se on yhdistetty.'},
      {id: 'expired', label: 'Linkki päättyi', pill: 'Linkki päättyi', title: 'Signal irrotti Habitatin', body: 'Laite poistettiin puhelimen Linkitetyt laitteet -listalta. Agentti ei lue eikä lähetä mitään ennen kuin linkität uudelleen; valintasi säilyvät.', action: 'Linkitä uudelleen'},
      {id: 'old', label: 'signal-cli vanha', pill: 'Ei käytössä', title: 'Palvelimen signal-cli on liian vanha', body: 'Signal lakkaa hyväksymästä noin kolme kuukautta vanhoja versioita. Ylläpitäjän pitää päivittää se. Linkki säilyy, ja viestit tulevat perille, kun versio on päivitetty.'},
      {id: 'unknown', label: 'Lähetys epävarma', pill: 'Yhdistetty', title: 'Viestin lähetys Samille jäi epävarmaksi', body: 'Signal ei vastannut lähetykseen klo 8.12. Habitat ei tiedä, menikö viesti perille, eikä lähetä sitä uudelleen itsestään. Katso puhelimesta, näkyykö viesti keskustelussa.', action: 'Lähetä uudelleen'},
    ],
    disconnect: 'Habitat pysäyttää signal-clin ja poistaa sen avaimet palvelimelta. Poista lopuksi "Habitat" puhelimen Linkitetyt laitteet -listalta, koska linkitetty laite ei voi poistaa itseään Signalista. Viestien läpikäynti -keskustelu jää sinulle.',
  },
};
