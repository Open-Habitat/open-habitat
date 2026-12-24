import { locale } from "../../../i18n";
import { serverAdministrationText } from "../../serverAdministration";

export default locale("ja", serverAdministrationText, {
  lead: "サーバーの名前と言語は、使う人全員に表示されます。",
  accessLead: "サーバーにサインインできる人と、サーバーを管理する人。",
  settingsUnavailable: "管理設定を読み込めませんでした。",
  reloadData: "情報を再読み込み",
  serverName: "サーバー名",
  serverNameDesc:
    "全員のサイドバーに表示されます。入力欄から離れると保存されます。",
  nameEmpty: "名前を入力してください。",
  loading: "管理設定を読み込んでいます…",
});
