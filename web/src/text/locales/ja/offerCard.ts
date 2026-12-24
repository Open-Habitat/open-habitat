import { locale } from "../../../i18n";
import { offerCardText } from "../../offerCard";

export default locale("ja", offerCardText, {
  open: (title) => `横に開く：${title}`,
  close: (title) => `閉じる：${title}`,
  openHint: "横に開く",
  closeHint: "パネルを閉じる",
  actions: (title) => `操作：${title}`,
  public: "公開",
  publicHint: (date) =>
    `${date}まで公開中です。押すと、自分だけが見られるようになります。`,
  privateHint: (length) =>
    `自分だけが見られます。押すと${length}公開され、リンクを受け取った人は誰でも開けます。`,
  unknownHint: "現在、状態が不明です。もう一度確認します。",
  until: (date) => `${date}まで`,
  untilHint: (date) => `${date}まで公開中です。押すと変更できます。`,
  duration: "公開期間",
  durationHead: (date) => `現在は${date}まで。新しい期間は今から数えます。`,
  openTab: "新しいタブで開く",
  download: "ダウンロード",
  downloadZip: "ダウンロード（.zip）",
  downloadAll: "すべてダウンロード（.zip）",
  onlyYou: "自分のみ",
  publicUntil: (date) => `${date}まで公開`,
  view: "ビュー",
  folder: (name) => `フォルダ${name}/`,
  failed: "開けませんでした。削除されたか、接続が切れた可能性があります。",
  removed: "削除されました。このファイルはもうダウンロードできません。",
  unavailable:
    "現在、ファイルの情報を取得できません。ページを再読み込みしてください。",
});
