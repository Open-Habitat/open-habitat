// Every synthetic fact the round shows. Route providers are the host
// registry's (runtime/core/providerregistry/routes.json); model ids follow the
// product's catalog shapes (modelPresentation.ts). Model names outside
// Anthropic and OpenAI are examples in the catalog's form, not a claim about
// what a provider sells today. People and workspaces are invented.

export type Fam = 'anthropic' | 'openai' | 'google' | 'deepseek' | 'moonshot' | 'minimax' | 'qwen' | 'xai' | 'zai' | 'unknown';
export type Level = 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export const LEVELS: Level[] = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
export const levelIndex = (l: Level) => LEVELS.indexOf(l);

export type Model = {
  key: string;
  route: string;
  name: string;
  fam: Fam;
  /** 0 the most capable of its provider, 3 the lightest; null when the
   * product ranks no tiers for the family (modelFamily returns undefined). */
  tier: 0 | 1 | 2 | 3 | null;
  levels: Level[];
  desc?: string;
};

const all = LEVELS;
const five: Level[] = ['off', 'minimal', 'low', 'medium', 'high'];
export const MODELS: Model[] = [
  {key: 'claude-bridge/claude-fable-5-2', route: 'claude-bridge', name: 'Fable 5.2', fam: 'anthropic', tier: 0, levels: all, desc: 'Kyvykkäin vaikeimpiin töihin; hitain ja kallein.'},
  {key: 'claude-bridge/claude-opus-5-5', route: 'claude-bridge', name: 'Opus 5.5', fam: 'anthropic', tier: 1, levels: all, desc: 'Taitava vaativaan työhön; melko kallis.'},
  {key: 'claude-bridge/claude-sonnet-5-5', route: 'claude-bridge', name: 'Sonnet 5.5', fam: 'anthropic', tier: 2, levels: all, desc: 'Yleismalli arkeen; Opusta nopeampi ja edullisempi.'},
  {key: 'claude-bridge/claude-haiku-5-5', route: 'claude-bridge', name: 'Haiku 5.5', fam: 'anthropic', tier: 3, levels: five, desc: 'Nopein ja edullisin: lyhyet, yksinkertaiset työt.'},
  {key: 'openai-codex/gpt-6.3-astra', route: 'openai-codex', name: 'GPT-6.3 Astra', fam: 'openai', tier: 0, levels: all, desc: 'Kyvykkäin vaikeimpiin töihin; hitain ja kallein.'},
  {key: 'openai-codex/gpt-6.2-sol', route: 'openai-codex', name: 'GPT-6.2 Sol', fam: 'openai', tier: 1, levels: all, desc: 'Yleismalli arkeen; Astraa nopeampi ja edullisempi.'},
  {key: 'openai-codex/gpt-6.2-terra', route: 'openai-codex', name: 'GPT-6.2 Terra', fam: 'openai', tier: 2, levels: all, desc: 'Solia kevyempi, kun nopeus painaa enemmän.'},
  {key: 'openai-codex/gpt-6.1-luna', route: 'openai-codex', name: 'GPT-6.1 Luna', fam: 'openai', tier: 3, levels: five, desc: 'Nopein ja edullisin: lyhyet, yksinkertaiset työt.'},
  {key: 'google-ai-ultra/gemini-3-pro', route: 'google-ai-ultra', name: 'Gemini 3 Pro', fam: 'google', tier: null, levels: ['off', 'low', 'medium', 'high']},
  {key: 'kimi-coding/kimi-k2.5', route: 'kimi-coding', name: 'Kimi K2.5', fam: 'moonshot', tier: null, levels: ['off', 'high']},
  {key: 'zai/glm-5', route: 'zai', name: 'GLM-5', fam: 'zai', tier: null, levels: ['off', 'high']},
  {key: 'minimax/minimax-m2.5', route: 'minimax', name: 'MiniMax M2.5', fam: 'minimax', tier: null, levels: ['off', 'high']},
  {key: 'qwen-token-plan/qwen3.5-plus', route: 'qwen-token-plan', name: 'Qwen3.5 Plus', fam: 'qwen', tier: null, levels: ['off', 'low', 'medium', 'high']},
  {key: 'deepseek/deepseek-chat', route: 'deepseek', name: 'DeepSeek Chat', fam: 'deepseek', tier: null, levels: ['off']},
  {key: 'xai/grok-5', route: 'xai', name: 'Grok 5', fam: 'xai', tier: null, levels: ['off', 'low', 'high']},
];
export const UNKNOWN: Model = {key: 'x/vanha-malli', route: 'x', name: 'Malli ei tiedossa', fam: 'unknown', tier: null, levels: ['off']};
export const byKey = (k: string) => MODELS.find((m) => m.key === k) ?? UNKNOWN;

/** The provider marks: which mark stands for the family, and what its owner
 * says. `brand` false means the owner publishes the mark only in black and
 * white, so the brand form is ink anyway. */
