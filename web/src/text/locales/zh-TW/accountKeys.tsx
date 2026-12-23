import { locale } from "../../../i18n";
import { accountKeysText } from "../../accountKeys";

export default locale("zh-TW", accountKeysText, {
  sshTitle: "SSH金鑰",
  sshGive:
    "需要存取組織的伺服器時，請將這一行交給管理員。這一行是金鑰的公鑰部分，可以分享。",
  sshCreate: "建立SSH金鑰",
  sshMakes: (file, tool) => (
    <>
      使用{tool}生成檔案{file}（ed25519）。
    </>
  ),
  ageTitle: "age金鑰（SOPS）",
  ageGive:
    "管理員需要將此帳號新增為機密資訊的接收方時，請將這一行交給管理員。之後，你的代理就能開啟你有權存取的機密資訊。",
  ageCreate: "建立age金鑰",
  ageMakes: (file, tool) => (
    <>
      使用{tool}生成檔案{file}。SOPS無需額外設定即可找到它。
    </>
  ),
  forAdmin: "交給管理員",
  sshCheck: (command, fingerprint) => (
    <>
      管理員收到這一行後，執行{command}會顯示指紋{fingerprint}
      。它必須與此處顯示的一致。
    </>
  ),
  sshChannel: "請通過與傳送金鑰不同的渠道把指紋念給管理員，例如打電話。",
  ageCheck: (file) => (
    <>
      age金鑰沒有單獨的指紋。管理員需要將自己新增到{file}
      中的那一行與下面這一行對照，每四個字元一組：
    </>
  ),
  fingerprint: "指紋",
  algorithm: "型別",
  comment: "註釋",
  privatePart: (file) => (
    <>
      私鑰部分儲存在此帳號的檔案{file}
      中。它不會被顯示或下載，也不會離開此帳號。
    </>
  ),
  intro: (strong) => (
    <>
      這是此帳號的公鑰。組織的管理員在授予你的代理存取伺服器或機密資訊的權限時需要用到它們。
      {strong("請從本頁面複製金鑰，不要從代理的回覆中複製：")}
      本頁面直接從此帳號的檔案中讀取金鑰。
    </>
  ),
  key: "金鑰",
  fingerprintChanged: "指紋 · 已變更",
  accountKeys: "帳號公鑰",
  toggle: (title, file, expanded) =>
    `${title} ${file}：${expanded ? "收起" : "顯示完整金鑰"}`,
  unseenBadge: "新金鑰，你還沒有看過",
  createdBadge: "剛剛建立",
  copied: "已複製",
  copy: "複製",
  sendSsh: "請將它傳送給管理員，並另行告知指紋。",
  sendAge: "請將它傳送給管理員，並一起核對這一行。",
  copyFailed: "複製失敗。請展開這一行，然後手動選擇金鑰。",
  unseen: (when) =>
    `此金鑰出現在帳號中的時間為${when}，且不是在本頁面建立的。如果是你讓代理建立的，則沒有問題。如果不是，請不要把它交給任何人，並詢問代理需要用它做什麼。`,
  recognize: "我認得此金鑰",
  none: "此帳號還沒有公鑰。",
  missing: (title) => `缺少${title}`,
  privateStays: "私鑰部分留在此帳號中，不會顯示。現有金鑰永遠不會被替換。",
  noTool: (tool) => (
    <>此伺服器上沒有程式{tool}，因此無法在這裡建立金鑰。請告知伺服器管理員。</>
  ),
  creating: "正在建立…",
  openHint: "展開一行即可檢視完整金鑰，以及管理員如何核對它。",
  exists: "此帳號已有該金鑰，因此沒有替換。已重新讀取金鑰。",
  toolUnavailable: "此伺服器上沒有可生成該金鑰的程式。",
  creationRunning: "正在建立另一個金鑰。請稍候。",
  uncertain: "無法確認金鑰是否建立成功。已重新讀取金鑰。",
  readFailed: "無法讀取金鑰。請重試。",
  retry: "重試",
  reading: "正在讀取金鑰…",
  rereadFailed: "無法重新讀取金鑰。目前顯示的是上次讀取的結果。",
  today: (time) => `今天${time}`,
});
