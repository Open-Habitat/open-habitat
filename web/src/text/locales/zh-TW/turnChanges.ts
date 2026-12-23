import { locale } from "../../../i18n";
import { turnChangesText } from "../../turnChanges";

export default locale("zh-TW", turnChangesText, {
  changes: "變更",
  files: (n) => `${n}個檔案`,
  showChanges: "顯示本回合的變更",
  timeline: "時間軸",
  timelineLabel: "在本回合的時間軸上顯示變更",
  written: "已寫入",
  deleted: "已刪除",
  byCommand: "由指令變更",
  edits: (n) => `${n}處編輯`,
  showDiff: (path) => `顯示${path}的變更`,
  commandNote: "由指令變更",
  commandSource: "從工具呼叫看不出指令對檔案內容做了什麼。",
  deletedNote: "指令刪除了這個檔案。",
  deletedLines: (n) => `指令刪除了這個檔案。檔案原本有${n}行。`,
  writtenNote:
    "代理寫入了整個檔案。本回合沒有先讀取檔案，因此不會顯示先前的內容。",
  editsNote: "本回合在編輯前沒有讀取整個檔案，因此直接顯示當時所做的編輯。",
  openEditor: "在編輯器中開啟",
  openEditorAt: (line) => `在編輯器中開啟 · 第${line}行`,
  final: "結果",
  stage: (n) => `階段${n}`,
  eventLabel: (i, n, time, tool) => `變更${i}/${n} · ${time} · ${tool}`,
  marker: (path, i, time) => `${path}：變更${i}，時間${time}`,
  finalOf: (path) => `${path}：結果`,
  steps: "變更和結果",
  unread: "無法讀取本回合的變更。",
  retry: "重試",
  added: "新檔案",
  renamed: "已移動",
  renamedFrom: (path) => `從${path}移動過來。`,
  byCommandNote: "由指令或指令碼變更。",
  binary: "二進位檔案：不顯示各行的變更。",
  noLines: "內容沒有變更，只變更了檔案的名稱或權限。",
  diffUnread: "無法讀取這項變更。",
  diffCut: "變更內容較長，只顯示開頭。",
  unrecorded: (n) =>
    n === 1
      ? "這個檔案沒有記錄在本回合的快照中："
      : "這些檔案沒有記錄在本回合的快照中：",
  more: (n) => `以及另外${n}個`,
  filesMore: (n) => `另有${n}個檔案變更，未顯示在這裡。`,
});