export const FAMS: {fam: Exclude<Fam, 'unknown'>; name: string; mark: string; brand: boolean}[] = [
  {fam: 'anthropic', name: 'Anthropic', mark: 'Claude Spark', brand: true},
  {fam: 'openai', name: 'OpenAI', mark: 'Blossom', brand: false},
  {fam: 'google', name: 'Google', mark: 'Gemini-tähti', brand: true},
  {fam: 'moonshot', name: 'Moonshot AI', mark: 'Kimi', brand: true},
  {fam: 'zai', name: 'Z.ai', mark: 'Z.ai', brand: false},
  {fam: 'minimax', name: 'MiniMax', mark: 'MiniMax', brand: true},
  {fam: 'qwen', name: 'Alibaba Cloud', mark: 'Qwen', brand: true},
  {fam: 'deepseek', name: 'DeepSeek', mark: 'DeepSeek-valas', brand: true},
  {fam: 'xai', name: 'xAI', mark: 'Grok', brand: false},
];
export const famName = (f: Fam) => FAMS.find((x) => x.fam === f)?.name ?? 'tuntematon';

/** Every registry route, as Settings › Tekoäly groups them. */
export const ROUTES: {route: string; name: string; fam: Fam; group: 'Tilaukset' | 'API-avaimet'; desc: string}[] = [
  {route: 'openai-codex', name: 'ChatGPT', fam: 'openai', group: 'Tilaukset', desc: 'Kirjauduttu · aino@esimerkki.test'},
  {route: 'claude-bridge', name: 'Claude', fam: 'anthropic', group: 'Tilaukset', desc: 'Kirjauduttu · Max-tilaus'},
  {route: 'google-ai-ultra', name: 'Google AI Ultra', fam: 'google', group: 'Tilaukset', desc: 'Kirjauduttu · vain olemassa oleva tilaus'},
  {route: 'kimi-coding', name: 'Kimi Code', fam: 'moonshot', group: 'Tilaukset', desc: 'Tilausavain · Manner-Kiina'},
  {route: 'zai', name: 'GLM Coding Plan', fam: 'zai', group: 'Tilaukset', desc: 'Tilausavain · maailma'},
  {route: 'minimax', name: 'MiniMax M -tilaus', fam: 'minimax', group: 'Tilaukset', desc: 'Tilausavain · maailma'},
  {route: 'qwen-token-plan', name: 'Qwen Token Plan', fam: 'qwen', group: 'Tilaukset', desc: 'Tilausavain · Singapore · tiimi'},
  {route: 'openai', name: 'OpenAI', fam: 'openai', group: 'API-avaimet', desc: 'API-avain ••••4f2a · käytön mukaan'},
  {route: 'anthropic', name: 'Anthropic', fam: 'anthropic', group: 'API-avaimet', desc: 'API-avain ••••91c0 · käytön mukaan'},
  {route: 'google', name: 'Gemini API', fam: 'google', group: 'API-avaimet', desc: 'API-avain ••••7d11 · käytön mukaan'},
  {route: 'deepseek', name: 'DeepSeek', fam: 'deepseek', group: 'API-avaimet', desc: 'API-avain ••••0b3e · käytön mukaan'},
  {route: 'xai', name: 'xAI', fam: 'xai', group: 'API-avaimet', desc: 'API-avain ••••a5d8 · käytön mukaan'},
  {route: 'moonshotai', name: 'Moonshot', fam: 'moonshot', group: 'API-avaimet', desc: 'API-avain ••••3c77 · käytön mukaan'},
];

/** The tiles of the specimen row: one or more models of every provider. */
export const SAMPLES: [string, Level][] = [
  ['claude-bridge/claude-opus-5-5', 'high'],
  ['claude-bridge/claude-haiku-5-5', 'off'],
  ['openai-codex/gpt-6.3-astra', 'xhigh'],
  ['openai-codex/gpt-6.1-luna', 'minimal'],
  ['google-ai-ultra/gemini-3-pro', 'high'],
  ['kimi-coding/kimi-k2.5', 'high'],
  ['zai/glm-5', 'off'],
  ['minimax/minimax-m2.5', 'high'],
  ['qwen-token-plan/qwen3.5-plus', 'medium'],
  ['deepseek/deepseek-chat', 'off'],
  ['xai/grok-5', 'low'],
  ['x/vanha-malli', 'off'],
];

