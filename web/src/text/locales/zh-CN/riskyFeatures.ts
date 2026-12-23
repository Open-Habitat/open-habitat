import { locale } from "../../../i18n";
import { riskyFeaturesText } from "../../riskyFeatures";

export default locale("zh-CN", riskyFeaturesText, {
  intro:
    "这些功能默认关闭。每项功能都会让Habitat之外的内容影响智能体的行为，因此请只允许你会用到的功能。关闭功能始终是安全的，并会立即生效。",
  allowed: "已允许",
  notAllowed: "未允许",
  allow: "允许…",
  disable: "关闭",
  allowsLabel: "允许的内容：",
  since: (date, time) =>
    `你已于${date} ${time}允许此功能。适用于你的账号在所有设备上的使用。`,
  whenOn: "开启期间：",
  scope: "此设置适用于你的账号在所有设备上的使用。你可以随时在此关闭。",
  cancel: "取消",
  readError: "无法读取设置。",
  writeError: "无法保存更改。",
  reload: "重新读取",
  features: {
    "conversation-links": {
      name: "对话链接",
      desc: "链接会在你的工作区中打开一个新对话，并在输入框中填入预先准备的消息。",
      allows:
        "任何能让你点击链接的人，都可以编写你交给智能体的消息。该消息可以要求执行智能体有权执行的任何操作。",
      warning:
        "他人的链接可以在新对话中预先填入消息。该消息可以要求智能体执行其有权执行的任何操作。",
      sendNote:
        "除非你按下“发送”，否则不会发送任何内容。只有登录你自己的Habitat后，链接才有效。",
      ask: "允许对话链接？",
      confirm: "允许对话链接",
    },
  },
});
