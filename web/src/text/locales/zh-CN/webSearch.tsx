import { locale } from "../../../i18n";
import { webSearchText } from "../../webSearch";

const and = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join("、")}和${names[names.length - 1]}`;

export default locale("zh-CN", webSearchText, {
  search: "网页搜索",
  offered: "已提供",
  notOffered: "未提供",
  notInUse: "未使用",
  inUse: "正在使用",
  notAnswering: "没有响应",
  setKey: "设置密钥…",
  addKeyDots: "添加密钥…",
  keyMenu: "密钥",
  keyMenuOf: (service) => `搜索密钥：${service}`,
  changeKeyDots: "更换密钥…",
  removeKey: "移除密钥",
  siteRow: (suffix, date) => `共享密钥…${suffix} · ${date}`,
  siteRowNone: "网页搜索。没有共享密钥。",
  serviceOther: (service) => `当前正在使用${service}。在此处设置密钥会替换它。`,
  replacesSite: (other) =>
    `保存后会替换共享的${other}密钥，因为搜索每次只能使用一项服务。${other}密钥的副本也会被替换，与更换密钥时相同。`,
  replacesOwn: (other) =>
    `保存后会替换你自己的${other}密钥，因为搜索每次只能使用一项服务。`,
  siteDialog: (service) => `共享的${service}密钥`,
  personDialog: (service) => `${service}密钥`,
  siteKeyState: (service, suffix, date) =>
    `${service}…${suffix}，于${date}启用。`,
  siteIntro: "没有自己搜索密钥的人都会使用此密钥搜索网页。使用费用由你承担。",
  siteSaveNote:
    "保存时会用一次搜索来测试密钥，然后将其提供给已加入的人。已保存的密钥不会再次显示。",
  giving: "正在测试密钥，并将其提供给已加入的人…",
  siteRemoved: "已移除共享密钥。",
  siteNative:
    "自带网页搜索的模型（例如通过ChatGPT或Claude订阅使用的模型）会自行搜索，不使用此密钥。",
  siteCopy: "每个人的智能体都可以使用此密钥进行搜索。",
  siteJoined: "已加入的人会立即收到密钥，新用户会在首次登录时收到。",
  siteLimit:
    "所有人共用此密钥的每月额度。超出额度的搜索费用由你承担；如果未设置付费，搜索会停止。",
  siteReadFailed: "无法读取共享的搜索密钥。",
  given: {
    seeded: "人已收到密钥",
    replaced: "人已收到替换旧密钥的新密钥",
    already_current: "人此前已有该密钥",
    kept: "人使用自己的密钥",
    not_reached: "人未能送达",
    unknown: "人的结果未确认",
  },
  missed: " 再次保存密钥时，未能送达的人会收到密钥。",
  notGiven:
    "密钥已保存，但未能提供给已加入的人。再次保存密钥时，他们会收到密钥。",
  admins: (suffix) => `管理员的密钥…${suffix}`,
  own: (suffix) => `你自己的密钥…${suffix}`,
  addOwn: "添加自己的密钥",
  replace: "更换密钥",
  remove: "移除",
  refused: (service, day) =>
    `${service}在最近一次搜索时（${day}）拒绝了该密钥，因此智能体无法用它搜索。密钥可能已被撤销，或者额度已用尽。`,
  users: (needers, natives) =>
    (needers.length
      ? `${and(needers)}模型使用此密钥进行搜索。`
      : "你的模型目前都不需要此密钥。") +
    (natives.length ? `${and(natives)}会自行搜索。` : ""),
  usersUnknown: "没有自带网页搜索的模型使用此密钥进行搜索。",
  tileNeed: (names) => `没有密钥时，${and(names)}模型无法搜索网页。`,
  tileCovered: (names) => `${and(names)}会自行搜索，因此目前不需要密钥。`,
  tileReplaces: (other) => `将替换你的${other}密钥。`,
  tilePlain: "为没有自带搜索的模型提供网页搜索。",
  usedFor:
    "此密钥仅用于没有自带网页搜索的模型。ChatGPT或Claude订阅会自行搜索。",
  goesTo: "智能体的搜索词会发送给所选的搜索服务。",
  stored: "你的智能体可以使用此密钥进行搜索。密钥不会再次显示。",
  readFailed: "无法读取搜索密钥。",
  reload: "重新加载",
  apiKey: (service) => `${service} API密钥`,
  getKey: (service) => `从${service}获取密钥`,
  notKey: "这看起来不像搜索密钥。",
  saveNote: "保存时会用一次搜索来测试密钥。已保存的密钥不会再次显示。",
  checking: (service) => `正在通过${service}测试密钥…`,
  rejected: (service) =>
    `密钥未保存：${service}在测试搜索中未接受该密钥，因此它输入有误或已被撤销。`,
  unavailable: (service) =>
    `无法连接到${service}，因此密钥未保存。请稍后重试。`,
  limit: (service) =>
    `已达到${service}的使用限额，因此密钥未保存。请稍后重试。`,
  uncertain: "搜索密钥的更改未得到确认。请检查密钥的状态。",
  cancel: "取消",
  save: "保存",
  more: "使用和存储",
});
