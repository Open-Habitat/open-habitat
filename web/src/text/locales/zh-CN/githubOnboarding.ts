import { locale } from "../../../i18n";
import { githubOnboardingText } from "../../githubOnboarding";

export default locale("zh-CN", githubOnboardingText, {
  errors: {
    login: "登录会话已结束。请重新登录。",
    auth: "无法确认GitHub授权。",
    denied: "获取被阻止。请检查登录会话和权限。",
    conflict: "目标位置已有另一个代码仓库。请在该机器上检查。",
    storage: "存储空间已满。请联系管理员提高存储上限。",
    busy: "另一个克隆正在进行。请等待其完成。",
  },
  unconfirmed: "无法确认状态。请检查连接后重试。",
  sessionFailed: "无法确认登录会话。请重新加载页面。",
  cannotStart:
    "暂时无法开始获取代码仓库。请先跳过代码仓库继续，或重新加载页面。",
  siteFetchingPercent: (n) => `服务器正在获取 · ${n}%`,
  siteFetching: "服务器正在获取",
  siteQueued: "服务器正在获取 · 排队中",
  siteFailed: "服务器获取失败",
  fetched: "已获取",
  notConfirmed: "状态未确认",
  checking: "正在检查状态",
  signedIn: "已登录",
  siteFetchingN: (n) => `服务器正在获取${n}个代码仓库`,
  fetchFailed: "获取失败",
  noRepos: "没有代码仓库",
  inProgress: (n) => `正在获取${n}个代码仓库`,
  connected: "已连接",
  skipped: "已跳过",
  abort: "中止入门设置并退出登录",
  finishing: "正在完成入门设置…",
  sessionUnconfirmed: "尚未确认登录会话。",
  identityTitle: "Git身份",
  identityText:
    "请先确认你的姓名和邮箱，再处理代码仓库。现有的Git设置不会更改。",
  backToRepos: "返回代码仓库",
  back: "返回",
  checkingIntegrations: "正在检查集成…",
  confirmingSession: "正在确认登录会话…",
  noticeTitle: "需要检查获取状态",
  recheckRepos: "重新检查代码仓库",
  reload: "重新加载页面",
});
