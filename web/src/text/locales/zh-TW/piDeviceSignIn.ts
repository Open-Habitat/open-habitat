import { locale } from "../../../i18n";
import { piDeviceSignInText } from "../../piDeviceSignIn";

export default locale("zh-TW", piDeviceSignInText, {
  outcomes: {
    waiting: {
      label: "正在準備登入",
      detail: "正在準備驗證碼。請稍候。",
    },
    cancelling: {
      label: "正在取消這次登入",
      detail: "請稍候。",
    },
    start: {
      label: "需要登入ChatGPT",
      detail: "登入你的ChatGPT帳號，即可開始在工作區中工作。",
    },
    connected: {
      label: "已確認ChatGPT登入",
      detail: "現在可以前往你的工作區。",
    },
    expired: {
      label: "這次登入已結束",
      detail:
        "這組驗證碼已失效。無法得知登入是否成功。你可以用新的驗證碼重新開始。",
    },
    interrupted: {
      label: "登入已中斷",
      detail: "請先檢查登入狀態，再重試。",
    },
    failed: {
      label: "登入失敗",
      detail: "請用新的驗證碼再試一次。如果持續發生錯誤，請聯絡管理員。",
    },
    unavailable: {
      label: "登入已中斷",
      detail: "無法檢查狀態。請試著重新檢查。",
    },
  },
  deviceSetting: "必須開啟ChatGPT安全設定中的裝置代碼登入。",
  disabled: {
    title: "ChatGPT不允許使用裝置代碼登入",
    intro: "請開啟這項設定，然後再試一次：",
    open: "開啟ChatGPT的「Security and sign-in」設定（新分頁），找到「App security」。",
    steps: [
      "開啟「Enable device code sign-in for Codex, Excel, PowerPoint, and Word」。",
      "回到這裡，按「重試」。",
    ],
    shotAlt:
      "ChatGPT：Settings › Security and sign-in的「App security」；裝置代碼登入設定已醒目標示",
    workspace:
      "如果你使用Business或Enterprise工作區，這項設定可能由工作區管理員控管。",
    retry: "重試",
  },
  copied: "已將驗證碼複製到剪貼簿。",
  copyFailed: "複製失敗。請手動選取並複製驗證碼。",
  hint: "登入會在OpenAI自己的頁面上完成，不需要在這裡輸入密碼。",
  label: "ChatGPT登入",
  eyebrow: "初始設定",
  title: "登入你的OpenAI帳號",
  checking: "正在檢查狀態",
  step1: "複製驗證碼",
  copyCode: "複製驗證碼",
  step2: "在OpenAI的頁面輸入驗證碼",
  openPage: "開啟OpenAI的確認頁面（新分頁）",
  step3: "回到這裡等待",
  waiting: "正在等待OpenAI確認",
  autoRefresh: "登入後，此頁面會自動更新。",
  unsafe: "無法安全地顯示確認頁面或驗證碼。請重新開始登入。",
  interrupted: "登入已中斷",
  unconfirmed: "無法確認狀態",
  checkingServer: "正在檢查伺服器狀態。",
  check: "檢查狀態",
  cancel: "取消這次登入",
  start: "開始登入",
  retry: "重新開始登入",
  back: "返回選擇GitHub儲存庫",
});
