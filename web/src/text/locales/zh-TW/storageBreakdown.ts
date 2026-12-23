import { locale } from "../../../i18n";
import { storageBreakdownText } from "../../storageBreakdown";

export default locale("zh-TW", storageBreakdownText, {
  warnTitle: (percent) => `你的儲存空間接近用滿（${percent}%）`,
  warnTitleShared: (percent) => `伺服器磁碟接近用滿（${percent}%）`,
  warnBody: (free) =>
    `可以釋放約${free}，而不會丟失任何重要內容。請在下方選擇要清理的內容，然後讓代理進行清理。`,
  warnBodyShared: (free) =>
    `磁碟由所有使用者共享。你自己的檔案中約有${free}可以釋放。`,
  warnBodyFull:
    "儲存空間已滿時，代理無法工作，因為它無法儲存對話。請先自行釋放空間：清空下方的垃圾桶，或刪除一個工作區，然後再將其從垃圾桶中刪除。之後，代理可以清理其餘內容。",
  warnBodyUnmeasured:
    "仍在統計空間明細。代理現在已經可以查詢並清理能夠重新生成的檔案。",
  now: "目前",
  afterShort: "清理所選內容後",
  ofBound: (used, bound, pct) => `${used} / ${bound} · ${pct}%`,
  diskOf: (used, bound, pct) => `磁碟已用${used} / ${bound} · ${pct}%`,
  yourShare: (own) => `你的家目錄中統計到：${own}`,
  warnLine: "警告線85%",
  barLabel: (now, after, bound) =>
    `目前${now}，清理所選內容後${after} / ${bound}`,
  belowWarn: "清理所選內容後將低於警告線。",
  stillOver: "清理所選內容後仍高於警告線。",
  nothingChosen: "未選擇任何內容。",
  freesUp: (n) => `可釋放${n}`,
  legend: {
    others: "磁碟上的其他檔案",
    kept: "其他檔案",
    trash: "垃圾桶",
    live: "正在進行的工作",
    freeable: "可釋放，未選擇",
    chosen: "已選擇清理",
  },
  measuredAt: (when) => `統計時間：${when}`,
  measuring: "正在統計…",
  measuringFirst: "正在首次統計儲存空間。這可能需要一分鐘。",
  incomplete: "未能及時統計所有內容，因此實際占用至少為所示數值。",
  readFailed: "無法讀取空間明細。",
  remeasure: "重新統計",
  freeable: "可釋放",
  groups: {
    dropbox: "Dropbox",
    onedrive: "OneDrive",
    drive: "Google Drive",
    sharepoint: "SharePoint",
    offered: "代理提供的檔案",
    history: "代理歷史記錄",
    workspaces: "工作區",
    caches: "程式設計工具的快取",
    finished: "已完成工作的殘留檔案",
    own: "你的專案中的構建檔案",
    live: "代理正在進行的工作",
    trash: "垃圾桶",
  },
  groupNotes: {
    caches: "工具會在需要時重新下載這些內容。下一次工作可能會稍慢一些。",
    finished: "代理已完成的工作留下的構建檔案。工作成果本身會保留。",
    own: "下次構建專案時會重新生成。預設不選擇。",
    live: "代理正在使用這些內容。工作完成後會釋放。",
    trash: "清空下方的垃圾桶後釋放。",
  },
  partial: (n, all) => `已選擇${n} / ${all}`,
  more: "顯示詳情",
  less: "隱藏詳情",
  detailsNote: "此分組包含的資料夾。你也可以逐個選擇。",
  items: {
    dropbox: "Dropbox",
    onedrive: "OneDrive",
    drive: "Google Drive",
    sharepoint: "SharePoint",
    offered: "代理提供的檔案",
    history: "代理歷史記錄",
    workspace: "工作區",
    "go-build": "Go構建快取",
    "go-mod": "Go模組",
    npm: "npm快取",
    cargo: "Cargo登入檔",
    playwright: "Playwright瀏覽器",
    uv: "uv快取",
    pip: "pip快取",
    "cache-tag": "其他快取",
    target: "Rust構建目錄（target）",
    node_modules: "node_modules",
  },
  runLive: (title) => (title ? `工作正在進行：${title}` : "工作正在進行"),
  runEnded: "工作已完成",
  merged: "已合併",
  ownCheckout: "你的專案",
  emptyTrashBelow: "在下方清空",
  askAgent: "讓代理清理…",
  askAgentSelected: (n) => `讓代理清理所選內容（${n}）…`,
  cannotOpen: "暫時無法開始對話。請求已保留在工作區新對話的輸入框中。",
  noWorkspace: "對話需要一個工作區。請先新增工作區。",
  requestText: (r) => {
    const head = r.shared
      ? `伺服器的共享磁碟已使用${r.percent}%（${r.used} / ${r.bound}）。請從我自己的檔案中釋放空間。`
      : `我的儲存空間已使用${r.percent}%（${r.used} / ${r.bound}）。`;
    if (!r.measured)
      return `${head}請在我的家目錄中查詢可重新生成的快取（例如Go、npm、Cargo、Playwright、pip和uv）以及已完成工作的工作樹中的構建目錄，告訴我它們的大小，並使用這些工具自帶的指令進行清理。

不要改動正在執行的工作代理的工作樹、原始碼、Git歷史或垃圾桶。最後告訴我釋放了多少空間。`;
    const list = r.items
      .map((i) => `- ${i.label} ${i.path}（${i.size}）：${i.clean}`)
      .join("\n");
    const live = r.live.length
      ? `\n\n不要改動正在執行的工作代理的目錄：\n${r.live.map((p) => `- ${p}`).join("\n")}`
      : "";
    return `${head}請清理以下可重新生成的快取和構建目錄：
${list}${live}

不要移除原始碼、Git歷史或垃圾桶。如果其中任何內容在統計之後已被使用，請保留它並告訴我原因。最後告訴我釋放了多少空間。`;
  },
  cleanRm: "移除該目錄",
});
