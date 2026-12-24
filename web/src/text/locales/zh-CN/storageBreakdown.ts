import { locale } from "../../../i18n";
import { storageBreakdownText } from "../../storageBreakdown";

export default locale("zh-CN", storageBreakdownText, {
  warnTitle: (percent) => `你的存储空间接近用满（${percent}%）`,
  warnTitleShared: (percent) => `服务器磁盘接近用满（${percent}%）`,
  warnBody: (free) =>
    `可以释放约${free}，而不会丢失任何重要内容。请在下方选择要清理的内容，然后让智能体进行清理。`,
  warnBodyShared: (free) =>
    `磁盘由所有用户共享。你自己的文件中约有${free}可以释放。`,
  warnBodyFull:
    "存储空间已满时，智能体无法工作，因为它无法保存对话。请先自行释放空间：清空下方的回收站，或删除一个工作区，然后再将其从回收站中删除。之后，智能体可以清理其余内容。",
  warnBodyUnmeasured:
    "仍在统计空间明细。智能体现在已经可以查找并清理能够重新生成的文件。",
  now: "当前",
  afterShort: "清理所选内容后",
  ofBound: (used, bound, pct) => `${used} / ${bound} · ${pct}%`,
  diskOf: (used, bound, pct) => `磁盘已用${used} / ${bound} · ${pct}%`,
  yourShare: (own) => `你的主目录中统计到：${own}`,
  warnLine: "警告线85%",
  barLabel: (now, after, bound) =>
    `当前${now}，清理所选内容后${after} / ${bound}`,
  belowWarn: "清理所选内容后将低于警告线。",
  stillOver: "清理所选内容后仍高于警告线。",
  nothingChosen: "未选择任何内容。",
  freesUp: (n) => `可释放${n}`,
  legend: {
    others: "磁盘上的其他文件",
    kept: "其他文件",
    trash: "回收站",
    live: "正在进行的工作",
    freeable: "可释放，未选择",
    chosen: "已选择清理",
  },
  measuredAt: (when) => `统计时间：${when}`,
  measuring: "正在统计…",
  measuringFirst: "正在首次统计存储空间。这可能需要一分钟。",
  incomplete: "未能及时统计所有内容，因此实际占用至少为所示数值。",
  readFailed: "无法读取空间明细。",
  remeasure: "重新统计",
  freeable: "可释放",
  firstSyncBackups: "云端文件夹首次同步生成的备份会占用你的存储空间。",
  groups: {
    dropbox: "Dropbox",
    onedrive: "OneDrive",
    drive: "Google Drive",
    sharepoint: "SharePoint",
    offered: "智能体提供的文件",
    history: "智能体历史记录",
    workspaces: "工作区",
    caches: "编程工具的缓存",
    finished: "已完成工作的残留文件",
    own: "你的项目中的构建文件",
    live: "智能体正在进行的工作",
    trash: "回收站",
  },
  groupNotes: {
    caches: "工具会在需要时重新下载这些内容。下一次工作可能会稍慢一些。",
    finished: "智能体已完成的工作留下的构建文件。工作成果本身会保留。",
    own: "下次构建项目时会重新生成。默认不选择。",
    live: "智能体正在使用这些内容。工作完成后会释放。",
    trash: "清空下方的回收站后释放。",
  },
  partial: (n, all) => `已选择${n} / ${all}`,
  more: "显示详情",
  less: "隐藏详情",
  detailsNote: "此分组包含的文件夹。你也可以逐个选择。",
  items: {
    dropbox: "Dropbox",
    onedrive: "OneDrive",
    drive: "Google Drive",
    sharepoint: "SharePoint",
    offered: "智能体提供的文件",
    history: "智能体历史记录",
    workspace: "工作区",
    "go-build": "Go构建缓存",
    "go-mod": "Go模块",
    npm: "npm缓存",
    cargo: "Cargo注册表",
    playwright: "Playwright浏览器",
    uv: "uv缓存",
    pip: "pip缓存",
    "cache-tag": "其他缓存",
    target: "Rust构建目录（target）",
    node_modules: "node_modules",
  },
  runLive: (title) => (title ? `工作正在进行：${title}` : "工作正在进行"),
  runEnded: "工作已完成",
  merged: "已合并",
  ownCheckout: "你的项目",
  emptyTrashBelow: "在下方清空",
  askAgent: "让智能体清理…",
  askAgentSelected: (n) => `让智能体清理所选内容（${n}）…`,
  cannotOpen: "暂时无法开始对话。请求已保留在工作区新对话的输入框中。",
  noWorkspace: "对话需要一个工作区。请先添加工作区。",
  requestText: (r) => {
    const head = r.shared
      ? `服务器的共享磁盘已使用${r.percent}%（${r.used} / ${r.bound}）。请从我自己的文件中释放空间。`
      : `我的存储空间已使用${r.percent}%（${r.used} / ${r.bound}）。`;
    if (!r.measured)
      return `${head}请在我的主目录中查找可重新生成的缓存（例如Go、npm、Cargo、Playwright、pip和uv）以及已完成工作的工作树中的构建目录，告诉我它们的大小，并使用这些工具自带的命令进行清理。

不要改动正在运行的工作智能体的工作树、源代码、Git历史或回收站。最后告诉我释放了多少空间。`;
    const list = r.items
      .map((i) => `- ${i.label} ${i.path}（${i.size}）：${i.clean}`)
      .join("\n");
    const live = r.live.length
      ? `\n\n不要改动正在运行的工作智能体的目录：\n${r.live.map((p) => `- ${p}`).join("\n")}`
      : "";
    return `${head}请清理以下可重新生成的缓存和构建目录：
${list}${live}

不要移除源代码、Git历史或回收站。如果其中任何内容在统计之后已被使用，请保留它并告诉我原因。最后告诉我释放了多少空间。`;
  },
  cleanRm: "移除该目录",
});
