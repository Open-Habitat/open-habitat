import { locale } from "../../../i18n";
import { conversationArchiveText } from "../../conversationArchive";

const workers = (n: number, what: string) =>
  n === 1 ? `ワーカー：${what}` : `ワーカー${n}件：${what}`;

export default locale("ja", conversationArchiveText, {
  heading: "アーカイブ",
  filter: "タイトルで検索",
  noMatch: (q) => `「${q}」に一致するタイトルはアーカイブにありません。`,
  groups: {
    today: "今日",
    yesterday: "昨日",
    week: "今週のそれ以前",
    older: "それより前",
  },
  today: (time) => time,
  yesterday: (time) => `昨日 ${time}`,
  restore: (title) => `「${title}」を復元`,
  restored: (title, helpers) =>
    `「${title}」を復元しました。開いている会話に戻りました。${helpers ? "ヘルパーも戻りましたが、起動はしていません。" : ""}`,
  traces: {
    helper: (name) => `ヘルパー ${name}`,
    helperOpen: (name) =>
      `ヘルパー「${name}」は待機中 · 作業はブランチにあり、マージは未確認`,
    helperWorking: (name) => `ヘルパー「${name}」がラウンドを作業中`,
    helperUnknown: (name) => `ヘルパー「${name}」の状態は不明`,
    helperLanded: (name) => `ヘルパー「${name}」は待機中 · すべてマージ済み`,
    merged: (n) => workers(n, "マージ済み"),
    unmerged: (n) => workers(n, "作業はブランチ上"),
    failed: (n) => workers(n, "失敗"),
    handedOver: (n) => workers(n, "後続のワーカーを待っています"),
    working: (n) => workers(n, "作業中"),
  },
  foot: {
    archived: (at) =>
      `アーカイブ済み（${at}）。内容は読めます。続けるには復元してください。`,
    archivedUndated:
      "アーカイブ済み。内容は読めます。続けるには復元してください。",
    restore: "復元",
  },
});
