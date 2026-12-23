import { locale } from "../../../i18n";
import { serverAccessText } from "../../serverAccess";

export default locale("zh-CN", serverAccessText, {
  githubId: (id) => `GitHub ID ${id}`,
  noLogin: "无法获取GitHub用户名",
  localPerson: "通行密钥用户",
  organisationPerson: "组织账号",
  uncertain: "状态不确定",
  pending: {
    remove: "正在移除 · 等待服务器",
    restore: "正在恢复 · 等待服务器",
    add: "正在添加 · 等待服务器",
    grant: "正在设为管理员 · 等待服务器",
    revoke: "正在移除管理员角色 · 等待服务器",
    forget: "正在确认 · 等待服务器",
    "remove-person": "正在移除用户 · 等待服务器",
    "cancel-removal": "正在撤销移除 · 等待服务器",
  },
  removing: "移除未完成",
  noAccess: "无访问权限",
  removed: "已移除访问权限",
  adminFromFirst: "首次登录后即为管理员",
  notSignedIn: "尚未登录",
  admin: "管理员",
  user: "用户",
  allowedOn: (day) => `允许于${day}`,
  lastSeen: (day) => `最近访问：${day}`,
  adminFromServer: "由服务器设置指定的管理员",
  namedOn: (day) => `已于${day}指定为管理员，首次登录后生效`,
  adminSince: (day) => `自${day}起担任管理员`,
  you: "你",
  removedOn: (day) => `移除于${day}`,
  left: {
    no_access: "无访问权限",
    check_failed: "未检查",
    unknown: "没有响应",
  },
  aiKey: {
    seeded: "已提供AI密钥",
    already_present: "自己的AI密钥",
    failed: "未能提供AI密钥",
    unknown: "AI密钥：没有响应",
  },
  defaults: (done, total, preselected) =>
    `${done}/${total}个默认代码仓库${preselected ? "可供选择" : ""}`,
  missingRepos: (n) => `缺少${n}个默认代码仓库`,
  dName: "姓名",
  dGithub: "GitHub",
  dUnix: "Unix账号",
  dRole: "角色",
  dAccess: "访问权限",
  dLastSeen: "最近访问",
  dOnboarding: "入门设置",
  dAiKey: "AI密钥",
  dHome: "主目录",
  refresh: "刷新",
  fromServer: "来自服务器设置",
  restore: "恢复访问权限",
  restoreNamed: (who) => `恢复${who}的访问权限`,
  removeNamed: (who) => `移除${who}…`,
  removeEllipsis: "移除…",
  removeAccess: "移除访问权限",
  removeAllowed: "从允许名单中移除",
  actionsNamed: (who) => `对${who}的操作`,
  selfNote: "你自己的账号。无法在此更改你自己的访问权限或角色。",
  operatorNote: "访问权限来自服务器设置，无法在此移除。",
  revokeNamed: (who) => `移除${who}的管理员角色`,
  revoke: "移除管理员角色",
  grantNamed: (who) => `将${who}设为管理员`,
  grant: "设为管理员",
  shapeHint: "只能使用字母、数字和不连续的连字符，最多39个字符。",
  githubUnreachable: "无法检查该GitHub账号。",
  batch: {
    checking: "正在检查…",
    invalid: "不是有效的GitHub用户名。",
    problem: "",
    found: "将允许访问",
    restore: "将恢复访问权限",
    duplicate: "",
    sending: "正在添加…",
    added: "已添加",
    restored: "已恢复",
    refused: "",
    uncertain: "状态不确定：请刷新列表。",
  },
  previousPending: "上一项更改仍在进行。",
  alreadyUserUnix: (username) => `已是用户（Unix：${username}）。`,
  alreadyUser: "已是用户。",
  alreadyAllowed: "已在允许名单中。",
  closedOnServer: "其访问权限已在服务器上关闭。",
  maxBatch: (n) => `每次最多${n}个名称。`,
  sameAccount: (login) => `与@${login}是同一账号。`,
  allowTitle: "允许GitHub账号或团队",
  placeholder: "GitHub用户名或组织/团队",
  allowN: (n) => `允许${n}个`,
  allow: "允许",
  check: "检查",
  separators:
    "多个名称可用逗号、空格或换行分隔。团队的格式为“组织/团队”：其成员只要仍属于该团队，就可以登录。",
  addTeam: "添加团队",
  teamFound: (name) =>
    `团队${name}：已加入该团队的成员无需逐一获得允许即可登录。每次登录时都会向GitHub检查成员身份。成员离开团队后，下次登录会被拒绝；已打开的登录会话会继续有效。`,
  teamAlready: "该团队已是访问权限的来源。",
  teamMixed: "请单独添加团队，不要与其他名称一起添加。",
  teamShape:
    "团队的格式为“组织/团队”。团队名称请按其GitHub地址中的写法填写：使用小写字母，空格改为连字符。",
  teamUncertain: "团队更改的状态不确定。请刷新列表。",
  teamLine: (name, members, day) => (
    <>
      团队{name} · {members}名成员 · {day ? `添加于${day}` : "服务器设置"}
    </>
  ),
  teamWaiting:
    "该团队还没有成员登录。首次有成员登录时，团队会与其GitHub标识符绑定。",
  teamUnavailable: (day) =>
    `GitHub未回应成员身份查询（${day}）。请检查组织是否已批准Open Habitat的OAuth应用（组织设置 › Third-party access）。`,
  detach: "解除关联…",
  detachNamed: (name) => `解除与团队${name}的关联`,
  detachQuestion: (name) => `解除与${name}的关联？`,
  detachEnds:
    "通过该团队获得的访问权限，会在各成员下次登录时终止。已打开的登录会话会继续有效；如需立即结束，请对相应用户选择“移除… › 仅访问权限”。",
  detachKeeps: "单独获得允许的用户会保留访问权限。Unix账号和文件会保留。",
  detachConfirm: "解除关联",
  detaching: "正在解除关联 · 等待服务器",
  chipServer: "服务器设置",
  chipIndividual: "单独允许",
  chipIndividualRemoved: "单独允许 – 已移除",
  chipLeft: (name) => `${name} – 已离开`,
  chipUnconfirmed: (name) => `${name} – 未确认`,
  leftMark: "访问权限已终止",
  unconfirmedMark: "成员身份未确认",
  leftOn: (day) => `离开于${day}`,
  unconfirmedFact: "最近一次登录时GitHub没有响应；登录被拒绝。",
  leaverTitle: (who, teams) => `${who}已离开团队${teams}`,
  leaverDetail: (day) =>
    `其登录已被拒绝（${day}）。已打开的登录会话会继续有效，直到会话结束或你移除访问权限。Unix账号和文件仍保留在服务器上。`,
  allowAsPerson: "单独允许",
  dismiss: "知道了",
  checkingGithub: "正在向GitHub检查…",
  sameUnix: "将恢复使用同一Unix账号。",
  removeAccessQuestion: (who) => `移除${who}的访问权限？`,
  removeQuestion: (who) => `移除${who}？`,
  removeAllowedQuestion: (who) => `将${who}从允许名单中移除？`,
  removeWhat: "移除内容",
  onlyAccess: "仅访问权限",
  onlyAccessDetail: (username) =>
    username
      ? `此人无法再登录，已打开的登录会话会结束。Unix账号${username}会被锁定，文件会保留，访问权限可以恢复。`
      : "此人无法再登录，已打开的登录会话会结束。Unix账号和文件会保留，访问权限可以恢复。",
  wholePerson: "完全移除此人",
  wholePersonDetail: (size) =>
    size
      ? `访问权限、已连接的服务和共享链接会立即终止，主目录（${size}）将被永久删除。`
      : "访问权限、已连接的服务和共享链接会立即终止，主目录将被永久删除。",
  notYetSignedIn:
    "此人将无法登录。此人尚未登录过，因此此服务器上没有其账号或文件。",
  cannotSignIn: "此人无法再登录。",
  sessionsEnd: "已打开的登录会话和从浏览器启动的对话都会结束。",
  unixStays: (username) => (
    <>
      Unix账号{username}
      仍可使用（SSH、计划任务和此人自己的服务会继续运行），文件会保留。
    </>
  ),
  unixLocked: (username) => (
    <>
      Unix账号{username}
      会被锁定：SSH登录会被拒绝，此人自己的服务、计划任务和后台工作会终止。文件会保留；恢复访问权限后，账号会解锁。
    </>
  ),
  keepAccount: "保持Unix账号可用",
  keepAccountHint:
    "浏览器访问仍会终止，但SSH和后台工作会继续。仅当此人仍需使用该账号时才选择此项。",
  cancel: "取消",
  grantQuestion: (who) => `将${who}设为管理员？`,
  grantEffect: "可以管理服务器的设置、访问权限和其他管理员。",
  grantWaiting: (id) =>
    `该角色会在GitHub账号${id}首次登录时生效。角色属于该账号，而不是用户名：如果用户名更改，角色不会随用户名转移。`,
  addDisabled: "服务器设置中已关闭通过浏览器添加用户的功能。",
  open: "访问不受限制：任何GitHub用户都可以登录。",
  people: "用户",
  show: "显示",
  all: "全部",
  joined: (n) => `已加入${n}`,
  allowed: (n) => `未登录${n}`,
  withdrawn: (n) => `已移除${n}`,
  aiGiven: (day) => `AI密钥提供于${day}`,
  earlierKey: "（旧密钥）",
  unixRemains: (username) => <>Unix账号{username}会保留在服务器上。</>,
  nobody: "没有用户。",
  sessionEnded: "登录会话已结束。请重新登录。",
  listFailed: "无法加载用户列表。",
  reload: "重新加载",
  loading: "正在加载用户…",
  refreshFailed: "未能刷新列表。",
  listIncomplete: "列表中缺少部分用户。",
  refusals: {
    reauthentication_required: "由于登录未得到确认，未进行更改。",
    github_user_not_found: "找不到该GitHub用户。",
    github_not_user: "该账号不是个人GitHub账号。",
    runtime_admission_disabled: "通过浏览器添加用户的功能已关闭。",
    runtime_admission_full: "允许名单已满。",
    admission_open: "访问对所有人开放。",
    operator_owned: "此项来自服务器设置。",
    not_admitted: "此人没有访问权限，因此无法设为管理员。",
    binding_drift: "服务器无法确认该用户账号。请在命令行中检查。",
    admin_required: "只有管理员可以更改访问权限。",
    github_org_not_found: "找不到该GitHub组织。",
    github_lookup_unavailable: "无法连接到GitHub。",
    invalid_team:
      "团队的格式为“组织/团队”，使用小写字母，与其GitHub地址中的写法一致。",
    removal_pending: "已安排移除此人。请先撤销移除。",
    removal_started: "移除过程已开始删除数据，无法再撤销。",
    self_removal: "你不能移除自己。",
    login_mismatch: "输入的用户名不是此人的GitHub用户名。",
  },
  scheduledMark: (day) => `将于${day}移除`,
  runningMark: "正在移除…",
  scheduledNote: "访问权限已关闭，服务已断开连接。主目录目前仍保留。",
  cancelRemoval: "撤销移除",
  cancelRemovalNamed: (who) => `撤销移除${who}`,
  retryHourly: "服务器每小时重试一次。",
  removalReasons: {
    close_failed: "未能停止此人的所有进程，或未能关闭其账号。",
    admitted:
      "服务器设置再次允许了此人访问。在服务器运维人员从设置中移除此人之前，移除会一直等待。",
    home_unsafe: "无法安全地删除主目录；需要服务器运维人员检查。",
    files_remain: "无法确认空间已释放：仍有文件属于此人的Unix ID。",
    step_failed: "移除过程中的某个步骤失败。",
  },
  servicesFact: (revoked, local, failed) =>
    `服务：${revoked}个已在服务方撤销，${local}个仅从Habitat中删除${failed ? `，${failed}个失败` : ""}`,
  servicesNotReached: "无法断开服务的连接；其凭据会随主目录一起删除。",
  personQuestion: (who) => `移除用户${who}？`,
  accessNow: "访问权限会立即终止，此人会在所有位置退出登录。",
  accessGone: "访问权限此前已移除。此人会在所有位置退出登录。",
  servicesNow:
    "已连接的服务会立即断开连接。如果你撤销移除，此人需要重新连接这些服务。",
  linksNow: "此人共享的链接会立即失效。",
  homeOn: (day, size) =>
    size
      ? `主目录（${size}）将于${day}永久删除。此后无法恢复任何内容。`
      : `主目录将于${day}永久删除。此后无法恢复任何内容。`,
  homeNow: (size) =>
    size
      ? `主目录（${size}）会立即永久删除。无法恢复任何内容。`
      : "主目录会立即永久删除。无法恢复任何内容。",
  tellThem:
    "Habitat不会通知此人。如果此人需要自己的数据，请撤销移除并恢复访问权限，以便其自行取回。",
  when: "时间",
  whenGrace: (day) => `14天后，即${day} – 在此之前可以撤销`,
  whenNow: "立即 – 现在就需要空间",
  typeLogin: (login) => `输入${login}以确认`,
  confirmOn: (day) => `于${day}移除`,
  confirmNow: "立即移除",
  refused: "服务器未进行任何更改。",
});
