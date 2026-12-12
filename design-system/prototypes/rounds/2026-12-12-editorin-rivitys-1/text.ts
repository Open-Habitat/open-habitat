// All invented. The files a household person might keep in a workspace: a
// weekly note in Markdown (long paragraph lines), a plain shopping list, and
// one small script, so wrapping can be compared on prose and on code.

export type Kind = 'prose' | 'code';
export type File = {id: string; name: string; kind: Kind; lang: string; lines: string[]};

export const FILES: File[] = [
  {
    id: 'viikko', name: 'viikko-50.md', kind: 'prose', lang: 'Markdown',
    lines: [
      '# Viikko 50',
      '',
      'Maanantaina haetaan Ainon luistimet huollosta, ja samalla kannattaa kysyä, onko Eeron vanhat luistimet vielä kunnossa vai pitääkö ostaa uudet ennen joululomaa, koska viime vuonna kaikki sopivat koot loppuivat kaupasta jo ennen itsenäisyyspäivää.',
      '',
      'Tiistaina on vanhempainilta koululla kello 18. Kannattaa viedä mukaan kysymykset kevään leirikoulusta: kuinka paljon se maksaa, saako sisaruksille alennusta ja mitä tapahtuu, jos oma lapsi sairastuu juuri leirikoulun viikolla. Äiti käy kuuntelemassa ja kirjoittaa muistiin, mitä opettaja sanoo.',
      '',
      '## Jouluruoka',
      '',
      '- Kinkku tilataan viimeistään torstaina, 4–5 kiloa riittää, koska osa väestä ei syö sitä ollenkaan ja loput syövät pieniä annoksia laatikoiden kanssa',
      '- Lanttulaatikko ja porkkanalaatikko tehdään itse, perunalaatikko ostetaan valmiina kuten viime vuonna, koska se onnistui silloin hyvin',
      '- Mummolle soitetaan sunnuntaina ja kysytään, tuleeko hän jo aatonaattona vai vasta aattona, ja tarvitseeko hänelle hakea kyyti asemalta',
      '',
      'Perjantaina ei ole mitään sovittuna, joten sen voi käyttää siivoukseen tai vaikka elokuvaan. Jos kaikki sujuu suunnitelmien mukaan, lauantaina ehditään kävellä pitkä lenkki metsässä ja syödä sen jälkeen lämmintä keittoa ilman kiirettä.',
    ],
  },
  {
    id: 'lista', name: 'kauppalista.txt', kind: 'prose', lang: 'Pelkkä teksti',
    lines: [
      'Kauppalista, lauantai',
      '',
      'maitoa 3 l, kaurajuomaa, voita, juustoa (se mietoa, ei sinihomejuustoa, koska Eero ei syö sitä edes pieninä paloina leivän päällä)',
      'kananmunia 10 kpl, jauhoja, hiivaa pullataikinaan, kardemummaa, vaniljasokeria',
      'mandariineja, omenoita, banaaneja (ne vihreähkö, eivät vielä ihan kypsiä, koska ne ehtivät muuten ruskistua ennen kuin ne syödään)',
      'wc-paperia, tiskiainetta, kahvia, teepusseja',
    ],
  },
  {
    id: 'laskut', name: 'laskut.py', kind: 'code', lang: 'Python',
    lines: [
      'import csv',
      'from pathlib import Path',
      '',
      'LASKUT = Path("laskut-2026.csv")',
      'OTSIKOT = ["pvm", "saaja", "summa", "viite", "erapaiva", "maksettu", "kuukausi", "kategoria", "huomio"]',
      '',
      'def lue(polku=LASKUT):',
      '    with open(polku, newline="", encoding="utf-8") as f:',
      '        return [dict(zip(OTSIKOT, rivi)) for rivi in csv.reader(f) if rivi and not rivi[0].startswith("#")]',
      '',
      'def erääntyneet(rivit, tanaan):',
      '    return [r for r in rivit if r["maksettu"] == "" and r["erapaiva"] < tanaan and float(r["summa"].replace(",", ".")) > 0 and r["kategoria"] not in ("tilisiirto", "lahjoitus")]',
      '',
      'if __name__ == "__main__":',
      '    print(len(erääntyneet(lue(), "2026-12-12")), "laskua erääntynyt")',
    ],
  },
];

export const CONVERSATION = {
  me: 'Kirjoita viikon suunnitelma viikko-50.md:hen, vähän pidemmin kuin viimeksi.',
  agent: 'Valmis. Kirjoitin viikon 50 muistiin: luistimet, vanhempainillan, jouluruoan ja vapaan perjantain. Avasin tiedoston editoriin.',
  chip: 'viikko-50.md',
  composer: 'Kirjoita agentille…',
};

export type Setup = {
  name: string;
  line: string;
  wraps: Record<Kind, boolean>;
  json: string;
  sees: string[];
  cost: string;
  phone: string;
};

