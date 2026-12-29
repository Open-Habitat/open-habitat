import { locale } from "../../../i18n";
import { siteRulesText } from "../../siteRules";

export default locale("zh-TW", siteRulesText, {
  intro: "規則會限制Habitat提供給此伺服器上所有人的功能。",
  groups: {
    people: "使用者可以連接什麼",
    agents: "代理可以做什麼",
    sharing: "可以分享什麼",
    server: "伺服器提供什麼",
  },
  everyone: "所有人",
  source: {
    declared: "設定檔（site.json）",
    browser: "管理員的選擇",
    default: "預設",
  },
  locked: "由設定檔鎖定",
  unavailable: "無法在此伺服器上使用",
  native: "Habitat的規則不會限制使用者在Shell中的操作。",
  limit: "上限",
  days: "天",
  off: "關閉",
  all: "全部",
  onlyChosen: "僅限所選",
  chosenRoutes: (n) => `已選擇${n}項服務`,
  noRoutes: "不允許任何服務",
  routeGroups: {
    subscription: "訂閱",
    key: "API金鑰",
    experiments: "實驗功能",
  },
  chosenExperiments: (n) => `已選擇${n}項實驗功能`,
  noExperiments: "不允許任何實驗功能",
  ownKeysOn: "允許",
  strandsKey:
    "未變更任何內容：此變更會排除本站已儲存的AI金鑰所屬的服務。請先移除或更換該金鑰。",
  strandsOffer:
    "未變更任何內容：此變更會排除初始設定所建議的服務。請先變更建議的服務。",
  microsoft: {
    full: "完整存取",
    nosend: "不傳送訊息",
    drafts: "草稿",
    read: "唯讀",
    off: "關閉",
    paused: (level) =>
      `本站的 Microsoft 365 存取上限為「${level}」。這個連線及其資料夾同步已暫停。登入狀態和檔案仍會保留。`,
    protected: (level) =>
      `本站的 Microsoft 365 存取上限為「${level}」。這項限制也適用於 AI 代理透過受保護連線執行的操作。你的選擇會保留。`,
    consequences:
      "超過上限的連線會暫停，暫停前不會再上傳。受保護的連線會停止提供超過上限的操作。登入狀態、個人選擇和本機檔案都會保留。",
    boundary:
      "這項規則只限制 Habitat。若要限制 Microsoft 授予的權限，請只註冊要允許的等級，並停用既有且權限較高的應用程式。",
    above: "這個等級超過了本站的 Microsoft 365 存取上限。",
    mirror:
      "不會再上傳。開始唯讀同步時，伺服器上的變更會備份到 ~/.local/share/rclone/first-sync-backups/。",
  },
  cloud: {
    full: "完整存取",
    read: "唯讀",
    app_folder: "只限應用程式資料夾",
    off: "停用",
    above: "本站的存取限制不允許使用這個等級。",
    denied: "依照本站的存取限制和目前的應用程式設定，這次登入或同步無法繼續。",
    paused: (level) =>
      `本站的存取限制是「${level}」。這個連線與同步已暫停，登入和伺服器上的檔案都會保留。`,
    consequences:
      "不符合此限制的連線會暫停，不會在暫停前再上傳一次。登入和伺服器上的檔案會保留。若要變更帳號的存取等級，請重新登入。",
    boundary:
      "此限制只適用於Habitat，不影響其他應用程式，也不會撤銷服務已授予的權限。",
    noFinal: "切換前，已暫停的連線不會上傳伺服器上的變更。",
    mirrorBackup: "開始鏡像同步時，會備份將被取代的檔案。",
    replacementFolder:
      "如果已換用其他應用程式，就會同步到另一個資料夾。舊資料夾會保留。",
    alreadyConnected:
      "這個帳號已連接。請在帳號卡片上點選「變更等級…」，再選擇存取等級。",
  },
  full: "允許完整存取權",
  talk: "僅限交談",
  gallery: "擴充功能庫",
  builtin: "只限內建",
  browserFull: "一般使用",
  nosave: "不儲存",
  mib: (n) => `${n} MiB`,
  gib: (n) => `${n} GiB`,
  maxDays: (n) => `最多${n}天`,
  maxSchedules: (n) => `最多${n}個已啟用的排程`,
  attribution: (who, date) => `儲存者：${who}\u00a0·\u00a0${date}`,
  reset: "還原預設值",
  cancel: "取消",
  save: "儲存規則",
  saved: "規則已儲存。",
  saving: "正在儲存規則…",
  loading: "正在載入規則…",
  previewing: "正在檢查變更…",
  retry: "重新載入",
  readError: "無法讀取規則。請試著重新載入。",
  applyRequired:
    "這個版本的規則還沒有發布，重新載入沒有幫助。請在伺服器上執行這個指令，並核准它顯示的計畫。目前生效的規則會繼續生效。",
  conflict: "規則已有變動。請先檢查目前的值，再進行其他變更。",
  previewError: "無法檢查變更。沒有儲存任何內容。",
  saveError: "無法確認是否已儲存。請在此頁面查看目前生效的值。",
  compare: (before, after) => `${before} → ${after}`,
  consequences: {
    schedulesOff:
      "排程仍會留在清單中，但不會開始新的執行。已在進行的執行可以完成。",
    schedules: "此上限只套用於新啟用的排程。現有排程不會被移除或暫停。",
    routes:
      "未選取的服務會對所有人暫停。正在執行的回合可以完成，但不會開始下一個回合。登入資訊和金鑰都會保留，重新允許該服務後即可繼續使用。",
    noRoutes:
      "所有AI服務都會暫停。正在執行的回合可以完成，但任何人都無法開始新的回合。登入資訊和金鑰都會保留。",
    ownKeys:
      "使用者自己的API金鑰會暫停使用，也無法新增金鑰。訂閱和本站提供的金鑰仍可使用。不會移除任何金鑰。",
    mail: "IMAP、CalDAV和CardDAV帳號（包括iCloud）會暫停使用，也無法連接新帳號。Habitat不再向代理提供這些帳號的資訊。帳號和密碼都會保留，使用者可以移除自己的帳號。已經知道相關指令的代理仍可在Shell中執行該指令。",
    editor: "變更會在下次啟動VS Code時生效。已安裝的擴充功能不會移除。",
    ownMachines:
      "Habitat 的 Tailscale 連線將中斷。已儲存的電腦和金鑰會保留。遠端電腦上的 SSH 金鑰項目不會被移除。每個人都可以在自己的電腦設定中找到移除指令。",
    stopEditor:
      "已開啟的VS Code視窗會關閉。請先儲存尚未儲存的變更。檔案和已安裝的擴充功能會保留。",
    pageReader:
      "代理下次呼叫網頁閱讀器時，會在要求載入網頁前遭到拒絕。這不影響瀏覽器或網頁搜尋。",
    browserRestart:
      "已開啟的瀏覽器會關閉。一般瀏覽器工作階段的登入狀態會保留。",
    browserNoSave:
      "已開啟的瀏覽器會關閉。每個新工作階段都從空白狀態開始，結束時只清除這個工作階段的瀏覽資料和預設資料夾中的下載檔案。一般工作階段的登入狀態和特地儲存到其他位置的檔案會保留。",
    serverHistory:
      "新的測量歷史會停止記錄。已儲存的歷史會保留，並在一天後過期。",
    experiments:
      "未選取的實驗功能會在下一個安全時機對所有人暫停：進行中的回合可以完成，資料夾同步不會開始新一輪。不會刪除任何內容。每個人自己的選擇都會保留，重新允許後再次生效；沒有選擇過的人不會被自動開啟。之後新增的實驗功能會保持關閉，直到你選取它們。",
    linksOff:
      "所有公開連結（包括已傳送的連結）會立即暫停。開啟連結的人會看到連結已暫停。擁有者可以撤回連結，其餘連結在規則允許後會恢復，直到原本的到期日。與伺服器上指定使用者的分享不受影響。",
    sharedOff:
      "除擁有者外，其他人會在幾秒內退出共用對話，也無法再邀請新成員。擁有者可以繼續自己的對話。參與者、邀請和歷程記錄都會保留。",
    sharedTalk:
      "參與者可以閱讀和傳送訊息，但完整存取權會暫停，也無法授予。由參與者發起的執行從下一次工具呼叫起就不能再使用工具。",
    links:
      "有效期限從發布時起算。已分享的連結如果超過這項限制，會立即失效。這項限制不會延長原有有效期限。",
    files: "此上限只套用於新提供的檔案。已提供的檔案仍可存取。",
  },
  unknown: "無法得知會影響多少項目。",
  affected: (n) => `受影響的項目：${n}。`,
  summaries: {
    aiavain: "AI金鑰",
    saneluavain: "聽寫金鑰",
    keskustelut: "同時進行的對話",
    levy: "磁碟空間",
  },
  elsewhere: "在其他設定中",
});
