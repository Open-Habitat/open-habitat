import { locale } from "../../../i18n";
import { trashText } from "../../trash";

export default locale("zh-CN", trashText, {
  unknownChecks: {
    processes: "无法检查进程。",
    taskfleet: "无法读取Taskfleet的运行。",
    worktrees: "无法读取Git的工作树列表。",
    mounts: "无法读取挂载点。",
    trash: "无法检查回收站。",
    workspaces: "无法统计其他工作区的数量。",
  },
  unknownHow: "存在未知情况，为安全起见已阻止删除。请稍后重新检查。",
  lastWorkspace: "这是你唯一的工作区，因此无法移入回收站。",
  lastWorkspaceHow: "如果要删除此工作区，请先添加另一个工作区。",
  thisWorkspace: "此工作区",
  thisWorktree: "此工作树",
  question: (place) => `智能体正在${place}的对话中等待你的回答。`,
  questionHow: "请回答问题，或在对话中停止本轮。",
  processes: (place) => `智能体启动的后台进程正在${place}的对话中运行。`,
  processesHow: "请等待其结束，或在对话的进程列表中将其停止。",
  piUnknown: (place) => `无法检查${place}的对话中智能体的状态。`,
  piUnknownHow: "请稍后重新检查，或停止对话。",
  working: (place) => `智能体正在${place}的对话中工作。`,
  workingHow: "请等待本轮结束，或在对话中将其停止。",
  fileOperation: "文件操作正在进行。",
  fileOperationHow: "请等待操作结束。",
  terminal: "此工作区中有打开的终端。",
  terminalHow: "请关闭终端及其中正在运行的命令，然后重新检查。",
  editor: "编辑器正在此工作区中打开。",
  editorHow:
    "请先保存文件。停止编辑器会关闭所有工作区中的编辑器。然后重新检查。",
  processBefore: "进程",
  processAfter: "位于工作区的目录中。",
  processHow: "请关闭该进程，或让它离开此目录。",
  runBefore: "Taskfleet运行",
  runAfter: "正在使用此代码仓库。",
  runHow: "请等待运行结束，或将其取消：",
  linkedBefore: "此代码仓库有链接的工作树：",
  linkedHow:
    "请先在工作区的“工作树”列表中或使用以下命令将其移除，否则它将成为孤立的工作树：",
  lockedBefore: "此代码仓库有已锁定的工作树：",
  lockedHow: "请先解锁并将其移除：",
  isLinked: "此工作区是另一个代码仓库的链接工作树。",
  isLinkedHow: "请使用git worktree remove或创建它的工具将其移除。",
  containsBefore: "目录中有另一个代码仓库的工作树：",
  containsHow: "请先在主克隆中使用git worktree remove将其移除。",
  mountBefore: "目录下有挂载点：",
  mountHow: "请先将其卸载。",
  differentFs: "回收站与~/src不在同一磁盘上。",
  differentFsHow: "工作区不会从一个磁盘复制到另一个磁盘。需要修复安装配置。",
  processUnknownBefore: "无法检查进程",
  processUnknownAfter: "。",
  checkFailed: "无法进行检查。",
  refusals: {
    workspace_busy: "另一项工作区更改正在进行。请稍后重试。",
    workspace_changed: "工作区在检查后发生了变化。请重新检查。",
    workspace_missing: "已找不到此工作区。",
    workspace_uncertain: "无法确认工作区的状态。未移动任何内容。",
    workspace_not_clean: "工作区已不再是干净状态，因此未删除。请重新检查。",
    workspace_exists:
      "原名称已被占用。请先重命名或移除占用该名称的项目；恢复操作不会重命名任何内容。",
    workspace_partial: "无法确认移动结果。请检查原位置和回收站。",
    trash_parent_missing:
      "用于恢复的目标文件夹不存在。请先重新创建原文件夹，再恢复。",
    trash_destination_unavailable:
      "无法安全打开用于恢复的目标文件夹。请检查路径和权限。",
    trash_unavailable: "无法使用回收站。未移动任何内容。",
    quota_full:
      "你的存储空间已满，无法删除工作区。未移动或删除任何内容。请将其移入回收站并在那里删除，或先在“设置 › 存储空间”中清空回收站。",
    storage_full:
      "服务器磁盘已满，无法删除工作区。未移动或删除任何内容。请将其移入回收站并在那里删除，或先在“设置 › 存储空间”中清空回收站。",
    trash_entry_missing: "此项目已不在回收站中。",
    trash_changed:
      "回收站在此期间发生了变化。未删除任何内容；请查看列表并重新确认。",
    identity_lost: "登录会话已结束。请重新登录。",
    invalid_reply: "无法确认服务器的响应。",
    unavailable: "服务器没有响应。请稍后重试。",
  },
  gitPartial: "无法完整读取Git状态。",
  noRemote: "没有已获取的远程仓库：全部Git历史记录仅存在于此处。",
  changed: (n) => `${n}个已更改的文件，未提交`,
  untracked: (n) => `${n}个新文件，未纳入Git`,
  unpushed: (n) => `${n}个提交不在远程仓库中`,
  stash: (n) => `${n}个stash条目`,
  nested: (n) => `${n}个嵌套的代码仓库，未检查其远程仓库`,
  chipNoRemote: "没有远程仓库",
  chipUnpushed: (n) => `${n}个提交仅在此处`,
  chipChanges: (n) => `${n}项更改`,
  chipGitUnknown: "Git状态未知",
  chipAllRemote: "全部在远程仓库中",
  conversationsKept: (n) => `${n}个对话会保留在智能体的历史记录中。`,
  today: (time) => `今天${time}`,
  onDay: (day, time) => `${day} ${time}`,

  trashPlace: "设置 › 存储空间",
  copyCommand: "复制命令",
  copied: "已复制",
  openNamed: (title) => `打开${title}`,
  openConversation: "打开对话",
  labelBlocked: (name) => `目前无法删除工作区${name}`,
  labelPermanent: (name) => `删除${name}？`,
  labelTrash: (name) => `将${name}移入回收站？`,
  labelDelete: (name) => `删除${name}`,
  checking: (name) => <>正在检查工作区{name}是否正在使用…</>,
  checkFailedTitle: (name) => <>无法检查工作区{name}</>,
  close: "关闭",
  recheck: "重新检查",
  blockedTitle: (name) => <>目前无法删除工作区{name}</>,
  inUse: "以下各项正在使用此工作区。未移动任何内容。",
  notBlocking: "对话和Git更改不会阻止删除。",
  permanentTitle: (name) => <>删除{name}？</>,
  allRemote: (remote) => (
    <>
      所有内容都已保存在远程仓库{remote}
      中，因此工作区将被永久删除。你可以通过克隆找回。
    </>
  ),
  noChanges: "没有更改，也没有新文件",
  allCommits: (fetched) =>
    `所有提交都在远程仓库中${fetched ? `（获取于${fetched}）` : ""}`,
  noStash: "没有stash条目",
  fetchFirst:
    "删除之前会再次获取远程仓库的内容。如果缺少任何内容，工作区会移入回收站。",
  ignoredLost: "以下被Git忽略的文件将会丢失：",
  andMore: (n) => `，以及另外${n}项`,
  cancel: "取消",
  deletePermanently: "永久删除",
  notGit: "此目录不是Git代码仓库，因此其内容仅存在于此处。",
  trashTitle: (name) => <>将{name}移入回收站？</>,
  restoreFrom: (place, size, more) =>
    `可以在“${place}”中恢复${size ? `（${more ? "超过" : ""}${size}）` : ""}。`,
  onlyHereLead: "会移入回收站而不是直接删除，因为以下内容仅存在于此处：",
  moveToTrash: "移入回收站",
  usageLabel: (usage, limit, trash) =>
    `已用${usage} / ${limit}${trash !== undefined ? `，回收站占用${trash}` : ""}`,
  usageOther: "其他文件",
  trash: "回收站",
  empty: "回收站是空的。",
  nameTaken: (path) => `${path}已被占用。请先将其重命名或移除。`,
  parentMissing: "用于恢复的目标文件夹不存在。请先重新创建原文件夹，再恢复。",
  unknownPlace: "原位置未知，因此只能删除此项目。",
  restoreUnknown: "暂时无法检查是否可以恢复。",
  deleted: (when) => `删除于${when}`,
  size: (size, more) => `${more ? "超过" : ""}${size}`,
  conversations: (n) => `${n}个对话`,
  onlyHereChip: "仅在此处",
  restoreNamed: (name) => `恢复${name}`,
  restore: "恢复",
  purgeNamed: (name) => `永久删除${name}…`,
  purge: "永久删除…",
  purgeLabel: (name) => `永久删除${name}？`,
  purgeTitle: (name) => <>永久删除{name}？</>,
  cannotUndo: (size) => `此操作无法撤销。${size ? `将释放${size}空间。` : ""}`,
  reading: "正在读取其中的内容…",
  folderRemoved: "文件夹及其内容将从此服务器上删除。",
  lostForever: "以下内容仅存在于此处，将会永久丢失：",
  everythingRemote: (remote) => <>所有内容都在远程仓库{remote}中。</>,
  emptyQuestion: "清空回收站？",
  emptyBody: (count, size) =>
    `${count}个项目将被永久删除${size ? `，并释放${size}空间` : ""}。此操作无法撤销。`,
  emptyTrash: "清空回收站",

  usage: "使用情况",
  usageFailed: "无法获取存储信息。",
  usageLoading: "正在获取存储信息…",
  sharedFree: (free, capacity) => (
    <>
      服务器磁盘可用{free}（共{capacity}）。
    </>
  ),
  sharedNote:
    "此服务器没有针对每个用户的存储限额。所有人的主目录都在同一磁盘上，因此任何人的文件都可能占满磁盘。",
  restored: (name, path) => `已恢复${name}：${path}。`,
  restoredOther: (name, path) =>
    `${name}已恢复，但该名称现在指向其他内容。请检查${path}。`,
  purged: (name, size) =>
    `已永久删除${name}。${size ? `已释放${size}空间。` : ""}`,
  notPurged: (why) => `未删除：${why}`,
  partlyPurged: (n) => `部分内容未删除（${n}项）。请重试。`,
  emptied: "回收站已清空。",
  keptPartial: "部分内容未删除。",
  keptChanged: "它已不再是同一个项目。",
  emptiedSome: (deleted, kept, why) =>
    `已删除${deleted}项，保留${kept}项。${why}`,
  emptyOpen: "清空回收站…",
  trashIntro: (dir, tool) => (
    <>
      已删除的文件夹会完整保留在此处，直到你将其永久删除。这是你主目录的回收站（
      {dir}），{tool}也能看到其中的内容。
    </>
  ),
  trashReadFailed: "无法读取回收站。",
  retry: "重试",
  trashReading: "正在读取回收站…",
  showingFirst: (n) => `当前显示前${n}项。`,
});
