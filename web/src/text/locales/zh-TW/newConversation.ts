import { locale } from "../../../i18n";
import { newConversationText } from "../../newConversation";

export default locale("zh-TW", newConversationText, {
  plus: "新對話",
  unsent: "未完成",
  unsentAria: "新對話，你的訊息尚未完成",
  addWorkspace: "新增…",
  resume: "這則訊息沒有寫完。",
  startBlank: "從頭開始",
  kept: "這個工作區裡還有另一則沒有寫完的訊息。",
  restoreKept: "還原它",
  lead: "新對話的工作區",
  writeTo: (name) => `${name}：傳訊息給代理…`,
  back: (name) => `返回：${name}`,
  here: "你剛才在這裡",
  home: "你的預設工作區",
  usual: "你最常使用",
  changed: (name) => `已變更，原來是${name}`,
  undo: "復原",
  keys: (key) => `變更：${key}或#`,
  places: "變更工作區",
  more: (n) => `其他${n}…`,
  moreNew: "新增…",
  defaultClosed: (name) => `沒有開啟工作區時預設為${name}`,
  byUse: "按鈕依使用情況排序",
  edit: "編輯",
  loading: "正在讀取工作區…",
  unavailable: "無法讀取工作區。",
  saveFailed: "無法儲存。請再試一次。",
  offer: (name) => `${name}現在很常用。要把它加到按鈕嗎？`,
  add: "新增",
  no: "否",
  full: "五個按鈕都已佔用。",
  choices: "工作區",
  editTitle: "你的按鈕",
  editIntroUse: "目前依使用情況排序。一旦修改，這就是你自己的清單。",
  editIntroOwn: "第一個是沒有開啟工作區時的預設工作區。",
  done: "完成",
  makeDefault: "設為預設",
  removeNamed: (name) => `移除${name}`,
  addNamed: "新增…",
  restoreUsed: "還原最常用的",
  defaultBadge: "預設",
  drag: (name, pos, count) =>
    `移動${name}，位置${pos}/${count}。上下方向鍵也可以移動。`,
  dragTip: "拖曳或用方向鍵移動",
  noRoom: "放不進按鈕，排在「其他」的第一項",
  hidden: "已隱藏",
  trash: "在垃圾桶中",
  missing: "找不到資料夾",
  notFound: "沒有這個名稱的工作區。",
  hashTip: (term): string =>
    term ? "Enter選取，Esc保留為文字" : "輸入名稱的開頭",
  selectedNow: "目前選取",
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
              ? `${Math.round(last / 7)}週前`
              : `${Math.round(last / 30)}個月前`,
  usedDays: (n) => `四週內使用了${n}天`,
  moved: (name, pos, total) => `${name}，位置${pos}/${total}。`,
  defaultChanged: (name) => `${name}現在是預設工作區。`,
  added: (name) => `已新增${name}。`,
  removed: (name) => `已移除${name}。`,
  resetDone: "按鈕再次依使用情況排序。",
  undone: "已復原。",
  addHeading: "要把哪個工作區加到按鈕？",
  searchLabel: "搜尋工作區",
  close: "關閉",
  rowsLabel: "工作區",
  offerAdd: (name) => `把${name}加到按鈕`,
  offerNo: (name) => `不新增${name}`,
});
