import { locale } from "../../../i18n";
import { gitIdentityText } from "../../gitIdentity";

export default locale("zh-TW", gitIdentityText, {
  readError: "無法檢查Git身分。請再試一次。",
  uncertain: "無法確認是否已儲存。已重新讀取Git設定。",
  retry: "重試",
  label: "Git身分",
  desc: (file) => <>提交的作者。儲存在全域的{file}檔案。</>,
  nameMissing: "缺少姓名",
  emailMissing: "缺少電子郵件",
  edit: "編輯Git身分",
  checking: "正在檢查Git設定…",
  nameField: "Git中顯示的姓名",
  emailField: "Git中顯示的電子郵件",
  cancel: "取消",
  save: "儲存Git身分",
  noSuggestions: "未能從GitHub取得建議。請再試一次。",
  source: (where) => <>來源：{where}</>,
  continue: "繼續選擇儲存庫",
  saving: "正在儲存…",
  confirm: "確認Git身分",
  globalSetting: "Git的全域設定",
  nameInGit: "Git中顯示的姓名",
  emailInGit: "Git中顯示的電子郵件",
});
