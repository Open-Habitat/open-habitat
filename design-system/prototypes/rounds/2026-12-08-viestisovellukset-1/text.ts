// Every synthetic fact the round shows: the owner, the two linked phones,
// the chats, the messages and the clock. All of them are invented.

export const HOST = 'habitat.example.org';
export const OWNER = 'Aino Virtanen';
export const DAY = '8.12.2026';
export const NOW = '14.10';

export type AppId = 'whatsapp' | 'signal';
export const APPS: AppId[] = ['whatsapp', 'signal'];

export type ReadMode = 'self' | 'chosen' | 'all';

export type Chat = {id: string; name: string; kind: 'yksityinen' | 'ryhmä'; last: string; at: string};

type AppText = {
  name: string;
  short: 'wa' | 'sg';
  mark: string;
  tone: 0 | 1 | 2 | 3;
  /** The phone the owner links, as Habitat shows it once linked. */
  phone: string;
  deviceName: string;
  /** Where the phone keeps its linked devices. */
  linkPath: string;
  tile: string;
  /** The connect dialog's single scope sentence (IPRally-short). */
  scope: string;
  /** The one risk line, shown under the scope. */
  risk: string;
  qrSteps: string;
  /** On a phone the owner cannot scan their own screen. */
  phoneLink: string;
  phoneLinkAction?: string;
  pairCode?: string;
  modes: {id: ReadMode; name: string; line: string; disabled?: string; recommended?: boolean}[];
  chats: Chat[];
  incoming: {from: string; chat: string; text: string; at: string};
  draft: string;
  work: string;
  ask: {user: string; to: string; agent: string; text: string};
  /** The failures this app actually has, with what the card says. */
  errors: {id: string; label: string; pill: string; title: string; body: string; action?: string}[];
  disconnect: string;
};

