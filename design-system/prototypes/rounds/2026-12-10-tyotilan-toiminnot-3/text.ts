// Every synthetic fact the round shows. Model ids follow the product's
// catalog shapes (modelPresentation.ts); people and workspaces are invented.

export type Fam = 'anthropic' | 'openai' | 'google' | 'deepseek' | 'unknown';
export type Level = 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export const LEVELS: Level[] = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
export const levelIndex = (l: Level) => LEVELS.indexOf(l);

export type Model = {
  key: string;
  route: 'claude-bridge' | 'openai-codex' | 'google-ai-ultra' | 'deepseek';
  name: string;
  fam: Fam;
  /** 0 the most capable of its provider, 3 the lightest; null when the
   * product knows no family for the id (modelFamily returns undefined). */
  tier: 0 | 1 | 2 | 3 | null;
  /** The tier's word, which the glyph systems draw from. */
  tierName: string;
  levels: Level[];
  desc?: string;
};

const all = LEVELS;
export const MODELS: Model[] = [
  {key: 'claude-bridge/claude-fable-5-2', route: 'claude-bridge', name: 'Fable 5.2', fam: 'anthropic', tier: 0, tierName: 'Fable', levels: all, desc: 'Kyvykkäin vaikeimpiin töihin; hitain ja kallein.'},
  {key: 'claude-bridge/claude-opus-5-5', route: 'claude-bridge', name: 'Opus 5.5', fam: 'anthropic', tier: 1, tierName: 'Opus', levels: all, desc: 'Taitava vaativaan työhön; melko kallis.'},
  {key: 'claude-bridge/claude-sonnet-5-5', route: 'claude-bridge', name: 'Sonnet 5.5', fam: 'anthropic', tier: 2, tierName: 'Sonnet', levels: all, desc: 'Yleismalli arkeen; Opusta nopeampi ja edullisempi.'},
  {key: 'claude-bridge/claude-haiku-4-5', route: 'claude-bridge', name: 'Haiku 4.5', fam: 'anthropic', tier: 3, tierName: 'Haiku', levels: ['off', 'minimal', 'low', 'medium', 'high'], desc: 'Nopein ja edullisin: lyhyet, yksinkertaiset työt.'},
  {key: 'openai-codex/gpt-6-astra', route: 'openai-codex', name: 'GPT-6 Astra', fam: 'openai', tier: 0, tierName: 'Astra', levels: all, desc: 'Kyvykkäin vaikeimpiin töihin; hitain ja kallein.'},
  {key: 'openai-codex/gpt-6.1-sol', route: 'openai-codex', name: 'GPT-6.1 Sol', fam: 'openai', tier: 1, tierName: 'Sol', levels: all, desc: 'Yleismalli arkeen; Astraa nopeampi ja edullisempi.'},
  {key: 'openai-codex/gpt-6.1-terra', route: 'openai-codex', name: 'GPT-6.1 Terra', fam: 'openai', tier: 2, tierName: 'Terra', levels: all, desc: 'Solia kevyempi, kun nopeus painaa enemmän.'},
  {key: 'openai-codex/gpt-6-luna', route: 'openai-codex', name: 'GPT-6 Luna', fam: 'openai', tier: 3, tierName: 'Luna', levels: ['off', 'minimal', 'low', 'medium', 'high'], desc: 'Nopein ja edullisin: lyhyet, yksinkertaiset työt.'},
  {key: 'google-ai-ultra/gemini-3-pro', route: 'google-ai-ultra', name: 'Gemini 3 Pro', fam: 'google', tier: null, tierName: 'Gemini', levels: ['off', 'low', 'medium', 'high']},
  {key: 'deepseek/deepseek-chat', route: 'deepseek', name: 'DeepSeek Chat', fam: 'deepseek', tier: null, tierName: 'DeepSeek', levels: ['off']},
];
export const UNKNOWN: Model = {key: 'x/vanha-malli', route: 'deepseek', name: 'Malli ei tiedossa', fam: 'unknown', tier: null, tierName: '?', levels: ['off']};
export const byKey = (k: string) => MODELS.find((m) => m.key === k) ?? UNKNOWN;

export const ROUTES: {route: Model['route']; name: string; mark: string; tone: 0 | 1 | 2 | 3; group: string}[] = [
  {route: 'openai-codex', name: 'ChatGPT-tilaus', mark: 'Ch', tone: 1, group: 'Tilaukset'},
  {route: 'claude-bridge', name: 'Claude-tilaus', mark: 'Cl', tone: 2, group: 'Tilaukset'},
  {route: 'google-ai-ultra', name: 'Google AI Ultra -tilaus', mark: 'Gu', tone: 3, group: 'Tilaukset'},
  {route: 'deepseek', name: 'DeepSeek API', mark: 'DS', tone: 3, group: 'API-avaimet'},
];

