import { locale } from "../../../i18n";
import { githubText } from "../../github";

export default locale("zh-TW", githubText, {
  expired: {
    title: "GitHub連線已過期或遭撤銷",
    text: "GitHub不再接受伺服器的授權，伺服器也無法自行更新授權。請重新連接：GitHub會將你帶回這裡，通常不會再詢問任何事項。",
    short: "無法使用推送和gh。伺服器無法自行更新授權。",
    place:
      "GitHub不再接受儲存在伺服器上的授權：授權已過期或遭撤銷。無法取得儲存庫清單，也無法複製儲存庫。",
    fix: "重新連接",
  },
  disconnected: {
    title: "尚未連接GitHub",
    text: "伺服器上沒有你的GitHub登入資訊，因此無法使用推送、複製和gh。本機工作和對話仍可正常使用。",
    short: "連接之前，無法使用推送和gh。",
    place: "伺服器上沒有你的GitHub登入資訊，因此無法取得儲存庫清單。",
    fix: "連接GitHub",
  },
  unreachable: {
    title: "GitHub沒有回應",
    text: "你的授權仍然保留。Habitat會再次檢查連線。你可以繼續在本機工作。",
    short: "Habitat會再次檢查連線。",
    place: "Habitat會再次檢查連線。未能載入儲存庫清單。",
  },
  oauthTitle: (owner) => `組織${owner}尚未核准伺服器的GitHub應用程式`,
  oauthText: (owner) =>
    `組織${owner}限制第三方應用程式的存取權，因此無法在該組織的儲存庫使用推送、複製和gh。請在GitHub的設定（Authorized OAuth Apps）中申請核准：擁有者會收到申請通知，核准後這則警告會自動消失。`,
  oauthShort: (owner) => `需要由組織${owner}的擁有者核准這個應用程式。`,
  oauthPlace: (owner) =>
    `組織${owner}限制第三方應用程式的存取權，因此伺服器看不到該組織的儲存庫。請在GitHub的設定中申請核准；組織的擁有者會收到申請通知。`,
  oauthFix: "在GitHub申請核准",
  samlTitle: (owner) => `組織${owner}要求單一登入`,
  samlShort: (owner) => `請重新授權存取組織${owner}的GitHub資源。`,
  samlSteps: (owner) =>
    `請先在GitHub登入組織${owner}。Habitat無法在瀏覽器中更新這項連線。如果GitHub顯示使用的是GitHub CLI，請在終端機執行 gh auth refresh --hostname github.com。否則，請回到原本連結GitHub的地方更新存取權。`,
  renew: "恢復 GitHub 存取",
  renewIntro: "請先登入組織，再更新Habitat的GitHub連線。",
  renewFirst: (owner) => `1. 登入${owner}`,
  renewReturn: "GitHub會在新分頁開啟。登入後請回到這裡。",
  renewSecond: "2. 繼續前往GitHub",
  renewDeviceInstructions:
    "開啟 GitHub，用原有的 GitHub 帳號輸入驗證碼。如果組織名稱旁有 Authorize 按鈕，也請按下。",
  renewChecking: "正在檢查Habitat能否讀取儲存庫…",
  renewReadable: (repo) => `Habitat現在可以讀取${repo}了。`,
  renewUnreadable: (repo) => `Habitat仍無法讀取${repo}。請在GitHub確認存取權。`,
  renewUnavailable: "無法檢查GitHub存取權，請再試一次。",
  renewFailure: {
    failed: "無法恢復存取。Habitat 沒有取代原有的 GitHub 登入。",
    expired: "驗證碼已過期。Habitat 沒有取代原有的 GitHub 登入。",
    changed: "GitHub 登入在這段時間已變更。Habitat 沒有更動它。",
    wrongAccount:
      "你選擇了另一個 GitHub 帳號。原有的連線已保留。請使用先前的帳號重試。",
    unknown: "Habitat 無法確認存取是否已恢復。請重新檢查儲存庫。",
  },
});