export const T: Record<AppId, AppText> = {
  whatsapp: {
    name: 'WhatsApp',
    short: 'wa',
    mark: 'W',
    tone: 2,
    phone: '+358 40 ••• 4471',
    deviceName: 'Habitat (habitat.example.org)',
    linkPath: 'WhatsApp › Asetukset › Linkitetyt laitteet › Linkitä laite',
    tile: 'Viestit linkitettynä laitteena',
    scope: 'Habitat liitetään WhatsAppiin linkitettynä laitteena, kuten WhatsApp Web. Agentti lukee vain keskustelut, jotka valitset seuraavaksi, ja vastaukset lähtevät sinun nimelläsi.',
    risk: 'WhatsApp ei tue tätä virallisesti. Tili voidaan rajoittaa, ja yhteys voi katketa WhatsAppin muutoksiin.',
    qrSteps: 'Avaa puhelimessa WhatsApp › Asetukset › Linkitetyt laitteet › Linkitä laite ja skannaa koodi.',
    phoneLink: 'Tällä puhelimella et voi skannata omaa näyttöäsi. Linkitä puhelinnumerolla: WhatsApp näyttää ilmoituksen, johon kirjoitat tämän koodin.',
    phoneLinkAction: 'Linkitä puhelinnumerolla',
    pairCode: 'KQ7M-2XRT',
    modes: [
      {id: 'self', name: 'Vain viestit itsellesi', line: 'Agentti lukee ja vastaa vain omaan keskusteluusi (Viesti itselle). Muut keskustelut eivät näy sille.', recommended: true},
      {id: 'chosen', name: 'Valitut keskustelut', line: 'Agentti lukee vain alla valitsemasi keskustelut. Uudet keskustelut eivät tule mukaan itsestään.'},
      {id: 'all', name: 'Kaikki yksityiset keskustelut', line: 'Agentti lukee jokaisen yksityisen keskustelun uudet viestit, myös tuntemattomilta. Ryhmät eivät ole mukana.'},
    ],
    chats: [
      {id: 'mikko', name: 'Mikko Laine', kind: 'yksityinen', last: 'Ehditkö katsoa remonttitarjouksen?', at: '14.11'},
      {id: 'liisa', name: 'Liisa Virtanen', kind: 'yksityinen', last: 'Sunnuntaina sitten!', at: 'eilen'},
      {id: 'taloyhtio', name: 'As Oy Koivukuja', kind: 'ryhmä', last: 'Saunavuorot vaihtuvat tammikuussa', at: 'ma'},
    ],
    incoming: {from: 'Mikko Laine', chat: 'mikko', text: 'Ehditkö katsoa remonttitarjouksen? Urakoitsija haluaa vastauksen perjantaihin mennessä.', at: '14.11'},
    draft: 'Katsoin tarjouksen: 14 200 €, työt viikoilla 3–6. Hinta on vähän yli budjetin, joten kysyn vielä keittiökaapeista. Vastaan urakoitsijalle torstaina.',
    work: 'Luki tiedoston remontti/tarjous-koivukuja.pdf ja budjetin',
    ask: {user: 'Laita Liisalle WhatsAppissa, että tulen sunnuntaina klo 14 enkä 12.', to: 'Liisa Virtanen', agent: 'Kirjoitin viestin Liisalle. Lähtee, kun hyväksyt.', text: 'Hei! Tulen sunnuntaina vasta klo 14, en 12. Nähdään silloin.'},
    errors: [
      {id: 'phone', label: 'Puhelin poissa', pill: 'Puhelin poissa verkosta', title: 'Puhelin ei ole ollut verkossa 12 päivään', body: 'Viestit kulkevat yhä, mutta WhatsApp irrottaa linkitetyt laitteet, jos puhelin on poissa verkosta noin 14 päivää. Avaa WhatsApp puhelimessa, niin yhteys jatkuu.'},
      {id: 'expired', label: 'Linkki päättyi', pill: 'Linkki päättyi', title: 'WhatsApp irrotti Habitatin', body: 'Laite poistettiin puhelimen Linkitetyt laitteet -listalta tai WhatsApp kirjasi sen ulos. Agentti ei lue eikä lähetä mitään ennen kuin linkität uudelleen; valintasi säilyvät.', action: 'Linkitä uudelleen'},
      {id: 'conflict', label: 'Toinen istunto', pill: 'Pysäytetty', title: 'Sama linkki on käytössä muualla', body: 'WhatsApp kertoi, että toinen yhteys käyttää samaa linkitettyä laitetta. Habitat pysähtyi kilpailemisen sijaan. Linkitä uudelleen, jos tämä Habitat on se, jota haluat käyttää.', action: 'Linkitä uudelleen'},
      {id: 'unknown', label: 'Lähetys epävarma', pill: 'Yhdistetty', title: 'Viestin lähetys Mikolle jäi epävarmaksi', body: 'Yhteys katkesi kesken lähetyksen klo 14.12. Habitat ei tiedä, menikö viesti perille, eikä lähetä sitä uudelleen itsestään. Katso puhelimesta, näkyykö viesti keskustelussa.', action: 'Lähetä uudelleen'},
    ],
    disconnect: 'Habitat kirjautuu ulos WhatsAppista, ja laite katoaa puhelimen Linkitetyt laitteet -listalta. Avaimet ja valinnat poistetaan palvelimelta. Habitat-keskustelut, joihin viestejä jo tuli, jäävät sinulle.',
  },
  signal: {
    name: 'Signal',
    short: 'sg',
    mark: 'S',
    tone: 1,
    phone: '+358 50 ••• 8820',
    deviceName: 'Habitat',
    linkPath: 'Signal › Asetukset › Linkitetyt laitteet',
    tile: 'Viestit linkitettynä laitteena (signal-cli)',
    scope: 'Habitat liitetään Signaliin linkitettynä laitteena. Agentti lukee vain keskustelut, jotka valitset seuraavaksi, ja vastaukset lähtevät tämän Signal-tilin nimellä.',
    risk: 'Suositus on erillinen Signal-numero agentille. Signal ei tue tätä virallisesti, ja yhteys voi katketa Signalin muutoksiin.',
    qrSteps: 'Avaa puhelimessa Signal › Asetukset › Linkitetyt laitteet › + ja skannaa koodi.',
    phoneLink: 'Signal linkittää laitteen vain QR-koodilla, jota et voi skannata samalla puhelimella. Avaa tämä sivu tietokoneella tai tabletilla, tai skannaa koodi toisella puhelimella, jossa agentin Signal-numero on.',
    modes: [
      {id: 'self', name: 'Erillinen numero agentille', line: 'Linkität agentin oman Signal-numeron. Agentti lukee ja vastaa kaikkiin, joille annat numeron; omat keskustelusi eivät näy sille.', recommended: true},
      {id: 'chosen', name: 'Valitut keskustelut', line: 'Linkität oman numerosi. Agentti lukee vain alla valitsemasi keskustelut, ja vastaukset lähtevät sinun nimelläsi.'},
      {id: 'all', name: 'Kaikki yksityiset keskustelut', line: 'Agentti lukee jokaisen yksityisen keskustelun uudet viestit, myös tuntemattomilta. Ryhmät eivät ole mukana.'},
    ],
    chats: [
      {id: 'sami', name: 'Sami Korhonen', kind: 'yksityinen', last: 'Treenit siirtyy torstaille, käykö?', at: '14.11'},
      {id: 'noora', name: 'Noora Heikkinen', kind: 'yksityinen', last: 'Kiitos kuvista', at: 'eilen'},
      {id: 'kuoro', name: 'Kuoron hallitus', kind: 'ryhmä', last: 'Kevään konserttipäivä?', at: 'su'},
    ],
    incoming: {from: 'Sami Korhonen', chat: 'sami', text: 'Treenit siirtyy torstaille klo 18, käykö sulle? Tuotko vahvistimen?', at: '14.11'},
    draft: 'Käy, torstaina olen vapaa klo 17 jälkeen. Tuon vahvistimen.',
    work: 'Katsoi kalenterin torstailta',
    ask: {user: 'Kerro Samille Signalissa, että tuon vahvistimen torstaina.', to: 'Sami Korhonen', agent: 'Kirjoitin viestin Samille. Lähtee, kun hyväksyt.', text: 'Tuon vahvistimen torstaina treeneihin.'},
    errors: [
      {id: 'phone', label: 'Puhelin poissa', pill: 'Yhdistetty', title: 'Puhelin ei ole ollut verkossa 9 päivään', body: 'Linkitetty laite toimii ilman puhelinta, mutta Signal irrottaa laitteen, jota ei käytetä 30 päivään. Habitat pitää laitteen käytössä niin kauan kuin se on yhdistetty.'},
      {id: 'expired', label: 'Linkki päättyi', pill: 'Linkki päättyi', title: 'Signal irrotti Habitatin', body: 'Laite poistettiin puhelimen Linkitetyt laitteet -listalta. Agentti ei lue eikä lähetä mitään ennen kuin linkität uudelleen; valintasi säilyvät.', action: 'Linkitä uudelleen'},
      {id: 'old', label: 'signal-cli vanha', pill: 'Ei käytössä', title: 'Palvelimen signal-cli on liian vanha', body: 'Signal lakkaa hyväksymästä noin kolme kuukautta vanhoja versioita. Palvelimella on signal-cli 0.14.7; ylläpitäjän pitää päivittää se. Linkki säilyy, ja viestit tulevat perille, kun versio on päivitetty.'},
      {id: 'unknown', label: 'Lähetys epävarma', pill: 'Yhdistetty', title: 'Viestin lähetys Samille jäi epävarmaksi', body: 'Signal ei vastannut lähetykseen klo 14.12. Habitat ei tiedä, menikö viesti perille, eikä lähetä sitä uudelleen itsestään. Katso puhelimesta, näkyykö viesti keskustelussa.', action: 'Lähetä uudelleen'},
    ],
    disconnect: 'Habitat pysäyttää signal-clin ja poistaa sen avaimet palvelimelta. Poista lopuksi "Habitat" puhelimen Linkitetyt laitteet -listalta, koska linkitetty laite ei voi poistaa itseään Signalista. Habitat-keskustelut, joihin viestejä jo tuli, jäävät sinulle.',
  },
};

/** The rule shown everywhere the agent's text is about to leave. */
export const LEAVES = (app: AppId) => (app === 'whatsapp' ? `Lähtee nimelläsi WhatsAppissa (${T.whatsapp.phone})` : `Lähtee Signalissa (${T.signal.phone})`);

/** Who direction 3 lets the agent answer by itself. */
export const ALLOWED: Record<AppId, string[]> = {whatsapp: ['Liisa Virtanen'], signal: ['Sami Korhonen']};
export const DELAY_UNTIL = '14.14';
