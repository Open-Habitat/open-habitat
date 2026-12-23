import { locale } from "../../../i18n";
import { signInText } from "../../signIn";

export default locale("zh-CN", signInText, {
  welcome: "欢迎使用Open Habitat",
  intro:
    "使用你的GitHub账号登录。你可以进入自己的工作区，并在其中与智能体一起工作。登录后，你可以选择工作区并连接OpenAI账号。",
  signIn: "使用GitHub登录",
  errorTitle: "登录时出错",
  errorDetail:
    "请重新登录。如果错误再次出现，请联系服务管理员。不要发送凭据或登录链接。",
  deniedTitle: "登录未成功",
  verifiedEmailTitle: "无法使用已验证的邮箱地址",
  verifiedEmailDetail: "请让管理员检查你的组织账号的邮箱地址。",
  deniedDetail:
    "你的账号可能无权访问此服务器。请让服务器管理员允许访问。如果你通过GitHub组织获得访问权限，请检查登录时是否使用了正确的GitHub账号。",
  nameTakenTitle: "无法创建你的账号",
  nameTakenDetail:
    "你有权访问此服务器，但由于账号名已被占用，服务器无法为你创建账号。管理员可以为你选择其他账号名，具体方法见服务器日志。请告知管理员你曾尝试登录。",
  accountTitle: "无法创建你的账号",
  accountDetail:
    "服务器无法为你创建账号。服务器日志会告诉管理员如何处理。请告知管理员你曾尝试登录。",
  unavailableTitle: "服务器没有响应",
  unavailableDetail:
    "服务器尚未就绪，因此刚才无法登录。请稍后重试。如果再次发生，请告知服务器管理员。",
  membershipTitle: "无法检查你的成员身份",
  membershipDetail:
    "服务器检查你的访问权限时，GitHub没有响应。请稍后重试。如果再次发生，可能是组织尚未批准Open Habitat；请告知服务器管理员。",
  logoutUncertainTitle: "无法确认是否已退出登录",
  logoutUncertainDetail:
    "登录会话可能仍然有效。连接恢复后，请再次尝试退出登录。",
  logoutRetry: "再次尝试退出登录",
});
