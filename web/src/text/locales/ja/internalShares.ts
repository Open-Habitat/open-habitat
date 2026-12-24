import { locale } from "../../../i18n";
import { internalSharesText } from "../../internalShares";

export default locale("ja", internalSharesText, {
  own: "自分のみ",
  named: "選んだユーザー",
  server: "サーバーの全員",
  public: "公開リンク",
  levels: "閲覧できる人",
  namedHelp: "閲覧できる人を選んでください。",
  publicStays: "公開リンクは有効なままです。",
  frozen:
    "共有するのはこのバージョンです。以後のバージョンはこの共有には表示されません。",
  notAvailable: "このサーバーでは使えません",
  later: "まだ使えません",
  search: "名前またはユーザー名で検索",
  back: "戻る",
  cancel: "キャンセル",
  share: "共有",
  save: "保存",
  loading: "ユーザーを検索しています…",
  noResults: "一致するユーザーはいません。",
  noPeople: "このサーバーには、ほかに選べるユーザーがいません。",
  removed: "このサーバーにはもういません",
  remove: (name) => `${name}を外す`,
  changes: (added, removed) => `${added}人を追加し、${removed}人を外します。`,
  more: (count) => `選んだユーザーをさらに${count}人表示`,
  failed:
    "変更できたか確認できませんでした。メニューを閉じて開き直し、現在の共有設定を確認してください。",
  pickerFailed: "ユーザーを検索できませんでした。",
  sharedWith: (names) => `共有相手：${names}`,
  namedCount: (count) => `選んだユーザー：${count}人`,
  paused: "このサーバーでは、サーバー内での共有が一時停止中です。",
  received: "自分への共有",
  from: (owner) => `共有した人：${owner}`,
  open: "開く",
  close: "共有された成果物を閉じる",
  opening: "共有された成果物を開いています…",
  openFailed:
    "現在、この共有を開けません。共有が取り消された可能性があります。",
  readOnly: "このバージョンは表示のみで、変更できません。",
});