export const SETUPS: Setup[] = [
  {
    name: '1 · Kaikki rivittyy',
    line: 'Päättää: kaikki tiedostot rivittyvät ikkunan reunaan oletuksena, ilman että kukaan valitsee mitään.',
    wraps: {prose: true, code: true},
    json: '"editor.wordWrap": "on"',
    sees: [
      'Ei vaakavieritystä missään tiedostossa, myös koodissa; pitkä rivi jatkuu seuraavalle ilman rivinumeroa.',
      'Mitään ei tarvitse löytää eikä opetella. Leveällä ikkunalla rivi on silti pitkä: 1600 px:llä kappaleen rivi on yli 110 merkkiä.',
    ],
    cost: 'Halvin: yksi avain samalla tavalla kuin nykyiset oletukset (täytetään vain, jos puuttuu). Koodi rivittyy myös: sisennys katkeaa, ja rivinumeroiden ja näkyvien rivien suhde sekoittaa niitä, jotka lukevat koodia.',
    phone: 'Puhelimen CodeMirror 6 saa lineWrapping-laajennuksen kaikille tiedostoille.',
  },
  {
    name: '2 · Teksti rivittyy',
    line: 'Päättää: tekstitiedostot (Markdown, pelkkä teksti) rivittyvät, koodi pysyy ennallaan.',
    wraps: {prose: true, code: false},
    json: '"[markdown]": {"editor.wordWrap": "on"},\n"[plaintext]": {"editor.wordWrap": "on"}',
    sees: [
      'Muistiinpanot ja listat rivittyvät, eikä niitä tarvitse vierittää sivuun. Koodi- ja datatiedostoissa pitkä rivi vierittyy kuten ennen.',
      'Tiedostotyyppi päättää, ihminen ei näe valintaa. Jos hän avaa .csv- tai .log-tiedoston, ne eivät rivity.',
    ],
    cost: 'Pieni: kaksi kielikohtaista avainta. Täytetään vain, jos avainta ei ole, joten ihmisen oma [markdown]-lohko voittaa. Tunnistaa tiedostot kielen mukaan, ei ihmisen aikomuksen: tuntematon pääte ei rivity.',
    phone: 'Puhelimen CodeMirror 6 rivittää tekstitiedostot (.md, .txt) ja jättää koodin vaakavieritettäväksi.',
  },
  {
    name: '3 · Näkyvä kytkin',
    line: 'Päättää: rivitys on Habitatin kytkin editorin yläpalkissa, ja ihminen valitsee sen tiedostoittain; teksti rivittyy valmiiksi.',
    wraps: {prose: true, code: false},
    json: '(oletus kuten 2)\nkytkin: Habitatin editoripalkki → komento\neditorin laajennukselle (rivitys tälle tiedostolle)',
    sees: [
      'Yläpalkissa on Rivitys-painike, joka näyttää tilan (päällä/pois) ja koskee avointa tiedostoa.',
      'Jos jokin tiedosto ei rivity, ihminen löytää syyn ja korjauksen yhdestä paikasta eikä Alt+Z:sta.',
    ],
    cost: 'Suurin: uusi viesti sivun ja editorikehyksen välillä (laajennus ottaa komennon vastaan eri alkuperästä), eli kehyksen rajapinta muuttuu ja vaatii oman katselmuksen. Tila kestää vain, jos se kirjoitetaan myös asetuksiin.',
    phone: 'Sama painike yläpalkissa; se vaihtaa CodeMirror 6:n rivityksen sisältöruudussa (ei laajennusta, ei kehystä).',
  },
  {
    name: '4 · Lukuleveys',
    line: 'Päättää: Markdown rivittyy enintään 80 merkin leveyteen ja keskitetään, jotta kappale on mukava lukea myös leveällä ikkunalla.',
    wraps: {prose: true, code: false},
    json: '"[markdown]": {\n  "editor.wordWrap": "bounded",\n  "editor.wordWrapColumn": 80\n}\n(keskitys: komento workbench.action.toggleCenteredLayout)',
    sees: [
      'Kappaleet pysyvät noin 80 merkin leveinä, vaikka ikkuna on 1600 px; kapealla ikkunalla rivi rivittyy reunaan kuten muissa suunnissa.',
      'Muut tiedostot eivät muutu. Keskitys ei ole asetus vaan komento, ja VS Code keskittää koko editoriryhmän, ei vain Markdownia.',
    ],
    cost: 'Keskitys vaatii saman komentoväylän kuin suunta 3 ja koskee koodiakin. Pelkillä asetuksilla leveys rajautuu mutta teksti jää vasempaan reunaan ja oikealle jää tyhjää.',
    phone: 'Puhelimella ei ole tilaa leveysrajalle: rivitys reunaan, kuten suunnassa 2.',
  },
];

export const RECOMMEND = 'Suositus: 2 · Teksti rivittyy. Poistaa vaakavierityksen siellä, missä häntä häiritsee (kirjoitettu teksti), maksaa kaksi asetusavainta ja muuttaa vain tiedostoja, joita ihminen lukee kuin tekstiä. Hinta: koodi ja muut päätteet vierittyvät yhä, ja tuntematon pääte jää rivittämättä; kytkin (3) voi tulla sen päälle myöhemmin.';
export const NOTE = 'Kehys on mallinnus, ei code-serveriä; sisältö on keksittyä.';
