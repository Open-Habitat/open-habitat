import { locale } from "../../../i18n";
import { accountKeysText } from "../../accountKeys";

export default locale("zh-TW", accountKeysText, {
  sshTitle: "SSH金鑰",
  sshGive:
    "需要存取組織的伺服器時，請將這一行交給管理員。這一行是金鑰的公開部分，可以分享。",
  sshCreate: "建立SSH金鑰",
  sshMakes: (file, tool) => (
    <>
      使用{tool}產生檔案{file}（ed25519）。
    </>
  ),
  ageTitle: "age金鑰（SOPS）",
  ageGive:
    "管理員需要將此帳號加入機密資料的收件者時，請把這一行交給管理員。之後，你的代理就能開啟你有權存取的機密資料。",
  ageCreate: "建立age金鑰",
  ageMakes: (file, tool) => (
    <>
      使用{tool}產生檔案{file}。SOPS不需要額外設定就能找到它。
    </>
  ),
  forAdmin: "交給管理員",
  sshCheck: (command, fingerprint) => (
    <>
      管理員收到這一行後，執行{command}會顯示指紋{fingerprint}
      ，必須與這裡顯示的相同。
    </>
  ),
  sshChannel:
    "請不要用傳送金鑰的同一個管道告知指紋，改用其他方式唸給管理員核對，例如打電話。",
  ageCheck: (file) => (
    <>
      age金鑰沒有獨立的指紋。管理員會將自己加入{file}
      的那一行與下面這一行比對，每四個字元一組：
    </>
  ),
  fingerprint: "指紋",
  algorithm: "類型",
  comment: "註解",
  privatePart: (file) => (
    <>
      私密部分存放在此帳號的檔案{file}中，不會顯示或提供下載，也不會離開此帳號。
    </>
  ),
  intro: (strong) => (
    <>
      這些是此帳號的公鑰。組織的管理員要讓你的代理存取伺服器或機密資料時，會需要這些公鑰。
      {strong("請從此頁面複製金鑰，不要從代理的回覆複製：")}
      此頁面會直接從帳號的檔案讀取金鑰。
    </>
  ),
  key: "金鑰",
  fingerprintChanged: "指紋 · 已變更",
  accountKeys: "帳號公鑰",
  toggle: (title, file, expanded) =>
    `${title} ${file}：${expanded ? "收合" : "顯示完整金鑰"}`,
  unseenBadge: "新金鑰，你還沒看過",
  createdBadge: "剛建立",
  copied: "已複製",
  copy: "複製",
  sendSsh: "請將這一行傳給管理員，並另外告知指紋。",
  sendAge: "請將這一行傳給管理員，並一起核對內容。",
  copyFailed: "複製失敗。請展開這一列，手動選取金鑰。",
  unseen: (when) =>
    `此金鑰於${when}出現在帳號中，而且不是在此頁面建立的。如果是你請代理建立的，就沒有問題；如果不是，請不要把它交給任何人，並詢問代理需要用它做什麼。`,
  recognize: "我認得這組金鑰",
  none: "此帳號還沒有公鑰。",
  missing: (title) => `缺少${title}`,
  privateStays: "私密部分會留在此帳號中，不會顯示。現有的金鑰絕不會被取代。",
  noTool: (tool) => (
    <>此伺服器上沒有{tool}程式，因此無法在這裡建立金鑰。請告知伺服器管理員。</>
  ),
  creating: "正在建立…",
  openHint: "展開一列，即可查看完整金鑰，以及管理員的核對方式。",
  exists: "此帳號已經有這組金鑰，因此沒有取代。已重新讀取金鑰。",
  toolUnavailable: "此伺服器上沒有可以產生這種金鑰的程式。",
  creationRunning: "正在建立另一組金鑰。請稍候。",
  uncertain: "無法確認金鑰是否建立成功。已重新讀取金鑰。",
  readFailed: "無法讀取金鑰。請重試。",
  retry: "重試",
  reading: "正在讀取金鑰…",
  rereadFailed: "無法重新讀取金鑰。目前顯示的是上次讀取的結果。",
  today: (time) => `今天${time}`,
});
