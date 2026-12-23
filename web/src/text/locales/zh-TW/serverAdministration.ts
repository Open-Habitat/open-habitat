import { locale } from "../../../i18n";
import { serverAdministrationText } from "../../serverAdministration";

export default locale("zh-TW", serverAdministrationText, {
  lead: "所有使用這台伺服器的人都會看到伺服器的名稱和語言。",
  accessLead: "誰可以登入伺服器，以及由誰管理。",
  settingsUnavailable: "無法載入管理設定。",
  reloadData: "重新載入資訊",
  serverName: "伺服器名稱",
  serverNameDesc: "在側邊欄顯示給所有人看。離開輸入框時會儲存。",
  nameEmpty: "名稱不能空白。",
  loading: "正在載入管理設定…",
});
