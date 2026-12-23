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
  inUse: "正在使用",
  notAnswering: "沒有回應",
  setKey: "設定金鑰…",
  addKeyDots: "新增金鑰…",
  keyMenu: "金鑰",
  keyMenuOf: (service) => `搜尋金鑰：${service}`,
  changeKeyDots: "更換金鑰…",
  removeKey: "移除金鑰",
  siteRow: (suffix, date) => `共享金鑰…${suffix} · ${date}`,
  siteRowNone: "網頁搜尋。沒有共享金鑰。",
  serviceOther: (service) => `目前正在使用${service}。在此處設定金鑰會替換它。`,
  replacesSite: (other) =>
    `儲存後會替換共享的${other}金鑰，因為搜尋每次只能使用一項服務。${other}金鑰的副本也會被替換，與更換金鑰時相同。`,
  replacesOwn: (other) =>
    `儲存後會替換你自己的${other}金鑰，因為搜尋每次只能使用一項服務。`,
  siteDialog: (service) => `共享的${service}金鑰`,
  personDialog: (service) => `${service}金鑰`,
  siteKeyState: (service, suffix, date) =>
    `${service}…${suffix}，於${date}啟用。`,
  siteIntro: "沒有自己搜尋金鑰的人都會使用此金鑰搜尋網頁。使用費用由你承擔。",
  siteSaveNote:
    "儲存時會用一次搜尋來測試金鑰，然後將其提供給已加入的人。已儲存的金鑰不會再次顯示。",
  giving: "正在測試金鑰，並將其提供給已加入的人…",
  siteRemoved: "已移除共享金鑰。",
  siteNative:
    "自帶網頁搜尋的模型（例如通過ChatGPT或Claude訂閱使用的模型）會自行搜尋，不使用此金鑰。",
  siteCopy: "每個人的代理都可以使用此金鑰進行搜尋。",
  siteJoined: "已加入的人會立即收到金鑰，新使用者會在首次登入時收到。",
  siteLimit:
    "所有人共用此金鑰的每月額度。超出額度的搜尋費用由你承擔；如果未設定付費，搜尋會停止。",
  siteReadFailed: "無法讀取共享的搜尋金鑰。",
  given: {
    seeded: "人已收到金鑰",
    replaced: "人已收到替換舊金鑰的新金鑰",
    already_current: "人此前已有該金鑰",
    kept: "人使用自己的金鑰",
    not_reached: "人未能送達",
    unknown: "人的結果未確認",
  },
  missed: " 再次儲存金鑰時，未能送達的人會收到金鑰。",
  notGiven:
    "金鑰已儲存，但未能提供給已加入的人。再次儲存金鑰時，他們會收到金鑰。",
  admins: (suffix) => `管理員的金鑰…${suffix}`,
  own: (suffix) => `你自己的金鑰…${suffix}`,
  addOwn: "新增自己的金鑰",
  replace: "更換金鑰",
  remove: "移除",
  refused: (service, day) =>
    `${service}在最近一次搜尋時（${day}）拒絕了該金鑰，因此代理無法用它搜尋。金鑰可能已被撤銷，或者額度已用盡。`,
  users: (needers, natives) =>
    (needers.length
      ? `${and(needers)}模型使用此金鑰進行搜尋。`
      : "你的模型目前都不需要此金鑰。") +
    (natives.length ? `${and(natives)}會自行搜尋。` : ""),
  usersUnknown: "沒有自帶網頁搜尋的模型使用此金鑰進行搜尋。",
  tileNeed: (names) => `沒有金鑰時，${and(names)}模型無法搜尋網頁。`,
  tileCovered: (names) => `${and(names)}會自行搜尋，因此目前不需要金鑰。`,
  tileReplaces: (other) => `將替換你的${other}金鑰。`,
  tilePlain: "為沒有自帶搜尋的模型提供網頁搜尋。",
  usedFor:
    "此金鑰僅用於沒有自帶網頁搜尋的模型。ChatGPT或Claude訂閱會自行搜尋。",
  goesTo: "代理的搜尋詞會傳送給所選的搜尋服務。",
  stored: "你的代理可以使用此金鑰進行搜尋。金鑰不會再次顯示。",
  readFailed: "無法讀取搜尋金鑰。",
  reload: "重新載入",
  apiKey: (service) => `${service} API金鑰`,
  getKey: (service) => `從${service}獲取金鑰`,
  notKey: "這看起來不像搜尋金鑰。",
  saveNote: "儲存時會用一次搜尋來測試金鑰。已儲存的金鑰不會再次顯示。",
  checking: (service) => `正在通過${service}測試金鑰…`,
  rejected: (service) =>
    `金鑰未儲存：${service}在測試搜尋中未接受該金鑰，因此它輸入有誤或已被撤銷。`,
  unavailable: (service) =>
    `無法連線到${service}，因此金鑰未儲存。請稍後重試。`,
  limit: (service) =>
    `已達到${service}的使用配額，因此金鑰未儲存。請稍後重試。`,
  uncertain: "搜尋金鑰的變更未得到確認。請檢查金鑰的狀態。",
  cancel: "取消",
  save: "儲存",
  more: "使用和儲存",
});
