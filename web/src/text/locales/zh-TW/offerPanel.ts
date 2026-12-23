import { locale } from "../../../i18n";
import { offerPanelText } from "../../offerPanel";

export default locale("zh-TW", offerPanelText, {
  panel: (title) => `檔案：${title}`,
  close: "關閉",
  back: (folder) => `返回：${folder}`,
  loading: "正在載入…",
  removed: "檔案已被移除。",
  unavailable: "暫時無法獲取檔案的詳細資訊。",
  opening: "正在開啟…",
  failed: "無法開啟檔案。檔案可能已被移除，或者你已登出。請從Habitat重新開啟。",
  signIn: "請登入以開啟檔案。",
  signInAction: "使用GitHub登入",
  show: "顯示",
  page: "頁面",
  source: "原始碼和詳細資訊",
  pageFailed: "無法在此處開啟頁面。檔案的原始碼和詳細資訊如下。",
});
