import { locale } from "../../../i18n";
import { editorPathText } from "../../editorPath";

export default locale("zh-TW", editorPathText, {
  root: "檔案",
  path: "路徑",
  lastOpened: "上次透過Habitat開啟的檔案路徑",
  lastOpenedHint: (path) => `上次透過Habitat開啟：${path}`,
  browse: (folder) => `瀏覽資料夾：${folder}`,
  up: "到上一層資料夾",
  loading: "正在開啟資料夾…",
  failed: "無法讀取資料夾。請確認資料夾存在，而且你有讀取權限。",
  retry: "重試",
  truncated: "項目太多，清單沒有全部顯示。",
  unavailable: "無法開啟這個項目。",
  linkUnavailable: {
    outside_workspace: "目標在工作區以外，或位於另一個磁碟區。",
    broken_link: "找不到連結的目標。",
    symlink_loop: "連結形成迴圈，或串接的層數太多。",
    file_unavailable: "無法開啟連結的目標。",
  },
  newFile: "在此資料夾新增檔案",
  filename: "檔案名稱",
  create: "建立並開啟",
  cancel: "取消",
  invalid: "請輸入檔案名稱，不要包含資料夾路徑，開頭和結尾也不要有空格。",
  nameInUse: "這個資料夾中已有同名的項目。",
  cannotCreate: "無法建立檔案。",
  unknown: "無法確認檔案是否已建立。請先檢查資料夾，再重試。",
});
