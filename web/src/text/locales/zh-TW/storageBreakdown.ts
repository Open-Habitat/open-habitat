import { locale } from "../../../i18n";
import { storageBreakdownText } from "../../storageBreakdown";

export default locale("zh-TW", storageBreakdownText, {
  warnTitle: (percent) => `你的儲存空間快滿了（${percent}%）`,
  warnTitleShared: (percent) => `伺服器磁碟快滿了（${percent}%）`,
  warnBody: (free) =>
    `大約可以釋出${free}，不會失去任何重要的內容。請在下方選擇要清理的項目，再請代理處理。`,
  warnBodyShared: (free) =>
    `磁碟由所有使用者共用。你自己的檔案大約可以釋出${free}。`,
  warnBodyFull:
    "儲存空間已滿時，代理無法儲存對話，因此無法工作。請先自行釋出空間：清空下方的垃圾桶，或刪除一個工作區，再從垃圾桶中刪除。之後代理就能清理其餘項目。",
  warnBodyUnmeasured:
    "仍在計算使用明細。代理現在就可以尋找並清理能重新產生的檔案。",
  now: "目前",
  afterShort: "清理所選項目後",
  ofBound: (used, bound, pct) => `${used} / ${bound} · ${pct}%`,
  diskOf: (used, bound, pct) => `磁碟使用${used} / ${bound} · ${pct}%`,
  yourShare: (own) => `你的家目錄使用：${own}`,
  warnLine: "警告線85%",
  barLabel: (now, after, bound) =>
    `目前${now}，清理所選項目後${after} / ${bound}`,
  belowWarn: "清理所選項目後會低於警告線。",
  stillOver: "清理所選項目後仍高於警告線。",
  nothingChosen: "尚未選擇任何項目。",
  freesUp: (n) => `可釋出${n}`,
  legend: {
    others: "磁碟上的其他檔案",
    kept: "其他檔案",
    trash: "垃圾桶",
    live: "進行中的工作",
    freeable: "可釋出，未選擇",
    chosen: "已選擇清理",
  },
  measuredAt: (when) => `計算時間：${when}`,
  measuring: "正在計算…",
  measuringFirst: "正在第一次計算儲存空間，可能需要一分鐘。",
  incomplete: "來不及計算所有內容，因此實際大小至少是顯示的數字。",
  readFailed: "無法讀取使用明細。",
  remeasure: "重新計算",
  freeable: "可釋出",
  firstSyncBackups: "雲端資料夾第一次同步產生的備份會占用你的儲存空間。",
  groups: {
    dropbox: "Dropbox",
    onedrive: "OneDrive",
    drive: "Google Drive",
    sharepoint: "SharePoint",
    offered: "代理提供的檔案",
    history: "代理的歷史記錄",
    workspaces: "工作區",
    caches: "程式開發工具的快取",
    finished: "已完成工作的殘留檔案",
    own: "你專案中的建置檔案",
    live: "代理進行中的工作",
    trash: "垃圾桶",
  },
  groupNotes: {
    caches: "工具需要時會重新下載。下一次工作可能會慢一點。",
    finished: "代理完成工作後留下的建置檔案。工作成果會保留。",
    own: "下次建置專案時會重新產生。預設不選擇。",
    live: "代理正在使用這些檔案。工作完成後就會釋出。",
    trash: "清空下方的垃圾桶後就會釋出。",
  },
  partial: (n, all) => `已選擇${n} / ${all}`,
  more: "顯示詳細資訊",
  less: "隱藏詳細資訊",
  detailsNote: "這個分類包含的資料夾。你也可以逐一選擇。",
  items: {
    dropbox: "Dropbox",
    onedrive: "OneDrive",
    drive: "Google Drive",
    sharepoint: "SharePoint",
    offered: "代理提供的檔案",
    history: "代理的歷史記錄",
    workspace: "工作區",
    "go-build": "Go建置快取",
    "go-mod": "Go模組",
    npm: "npm快取",
    cargo: "Cargo registry快取",
    playwright: "Playwright瀏覽器",
    uv: "uv快取",
    pip: "pip快取",
    "cache-tag": "其他快取",
    target: "Rust建置目錄（target）",
    node_modules: "node_modules",
  },
  runLive: (title) => (title ? `工作進行中：${title}` : "工作進行中"),
  runEnded: "工作已完成",
  merged: "已合併",
  ownCheckout: "你的專案",
  emptyTrashBelow: "在下方清空",
  askAgent: "請代理清理…",
  askAgentSelected: (n) => `請代理清理所選項目（${n}）…`,
  cannotOpen: "還無法開始對話。這項要求已放在工作區新對話的輸入框中。",
  noWorkspace: "對話需要工作區。請先新增工作區。",
  requestText: (r) => {
    const head = r.shared
      ? `伺服器的共用磁碟已使用${r.percent}%（${r.used} / ${r.bound}）。請從我自己的檔案中釋出空間。`
      : `我的儲存空間已使用${r.percent}%（${r.used} / ${r.bound}）。`;
    if (!r.measured)
      return `${head}請在我的家目錄中找出可以重新產生的快取（例如Go、npm、Cargo、Playwright、pip和uv），以及已完成工作樹的建置目錄，告訴我各自的大小，並用這些工具本身的指令清理。

請勿更動執行中工作代理的工作樹、原始碼、Git歷史記錄或垃圾桶。最後請告訴我釋出了多少空間。`;
    const list = r.items
      .map((i) => `- ${i.label} ${i.path}（${i.size}）：${i.clean}`)
      .join("\n");
    const live = r.live.length
      ? `\n\n請勿更動執行中工作代理的目錄：\n${r.live.map((p) => `- ${p}`).join("\n")}`
      : "";
    return `${head}請清理以下可以重新產生的快取和建置目錄：
${list}${live}

請勿移除原始碼、Git歷史記錄或垃圾桶。如果其中有任何項目在計算之後又開始使用，請保留並告訴我原因。最後請告訴我釋出了多少空間。`;
  },
  cleanRm: "移除這個目錄",
});
