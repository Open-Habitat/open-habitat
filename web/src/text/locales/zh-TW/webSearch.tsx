import { locale } from "../../../i18n";
import { webSearchText } from "../../webSearch";

const and = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join("、")}和${names[names.length - 1]}`;

export default locale("zh-TW", webSearchText, {
  search: "網頁搜尋",
  offered: "已提供",
  notOffered: "未提供",
  notInUse: "未使用",
  inUse: "使用中",
  notAnswering: "沒有回應",
  setKey: "設定金鑰…",
  addKeyDots: "新增金鑰…",
  keyMenu: "金鑰",
  keyMenuOf: (service) => `搜尋金鑰：${service}`,
  changeKeyDots: "更換金鑰…",
  removeKey: "移除金鑰",
  siteRow: (suffix, date) => `共用金鑰…${suffix} · ${date}`,
  siteRowNone: "網頁搜尋。沒有共用金鑰。",
  serviceOther: (service) => `目前使用${service}。在這裡設定金鑰會取代它。`,
  replacesSite: (other) =>
    `儲存後會取代共用的${other}金鑰，因為搜尋一次只能使用一項服務。${other}金鑰的副本也會一併取代，和更換金鑰時相同。`,
  replacesOwn: (other) =>
    `儲存後會取代你自己的${other}金鑰，因為搜尋一次只能使用一項服務。`,
  siteDialog: (service) => `共用的${service}金鑰`,
  personDialog: (service) => `${service}金鑰`,
  siteKeyState: (service, suffix, date) =>
    `${service}…${suffix}，於${date}啟用。`,
  siteIntro: "沒有自己搜尋金鑰的人，都會用這組金鑰搜尋網頁。費用由你負擔。",
  siteSaveNote:
    "儲存時會用一次搜尋測試金鑰，然後提供給已加入的使用者。儲存後不會再次顯示金鑰。",
  giving: "正在測試金鑰，並提供給已加入的使用者…",
  siteRemoved: "已移除共用金鑰。",
  siteNative:
    "本身就有網頁搜尋功能的模型（例如ChatGPT或Claude訂閱）會自行搜尋，不使用這組金鑰。",
  siteCopy: "每個人的代理都可以用這組金鑰搜尋。",
  siteJoined: "已加入的使用者會立即收到金鑰，新使用者會在第一次登入時收到。",
  siteLimit:
    "所有人共用這組金鑰的每月額度。超出額度的搜尋費用由你負擔；如果沒有設定付款，搜尋就會停止。",
  siteReadFailed: "無法讀取共用的搜尋金鑰。",
  given: {
    seeded: "人已收到金鑰",
    replaced: "人已收到新金鑰，取代先前的金鑰",
    already_current: "人原本就有這組金鑰",
    kept: "人使用自己的金鑰",
    not_reached: "人未能收到",
    unknown: "人的結果無法確認",
  },
  missed: " 再次儲存金鑰時，未能收到的人就會收到。",
  notGiven:
    "金鑰已儲存，但無法提供給已加入的使用者。再次儲存金鑰時，他們就會收到。",
  admins: (suffix) => `管理員的金鑰…${suffix}`,
  own: (suffix) => `你自己的金鑰…${suffix}`,
  addOwn: "加入自己的金鑰",
  replace: "更換金鑰",
  remove: "移除",
  refused: (service, day) =>
    `${service}在最近一次搜尋（${day}）時拒絕了這組金鑰，因此代理無法用它搜尋。金鑰可能已經撤銷，或額度已經用完。`,
  users: (needers, natives) =>
    (needers.length
      ? `${and(needers)}模型會用這組金鑰搜尋。`
      : "你的模型目前都不需要這組金鑰。") +
    (natives.length ? `${and(natives)}會自行搜尋。` : ""),
  usersUnknown: "本身沒有網頁搜尋功能的模型會用這組金鑰搜尋。",
  tileNeed: (names) => `沒有金鑰，${and(names)}模型就無法搜尋網頁。`,
  tileCovered: (names) => `${and(names)}會自行搜尋，因此目前不需要金鑰。`,
  tileReplaces: (other) => `會取代你的${other}金鑰。`,
  tilePlain: "讓本身沒有搜尋功能的模型也能搜尋網頁。",
  usedFor:
    "這組金鑰只用於本身沒有網頁搜尋功能的模型。ChatGPT或Claude訂閱會自行搜尋。",
  goesTo: "代理的搜尋字詞會傳送到所選的搜尋服務。",
  stored: "你的代理可以用這組金鑰搜尋。金鑰不會再次顯示。",
  readFailed: "無法讀取搜尋金鑰。",
  reload: "重新載入",
  apiKey: (service) => `${service} API金鑰`,
  getKey: (service) => `到${service}取得金鑰`,
  notKey: "這看起來不像搜尋金鑰。",
  saveNote: "儲存時會用一次搜尋測試金鑰。儲存後不會再次顯示金鑰。",
  checking: (service) => `正在用${service}測試金鑰…`,
  rejected: (service) =>
    `金鑰沒有儲存：${service}在測試搜尋時不接受它，因此金鑰輸入有誤或已經撤銷。`,
  unavailable: (service) =>
    `無法連線到${service}，因此金鑰沒有儲存。請稍後再試。`,
  limit: (service) =>
    `已達到${service}的用量上限，因此金鑰沒有儲存。請稍後再試。`,
  uncertain: "無法確認搜尋金鑰的變更。請檢查金鑰的狀態。",
  cancel: "取消",
  save: "儲存",
  more: "使用與儲存",
});
