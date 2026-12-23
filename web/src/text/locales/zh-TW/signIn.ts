import { locale } from "../../../i18n";
import { signInText } from "../../signIn";

export default locale("zh-TW", signInText, {
  welcome: "歡迎使用Open Habitat",
  intro:
    "使用你的GitHub帳號登入，就能進入自己的工作區，並在其中與代理一起工作。登入後，你可以選擇工作區並連接OpenAI帳號。",
  signIn: "使用GitHub登入",
  errorTitle: "登入失敗",
  errorDetail:
    "請重新登入。如果持續發生錯誤，請聯絡服務管理員。請勿傳送憑證或登入連結。",
  deniedTitle: "無法登入",
  verifiedEmailTitle: "無法使用已驗證的電子郵件地址",
  verifiedEmailDetail: "請管理員檢查你組織帳號的電子郵件地址。",
  deniedDetail:
    "你的帳號可能沒有此伺服器的存取權。請伺服器管理員允許存取。如果你是透過GitHub組織取得存取權，請檢查登入時使用的GitHub帳號是否正確。",
  nameTakenTitle: "無法建立你的帳號",
  nameTakenDetail:
    "你有此伺服器的存取權，但帳號名稱已有人使用，因此伺服器無法為你建立帳號。管理員可以為你選擇其他帳號名稱，伺服器的記錄檔中有操作方式。請告知管理員你曾嘗試登入。",
  accountTitle: "無法建立你的帳號",
  accountDetail:
    "伺服器無法為你建立帳號。伺服器的記錄檔會告訴管理員如何處理。請告知管理員你曾嘗試登入。",
  unavailableTitle: "伺服器沒有回應",
  unavailableDetail:
    "伺服器尚未準備就緒，因此剛才無法登入。請稍後再試。如果再次發生，請告知伺服器管理員。",
  membershipTitle: "無法檢查你的成員身分",
  membershipDetail:
    "伺服器檢查你的存取權時，GitHub沒有回應。請稍後再試。如果再次發生，可能是組織尚未核准Open Habitat；請告知伺服器管理員。",
  logoutUncertainTitle: "無法確認是否已登出",
  logoutUncertainDetail:
    "登入工作階段可能仍然有效。連線恢復後，請再次嘗試登出。",
  logoutRetry: "再次嘗試登出",
});
