import { locale } from "../../../i18n";
import { editorPathText } from "../../editorPath";

export default locale("zh-TW", editorPathText, {
  root: "檔案",
  path: "路徑",
  lastOpened: "最近通過Habitat開啟的檔案的路徑",
  lastOpenedHint: (path) => `最近通過Habitat開啟：${path}`,
  browse: (folder) => `瀏覽資料夾：${folder}`,
  up: "轉到上級資料夾",
  loading: "正在開啟資料夾…",
  failed: "無法讀取資料夾。請檢查資料夾是否存在，以及你是否有讀取權限。",
  retry: "重試",
  truncated: "此列表無法顯示全部內容。",
  unavailable: "無法開啟此專案。",
  linkUnavailable: {
    outside_workspace: "目標位於工作區之外或另一個捲上。",
    broken_link: "找不到連結的目標。",
    symlink_loop: "連結形成迴圈或層數過多。",
    file_unavailable: "無法開啟連結的目標。",
  },
  newFile: "在此資料夾中新增檔案",
  filename: "檔名",
  create: "建立並開啟",
  cancel: "取消",
  invalid: "請輸入檔名，不要包含資料夾路徑或首尾空格。",
  nameInUse: "此資料夾中已有同名專案。",
  cannotCreate: "未能建立檔案。",
  unknown: "無法確認檔案是否已建立。請先檢查資料夾，再重試。",
});
