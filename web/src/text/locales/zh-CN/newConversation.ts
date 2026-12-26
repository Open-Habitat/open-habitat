import { locale } from "../../../i18n";
import { newConversationText } from "../../newConversation";

export default locale("zh-CN", newConversationText, {
  plus: "新对话",
  unsent: "未完成",
  unsentAria: "新对话，你的消息尚未完成",
  addWorkspace: "添加…",
  resume: "这条消息没有写完。",
  startBlank: "从头开始",
  kept: "这个工作区里还有另一条没有写完的消息。",
  restoreKept: "恢复它",
  lead: "新对话的工作区",
  writeTo: (name) => `${name}：给智能体写消息…`,
  back: (name) => `返回：${name}`,
  here: "你刚才在这里",
  home: "你的默认工作区",
  usual: "你使用得最多",
  changed: (name) => `已更改，原来是${name}`,
  undo: "撤销",
  keys: (key) => `更改：${key}或#`,
  places: "更改工作区",
  more: (n) => `其他${n}…`,
  moreNew: "新建…",
  defaultClosed: (name) => `没有打开工作区时默认为${name}`,
  byUse: "按钮按使用情况排序",
  edit: "编辑",
  loading: "正在读取工作区…",
  unavailable: "无法读取工作区。",
  saveFailed: "无法保存。请重试。",
  offer: (name) => `${name}现在很常用。把它添加到按钮吗？`,
  add: "添加",
  no: "否",
  full: "五个按钮都已占用。",
  choices: "工作区",
  editTitle: "你的按钮",
  editIntroUse: "目前按使用情况排序。一旦修改，就是你自己的列表。",
  editIntroOwn: "第一个是没有打开工作区时的默认工作区。",
  done: "完成",
  makeDefault: "设为默认",
  removeNamed: (name) => `移除${name}`,
  addNamed: "添加…",
  restoreUsed: "恢复最常用的",
  defaultBadge: "默认",
  drag: (name, pos, count) =>
    `移动${name}，位置${pos}/${count}。上下方向键也可以移动。`,
  dragTip: "拖动或用方向键移动",
  noRoom: "放不进按钮，排在“其他”的第一项",
  hidden: "已隐藏",
  trash: "在回收站中",
  missing: "找不到文件夹",
  notFound: "没有这个名称的工作区。",
  hashTip: (term): string =>
    term ? "Enter选择，Esc保留为文字" : "输入名称的开头",
  selectedNow: "当前选中",
  lastUsed: (last) =>
    last === undefined
      ? "未使用"
      : last === 0
        ? "今天"
        : last === 1
          ? "昨天"
          : last < 14
            ? `${last}天前`
            : last < 30
              ? `${Math.round(last / 7)}周前`
              : `${Math.round(last / 30)}个月前`,
  usedDays: (n) => `四周内使用了${n}天`,
  moved: (name, pos, total) => `${name}，位置${pos}/${total}。`,
  defaultChanged: (name) => `${name}现在是默认工作区。`,
  added: (name) => `已添加${name}。`,
  removed: (name) => `已移除${name}。`,
  resetDone: "按钮再次按使用情况排序。",
  undone: "已撤销。",
  addHeading: "要把哪个工作区添加到按钮？",
  searchLabel: "搜索工作区",
  close: "关闭",
  rowsLabel: "工作区",
  offerAdd: (name) => `把${name}添加到按钮`,
  offerNo: (name) => `不添加${name}`,
});
