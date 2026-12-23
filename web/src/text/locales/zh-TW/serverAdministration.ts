import { locale } from "../../../i18n";
import { serverAdministrationText } from "../../serverAdministration";

export default locale("zh-TW", serverAdministrationText, {
  lead: "伺服器的名稱和語言會顯示給所有使用者。",
  accessLead: "誰可以登入伺服器，以及由誰管理伺服器。",
  settingsUnavailable: "無法載入管理設定。",
  reloadData: "重新載入資訊",
  serverName: "伺服器名稱",
  serverNameDesc: "在側邊欄中顯示給所有人。離開輸入框時儲存。",
  nameEmpty: "名稱不能為空。",
  loading: "正在載入管理設定…",
});
