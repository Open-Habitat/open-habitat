import { locale } from "../../../i18n";
import { conversationAssetsText } from "../../conversationAssets";

export default locale("zh-TW", conversationAssetsText, {
  chip: (views, files) => `檢視${views}個，檔案${files}個`,
  title: "對話的檢視和檔案",
  list: "檢視和檔案",
  thisConversation: "此對話",
  earlierConversation: (position) =>
    position === 1 ? "上一個對話" : `更早的對話${position}`,
  openConversation: "開啟對話",
  locateInOrigin: "該卡片位於原對話中。請使用分組中的連結開啟原對話。",
  close: "關閉",
  versions: (n) => `${n}個版本`,
  showVersions: "顯示更早的版本",
  hideVersions: "隱藏更早的版本",
  version: (n) => `版本${n}`,
  locate: "在對話中顯示",
  notLoaded: "該卡片位於對話中較早的部分。向上捲動對話即可載入。",
  unavailable: "暫時無法獲取檔案。",
  files: (n) => `${n}個檔案`,
});
