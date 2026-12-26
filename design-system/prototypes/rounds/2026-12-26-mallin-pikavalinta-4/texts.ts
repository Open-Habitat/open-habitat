import type { ModelFamily } from "../../../../web/src/components/modelPresentation";

// Every word the three quieter versions can say, in one place: what is not
// here is not said. "Hidden" ones name a mark for a screen reader or a tooltip.
export type Lang = "fi" | "en" | "ja";
const fi = {
  title: "Mallit", own: "Oma lista", all: "Kaikki mallit", ownTab: (n: number) => `Oma lista (${n})`, back: "Takaisin",
  speed: "Nopeus", use: "Kulutus", price: "Hinta", level: "Ajattelutaso",
  perUse: "maksat käytöstä", chatOnly: "vain keskusteluihin", paused: "ylläpitäjä keskeytti", refused: "Ei toimi tililläsi",
  older: (n: number) => `Vanhemmat (${n})`,
  add: "Lisää", drop: "Poista", undo: "Kumoa", swap: "Vaihda", keepOld: "Pidä vanha",
  fresh: (name: string) => `Uusi: ${name}`,
  onlyHere: "Vain tässä keskustelussa.", outside: "Ei listalla", edit: "Muokkaa listaa", unknown: "Ei tietoa",
  dropped: (name: string, user?: string) => `${name} poistettu.${user ? ` ${user} käyttää sitä yhä.` : ""}`,
  swapped: (name: string) => `${name} vaihdettu tilalle.`, kept: (name: string) => `${name} pysyy.`,
  last: "Listalla on oltava ainakin yksi malli.",
  most: "Kuluttaa eniten", priciest: "Kallein",
  schedule: "Ajastus Kuukausikooste", workspace: "Työtila kotisivu",
  // Hidden.
  addName: (n: string) => `Lisää ${n}`, dropName: (n: string) => `Poista ${n}`, listed: "listalla", isNew: "Uusi versio",
  move: (n: string, i: number, of: number) => `Siirrä ${n}, paikka ${i}/${of}`, up: (n: string) => `${n} ylemmäs`, down: (n: string) => `${n} alemmas`, at: (n: string, i: number, of: number) => `${n}, paikka ${i}/${of}`,
  speeds: ["", "hidas", "kohtalainen", "nopea", "nopein"], uses: ["", "pienin", "pieni", "melko suuri", "suurin"], prices: ["", "edullisin", "edullinen", "melko kallis", "kallein"],
  for: { fable: "Vaikeimmat työt", opus: "Vaativa työ", sonnet: "Arki", haiku: "Pikkuasiat", astra: "Vaikeimmat työt", sol: "Arki", terra: "Kevyt arki", luna: "Pikkuasiat" } as Record<ModelFamily, string>,
  levels: { off: "Vastaa heti.", low: "Lyhyisiin ja tuttuihin töihin.", medium: "Riittää useimpiin töihin.", high: "Vaativiin töihin. Hitaampi.", xhigh: "Vaikeisiin vikoihin. Hidas.", max: "Vaikeimpiin töihin. Hitain, kuluttaa eniten." } as Record<string, string>,
};
const en: typeof fi = {
  title: "Models", own: "My list", all: "All models", ownTab: (n) => `My list (${n})`, back: "Back",
  speed: "Speed", use: "Usage", price: "Price", level: "Thinking level",
  perUse: "pay per use", chatOnly: "conversations only", paused: "paused by the administrator", refused: "Not available on your account",
  older: (n) => `Older (${n})`,
  add: "Add", drop: "Remove", undo: "Undo", swap: "Replace", keepOld: "Keep old",
  fresh: (n) => `New: ${n}`,
  onlyHere: "This conversation only.", outside: "Not on your list", edit: "Edit list", unknown: "Not known",
  dropped: (n, user) => `${n} removed.${user ? ` ${user} still uses it.` : ""}`,
  swapped: (n) => `${n} is now in its place.`, kept: (n) => `${n} stays.`,
  last: "Your list needs at least one model.",
  most: "Highest usage", priciest: "Most expensive",
  schedule: "The schedule Kuukausikooste", workspace: "The workspace kotisivu",
  addName: (n) => `Add ${n}`, dropName: (n) => `Remove ${n}`, listed: "on your list", isNew: "New version",
  move: (n, i, of) => `Move ${n}, position ${i} of ${of}`, up: (n) => `Move ${n} up`, down: (n) => `Move ${n} down`, at: (n, i, of) => `${n}, position ${i} of ${of}`,
  speeds: ["", "slow", "moderate", "fast", "fastest"], uses: ["", "lowest", "low", "fairly high", "highest"], prices: ["", "cheapest", "low", "fairly high", "most expensive"],
  for: { fable: "Hardest work", opus: "Demanding work", sonnet: "Everyday work", haiku: "Small tasks", astra: "Hardest work", sol: "Everyday work", terra: "Light everyday work", luna: "Small tasks" },
  levels: { off: "Answers right away.", low: "For short, familiar tasks.", medium: "Enough for most work.", high: "For demanding work. Slower.", xhigh: "For hard bugs. Slow.", max: "For the hardest work. Slowest, highest usage." },
};
const ja: typeof fi = {
  title: "モデル", own: "マイリスト", all: "すべてのモデル", ownTab: (n) => `マイリスト (${n})`, back: "戻る",
  speed: "速度", use: "消費量", price: "料金", level: "思考レベル",
  perUse: "従量課金", chatOnly: "会話のみ", paused: "管理者が停止中", refused: "お使いのアカウントでは利用できません",
  older: (n) => `旧モデル (${n})`,
  add: "追加", drop: "削除", undo: "元に戻す", swap: "更新", keepOld: "旧版のまま",
  fresh: (n) => `新着: ${n}`,
  onlyHere: "この会話のみ。", outside: "リスト外", edit: "リストを編集", unknown: "情報なし",
  dropped: (n, user) => `${n} を削除しました。${user ? `${user}では引き続き使われます。` : ""}`,
  swapped: (n) => `${n} に置き換えました。`, kept: (n) => `${n} のままにします。`,
  last: "リストには少なくとも1つのモデルが必要です。",
  most: "消費量が最大", priciest: "最も高価",
  schedule: "スケジュール「Kuukausikooste」", workspace: "ワークスペース「kotisivu」",
  addName: (n) => `${n} を追加`, dropName: (n) => `${n} を削除`, listed: "リストにあり", isNew: "新バージョン",
  move: (n, i, of) => `${n} を移動、${of}件中${i}番目`, up: (n) => `${n} を上へ`, down: (n) => `${n} を下へ`, at: (n, i, of) => `${n}、${of}件中${i}番目`,
  speeds: ["", "遅い", "普通", "速い", "最速"], uses: ["", "最小", "少なめ", "やや多い", "最大"], prices: ["", "最安", "安め", "やや高い", "最も高い"],
  for: { fable: "最も難しい作業", opus: "難しい作業", sonnet: "日常の作業", haiku: "ちょっとした用事", astra: "最も難しい作業", sol: "日常の作業", terra: "軽い日常の作業", luna: "ちょっとした用事" },
  levels: { off: "すぐに答えます。", low: "短く慣れた作業向け。", medium: "ほとんどの作業に十分。", high: "難しい作業向け。遅め。", xhigh: "難しい不具合向け。遅い。", max: "最も難しい作業向け。最も遅く、消費量も最大。" },
};
export type Texts = typeof fi;
export const TEXTS: Record<Lang, Texts> = { fi, en, ja };