/** The tiles of the specimen row: real models at different levels. */
export const SAMPLES: [string, Level][] = [
  ['claude-bridge/claude-opus-5-5', 'high'],
  ['claude-bridge/claude-sonnet-5-5', 'medium'],
  ['claude-bridge/claude-haiku-4-5', 'off'],
  ['claude-bridge/claude-fable-5-2', 'max'],
  ['openai-codex/gpt-6-astra', 'xhigh'],
  ['openai-codex/gpt-6.1-sol', 'medium'],
  ['openai-codex/gpt-6.1-terra', 'low'],
  ['openai-codex/gpt-6-luna', 'minimal'],
  ['google-ai-ultra/gemini-3-pro', 'high'],
  ['deepseek/deepseek-chat', 'off'],
];

export const NAMES = ['1 Kehys', '2 Tausta', '3 Merkki'];
export const LINES = [
  '1 Kehys: palveluntarjoajan kuva (Anthropic kirja, OpenAI tähti, Google kaksoset) on tason monikulmion sisällä (kevyin kolmio → kyvykkäin kuusikulmio), ja ajattelu on kehyksen viivan paksuus.',
  '2 Tausta: palveluntarjoajan kuva on tason monikulmion päällä (sävytetty tausta, kolmio → kuusikulmio), ja ajattelu on ohuita samankeskisiä renkaita, yksi lisää jokaista tasoa kohti.',
  '3 Merkki: palveluntarjoajan kuva on yksin ja iso, taso on pieni monikulmiomerkki oikeassa alakulmassa (kolmio → kuusikulmio), ja ajattelu on lyhyiden viivojen määrä merkin yllä.',
];
export const RECOMMEND = 'Suositus: 1 Kehys. Kolme kerrosta pysyvät erillään kaikissa koissa: kuva kertoo palveluntarjoajan, kehyksen kulmat tason ja viivan paksuus ajattelun, ja 16 px:n sirussa kehys on silti selvä muoto.';

export const FRAMES = [
  {id: 'f1600', w: 1600, phone: false, label: 'Työpöytä 1600 px'},
  {id: 'f1280', w: 1280, phone: false, label: 'Työpöytä 1280 px'},
  {id: 'f1000', w: 1000, phone: false, label: 'Kapea työpöytä 1000 px: otsake rivittyy, Malli-ruutu matalana (kuvake 30 px)'},
  {id: 'f390', w: 390, phone: true, label: 'Puhelin 390 px'},
] as const;

export const OPEN: {title: string; model: string; level: Level}[] = [
  {title: 'Lainausrajapinnan sivutus', model: 'claude-bridge/claude-opus-5-5', level: 'high'},
  {title: 'Varausjonon testit', model: 'openai-codex/gpt-6.1-terra', level: 'low'},
  {title: 'Viikkoraportti', model: 'claude-bridge/claude-haiku-4-5', level: 'off'},
  {title: 'Hakuindeksin siirto', model: 'openai-codex/gpt-6-astra', level: 'xhigh'},
];

export const T = {
  workspace: 'kirjasto-api',
  path: '~/src/kirjasto-api',
  fullPath: '/home/aino/src/kirjasto-api',
  repo: 'esimerkki/kirjasto-api',
  summary: '1 odottaa · 2 työskentelee',
  gitBody: 'Haara main, ei muutoksia. Tuotannossa tässä ovat Gitin tiedot.',
  rail: ['kirjasto-api', 'aurinkokello', 'muistiinpanot', 'kotisivu'],
  mpHint: 'Aloita moninpeli: kutsu ihmisiä samaan keskusteluun',
  mpHidden: 'Piilotetussa työtilassa ei aloiteta moninpeliä.',
  saidNew: (m: string) => `Uusi keskustelu: tuotannossa avautuu uusi keskustelu mallilla ${m}.`,
  saidWorktree: 'Uusi worktree: tuotannossa avautuu worktree-agentti omassa haarassaan.',
  saidMp: 'Moninpeli: tuotannossa avautuu Ketä kutsut -ikkuna.',
  saidGitHub: 'GitHub: tuotannossa repositorio avautuu uuteen välilehteen.',
  saidDelete: 'Poista: tuotannossa avautuu poiston vahvistus.',
  saidHide: 'Työtila piilotettu. Moninpeli ei ole tarjolla piilotetussa työtilassa.',
  saidRestore: 'Työtila palautettu näkyviin.',
  saidRename: 'Nimi muuttuu tuotannossa paikallaan.',
  saidSound: 'Ääni-ruutu avaa tuotannossa äänen valinnan.',
  saidChat: (t: string) => `${t}: tuotannossa keskustelu avautuu.`,
  saidSaved: (m: string, l: string) => `Työtilan malli: ${m}, ajattelutaso ${l}. Tuotannossa tallentuu työtilan omaksi oletukseksi.`,
  saidCleared: 'Työtilan oma malli poistettu: käytössä oma oletus.',
};
