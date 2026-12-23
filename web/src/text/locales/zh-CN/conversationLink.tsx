import { formatNumber, locale } from "../../../i18n";
import { conversationLinkText } from "../../conversationLink";

export default locale("zh-CN", conversationLinkText, {
  mark: "来自链接的消息。尚未发送任何内容。",
  markGroup: "来自链接的消息",
  remove: "移除链接中的消息",
  cardHead: "来自链接的消息。输入框中有你未写完的消息，因此未将其替换。",
  append: "添加到你的消息之后",
  replace: "替换",
  dismiss: "舍弃",
  offTitle: "链接中的消息未填入输入框",
  offBody: (workspace) => (
    <>
      未允许使用对话链接，因此该链接只在工作区{workspace}
      中打开了新对话。如果你在设置中允许，关闭设置后，消息就会填入输入框。
    </>
  ),
  openSetting: "打开该设置",
  hiddenTitle: "工作区已隐藏",
  hiddenBody: (workspace) => (
    <>
      该链接指向已隐藏的工作区{workspace}
      。你仍可开始对话；除非你恢复显示，否则工作区会保持隐藏。
    </>
  ),
  restore: "重新显示工作区",
  droppedTitle: "已略去链接中的消息",
  droppedLong: (length, limit) =>
    `消息有${formatNumber(length)}个字符，而链接中的消息最多为${formatNumber(limit)}个字符。由于不完整的指令可能与完整指令含义不同，因此不显示其中任何部分。`,
  droppedCut:
    "链接在传递过程中被截断，因此消息不完整。由于不完整的指令可能与完整指令含义不同，因此不显示其中任何部分。",
  missingTitle: "找不到工作区",
  missingBody: (workspace, kept) => (
    <>
      该链接会在工作区{workspace}中打开新对话，但你没有这个名称的工作区。
      {kept ? "链接中的消息保留在下方。" : null}
    </>
  ),
  copy: "复制消息",
  copied: "已复制消息",
  notCopied: "无法复制消息",
  otherWithMessage: "在其他工作区中用此消息开始对话",
  other: "在其他工作区中新建对话",
  noOther: "你没有其他工作区。",
  opening: "正在打开链接…",
  signInTitle: "登录后将继续前往链接目标",
  signInBody: (workspace) => (
    <>
      在工作区{workspace}
      中新建对话。登录期间，链接中的消息会保留在此浏览器中，不会经过登录服务。
    </>
  ),
});
