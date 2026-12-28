export const tasks = { share: "Jaa tuotos", file: "Liitä tiedosto", model: "Vaihda mallia" };
export type Task = keyof typeof tasks;
export const moments = {
  start: "Alusta",
  wrong: "Painan muuta",
  route: "Toista kautta",
  done: "Tein jo",
  pause: "Palaan viiden minuutin päästä",
  away: "Toisessa keskustelussa",
  reload: "Lataan sivun uudelleen",
  scroll: "Kohta vieri pois",
  closed: "Suljin valikon",
  page: "Toisella sivulla",
  unavailable: "Ei käytössä täällä",
  message: "Uusi viesti",
  why: "Mitä tämä tarkoittaa?",
  exit: "Lopetan opastuksen",
  week: "Kysyn viikon päästä uudelleen",
};
export type Moment = keyof typeof moments;
export type Scene = { task: Task; at: Moment; step?: number; wait?: boolean; dialog?: boolean };
export const file = "[hinnasto.csv](/api/v1/attachments/11111111-1111-4111-8111-111111111111)";
export const example = "Paljonko kahvit maksavat 24 hengelle?";
export const person = "Meeri Mallikas";
export const people = ["Aava Esimerkki", person, "Paju Mallikas"];
export const model = "GPT-6.1";
export const other = "anthropic/claude-sonnet-4-6";
export const taskText = {
  share: {
    question: "miten jaan tämän Meerille?",
    why: "Meeri saa tästä tiedostosta kopion. Hän ei näe keskusteluamme.",
    missing:
      "Tällä palvelimella et voi jakaa tiedostoa nimellä. Pyydä ylläpitäjää ottamaan jako käyttöön.",
    done: "Meeri Mallikas näkee nyt tiedoston tarjoilu.csv.",
    steps: [
      [
        "Avaa jakovalikko",
        "Paina tiedoston kohdalla lukkoa. Vielä et jaa mitään.",
        "Lukko on tiedoston oikeassa reunassa. Avaa siitä jakovalikko.",
      ],
      [
        "Valitut henkilöt",
        "Valitse Valitut henkilöt. Saat luettelon nimistä.",
        "Voit jakaa vain Meerille. Valitse Valitut henkilöt.",
      ],
      [
        "Valitse Meeri Mallikas",
        "Merkitse ruutu nimen vieressä. Voit vielä vaihtaa valintaa.",
        "Luettelossa on kaksi Mallikasta. Valitse Meeri Mallikas.",
      ],
      [
        "Jaa tiedosto",
        "Kun painat Jaa, Meeri Mallikas näkee tiedoston tarjoilu.csv.",
        "Tarkista nimi. Kun painat Jaa, Meeri Mallikas näkee tiedoston tarjoilu.csv.",
      ],
    ],
  },
  file: {
    question: "Miten liitän hinnaston ja kysyn siitä?",
    why: "Valittu tiedosto näkyy viestin yllä. Voin lukea sen vasta, kun lähetät viestin.",
    missing: "Tässä keskustelussa ei voi lähettää liitteitä. Voit kopioida hinnat viestiin.",
    done: "Sain kysymyksen ja tiedoston hinnasto.csv.",
    steps: [
      [
        "Liitä tiedosto",
        "Paina paperiliitintä ja valitse hinnasto.csv laitteen tiedostoista.",
        "Avaa laitteen tiedostot paperiliittimestä. Valitse hinnasto.csv.",
      ],
      [
        "Kirjoita kysymys",
        "Kirjoita viestikenttään, mitä haluat tietää hinnastosta.",
        "Hinnasto on mukana. Mitä haluat laskea? Kirjoita kysymys kenttään.",
      ],
      [
        "Lähetä kysymys",
        "Nuoli lähettää minulle kysymyksen ja hinnaston.",
        "Paina nuolta, niin saan sekä viestisi että hinnaston.",
      ],
    ],
  },
  model: {
    question: "Miten vaihdan tämän keskustelun malliksi Sonnetin?",
    why: "Malli vastaa seuraavaan viestiisi. Aiemmat viestit pysyvät ennallaan.",
    missing: "Tällä palvelimella on vain yksi malli. Et voi vaihtaa sitä itse.",
    done: "Sonnet 4.6 vastaa seuraavaan viestiisi tässä keskustelussa.",
    steps: [
      [
        "Avaa mallivalikko",
        "Paina nykyisen mallin nimeä keskustelun yläreunassa.",
        "Käytössä on GPT-6.1. Avaa valikko sen nimestä.",
      ],
      [
        "Valitse Sonnet 4.6",
        "Valinta vaihtaa mallin vain tässä keskustelussa.",
        "Valitse Sonnet 4.6. Muut keskustelut eivät muutu.",
      ],
    ],
  },
};
