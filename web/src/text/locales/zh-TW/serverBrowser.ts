import { formatNumber, locale } from "../../../i18n";
import { serverBrowserText } from "../../serverBrowser";

export default locale("zh-TW", serverBrowserText, {
  // The zero-width space is where the rail's narrow tile may break the line.
  ownBrowser: "你的\u200b瀏覽器",
  rule: {
    nosave:
      "管理員只允許使用在結束時清除登入狀態、瀏覽記錄和預設資料夾下載內容的工作階段。要保留檔案，請另存到其他位置。",
    browser_site_off:
      "管理員已停用伺服器瀏覽器；已儲存的登入狀態會保留，你仍可使用自己的瀏覽器。",
    site_rules_unavailable:
      "無法檢查伺服器瀏覽器的規則。請重試或請管理員檢查網站規則。",
    browser_nosave_unavailable:
      "伺服器無法啟動不儲存的瀏覽器工作階段。請管理員檢查使用者服務。",
  },
  runtimeMissing:
    "這台伺服器沒有可用的瀏覽器。請伺服器的維運人員安裝或修復瀏覽器。",
  windows: (n: number) => `${n}個視窗`,
  stop: "關閉瀏覽器",
  takeControl: "接手控制",
  rail: {
    stopped: "已關閉",
    unavailable: "無法使用",
    starting: "正在啟動…",
    agent: "代理",
    ask: "等待你回應",
    control: "由你控制",
    said: {
      stopped: "你的瀏覽器，已關閉。按一下即可開啟。",
      unavailable: "你的瀏覽器目前無法使用。按一下查看原因。",
      starting: "你的瀏覽器正在啟動",
      idle: (windows: string) => `你的瀏覽器，${windows}，由代理控制`,
      agent: (windows: string) => `你的瀏覽器，代理正在使用，${windows}`,
      ask: (conversation: string) =>
        `你的瀏覽器正在等待你回應，對話${conversation}`,
      askUnknown: "你的瀏覽器正在等待你回應",
      control: "你的瀏覽器，由你控制",
    },
  },
  row: {
    ask: "瀏覽器",
    control: "你",
    said: {
      working: "代理正在你的瀏覽器中工作",
      ask: "在瀏覽器中等待你回應",
      control: "你正在控制瀏覽器，代理等待中",
    },
  },
  card: {
    live: "瀏覽器目前畫面",
    ask: "在瀏覽器中等待你回應",
    control: "你正在控制瀏覽器",
    controlMeta: "代理會等到你交還瀏覽器。",
    record: "瀏覽器",
    take: "接手處理",
    look: "查看",
    lookFirst: "先看看",
    open: "開啟",
    openBrowser: "開啟瀏覽器",
    startBrowser: "啟動瀏覽器",
    watchBrowser: "查看瀏覽器",
    visible: "瀏覽器顯示中",
    giveBack: "交還",
    show: "顯示瀏覽器使用記錄",
    pages: (n: number) => `${formatNumber(n)}個頁面`,
    downloads: (n: number) => `${formatNumber(n)}次下載`,
    actions: (n: number) => `${formatNumber(n)}次操作`,
    soFar: (counts: string) => `目前${counts}`,
    inWindow: (title: string) => `代理在「${title}」`,
    tabsClosed: "代理的分頁已關閉",
    sectionPages: "頁面",
    sectionDownloads: "下載",
    sectionActions: "操作",
    sectionYou: "你在瀏覽器中",
    youSpan: (from: string, to: string) =>
      `你應代理的要求，在${from}–${to}控制瀏覽器。`,
    youNow: (from: string) => `你從${from}開始控制瀏覽器。`,
    savedTo: (folder: string) => `已儲存到${folder}`,
    action: {
      click: "按了",
      type: "在欄位中輸入",
      upload: "附加了檔案",
      eval: "在頁面上執行了指令碼",
    },
    coverage:
      "這份清單依代理的瀏覽器指令整理而成，不會記錄你自己的視窗，也不會記錄你控制期間做了什麼。網址中的查詢字串已移除。",
    gaveBack: (time: string) => `你在${time}交還了瀏覽器`,
  },
  sheet: {
    connecting: "正在連線…",
    lost: "與伺服器瀏覽器畫面的連線已中斷。",
    retry: "重試",
    notRunning: "瀏覽器沒有在執行。",
    start: "啟動瀏覽器",
  },
  bar: {
    more: "更多",
    keys: "鍵盤",
    keysOn: "輸入的內容會傳到頁面",
    doneHint: "把瀏覽器交還給代理，並關閉畫面",
    close: "關閉畫面",
    closeHint: "關閉畫面。代理會繼續工作。",
  },
  menu: {
    take: "接手控制",
    giveKeep: "交給代理，但繼續觀看",
    cut: "剪下",
    copy: "複製",
    paste: "貼上",
    closePopup: "關閉彈出式視窗",
    ownKeys: (mac: boolean): string =>
      mac
        ? "⌘T、⌘W和⌘N只會作用在你自己的瀏覽器，因此請使用畫面中的+和×按鈕。Chrome的歷史記錄：⌃H，書籤：⇧⌘O，書籤列：⇧⌘B。"
        : "Ctrl+T、Ctrl+W和Ctrl+N只會作用在你自己的瀏覽器，因此請使用畫面中的+和×按鈕。Chrome的歷史記錄：Ctrl+H，書籤：Ctrl+Shift+O，書籤列：Ctrl+Shift+B。",
  },
  frame: {
    you: "由你控制",
    agent: "由代理控制",
    agentBusy: "代理工作中",
    agentWaits: "代理正在等待你回應",
    waiting: "代理完成這個步驟後，就由你控制…",
    done: "完成",
    cancel: "取消",
    says: "代理",
    screen: "伺服器瀏覽器畫面",
    helpAgent: "點選頁面或開始輸入，即可接手控制。",
    helpBusy: "代理的步驟還沒完成。點選頁面時，會先詢問你要不要中斷。",
    helpYou:
      "代理會等到你交還瀏覽器。用起來和你自己的瀏覽器一樣：分頁、網址列和書籤都在畫面中。",
    hintAgent: "點選或輸入即可接手控制",
    hintBusy: "代理工作中 · 點選即可接手控制",
    midTitle: "代理的步驟還沒完成",
    midText:
      "如果現在接手，代理會停止接下來的步驟，頁面上可能會留下只輸入一半的內容。代理繼續之前會重新查看頁面。",
    takeNow: "立即接手控制",
    takeAfter: "等它完成再接手",
    idle: (s: number) =>
      `你有一陣子沒有使用瀏覽器了。0:${String(s).padStart(2, "0")}後會交還給代理。`,
    keep: "繼續控制",
  },
  toast: {
    took: "現在由你控制。代理會等待。",
    tookAfter: "代理的步驟已完成。現在由你控制。",
    back: "代理會繼續工作。",
    backCleared: "代理會繼續工作。遠端剪貼簿已清除。",
    backFailed: "瀏覽器仍由你控制。請開啟「你的瀏覽器」，把控制權交還給代理。",
    idleBack: "因為一陣子沒有操作，瀏覽器已交還給代理。",
    typed: (n: number) => `已用模擬按鍵輸入到頁面 · ${n}個字元`,
    pastedClipboard: (n: number) =>
      `已透過遠端剪貼簿貼上 · ${n}個字元。在你交還瀏覽器之前，代理看得到剪貼簿的內容。`,
    viaClipboard: "透過剪貼簿貼上",
    pasteBlocked:
      "你的瀏覽器不允許直接貼到畫面中。請使用「更多」選單中的「貼上」。",
    pasteUnreadable: "你的瀏覽器不允許讀取剪貼簿。請用⌘V或Ctrl+V貼上。",
    shortcutRefused: {
      empty: "無法貼上：剪貼簿裡沒有文字。",
      long: "文字超過1,000個字元，因此沒有輸入。沒有傳送任何內容。",
      invalid_text: "無法貼上：文字中有控制字元。沒有傳送任何內容。",
      unsupported:
        "部分字元無法用模擬按鍵輸入，因此沒有輸入這段文字。沒有傳送任何內容。",
      not_in_control: "無法貼上：請先接手控制瀏覽器。",
      unavailable: "沒有傳送任何內容：瀏覽器已斷線。請等連線恢復後再試一次。",
      multiline:
        "文字中有換行，可能會送出表單，因此沒有輸入。沒有傳送任何內容。",
    },
    tooLong: "文字太長，無法傳送。",
    copiedLocal: "已從遠端頁面複製到你的電腦。",
    copyBlocked: "你的瀏覽器不允許直接複製到你的電腦。",
    copyLocal: "複製到你的電腦",
    copyRefused: "複製遭到封鎖。請自行選取文字並複製。",
    popupClosed: "彈出式視窗已關閉。",
    stopped: "瀏覽器已關閉。",
    lastTab: "最後一個分頁關閉後，瀏覽器也關閉了。代理需要時會再開啟。",
    exited: "瀏覽器已關閉。代理需要時會再開啟。",
  },
  truth: "凡是這個瀏覽器已登入的服務，代理都可以用你的名義使用。",
  errors: {
    closeWindow: "彈出式視窗沒有關閉。",
    start: "瀏覽器沒有啟動。",
    stop: "瀏覽器沒有關閉。",
    control: "無法切換控制權。",
    read: "無法讀取瀏覽器的狀態。",
  },
  uncertain: {
    closeWindow: "無法確認彈出式視窗是否已關閉。",
    start: "無法確認瀏覽器是否已啟動。",
    stop: "無法確認瀏覽器是否已關閉。",
    control: "無法確認瀏覽器的控制權是否已切換。",
  },
});
