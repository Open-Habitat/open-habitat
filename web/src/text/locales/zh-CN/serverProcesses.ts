import { locale } from "../../../i18n";
import { serverProcessesText } from "../../serverProcesses";

export default locale("zh-CN", serverProcessesText, {
  title: "服务器上的程序",
  disclosure:
    "管理员可以看到程序名称、内存、处理器和磁盘用量，以及正在运行的工作数量。他们看不到标题、命令、文件或消息。",
  off: "此处不会读取其他人的工作。服务器运维人员可以在 site.json 中将 server_census 设为 true，然后应用更改来启用此功能。",
  unavailable:
    "暂时无法读取其他人的程序。你自己的工作仍显示在下方。服务器运维人员可以检查 site.json 中的 server_census 设置和读取服务的状态。",
  loading: "正在读取服务器上的程序…",
  partial: "部分程序无法读取。缺少的测量值以短横线显示。",
  empty: "没有可显示的程序。",
  noMatch: "没有符合搜索条件的程序。",
  search: "搜索程序或账户",
  sort: "账户排序",
  sortPrograms: "程序排序",
  total: "合计",
  account: "账户",
  program: "程序",
  memory: "内存",
  cpu: "核心数",
  disk: "磁盘",
  work: "工作",
  mode: "显示方式",
  programs: "程序列表",
  groups: "按工作分组",
  unknown: "其他程序",
  missing: "无测量值",
  service: "系统服务",
  unbound: "其他账户",
  unnamed: "未命名账户",
  other: "其他程序",
  conversation: "对话",
  worker: "工作者",
  managed_process: "受管理程序",
  unassociated: "未分组",
  note: "如果没有某个账户的内存或磁盘用量总计，就按该账户内测量值最大的程序排序。不同程序的内存测量值可能包含同一部分内存。磁盘数字表示每秒读写的数据量，而不是已占用的磁盘空间。",
});
