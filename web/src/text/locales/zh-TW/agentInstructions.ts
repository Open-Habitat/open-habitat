import { locale } from "../../../i18n";
import { agentInstructionsText } from "../../agentInstructions";

export default locale("zh-TW", agentInstructionsText, {
  heading: "代理指示",
  intro: "代理會在每次對話開始時讀取這份備忘，因此你不必反覆說明同樣的事情。",
  file: "檔案",
  pi: "Pi會讀取此檔案。",
  claudeImports: "Claude會通過~/.claude/CLAUDE.md讀取它。",
  claudeOwn:
    "Claude不會讀取此檔案：~/.claude/CLAUDE.md中有單獨的指令，且沒有引用此檔案。",
  claudeNone: "檔案建立後，Claude就會讀取它。",
  claudeUnknown:
    "無法讀取~/.claude/CLAUDE.md，因此不確定Claude是否會讀取此檔案。",
  notYet: "尚不存在",
  modified: (d) => `修改於${d}`,
  ownNote: "代理不會覆蓋已有內容，而是將變更新增到末尾。",
  editWithAgent: "與代理一起編輯",
  writeWithAgent: "與代理一起編寫",
  emptyTitle: "你還沒有備忘。",
  emptyLead:
    "代理會問你幾個問題，然後寫好備忘。你也可以在「編輯」分頁中自己編寫。",
  editorLabel: "代理指示",
  loading: "正在讀取指令",
  readError: "暫時無法讀取指令。",
  retry: "重試",
  unsupported:
    "無法在此處編輯~/.pi/agent/AGENTS.md：它是一個連結、有多個名稱，或不是純文本。請自行編輯，或讓代理處理。",
  tooLarge: "~/.pi/agent/AGENTS.md太大，無法在此處編輯（超過256 KiB）。",
  saveUncertain: "無法確認是否已儲存。請重新載入頁面並檢查指令，然後再儲存。",
  saveLogin: "登入工作階段已結束。請重新登入，然後儲存。",
  saveRefused: "指令未儲存。請稍後重試。",
  back: "返回指令",
  doneLater: "你可以稍後再做",
  doneLaterLead:
    "未儲存任何內容。需要時，可在任意對話中讓代理為你編寫備忘，或開啟「設定 › 帳號 › 代理指示」。",
  enter: "前往Habitat",
  notes: {
    started: "即將開啟對話",
    later: "稍後",
  },
});
