import { locale } from "../../../i18n";
import { speechSettingsText } from "../../speechSettings";

export default locale("zh-CN", speechSettingsText, {
  savedEu: "密钥已保存。Soniox已在欧盟区域接受该密钥。",
  savedUs: "密钥已保存。Soniox在美国区域接受了该密钥，而不是默认的欧盟区域。",
  fromConsole: "从Soniox控制台",
  rejected: (link) => (
    <>
      密钥未保存：Soniox在欧盟和美国区域都无法识别该密钥，因此它有误或已被撤销。请
      {link}获取新密钥。
    </>
  ),
  unavailable: "无法连接到Soniox，因此密钥未保存。请稍后重试。",
  limit: "已达到Soniox的使用限额，因此密钥未保存。请稍后重试。",
  apiKey: "Soniox API密钥",
  notKey: "这看起来不像Soniox密钥。",
  cancel: "取消",
  save: "保存",
  more: "权限和存储",
  permissions:
    "在Soniox控制台中，该密钥只需要Temporary API keys和Speech-to-text, real-time这两项权限。",
  reading: "正在读取Soniox密钥…",
  readFailed: "无法读取Soniox密钥。",
  reload: "重新加载",
  key: "Soniox密钥",
  none: "没有密钥。听写需要密钥。",
  admins: (suffix, region) => `管理员的密钥…${suffix}（${region}）。`,
  own: (suffix, region) => `你自己的密钥…${suffix}（${region}）。`,
  addOwn: "添加自己的密钥",
  replace: "更换密钥",
  remove: "移除",
  saveNote:
    "保存时会向Soniox验证密钥并识别其所属区域。已保存的密钥不会再次显示。",
  uncertain: "无法确认Soniox密钥的更改。请检查密钥的状态。",
  stored: (file) => <>密钥保存在{file}文件中，你的智能体可以使用它。</>,
  given: {
    seeded: "人已收到密钥",
    replaced: "人已收到替换旧密钥的新密钥",
    already_current: "人此前已有该密钥",
    kept: "人使用自己的密钥",
    not_reached: "人未能送达",
    unknown: "人的结果未确认",
  },
  siteReading: "正在读取听写密钥…",
  siteReadFailed: "无法读取听写密钥。",
  siteIntro: "没有自己密钥的人都会使用此密钥进行听写。使用费用由你承担。",
  siteKey: "共享的Soniox密钥",
  siteKeyState: (suffix, region, date) =>
    `…${suffix}（${region}），于${date}启用。`,
  siteNone: "没有共享密钥。",
  giving: "正在检查密钥，并将其提供给已加入的人…",
  missed: " 再次保存密钥时，未能送达的人会收到密钥。",
  siteCopy:
    "每个人的主目录中都会有一份密钥副本，其智能体可以使用它。只有在Soniox控制台中更换密钥，才能使副本失效。",
  siteJoined: "已加入的人会立即收到密钥，新用户会在首次登录时收到。",
  siteLimit: "所有人共用此密钥的同时听写数量上限。",
});
