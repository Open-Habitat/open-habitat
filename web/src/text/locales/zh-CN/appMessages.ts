import { locale } from "../../../i18n";
import { appMessagesText } from "../../appMessages";

export default locale("zh-CN", appMessagesText, {
  failed: "失败",
  exitCode: (n) => `退出代码${n}`,
  timeout: (s) => `${s}秒后超时`,
  aborted: "已中止",
  clone: {
    interrupted: "已中断",
    queued: "排队中",
    refused: "未能开始",
    percent: (n) => `${n}%`,
    cloning: "正在克隆",
    failed: "失败",
    done: "已完成",
    stopped: "已停止",
  },
  replacedMessage: (path) =>
    `我保存了${path}，并覆盖了你在其中所做的更改。请重新读取该文件，然后再继续。`,
  storageFull: "存储空间已满。请联系管理员提高存储上限。",
  deletionUnconfirmed: "无法确认工作区是否已删除。",
  files: "文件",
});
