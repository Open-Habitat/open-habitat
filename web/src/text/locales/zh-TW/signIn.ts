import { locale } from "../../../i18n";
import { signInText } from "../../signIn";

export default locale("zh-TW", signInText, {
  welcome: "歡迎使用Open Habitat",
  intro:
    "使用你的GitHub帳號登入。你可以進入自己的工作區，並在其中與代理一起工作。登入後，你可以選擇工作區並連線OpenAI帳號。",
  signIn: "使用GitHub登入",
  errorTitle: "登入時出錯",
  errorDetail:
    "請重新登入。如果錯誤再次出現，請聯絡服務管理員。不要傳送憑證或登入連結。",
  deniedTitle: "登入未成功",
  verifiedEmailTitle: "無法使用已驗證的電子郵件地址",
  verifiedEmailDetail: "請讓管理員檢查你的組織帳號的電子郵件地址。",
  deniedDetail:
    "你的帳號可能無權存取此伺服器。請讓伺服器管理員允許存取。如果你通過GitHub組織獲得存取權限，請檢查登入時是否使用了正確的GitHub帳號。",
  nameTakenTitle: "無法建立你的帳號",
  nameTakenDetail:
    "你有權存取此伺服器，但由於帳號名稱已被占用，伺服器無法為你建立帳號。管理員可以為你選擇其他帳號名稱，具體方法見伺服器記錄檔。請告知管理員你曾嘗試登入。",
  accountTitle: "無法建立你的帳號",
  accountDetail:
    "伺服器無法為你建立帳號。伺服器記錄檔會告訴管理員如何處理。請告知管理員你曾嘗試登入。",
  unavailableTitle: "伺服器沒有回應",
  unavailableDetail:
    "伺服器尚未就緒，因此剛才無法登入。請稍後重試。如果再次發生，請告知伺服器管理員。",
  membershipTitle: "無法檢查你的成員身分",
  membershipDetail:
    "伺服器檢查你的存取權限時，GitHub沒有回應。請稍後重試。如果再次發生，可能是組織尚未核准Open Habitat；請告知伺服器管理員。",
  logoutUncertainTitle: "無法確認是否已登出",
  logoutUncertainDetail:
    "登入工作階段可能仍然有效。連線恢復後，請再次嘗試登出。",
  logoutRetry: "再次嘗試登出",
});
