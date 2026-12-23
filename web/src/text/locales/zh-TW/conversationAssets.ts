import { locale } from "../../../i18n";
import { conversationAssetsText } from "../../conversationAssets";

export default locale("zh-TW", conversationAssetsText, {
  chip: (views, files) => `檢視畫面${views}個，檔案${files}個`,
  title: "對話的檢視畫面和檔案",
  list: "檢視畫面和檔案",
  thisConversation: "這個對話",
  earlierConversation: (position) =>
    position === 1 ? "上一個對話" : `更早的對話${position}`,
  openConversation: "開啟對話",
  locateInOrigin: "這張卡片在原本的對話中。請用群組中的連結開啟。",
  close: "關閉",
  versions: (n) => `${n}個版本`,
  showVersions: "顯示較早的版本",
  hideVersions: "隱藏較早的版本",
  version: (n) => `版本${n}`,
  locate: "在對話中顯示",
  notLoaded: "這張卡片在對話較早的部分。將對話往上捲動就會載入。",
  unavailable: "目前無法取得檔案。",
  files: (n) => `${n}個檔案`,
});
