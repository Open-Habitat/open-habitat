import { locale } from "../../../i18n";
import { appleText } from "../../apple";

export default locale("zh-TW", appleText, {
  short: { mail: "郵件", calendar: "日曆", contacts: "通訊錄" },
  failure: {
    credentials_rejected: "Apple未接受該使用者名稱和密碼。",
    server_unreachable: "無法連線到Apple。",
    endpoint_rejected: "iCloud未提供該服務的地址。",
    account_exists: "此前已連線。",
  },
  and: "和",
  steps: {
    choose: "服務",
    password: "App專用密碼",
    enter: "登入憑證",
  },
  copy: (value) => `複製${value}`,
  renewWhy: (all, services) =>
    `變更Apple帳號的密碼後，Apple會使App專用密碼失效。請建立新密碼；它會替換${all ? `所有服務的密碼：${services}` : `${services}的密碼`}。`,
  signIn: "登入：",
  generate:
    "選擇「Generate an app-specific password」（生成App專用密碼），名稱填寫",
  copyLooks: "複製密碼，其格式如下：",
  twoFactor:
    "需要雙重認證。如果你以後變更Apple帳號的密碼，此App專用密碼將失效。",
  titleRenew: "Apple：新的App專用密碼",
  titleAdd: (services) => `Apple：新增${services}`,
  titleConnect: "連線Apple（iCloud）",
  whatGet: "允許代理使用哪些服務？",
  mailHint: " 讀取和草稿。",
  otherHint: " 讀取和編輯。",
  newServiceHint: {
    mail: "讀取和刪除郵件、儲存草稿，以及傳送郵件。",
    calendar: "讀取、建立、編輯和刪除日程。",
    contacts: "讀取、新增、編輯和刪除聯絡人。",
  },
  appleIdHint: "你用來登入Apple的電子郵件地址。",
  mailAddress: "iCloud郵件地址",
  mailAddressHint:
    "…@icloud.com、@me.com或@mac.com。使用郵件服務需要填寫此地址。",
  reuse: (services) => `使用與${services}相同的App專用密碼。`,
  appPassword: "App專用密碼",
  looksWrong: "這看起來不像App專用密碼。請勿輸入Apple帳號本身的密碼。",
  savedWhere: (hosts, mail) =>
    `將連線${hosts}。密碼只會儲存在你家目錄中的${mail ? "himalaya和curl設定" : "curl設定"}裡。`,
  uncertain:
    "與伺服器的連線中斷，無法確定變更是否已儲存。請先在「代理可用資料」頁面檢視目前情況，再重試。",
  close: "關閉",
  notConnectedRetry: "未連線。請稍後重試。",
  works: "可用",
  notConnected: "未連線",
  done: "完成",
  stepOf: (n, total) => `第${n}/${total}步`,
  havePassword: "我已有App專用密碼",
  back: "返回",
  cancel: "取消",
  connecting: "正在連線…",
  changePassword: "更換密碼",
  connect: "連線",
  next: "下一步",
  removeQuestion: (id) => `移除${id}？`,
  removeTitle: (id) => `移除Apple帳號${id}？`,
  removeBody: (services, path) => (
    <>
      代理將無法再存取{services}
      。登入資訊會從此伺服器中移除。App專用密碼在Apple仍然有效，直到你在以下位置將其移除：
      {path}。
    </>
  ),
  remove: "移除",
});
