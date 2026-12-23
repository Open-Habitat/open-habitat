import { locale } from "../../../i18n";
import { siteKeyText } from "../../siteKey";

export default locale("zh-TW", siteKeyText, {
  and: "和",
  github: (id) => `GitHub ${id}`,
  apiKey: (name, replacing) => `${replacing ? "新的" : ""}${name} API金鑰`,
  replace: "更換金鑰…",
  remove: "移除金鑰…",
  provider: "金鑰所屬的服務",
  replaceKey: "更換金鑰",
  useKey: "啟用金鑰",
  cancel: "取消",
  notKey: (name, prefix) => `這看起來不像是${name}金鑰（${prefix}）。`,
  sentOnce: "金鑰只會傳送一次，之後不再顯示。",
  removeQuestion: "要移除網站的金鑰嗎？",
  removeEffect: "新使用者將重新自行選擇AI帳號。",
  copiesStay: (name) =>
    `已發放的副本會保留。只有在${name.trim() || "該服務"}中作廢金鑰，才能阻止繼續使用這些副本。`,
  holders: (n, people, name) =>
    `網站已將金鑰發放給${n}人：${people}。副本會保留在他們那裡。只有在${name.trim() || "該服務"}中作廢金鑰，才能阻止繼續使用這些副本。下一個金鑰會替換這些副本。`,
  noHolders: "金鑰尚未發放給任何已加入的使用者。",
  removeKey: "移除金鑰",
  terms:
    "如果新使用者沒有自己的憑證，其憑證中會加入一份金鑰副本，並且不會看到AI設定步驟。使用費用計入金鑰所屬的帳號。對於已加入的使用者，請在下方發放金鑰。更換金鑰時，網站發放的副本會替換為新金鑰。已發放的副本無法撤回。",
  check: {
    absent: {
      label: (name) => `沒有${name}憑證`,
      effect: "將獲得金鑰",
    },
    earlier: {
      label: () => "網站的舊金鑰",
      effect: "副本將被替換",
    },
    current: { label: () => "已有此金鑰", effect: "無變更" },
    own: {
      label: (name) => `自己的${name}憑證`,
      effect: "永遠不會被替換",
    },
    unknown: { label: () => "無回應", effect: "未檢查" },
  },
  outcome: {
    seeded: "金鑰已寫入",
    replaced: "副本已替換",
    already_current: "原本就有此金鑰",
    kept: "自己的憑證，未變更",
    not_reached: "無法連線，未寫入",
    unknown: "無回應，無法確認結果",
  },
  joined: "已加入的使用者",
  person: "使用者",
  copy: "金鑰",
  joinedDesc:
    "在設定金鑰之前加入，或收到過舊金鑰的使用者。此列表顯示網站已發放的內容。只有在發放金鑰時，才會檢查他們的Pi目前擁有什麼憑證。",
  giveAll: "向已加入的使用者發放金鑰…",
  given: (day) => `發放於${day}`,
  earlierKey: (suffix) => `（舊金鑰…${suffix}）`,
  notGiven: "未發放",
  waiting: (n) => `有${n}名獲准的使用者尚未登入；他們將在首次登入時獲得金鑰。`,
  removedNotListed: "不包括已移除的使用者。",
  setFirst: "請先設定金鑰。",
  giveOne: (who) => `向${who}發放網站的AI金鑰`,
  giveMany: "向已加入的使用者發放網站的AI金鑰",
  checking: "正在通過使用者自己的服務檢查其Pi擁有什麼憑證…",
  done: "完成。",
  checked: "剛剛已通過使用者自己的服務進行檢查。寫入時會再次檢查。",
  writing: "正在寫入…",
  checkingShort: "正在檢查…",
  writesOwn: (one, name) =>
    `你將寫入${one ? "另一位使用者" : "其他使用者"}自己的憑證。金鑰會進入${one ? "該使用者" : "這些使用者"}的Pi，供其代理使用，費用由${name}向網站的帳號收取。`,
  copyTheirs: (one, name) =>
    `副本歸${one ? "該使用者" : "這些使用者"}所有。使用者及其代理可以讀取金鑰。無法從這裡撤回副本；只有在${name}中作廢金鑰，才能阻止繼續使用。`,
  neverReplaced:
    "使用者自己的金鑰或訂閱永遠不會被替換。網站之前發放的副本會替換為新金鑰。",
  theySee: (one) =>
    `${one ? "該使用者" : "這些使用者"}可以在「設定 › AI」中看到金鑰由管理員提供，並且可以換成自己的金鑰。`,
  close: "關閉",
  writeOne: (who) => `將金鑰寫入${who}的憑證`,
  writeMany: (n) => `為${n}人寫入金鑰`,
  rotated: "金鑰已更換。",
  replacedFor: (n, people) => `已為${n}人替換網站的舊金鑰副本：${people}。`,
  missed: (people) =>
    `無法連線：${people}。這次沒有為他們寫入任何內容；請在他們的服務恢復回應後發放新金鑰。`,
  unconfirmed: (people) =>
    `無法確認結果：${people}。副本可能已被替換；請再次發放金鑰進行檢查。`,
  taken: "金鑰已啟用。",
  newGet: "新使用者會獲得一份副本。",
  joinedDontGet: (n) =>
    `${n}名已加入的使用者不會自動獲得金鑰；請在下方向他們發放。`,
  readFailed: "無法讀取AI金鑰。",
  reload: "重新載入",
  loading: "正在載入AI金鑰…",
  giveNew: "向他們發放新金鑰…",
  removed: "金鑰已移除。新使用者將自行選擇AI帳號。已發放的副本仍保留。",
  uncertain: "無法確認變更結果。",
  oldCopies: (n, people) => `有${n}人持有網站舊金鑰的副本：${people}。`,
  joinedFailed: "無法讀取已加入的使用者。",
});
