import { locale } from "../../../i18n";
import { siteKeyText } from "../../siteKey";

export default locale("zh-TW", siteKeyText, {
  and: "和",
  github: (id) => `GitHub ${id}`,
  ruleConflict: {
    site_key:
      "本站規則排除了此處所存金鑰所屬的服務。此金鑰不會提供給任何人，已提供的複本也已暫停使用。請更換或移除金鑰，或變更規則。",
    offer:
      "本站規則排除了初始設定所建議的服務。新使用者會看到所有允許的服務。請變更建議的服務或規則。",
    rules_unavailable:
      "無法讀取本站規則，因此AI服務已暫停，也不會將金鑰提供給任何人。",
  },
  apiKey: (name, replacing) => `${replacing ? "新的" : ""}${name} API金鑰`,
  replace: "更換金鑰…",
  remove: "移除金鑰…",
  provider: "金鑰所屬的服務",
  replaceKey: "更換金鑰",
  useKey: "啟用金鑰",
  cancel: "取消",
  notKey: (name, prefix) => `這看起來不像${name}金鑰（${prefix}）。`,
  sentOnce: "金鑰只會傳送一次，之後不會再顯示。",
  removeQuestion: "要移除網站的金鑰嗎？",
  removeEffect: "之後新使用者需要再次自行選擇AI帳號。",
  copiesStay: (name) =>
    `已提供的副本會保留。只有在${name.trim() || "該服務"}將金鑰作廢，才能停止使用這些副本。`,
  holders: (n, people, name) =>
    `網站已將金鑰提供給${n}人：${people}。副本會留在他們那裡。只有在${name.trim() || "該服務"}將金鑰作廢，才能停止使用這些副本。下一組金鑰會取代這些副本。`,
  noHolders: "還沒有將金鑰提供給任何已加入的使用者。",
  removeKey: "移除金鑰",
  terms:
    "新使用者如果沒有自己的憑證，會在自己的憑證中得到一份金鑰副本，也不會看到AI步驟。費用會向金鑰所屬的帳號收取。已加入的使用者，請在下方提供金鑰。更換金鑰時，網站提供的副本會換成新金鑰。已提供的副本無法收回。",
  check: {
    absent: {
      label: (name) => `沒有${name}憑證`,
      effect: "會收到金鑰",
    },
    earlier: {
      label: () => "網站的舊金鑰",
      effect: "會取代副本",
    },
    current: { label: () => "已有這組金鑰", effect: "不變" },
    own: {
      label: (name) => `自己的${name}憑證`,
      effect: "絕不取代",
    },
    unknown: { label: () => "沒有回應", effect: "未檢查" },
  },
  outcome: {
    seeded: "已寫入金鑰",
    replaced: "已取代副本",
    already_current: "原本就有這組金鑰",
    kept: "自己的憑證，未變更",
    not_reached: "無法連線，未寫入",
    unknown: "沒有回應，無法確認結果",
  },
  joined: "已加入的使用者",
  person: "使用者",
  copy: "金鑰",
  joinedDesc:
    "在設定金鑰之前就加入，或收到舊金鑰的使用者。清單顯示網站提供過什麼。只有在提供金鑰時，才會檢查他們的Pi目前有什麼。",
  giveAll: "將金鑰提供給已加入的使用者…",
  given: (day) => `${day}提供`,
  earlierKey: (suffix) => `（舊金鑰…${suffix}）`,
  notGiven: "未提供",
  waiting: (n) =>
    `有${n}位獲得允許的使用者尚未登入；他們第一次登入時會收到金鑰。`,
  removedNotListed: "不包含已移除的使用者。",
  setFirst: "請先設定金鑰。",
  giveOne: (who) => `將網站的AI金鑰提供給${who}`,
  giveMany: "將網站的AI金鑰提供給已加入的使用者",
  checking: "正在透過使用者自己的服務檢查其Pi有什麼…",
  done: "完成。",
  checked: "剛剛已透過使用者自己的服務檢查。寫入時會再檢查一次。",
  writing: "正在寫入…",
  checkingShort: "正在檢查…",
  writesOwn: (one, name) =>
    `你會寫入${one ? "另一位使用者" : "其他使用者"}自己的憑證。金鑰會存入${one ? "對方" : "他們"}的Pi，由${one ? "對方" : "他們"}的代理使用，費用由${name}向網站的帳號收取。`,
  copyTheirs: (one, name) =>
    `副本屬於${one ? "對方" : "他們"}。${one ? "對方" : "他們"}和自己的代理都能讀取金鑰。無法從這裡收回副本；只有在${name}將金鑰作廢，才能停止使用。`,
  neverReplaced:
    "絕不取代使用者自己的金鑰或訂閱。網站先前提供的副本會換成新金鑰。",
  theySee: (one) =>
    `${one ? "對方" : "他們"}會在「設定 › AI」中看到金鑰由管理員提供，也可以換成自己的金鑰。`,
  close: "關閉",
  writeOne: (who) => `將金鑰寫入${who}的憑證`,
  writeMany: (n) => `為${n}人寫入金鑰`,
  rotated: "金鑰已更換。",
  replacedFor: (n, people) => `已為${n}人取代網站的舊副本：${people}。`,
  missed: (people) =>
    `無法連線：${people}。這次沒有為他們寫入任何內容；等他們的服務有回應時，再提供新金鑰。`,
  unconfirmed: (people) =>
    `無法確認結果：${people}。副本可能已被取代；請再次提供金鑰來確認。`,
  taken: "金鑰已啟用。",
  newGet: "新使用者會收到一份副本。",
  joinedDontGet: (n) =>
    `${n}位已加入的使用者不會自動收到金鑰；請在下方提供給他們。`,
  readFailed: "無法讀取AI金鑰。",
  reload: "重新載入",
  loading: "正在載入AI金鑰…",
  giveNew: "提供新金鑰給他們…",
  removed: "金鑰已移除。新使用者會自行選擇AI帳號。已提供的副本仍然保留。",
  uncertain: "無法確認變更的結果。",
  oldCopies: (n, people) => `有${n}人持有網站舊金鑰的副本：${people}。`,
  joinedFailed: "無法讀取已加入的使用者。",
});
