// Every synthetic fact the round shows: the person, the workspaces, the
// models, the workers and the clock. All of them are invented.
import type {ModelChoice, PiProvider} from '../../../../web/src/components/ModelPicker';

export const DISPLAY = 'Aino Virtanen';
export const ACCOUNT = 'aino';
export const DAY = '8.12.2026';
export const NOW = '14.10';

const levels = ['off', 'low', 'medium', 'high'];
export const MODELS: ModelChoice[] = [
  {provider: 'openai-codex', id: 'gpt-6-astra', name: 'GPT-6 Astra'},
  {provider: 'openai-codex', id: 'gpt-6-luna', name: 'GPT-6 Luna'},
  {provider: 'claude-bridge', id: 'claude-opus-5-5', name: 'Claude Opus 5.5'},
  {provider: 'claude-bridge', id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5'},
  {provider: 'claude-bridge', id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5'},
  {provider: 'deepseek', id: 'deepseek-chat', name: 'DeepSeek Chat'},
].map((m) => ({...m, thinking_levels: levels}) as ModelChoice);

export type Pick = {provider: PiProvider; model: string; thinking: string};
export const key = (p: Pick) => `${p.provider}/${p.model}`;
export const same = (a?: Pick, b?: Pick) => !!a && !!b && key(a) === key(b);

/** The person's own default: Pi's ~/.pi/agent/settings.json. */
export const PERSONAL: Pick = {provider: 'claude-bridge', model: 'claude-sonnet-5-5', thinking: 'medium'};

export type WsId = 'aurinkokello' | 'kirjasto-api';
export const WORKSPACES: {id: WsId; path: string; about: string}[] = [
  {id: 'aurinkokello', path: '~/src/aurinkokello', about: 'Kellonäkymä ja aurinkolaskenta'},
  {id: 'kirjasto-api', path: '~/src/kirjasto-api', about: 'Lainauspalvelun rajapinta'},
];
/** Where the round starts: aurinkokello has its own default, kirjasto-api has none. */
export const WS_DEFAULT: Record<WsId, Pick | undefined> = {
  aurinkokello: {provider: 'claude-bridge', model: 'claude-opus-5-5', thinking: 'high'},
  'kirjasto-api': undefined,
};

/** Taskfleet profiles as the person's ~/.taskfleet/config.toml names them. */
export type ProfileId = 'capable' | 'sonnet' | 'astra';
export const PROFILES: Record<ProfileId, {label: string; model?: Pick; line: string}> = {
  capable: {label: 'capable', line: 'Ei nimeä mallia', model: undefined},
  sonnet: {label: 'sonnet', line: 'pi --model claude-bridge/claude-sonnet-5-5', model: {provider: 'claude-bridge', model: 'claude-sonnet-5-5', thinking: 'medium'}},
  astra: {label: 'capable-openai', line: 'pi --model openai-codex/gpt-6-astra', model: {provider: 'openai-codex', model: 'gpt-6-astra', thinking: 'medium'}},
};

/** The conversation the workers are started from, and its own model. */
export const PARENT = {title: 'Kesäajan siirtymä kellonäkymässä', model: {provider: 'openai-codex', model: 'gpt-6-luna', thinking: 'low'} as Pick};

export type Worker = {id: string; title: string; kind: 'spinoff' | 'apuri' | 'ajastus'; profile: ProfileId; ws: WsId; at: string};
export const WORKERS: Worker[] = [
  {id: 'w1', title: 'Korjaa kesäajan rajatapaus', kind: 'spinoff', profile: 'capable', ws: 'aurinkokello', at: '13.52'},
  {id: 'w2', title: 'Aamun riippuvuustarkistus', kind: 'ajastus', profile: 'capable', ws: 'aurinkokello', at: 'joka arkiaamu 7.00'},
  {id: 'w3', title: 'Testien kattavuusraportti', kind: 'apuri', profile: 'sonnet', ws: 'kirjasto-api', at: '12.30'},
];
export const NEW_TITLES = ['Päivitä aurinkolaskennan taulukot', 'Kirjoita lainausrajapinnan testit', 'Siisti kellonäkymän tyylit', 'Tarkista saavutettavuus'];
