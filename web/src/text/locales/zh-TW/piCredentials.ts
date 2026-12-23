import { locale } from "../../../i18n";
import { piCredentialsText } from "../../piCredentials";

export default locale("zh-TW", piCredentialsText, {
  startsWith: (prefix) => `以${prefix}開頭`,
  geminiKeyHint: "以AQ.或AIza開頭",
  readFailed: "無法檢查憑證。",
  uncertain: "無法確認變更結果。請先檢查憑證，再重試。",
  stored: (name, masked) =>
    masked ? `${name}金鑰已儲存 · ${masked}` : `${name}金鑰已儲存`,
  apiKey: (name, replacing) => `${replacing ? "新的" : ""}${name} API金鑰`,
  save: "儲存",
  notThisKey: (name, hint) =>
    hint ? `這看起來不像${name}金鑰（${hint}）。` : `這看起來不像${name}金鑰。`,
  ownOnly: (name) =>
    `金鑰只會儲存在你自己的使用者帳號，而且不會再次顯示。${name}會依用量收費。`,
  checkCredentials: "檢查憑證",
  savedKey: "已儲存的金鑰",
  apiKeys: "API金鑰",
  fromAdmin: "由管理員提供",
  refusedAll: (name) =>
    `上次嘗試時，${name}拒絕了這組金鑰的模型。金鑰可能已被撤銷、輸入錯誤，或配額已用完。`,
  givenCurrent: (day) =>
    `管理員於${day}提供了這組金鑰。使用費用由伺服器的帳號支付。`,
  givenEarlier: (day) =>
    `管理員於${day}提供了這組金鑰。伺服器之後已更換金鑰，因此這份副本可能會失效。`,
  notAnswering: "沒有回應",
  changeToOwn: "換成自己的金鑰…",
  change: "更換…",
  remove: "移除…",
  opens: "開啟：",
  replaceTitle: (name) => `更換${name} API金鑰`,
  ownReplacesAdmin:
    "你自己的金鑰會取代管理員提供的副本，之後的使用費用由你支付。金鑰只會傳送一次，而且不會再次顯示。",
  newReplaces: (key) =>
    `${key ? `新金鑰會取代目前的金鑰（${key}）。` : "新金鑰會取代已儲存的金鑰。"}金鑰只會傳送一次，而且不會再次顯示。`,
  firstKey:
    "金鑰只會傳送一次，而且不會再次顯示。新增某項服務的第一組金鑰後，該服務的模型會成為新對話的預設模型；已開啟的對話不會變更。",
  firstInteractiveKey:
    "金鑰只會傳送一次，而且不會再次顯示。你可以在模型選單中選擇模型；預設模型不會自動變更。",
  cancel: "取消",
  saveKey: "儲存金鑰",
  removeQuestion: "要移除API金鑰嗎？",
  removeEffect: (name, isDefault) =>
    `金鑰只會從此伺服器上Pi的憑證中移除，不會在${name}撤銷。使用這組金鑰的對話要等到新增金鑰後才能繼續。訂閱登入會保留。${isDefault ? "新對話的預設模型使用這組金鑰，因此移除後請選擇其他預設模型。" : ""}`,
  removeKey: "移除金鑰",
  modelsLine: (n, names) => `${n}個模型：${names}。`,
});
