import { locale } from "../../../i18n";
import { serverProcessesText } from "../../serverProcesses";

export default locale("zh-CN", serverProcessesText, {
  title: "服务器上的程序",
  disclosureTitle: "管理员可以看到什么",
  disclosure:
    "管理员可以看到程序名称、内存、处理器和磁盘用量，以及正在运行的工作数量。他们看不到标题、命令、文件或消息。",
  off: "此处不会读取其他人的工作。服务器运维人员可以在 site.json 中将 server_census 设为 true，然后应用更改来启用此功能。",
  unavailable:
    "暂时无法读取其他人的程序。你自己的工作仍显示在下方。服务器运维人员可以检查 site.json 中的 server_census 设置和读取服务的状态。",
  loading: "正在读取服务器上的程序…",
  partial: "部分程序无法读取。",
  empty: "没有可显示的程序。",
  noMatch: "没有符合搜索条件的程序。",
  search: "搜索程序或账户",
  account: "账户",
  work: "工作",
  unknown: "其他程序",
  shellTools: "命令行工具",
  missing: "无测量值",
  service: "系统服务",
  servicePrograms: "服务程序",
  dashNote: "短横线（–）表示没有测量值，不代表零。",
  memoryMB: (value) => `${value} MB`,
  memoryGB: (value) => `${value} GB`,
  memoryUnderMB: "小于 1 MB",
  unbound: "其他账户",
  unboundNote: "其他账户是此服务器上未用于登录 Habitat 的 Linux 账户。",
  unnamed: "未命名账户",
  other: "其他程序",
  estimate: "估算值",
  memoryNote: "≈ 表示内存估算值，可能重复计算共享内存。",
  diskNote: "磁盘一栏显示单个进程的最大测量值，不是总和。",
  ownLink: "跳转到自己的工作",
});
