import { locale } from "../../../i18n";
import { accountKeysText } from "../../accountKeys";

export default locale("zh-CN", accountKeysText, {
  sshTitle: "SSH密钥",
  sshGive:
    "需要访问组织的服务器时，请将这一行交给管理员。这一行是密钥的公钥部分，可以分享。",
  sshCreate: "创建SSH密钥",
  sshMakes: (file, tool) => (
    <>
      使用{tool}生成文件{file}（ed25519）。
    </>
  ),
  ageTitle: "age密钥（SOPS）",
  ageGive:
    "管理员需要将此账号添加为机密信息的接收方时，请将这一行交给管理员。之后，你的智能体就能打开你有权访问的机密信息。",
  ageCreate: "创建age密钥",
  ageMakes: (file, tool) => (
    <>
      使用{tool}生成文件{file}。SOPS无需额外设置即可找到它。
    </>
  ),
  forAdmin: "交给管理员",
  sshCheck: (command, fingerprint) => (
    <>
      管理员收到这一行后，运行{command}会显示指纹{fingerprint}
      。它必须与此处显示的一致。
    </>
  ),
  sshChannel: "请通过与发送密钥不同的渠道把指纹念给管理员，例如打电话。",
  ageCheck: (file) => (
    <>
      age密钥没有单独的指纹。管理员需要将自己添加到{file}
      中的那一行与下面这一行对照，每四个字符一组：
    </>
  ),
  fingerprint: "指纹",
  algorithm: "类型",
  comment: "注释",
  privatePart: (file) => (
    <>
      私钥部分保存在此账号的文件{file}
      中。它不会被显示或下载，也不会离开此账号。
    </>
  ),
  intro: (strong) => (
    <>
      这是此账号的公钥。组织的管理员在授予你的智能体访问服务器或机密信息的权限时需要用到它们。
      {strong("请从本页面复制密钥，不要从智能体的回复中复制：")}
      本页面直接从此账号的文件中读取密钥。
    </>
  ),
  key: "密钥",
  fingerprintChanged: "指纹 · 已更改",
  accountKeys: "账号公钥",
  toggle: (title, file, expanded) =>
    `${title} ${file}：${expanded ? "收起" : "显示完整密钥"}`,
  unseenBadge: "新密钥，你还没有看过",
  createdBadge: "刚刚创建",
  copied: "已复制",
  copy: "复制",
  sendSsh: "请将它发送给管理员，并另行告知指纹。",
  sendAge: "请将它发送给管理员，并一起核对这一行。",
  copyFailed: "复制失败。请展开这一行，然后手动选择密钥。",
  unseen: (when) =>
    `此密钥出现在账号中的时间为${when}，且不是在本页面创建的。如果是你让智能体创建的，则没有问题。如果不是，请不要把它交给任何人，并询问智能体需要用它做什么。`,
  recognize: "我认得此密钥",
  none: "此账号还没有公钥。",
  missing: (title) => `缺少${title}`,
  privateStays: "私钥部分留在此账号中，不会显示。现有密钥永远不会被替换。",
  noTool: (tool) => (
    <>此服务器上没有程序{tool}，因此无法在这里创建密钥。请告知服务器管理员。</>
  ),
  creating: "正在创建…",
  openHint: "展开一行即可查看完整密钥，以及管理员如何核对它。",
  exists: "此账号已有该密钥，因此没有替换。已重新读取密钥。",
  toolUnavailable: "此服务器上没有可生成该密钥的程序。",
  creationRunning: "正在创建另一个密钥。请稍候。",
  uncertain: "无法确认密钥是否创建成功。已重新读取密钥。",
  readFailed: "无法读取密钥。请重试。",
  retry: "重试",
  reading: "正在读取密钥…",
  rereadFailed: "无法重新读取密钥。当前显示的是上次读取的结果。",
  today: (time) => `今天${time}`,
});
