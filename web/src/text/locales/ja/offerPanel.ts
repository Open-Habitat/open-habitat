import { locale } from "../../../i18n";
import { offerPanelText } from "../../offerPanel";

export default locale("ja", offerPanelText, {
  panel: (title) => `ファイル：${title}`,
  close: "閉じる",
  back: (folder) => `戻る：${folder}`,
  loading: "読み込んでいます…",
  removed: "ファイルは削除されました。",
  unavailable: "現在、ファイルの情報を取得できません。",
  opening: "開いています…",
  failed:
    "ファイルを開けませんでした。削除されたか、サインアウトした可能性があります。Habitatからもう一度開いてください。",
  signIn: "ファイルを開くにはサインインしてください。",
  signInAction: "サインイン",
  show: "表示",
  page: "ページ",
  source: "ソースと詳細",
  pageFailed:
    "ここではページを開けませんでした。ファイルのソースと詳細を下に表示しています。",
});
