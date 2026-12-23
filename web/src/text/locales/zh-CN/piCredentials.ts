import { locale } from "../../../i18n";
import { piCredentialsText } from "../../piCredentials";

export default locale("zh-CN", piCredentialsText, {
  startsWith: (prefix) => `以${prefix}开头`,
  geminiKeyHint: "以AQ.或AIza开头",
  readFailed: "无法检查凭据。",
  uncertain: "无法确认更改结果。请先检查凭据，再重试。",
  stored: (name, masked) =>
    masked ? `${name}密钥已保存 · ${masked}` : `${name}密钥已保存`,
  apiKey: (name, replacing) => `${replacing ? "新的" : ""}${name} API密钥`,
  save: "保存",
  notThisKey: (name, hint) =>
    hint ? `这看起来不像${name}密钥（${hint}）。` : `这看起来不像${name}密钥。`,
  ownOnly: (name) =>
    `密钥仅为你自己的用户保存，且不会再次显示。使用费用由${name}收取。`,
  checkCredentials: "检查凭据",
  savedKey: "已保存的密钥",
  apiKeys: "API密钥",
  fromAdmin: "由管理员提供",
  refusedAll: (name) =>
    `上次尝试时，${name}拒绝了此密钥的模型。密钥可能已被撤销、输入有误，或配额已用完。`,
  givenCurrent: (day) =>
    `管理员于${day}提供了此密钥。使用费用计入服务器的账号。`,
  givenEarlier: (day) =>
    `管理员于${day}提供了此密钥。此后服务器已更换密钥，因此这份副本可能会失效。`,
  notAnswering: "没有响应",
  changeToOwn: "换成自己的密钥…",
  change: "更换…",
  remove: "移除…",
  opens: "打开：",
  replaceTitle: (name) => `更换${name} API密钥`,
  ownReplacesAdmin:
    "你自己的密钥会替换管理员提供的副本，此后的使用费用由你承担。密钥只发送一次，且不会再次显示。",
  newReplaces: (key) =>
    `${key ? `新密钥会替换当前密钥（${key}）。` : "新密钥会替换已保存的密钥。"}密钥只发送一次，且不会再次显示。`,
  firstKey:
    "密钥只发送一次，且不会再次显示。为某项服务添加第一个密钥后，该服务的模型会成为新对话的默认模型；已打开的对话不会改变。",
  firstInteractiveKey:
    "密钥只发送一次，且不会再次显示。你可以在模型选择器中选择模型；默认模型不会自动更改。",
  cancel: "取消",
  saveKey: "保存密钥",
  removeQuestion: "移除API密钥？",
  removeEffect: (name, isDefault) =>
    `密钥只会从此服务器上Pi的凭据中移除，不会在${name}中撤销。使用此密钥的对话在添加新密钥之前无法继续。订阅登录会保留。${isDefault ? "新对话的默认模型使用此密钥，因此移除后请选择其他默认模型。" : ""}`,
  removeKey: "移除密钥",
  modelsLine: (n, names) => `${n}个模型：${names}。`,
});
