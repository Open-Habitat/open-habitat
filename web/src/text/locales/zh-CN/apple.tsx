import { locale } from "../../../i18n";
import { appleText } from "../../apple";

export default locale("zh-CN", appleText, {
  short: { mail: "邮件", calendar: "日历", contacts: "通讯录" },
  failure: {
    credentials_rejected: "Apple未接受该用户名和密码。",
    server_unreachable: "无法连接到Apple。",
    endpoint_rejected: "iCloud未提供该服务的地址。",
    account_exists: "此前已连接。",
  },
  and: "和",
  steps: {
    choose: "服务",
    password: "App专用密码",
    enter: "登录凭据",
  },
  copy: (value) => `复制${value}`,
  renewWhy: (all, services) =>
    `更改Apple账号的密码后，Apple会使App专用密码失效。请创建新密码；它会替换${all ? `所有服务的密码：${services}` : `${services}的密码`}。`,
  signIn: "登录：",
  generate:
    "选择“Generate an app-specific password”（生成App专用密码），名称填写",
  copyLooks: "复制密码，其格式如下：",
  twoFactor:
    "需要双重认证。如果你以后更改Apple账号的密码，此App专用密码将失效。",
  titleRenew: "Apple：新的App专用密码",
  titleAdd: (services) => `Apple：添加${services}`,
  titleConnect: "连接Apple（iCloud）",
  whatGet: "允许智能体使用哪些服务？",
  mailHint: " 读取和草稿。",
  otherHint: " 读取和编辑。",
  newServiceHint: {
    mail: "读取和删除邮件、保存草稿，以及发送邮件。",
    calendar: "读取、创建、编辑和删除日程。",
    contacts: "读取、添加、编辑和删除联系人。",
  },
  appleIdHint: "你用来登录Apple的邮箱地址。",
  mailAddress: "iCloud邮件地址",
  mailAddressHint:
    "…@icloud.com、@me.com或@mac.com。使用邮件服务需要填写此地址。",
  reuse: (services) => `使用与${services}相同的App专用密码。`,
  appPassword: "App专用密码",
  looksWrong: "这看起来不像App专用密码。请勿输入Apple账号本身的密码。",
  savedWhere: (hosts, mail) =>
    `将连接${hosts}。密码只会保存在你主目录中的${mail ? "himalaya和curl设置" : "curl设置"}里。`,
  uncertain:
    "与服务器的连接中断，无法确定更改是否已保存。请先在“智能体可用数据”页面查看当前情况，再重试。",
  close: "关闭",
  notConnectedRetry: "未连接。请稍后重试。",
  works: "可用",
  notConnected: "未连接",
  done: "完成",
  stepOf: (n, total) => `第${n}/${total}步`,
  havePassword: "我已有App专用密码",
  back: "返回",
  cancel: "取消",
  connecting: "正在连接…",
  changePassword: "更换密码",
  connect: "连接",
  next: "下一步",
  removeQuestion: (id) => `移除${id}？`,
  removeTitle: (id) => `移除Apple账号${id}？`,
  removeBody: (services, path) => (
    <>
      智能体将无法再访问{services}
      。登录信息会从此服务器中移除。App专用密码在Apple仍然有效，直到你在以下位置将其移除：
      {path}。
    </>
  ),
  remove: "移除",
});
