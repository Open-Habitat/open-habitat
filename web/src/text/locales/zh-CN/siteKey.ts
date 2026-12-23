import { locale } from "../../../i18n";
import { siteKeyText } from "../../siteKey";

export default locale("zh-CN", siteKeyText, {
  and: "和",
  github: (id) => `GitHub ${id}`,
  ruleConflict: {
    site_key:
      "本站规则排除了此处所存密钥所属的服务。该密钥不会提供给任何人，已提供的副本也已暂停使用。请更换或移除密钥，或者更改规则。",
    offer:
      "本站规则排除了入门设置所推荐的服务。新用户将看到所有允许的服务。请更改推荐的服务或规则。",
    rules_unavailable:
      "无法读取本站规则，因此AI服务已暂停，密钥也不会提供给任何人。",
  },
  apiKey: (name, replacing) => `${replacing ? "新的" : ""}${name} API密钥`,
  replace: "更换密钥…",
  remove: "移除密钥…",
  provider: "密钥所属的服务",
  replaceKey: "更换密钥",
  useKey: "启用密钥",
  cancel: "取消",
  notKey: (name, prefix) => `这看起来不像是${name}密钥（${prefix}）。`,
  sentOnce: "密钥只会发送一次，之后不再显示。",
  removeQuestion: "要移除站点的密钥吗？",
  removeEffect: "新用户将重新自行选择AI账号。",
  copiesStay: (name) =>
    `已发放的副本会保留。只有在${name.trim() || "该服务"}中作废密钥，才能阻止继续使用这些副本。`,
  holders: (n, people, name) =>
    `站点已将密钥发放给${n}人：${people}。副本会保留在他们那里。只有在${name.trim() || "该服务"}中作废密钥，才能阻止继续使用这些副本。下一个密钥会替换这些副本。`,
  noHolders: "密钥尚未发放给任何已加入的用户。",
  removeKey: "移除密钥",
  terms:
    "如果新用户没有自己的凭据，其凭据中会加入一份密钥副本，并且不会看到AI设置步骤。使用费用计入密钥所属的账号。对于已加入的用户，请在下方发放密钥。更换密钥时，站点发放的副本会替换为新密钥。已发放的副本无法撤回。",
  check: {
    absent: {
      label: (name) => `没有${name}凭据`,
      effect: "将获得密钥",
    },
    earlier: {
      label: () => "站点的旧密钥",
      effect: "副本将被替换",
    },
    current: { label: () => "已有此密钥", effect: "无更改" },
    own: {
      label: (name) => `自己的${name}凭据`,
      effect: "永远不会被替换",
    },
    unknown: { label: () => "无响应", effect: "未检查" },
  },
  outcome: {
    seeded: "密钥已写入",
    replaced: "副本已替换",
    already_current: "原本就有此密钥",
    kept: "自己的凭据，未更改",
    not_reached: "无法连接，未写入",
    unknown: "无响应，无法确认结果",
  },
  joined: "已加入的用户",
  person: "用户",
  copy: "密钥",
  joinedDesc:
    "在设置密钥之前加入，或收到过旧密钥的用户。此列表显示站点已发放的内容。只有在发放密钥时，才会检查他们的Pi目前拥有什么凭据。",
  giveAll: "向已加入的用户发放密钥…",
  given: (day) => `发放于${day}`,
  earlierKey: (suffix) => `（旧密钥…${suffix}）`,
  notGiven: "未发放",
  waiting: (n) => `有${n}名获准的用户尚未登录；他们将在首次登录时获得密钥。`,
  removedNotListed: "不包括已移除的用户。",
  setFirst: "请先设置密钥。",
  giveOne: (who) => `向${who}发放站点的AI密钥`,
  giveMany: "向已加入的用户发放站点的AI密钥",
  checking: "正在通过用户自己的服务检查其Pi拥有什么凭据…",
  done: "完成。",
  checked: "刚刚已通过用户自己的服务进行检查。写入时会再次检查。",
  writing: "正在写入…",
  checkingShort: "正在检查…",
  writesOwn: (one, name) =>
    `你将写入${one ? "另一位用户" : "其他用户"}自己的凭据。密钥会进入${one ? "该用户" : "这些用户"}的Pi，供其智能体使用，费用由${name}向站点的账号收取。`,
  copyTheirs: (one, name) =>
    `副本归${one ? "该用户" : "这些用户"}所有。用户及其智能体可以读取密钥。无法从这里撤回副本；只有在${name}中作废密钥，才能阻止继续使用。`,
  neverReplaced:
    "用户自己的密钥或订阅永远不会被替换。站点之前发放的副本会替换为新密钥。",
  theySee: (one) =>
    `${one ? "该用户" : "这些用户"}可以在“设置 › AI”中看到密钥由管理员提供，并且可以换成自己的密钥。`,
  close: "关闭",
  writeOne: (who) => `将密钥写入${who}的凭据`,
  writeMany: (n) => `为${n}人写入密钥`,
  rotated: "密钥已更换。",
  replacedFor: (n, people) => `已为${n}人替换站点的旧密钥副本：${people}。`,
  missed: (people) =>
    `无法连接：${people}。这次没有为他们写入任何内容；请在他们的服务恢复响应后发放新密钥。`,
  unconfirmed: (people) =>
    `无法确认结果：${people}。副本可能已被替换；请再次发放密钥进行检查。`,
  taken: "密钥已启用。",
  newGet: "新用户会获得一份副本。",
  joinedDontGet: (n) =>
    `${n}名已加入的用户不会自动获得密钥；请在下方向他们发放。`,
  readFailed: "无法读取AI密钥。",
  reload: "重新加载",
  loading: "正在加载AI密钥…",
  giveNew: "向他们发放新密钥…",
  removed: "密钥已移除。新用户将自行选择AI账号。已发放的副本仍保留。",
  uncertain: "无法确认更改结果。",
  oldCopies: (n, people) => `有${n}人持有站点旧密钥的副本：${people}。`,
  joinedFailed: "无法读取已加入的用户。",
});
