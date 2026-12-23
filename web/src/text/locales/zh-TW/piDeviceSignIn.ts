import { locale } from "../../../i18n";
import { piDeviceSignInText } from "../../piDeviceSignIn";

export default locale("zh-TW", piDeviceSignInText, {
  outcomes: {
    waiting: {
      label: "正在準備登入",
      detail: "正在準備確認程式碼。請稍候。",
    },
    cancelling: {
      label: "正在取消登入",
      detail: "請稍候。",
    },
    start: {
      label: "需要登入ChatGPT",
      detail: "登入你的ChatGPT帳號，即可開始在工作區中工作。",
    },
    connected: {
      label: "ChatGPT登入已確認",
      detail: "現在可以前往你的工作區。",
    },
    expired: {
      label: "本次登入已結束",
      detail:
        "此程式碼已失效。無法確定登入是否成功。你可以用新的程式碼重新開始。",
    },
    interrupted: {
      label: "登入中斷",
      detail: "請先檢查登入狀態，再重試。",
    },
    failed: {
      label: "登入失敗",
      detail: "請用新的程式碼重試。如果錯誤反覆出現，請聯絡管理員。",
    },
    unavailable: {
      label: "登入中斷",
      detail: "無法檢查狀態。請嘗試重新檢查。",
    },
  },
  deviceSetting: "必須在ChatGPT的安全設定中啟用裝置程式碼登入。",
  disabled: {
    title: "ChatGPT不允許使用裝置程式碼登入",
    intro: "請啟用此設定，然後重試：",
    open: "開啟ChatGPT的「安全和登入」設定（新分頁），找到「應用安全」。",
    steps: [
      "啟用「為Codex、Excel、PowerPoint和Word啟用裝置程式碼登入」。",
      "返回此處並點選「重試」。",
    ],
    shotAlt:
      "ChatGPT：設定 › 安全和登入，「應用安全」；其中突出顯示了裝置程式碼登入設定",
    workspace:
      "如果你使用Business或Enterprise工作區，此設定可能由工作區管理員控制。",
    retry: "重試",
  },
  copied: "程式碼已複製到剪貼簿。",
  copyFailed: "複製失敗。請手動選擇並複製程式碼。",
  hint: "登入在OpenAI自己的頁面上進行。無需在此輸入密碼。",
  label: "ChatGPT登入",
  eyebrow: "初始設定",
  title: "登入你的OpenAI帳號",
  checking: "正在檢查狀態",
  step1: "複製程式碼",
  copyCode: "複製程式碼",
  step2: "在OpenAI的頁面上輸入程式碼",
  openPage: "開啟OpenAI的確認頁面（新分頁）",
  step3: "返回此處並等待",
  waiting: "正在等待OpenAI確認",
  autoRefresh: "登入後，此頁面會自動更新。",
  unsafe: "無法安全地顯示確認頁面或程式碼。請重新開始登入。",
  interrupted: "登入中斷",
  unconfirmed: "無法確認狀態",
  checkingServer: "正在檢查伺服器狀態。",
  check: "檢查狀態",
  cancel: "取消本次登入",
  start: "開始登入",
  retry: "重新開始登入",
  back: "返回選擇GitHub程式碼儲存庫",
});
