import { locale } from "../../../i18n";
import { appleText } from "../../apple";

export default locale("zh-TW", appleText, {
  short: { mail: "郵件", calendar: "日曆", contacts: "聯絡人" },
  failure: {
    credentials_rejected: "Apple不接受這組使用者名稱和密碼。",
    server_unreachable: "無法連線到Apple。",
    endpoint_rejected: "iCloud沒有提供該服務的位址。",
    account_exists: "先前已連接。",
  },
  and: "和",
  steps: {
    choose: "服務",
    password: "App專用密碼",
    enter: "帳號密碼",
  },
  copy: (value) => `複製${value}`,
  renewWhy: (all, services) =>
    `Apple帳號的密碼變更後，Apple會讓App專用密碼失效。請建立新密碼；它會取代${all ? `所有服務的密碼：${services}` : `${services}的密碼`}。`,
  signIn: "登入：",
  generate:
    "選擇「Generate an app-specific password」（產生App專用密碼），名稱填入",
  copyLooks: "複製密碼，格式如下：",
  twoFactor: "需要雙重認證。如果你之後變更Apple帳號的密碼，這組密碼就會失效。",
  titleRenew: "Apple：新的App專用密碼",
  titleAdd: (services) => `Apple：新增${services}`,
  titleConnect: "連接Apple（iCloud）",
  whatGet: "代理可以使用哪些服務？",
  mailHint: " 讀取和草稿。",
  otherHint: " 讀取和編輯。",
  newServiceHint: {
    mail: "讀取和刪除郵件、儲存草稿，以及寄出郵件。",
    calendar: "讀取、建立、編輯和刪除活動。",
    contacts: "讀取、新增、編輯和刪除聯絡人。",
  },
  appleIdHint: "你用來登入Apple的電子郵件地址。",
  mailAddress: "iCloud郵件地址",
  mailAddressHint: "…@icloud.com、@me.com或@mac.com。郵件服務需要這個地址。",
  reuse: (services) => `使用與${services}相同的App專用密碼。`,
  appPassword: "App專用密碼",
  looksWrong: "這看起來不像App專用密碼。請勿輸入Apple帳號本身的密碼。",
  savedWhere: (hosts, mail) =>
    `會連線到${hosts}。密碼只會儲存在你家目錄的${mail ? "himalaya和curl設定" : "curl設定"}中。`,
  uncertain:
    "與伺服器的連線中斷，無法得知變更是否已儲存。請先到「代理可用的資料」頁面查看狀況，再重試。",
  close: "關閉",
  notConnectedRetry: "未連接。請稍後再試。",
  works: "正常",
  notConnected: "未連接",
  done: "完成",
  stepOf: (n, total) => `第${n}/${total}步`,
  havePassword: "我已經有App專用密碼",
  back: "返回",
  cancel: "取消",
  connecting: "正在連接…",
  changePassword: "變更密碼",
  connect: "連接",
  next: "下一步",
  removeQuestion: (id) => `要移除${id}嗎？`,
  removeTitle: (id) => `要移除Apple帳號${id}嗎？`,
  removeBody: (services, path) => (
    <>
      代理將無法再存取{services}
      。登入資訊會從此伺服器移除。App專用密碼在Apple仍然有效，直到你在Apple移除為止：
      {path}。
    </>
  ),
  remove: "移除",
});
