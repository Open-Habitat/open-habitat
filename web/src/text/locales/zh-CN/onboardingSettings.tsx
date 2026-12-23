import { locale } from "../../../i18n";
import { onboardingSettingsText } from "../../onboardingSettings";

export default locale("zh-CN", onboardingSettingsText, {
  modes: {
    preselected: "预先选择",
    auto: "自动获取",
    skip: "跳过此步骤",
  },
  listLabel: {
    preselected: "预先选择的代码仓库",
    auto: "自动获取的代码仓库",
    skip: "在后台导入的代码仓库",
  },
  listHint: {
    preselected: "在用户的代码仓库选择器中已预先选中。",
    auto: "用户登录GitHub后立即获取。用户还可以选择更多。",
    skip: "可选。在后台导入，不显示代码仓库步骤。",
  },
  repos: (n) => `${n}个默认代码仓库`,
  effectPreselected: (w) =>
    `代码仓库选择器打开时，已选中${w}。用户可以取消选择，并选择其他代码仓库。`,
  effectPreselectedNone: "代码仓库选择器打开时，没有预先选中的项目。",
  effectAuto: (w) =>
    `用户登录GitHub后立即获取${w}。用户可以在代码仓库选择器中选择更多。`,
  effectAutoNone:
    "不会自动获取任何内容。请至少添加一个代码仓库，否则选择器打开时没有可获取的内容。",
  effectSkip: (w) =>
    `不显示代码仓库步骤。系统会在后台导入${w}，并在流程的“代码仓库”行中说明。`,
  effectSkipNone:
    "不显示代码仓库步骤，也不获取任何内容。以后可以从工作区视图中获取代码仓库。",
  hintPreselected: (n) => `预先选择${n}个`,
  personChooses: "由用户选择",
  hintAuto: (n) => `自动获取${n}个`,
  nothingToFetch: "没有可获取的内容",
  hintSkip: (n) => `跳过 · 导入${n}个`,
  skipped: "跳过",
  how: {
    chatgpt: "在OpenAI的页面上使用短代码登录。使用量计入订阅。",
    claude: "在Claude的页面上登录，再将代码带回此处。使用量计入订阅。",
    openai_key: "用户粘贴自己的密钥。OpenAI会对使用量收费。",
    anthropic_key: "用户粘贴自己的密钥。Anthropic会对使用量收费。",
    deepseek_key: "用户粘贴自己的密钥。DeepSeek会对使用量收费。",
  },
  aiSiteKey: (key) => `跳过 · 站点的${key ? key : ""}密钥`,
  aiDefault: (name) => `默认：${name}`,
  hiddenUnoffered: "已隐藏 · 未提供",
  required: "必需",
  optional: "可跳过",
  repositories: "代码仓库",
  ai: "AI账号",
  addIntegration: "添加集成",
  route: "新用户的流程",
  routeSteps: "入门设置步骤，顺序固定",
  signIn: "登录",
  newStep: "AI账号之前的新步骤",
  personSees: "用户会看到：",
  repoMode: "代码仓库的初始方式",
  defaultRepos: "默认代码仓库：",
  private: "私有",
  removeRepo: (name) => `从默认代码仓库中移除${name}`,
  remove: "移除",
  noDefaults: "没有默认代码仓库。",
  maxDefaults: (n) => `默认代码仓库最多${n}个。`,
  addRepo: "添加默认代码仓库…",
  accessRule:
    "仅当用户自己的GitHub账号有权访问某个代码仓库时，才会获取它。否则会将其略去，且不向用户显示其名称。",
  notOffered: "未提供",
  unknown: "状态未知",
  requiredOf: (name) => `${name}：是否必需`,
  removeIntegration: (name) => `从入门设置中移除${name}`,
  hiddenNotOffered:
    "此服务器未提供该集成，因此对新用户隐藏此步骤。提供该集成后，此步骤会重新显示。",
  hiddenUnknown:
    "无法读取集成的状态。只有当该集成可供使用时，新用户才会看到此步骤。",
  nothingShown: "无内容。不显示此步骤。",
  requiredEffect: (name) =>
    `${name}是单独的一步，不能跳过。此步骤不会妨碍使用工作区。`,
  optionalEffect: (name) => `建议将${name}作为单独的一步；用户可以跳过。`,
  addIntro:
    "每个添加的集成都是AI账号之前的单独一步。集成在流程中的顺序与“集成”页面上的相同。只能添加可供使用的集成。",
  noneReady: "尚未添加的集成中，没有可供使用的。",
  add: "添加",
  way: "方式",
  aiWay: "AI账号的接入方式",
  wayDefault: "默认",
  waySiteKey: "站点密钥",
  defaultFor: "新用户的默认选项",
  keySet: (name, suffix) => (
    <>
      已设置{name}密钥{suffix}。
    </>
  ),
  keyNotSet: "尚未设置密钥。",
  changeKey: "更换或移除AI密钥",
  setKey: "设置AI密钥",
  noAiStep: (name) => `没有AI步骤：智能体使用站点的${name}密钥。`,
  untilStored: "在保存密钥之前，用户看到的步骤与先前相同。",
  allOptions: "所有AI选项并列显示，由用户选择。",
  onlyOption: (name) =>
    `仅显示${name}。其他选项可通过“› 使用其他AI服务”链接打开。`,
  addLater:
    "用户以后可以在“设置 › AI”中添加其他账号。如果用户已有可用的凭据，会跳过AI步骤。",
  stepSettings: (step) => `${step}：设置`,
  yourSettings: "你的设置",
  githubStep:
    "每个人都从登录自己的GitHub账号开始。登录用于识别用户身份，并让用户自己的工具可以访问其代码仓库。此步骤无法更改。",
  integrationGone: "该集成已不在入门设置中。",
  saving: "正在保存…",
  saved: "已保存",
  savesAtOnce: "更改会立即保存。",
  notSaved: "未保存",
  refused: (text) => `更改未保存。${text}`,
  conflict:
    "在你打开入门设置之后，其他地方对其进行了更改。你最近的更改未保存。请加载当前版本，然后重新更改。",
  uncertain:
    "无法确认是否已保存。更改可能已经保存。请先加载当前版本，再继续操作。",
  reloadCurrent: "加载当前版本",
  lede: "新用户首次登录时经历的流程。步骤顺序固定。更改会立即保存，并应用于下一次新的入门设置；已加入的用户不受影响。",
  ledeWithSiteText:
    "步骤顺序固定。其他设置会立即保存，并应用于下一位用户的入门设置。站点规则需要单独保存，已加入的用户也能看到。",
  showPreview: "显示用户的视图",
  inPanel: "设置位于预览的侧边面板中。",
  previewNote: "更改会立即显示在预览中，并使预览重新开始。更改也会立即保存。",
  signedIn: "已登录",
  siteFetches: (n) => `站点会获取${n}个代码仓库`,
  chooseRepos: "选择要获取的GitHub代码仓库",
  chooseReposLead:
    "选择你想在这里使用的代码仓库。它们会在后台获取并成为工作区。",
  alreadyFetches: (n) =>
    `站点已经会为你获取${n}个代码仓库。在这里只需选择其他要添加的代码仓库。`,
  preselectedFor: (n) => `站点已预先选择${n}个代码仓库。你可以取消选择。`,
  siteFetchesShort: "由站点获取",
  previewOnlyDefaults:
    "预览仅显示站点的默认代码仓库。用户还会看到自己的代码仓库，但看不到自己无权访问的默认代码仓库。",
  continue: "继续",
  connectOwn: (name) =>
    `如果你的智能体需要使用${name}中的数据，请连接你自己的${name}账号。`,
  later: (place) => `你也可以稍后在“设置 › ${place}”中进行此操作。`,
  connect: "连接…",
  continuePreview: "继续（预览）",
  continueWithout: "不使用账号，继续",
  signInAi: "登录AI服务",
  saveKey: "保存密钥",
  signInEllipsis: "登录…",
  ready: "准备就绪",
  workspacesNext: "接下来会打开用户的工作区。",
  previewTitle: "预览：新用户的视图",
  preview: "预览",
  previewLead: "新用户看到的入门设置如下。预览中的操作不会保存。",
  device: "预览设备",
  desktop: "电脑",
  phone: "手机",
  restart: "重新开始",
  closePreview: "关闭预览",
  yourSettingsPanel: "你的设置",
  addDefault: "添加默认代码仓库",
  finderLead:
    "你看到的是自己的GitHub代码仓库。新用户的访问权限会通过其自己的账号检查。再次选择已选中的代码仓库即可将其移除。",
  githubFault: "GitHub连接不可用，因此无法检查名称。",
  githubSilent: "GitHub没有响应，因此无法检查名称。",
  typeName:
    "你仍可按“所有者/代码仓库”的格式输入名称来添加默认代码仓库；访问权限会通过每位新用户自己的账号检查。",
  loadFailed: "无法加载入门设置的配置。",
  reload: "重新加载",
  loading: "正在加载入门设置的配置…",
  refusals: {
    version_conflict:
      "在你打开入门设置之后，其他地方对其进行了更改。请加载当前版本，然后重新更改。",
    invalid_repository_name: "有默认代码仓库不符合“所有者/代码仓库”的格式。",
    invalid_instructions: "给智能体的指令过长，或包含非纯文本字符。",
    duplicate_default: "列表中有重复的默认代码仓库。",
    duplicate_destination:
      "有两个默认代码仓库名称相同，但所有者不同。只能为用户获取其中一个。",
    unknown_provider: "集成列表对服务器无效。",
    duplicate_provider: "集成列表对服务器无效。",
    site_key_unavailable: "尚未保存站点密钥。",
    site_key_stored: "站点密钥正在使用。请先移除密钥，再更改方式。",
    invalid_key: "该密钥对所选服务无效。",
    anthropic_workspace_key_required:
      "此Anthropic密钥未限定于单个工作区。请在Claude Console中选择一个工作区，并使用限定于该工作区的密钥。",
    onboarding_rules_conflict:
      "本站规则排除了此服务。请选择允许的服务，或更改规则。",
    site_rules_unavailable: "无法读取本站规则，因此AI服务已暂停。",
    onboarding_world_conflict:
      "此服务不在服务器设定的模型范围内。请检查“服务器”设置，并选择该范围内的服务。",
    admin_required: "你的管理员权限已被移除。",
    csrf_denied: "登录会话已失效。请重新加载页面。",
    origin_denied: "登录会话已失效。请重新加载页面。",
  },
  tooManyDefaults: (n) => `默认代码仓库最多${n}个。`,
  refusedDefault: "服务器未接受该更改。",
  chosen: "✓ 已选择",
  defaultReposCount: (n, max) => `${n} / ${max}个默认代码仓库`,
  done: "完成",
  instructions: "智能体指令",
  noteHintNone: "仅Habitat的问题",
  noteHintOwn: "自定义指令",
  noteHintHidden: (n) => ` · 已隐藏${n}个`,
  noteLead:
    "在最后一步，用户会与自己的智能体开始对话，智能体会为用户写一份备忘，并在之后始终首先读取它。你可以在这里告诉智能体要询问和说明什么。智能体会用自己的话提问，一次只问一件事。",
  habitatHead: "Habitat的问题",
  habitatLead: "Habitat默认会询问这些问题。智能体不会询问已隐藏的问题。",
  questionNames: {
    language: "智能体使用哪种语言回答",
    style: "用户希望得到什么样的回答",
    ask: "哪些事智能体必须先询问才能做",
    own: "智能体应了解用户的哪些情况，由用户用自己的话说明",
  },
  hideQuestion: "隐藏",
  showQuestion: "显示",
  hideNamed: (q) => `隐藏：${q}`,
  showNamed: (q) => `显示：${q}`,
  hiddenTag: "已隐藏",
  siteHead: "备忘对话的指令",
  siteLead:
    "像向新同事介绍情况一样书写：智能体应了解什么、为什么需要了解，以及应主动说明什么。请使用纯文本，并只用一种语言。",
  siteLabel: "指令",
  sitePlaceholder:
    "例如：询问用户在哪个团队。我们的规定是所有更改都要经过审查；请说明这一点，并写入备忘。",
  siteCount: (n, max) => `${n} / ${max}个字符`,
  compiled: "智能体收到的内容",
  compiledLead:
    "这是用户在对话开始时看到并发送给智能体的完整文本。Habitat始终会添加基本规则：一次只问一件事，任何问题都可以跳过，并且只有在用户同意后才写入备忘。",
  noteEffect: "更改适用于从现在起开始的对话。已写好的备忘不受影响。",
});