export const NAMES = ['1 Kehyksessä', '2 Rinnalla', '3 Sanoin'];
export const LINES = [
  '1 Kehyksessä: palveluntarjoajan logo korvaa kuvan Kehyksen sisällä; tason monikulmio ja ajattelun viivan paksuus pysyvät. Rikkoo Anthropicin, OpenAI:n ja Kimin ehtoja (logoa ei saa yhdistää muotoon).',
  '2 Rinnalla: logo seisoo yksin omassa tilassaan, ja sen vieressä on tyhjä Kehys: taso monikulmiona, ajattelu viivan paksuutena. Logoa ei muuteta eikä kehystetä.',
  '3 Sanoin: logo yksin, musteen värisenä; taso on mallin nimessä ja ajattelutaso kirjoitetaan sanana. Kehys jää pois.',
];
export const RECOMMEND = 'Suositus: 2 Rinnalla, brändivärein. Logo pysyy koskemattomana kuten Anthropic, OpenAI ja Kimi vaativat, ja Kehyksen kaksi muuta kerrosta säilyvät omana merkkinään; hinta on leveys (16 px:n sirussa 16 + 11 px).';

export const FRAMES = [
  {id: 'f1280', w: 1280, phone: false, label: 'Työpöytä 1280 px'},
  {id: 'f390', w: 390, phone: true, label: 'Puhelin 390 px'},
] as const;

export const OPEN: {title: string; model: string; level: Level}[] = [
  {title: 'Lainausrajapinnan sivutus', model: 'claude-bridge/claude-opus-5-5', level: 'high'},
  {title: 'Varausjonon testit', model: 'openai-codex/gpt-6.2-terra', level: 'low'},
  {title: 'Käännösten tarkistus', model: 'kimi-coding/kimi-k2.5', level: 'high'},
  {title: 'Hakuindeksin siirto', model: 'google-ai-ultra/gemini-3-pro', level: 'medium'},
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
  saidRoute: (n: string) => `${n}: tuotannossa avautuu yhteyden asetukset.`,
};

/** What each owner's published terms say, shortened; the full table with
 * sources is in the issue's result.md. `forbids` names the directions the
 * terms rule out, by index, with the reason shown in that direction. */
export const RULES: {fam: Exclude<Fam, 'unknown'>; terms: string; file: string; forbids: Partial<Record<0 | 1 | 2, string>>; mono?: string}[] = [
  {fam: 'anthropic', terms: 'Käyttö vain Anthropicin etukäteen hyväksymänä; ei muutoksia väriin, mittasuhteisiin tai muuhun; kohtuullinen tyhjä tila ympärillä.', file: 'Virallinen: lehdistöpaketin Claude Spark (Clay #D97757).',
    forbids: {0: 'kehys on muutos ja yhdistää merkin muotoon', 2: 'musteen väri on värimuutos'}, mono: 'Yksivärinen Claude on värimuutos; lehdistöpaketissa on vain Clay-värinen Spark.'},
  {fam: 'openai', terms: 'Vain OpenAI:n palveluihin liittyen; ei värejä, tehosteita tai lisättyjä elementtejä; merkin on oltava yksin, tyhjä tila ympärillä.', file: 'Yhteisön kopio (Lobe Icons, MIT); OpenAI jakaa merkin vain kuvina.',
    forbids: {0: 'merkin on oltava yksin, ei lisättyjä elementtejä'}},
  {fam: 'google', terms: 'Säännöt vain kirjautuneille kumppaneille (Partner Marketing Hub); julkinen ohje: logoa eivät saa käyttää ne, jotka eivät ole virallisia kumppaneita.', file: 'Yhteisön kopio (Lobe Icons, MIT).',
    forbids: {}},
  {fam: 'moonshot', terms: 'Vain toimituksellinen ja ei-kaupallinen käyttö; ei muokkausta, vääristämistä tai värimuutosta; ei vihjausta kumppanuudesta.', file: 'Yhteisön kopio (Lobe Icons, MIT); virallinen lataus kimi.ai:n brändisivulla.',
    forbids: {0: 'logoa ei saa muokata', 2: 'värimuutos kielletty'}, mono: 'Yksivärinen Kimi on värimuutos.'},
  {fam: 'zai', terms: 'Ei julkaistuja sääntöjä.', file: 'Yhteisön kopio (Lobe Icons, MIT).', forbids: {}},
  {fam: 'minimax', terms: 'Ei julkaistuja sääntöjä.', file: 'Yhteisön kopio (Lobe Icons, MIT).', forbids: {}},
  {fam: 'qwen', terms: 'Ei julkaistuja sääntöjä (Alibaba Cloudin tavaramerkkisivu ohjaa ei-löydy-sivulle).', file: 'Yhteisön kopio (Lobe Icons, MIT).', forbids: {}},
  {fam: 'deepseek', terms: 'Ei julkaistuja sääntöjä.', file: 'Yhteisön kopio (Lobe Icons, MIT).', forbids: {}},
  {fam: 'xai', terms: 'Brändiohje x.ai/legal/brand-guidelines estää automaattisen lukemisen; käyttöehtojen mukaan nimi ja logo vaativat luvan.', file: 'Yhteisön kopio (Lobe Icons, MIT).', forbids: {}},
];
