import { locale } from "../../../i18n";
import { agentInstructionsText } from "../../agentInstructions";

export default locale("zh-TW", agentInstructionsText, {
  heading: "代理指示",
  intro: "代理在每次對話開始時都會讀取的筆記，同樣的事不必一再說明。",
  file: "檔案",
  pi: "Pi會讀取這個檔案。",
  claudeImports: "Claude會透過~/.claude/CLAUDE.md讀取。",
  claudeOwn:
    "Claude不會讀取這個檔案：~/.claude/CLAUDE.md有自己的指示，而且沒有引用這個檔案。",
  claudeNone: "檔案建立後，Claude就會讀取。",
  claudeUnknown:
    "無法讀取~/.claude/CLAUDE.md，因此不確定Claude是否會讀取這個檔案。",
  notYet: "尚未建立",
  modified: (d) => `修改於${d}`,
  ownNote: "代理不會覆寫現有內容，只會把變更加在最後面。",
  editWithAgent: "和代理一起編輯",
  writeWithAgent: "和代理一起撰寫",
  emptyTitle: "你還沒有筆記。",
  emptyLead:
    "代理會先問你幾個問題，再幫你寫好。你也可以在「編輯」分頁自己撰寫。",
  editorLabel: "代理指示",
  loading: "正在讀取指示",
  readError: "目前無法讀取指示。",
  retry: "重試",
  unsupported:
    "無法在這裡編輯~/.pi/agent/AGENTS.md：它是連結、有多個名稱，或不是純文字檔。請自行編輯，或請代理處理。",
  tooLarge: "~/.pi/agent/AGENTS.md太大，無法在這裡編輯（超過256 KiB）。",
  saveUncertain:
    "無法確認是否已儲存。請重新載入頁面，檢查指示內容後再儲存一次。",
  saveLogin: "登入工作階段已結束。請重新登入後再儲存。",
  saveRefused: "指示未儲存。請稍後再試。",
  back: "返回代理指示",
  doneLater: "你可以之後再做",
  doneLaterLead:
    "沒有儲存任何內容。需要時，可以在任何對話中請代理幫你寫筆記，或開啟「設定 › 帳號 › 代理指示」。",
  enter: "前往Habitat",
  notes: {
    started: "即將開啟對話",
    later: "稍後",
  },
});
