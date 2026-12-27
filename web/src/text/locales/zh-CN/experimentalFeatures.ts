import { locale } from "../../../i18n";
import { experimentalFeaturesText } from "../../experimentalFeatures";

export default locale("zh-CN", experimentalFeaturesText, {
  features: {
    "line-review": {
      name: "审阅更改",
      desc: "对已更改文件中的各行添加评论，并在一条消息中将所有评论发送给智能体。",
      where: "在你自己的对话的“更改”卡片中，需有行号信息。",
      shows: "更改和评论显示在对话旁边。在手机上，审阅视图会占满整个屏幕。",
      needs: "智能体等待你的消息时，可以发送评论。",
      caption: "审阅",
    },
    "worktree-cleanup-rule": {
      name: "工作树清理规则",
      desc: "查看工作树的检查日期，以及工作副本被保留的原因。",
      where: "设置 › 存储空间，以及工作区页面。检查结果显示在首页。",
      shows: "检查日期、“保留”例外，以及工作树被保留的原因。",
      needs: "需在“存储空间”中单独启用规则。此实验功能不会自动移除任何工作树。",
      caption: "清理规则",
    },
    "taskfleet-owner-pi": {
      name: "私人Pi试用",
      desc: "在只有你能打开的单独对话中试用Pi。",
      where: "试用可用时，在你自己的工作区页面上。",
      shows: "消息和一次性权限请求。无法邀请其他人。",
      needs: "服务器必须支持此试用。你的普通Pi对话不受影响。",
      caption: "私人Pi试用",
    },
    "site-api-keys": {
      name: "服务器API密钥",
      desc: "让服务器上的智能体访问共享API，而不向它们显示密钥。",
      where: "设置 › 服务器管理 › 通用，以及设置 › 用量。",
      shows:
        "管理员可以看到密钥、允许访问的主机、每日限额和用量报告。每个人都能看到自己的用量和每日限额；达到限额时，对话中会显示提示。",
      needs:
        "管理密钥和限额需要管理员权限。关闭此实验功能会隐藏这些页面，但已保存的密钥和限额仍然有效。",
      caption: "服务器API密钥",
    },
    "site-rules": {
      name: "规则设置页面",
      desc: "查看Habitat向所有人开放的功能，并逐项修改规则。",
      where: "设置 › 服务器管理 › 规则。",
      shows: "当前生效的值及其来源。配置文件中指定的值无法在浏览器中更改。",
      needs:
        "需要管理员权限。关闭此实验功能会隐藏页面，但已保存的限制仍然有效。",
      caption: "规则",
    },
    "site-text": {
      name: "服务器规则",
      desc: "撰写一份统一的文本，供服务器上的所有人阅读，并纳入智能体的指令。",
      where: "设置 › 入门设置，位于“智能体指令”步骤之前。",
      shows: "新用户需确认已阅读该文本。已发布的文本也会显示在“账号”页面。",
      needs:
        "需要管理员权限。关闭此实验功能会隐藏编辑器，但不会移除已发布的文本。",
      caption: "服务器规则",
    },
    "antigravity-conversations": {
      name: "Antigravity对话",
      desc: "在你工作区的对话中试用Google的Antigravity智能体。Pi仍是默认选项。",
      where: "在为新对话选择模型的位置。",
      shows: "回复、工具和权限请求。无法邀请其他人加入对话。",
      needs:
        "仅限在你自己的安装实例上使用你自己的账号。请安装Antigravity命令行工具并在其中登录，而不是在Habitat中登录。关闭此实验功能会停止Antigravity对话。",
      caption: "Antigravity",
    },
    "subscription-usage": {
      name: "订阅用量",
      desc: "开始工作前，查看你的Claude订阅已使用多少。",
      where: "账号菜单和设置 › 用量。",
      shows: "用量限额、重置时间，以及按当前速度额度是否够用的估算。",
      needs: "需要你自己的Claude订阅，并已登录Claude。",
      caption: "用量",
    },
    "microsoft-protected": {
      name: "受保护的Microsoft连接",
      desc: "登录Microsoft时不让智能体看到登录信息，并由你决定它可以做什么。",
      where: "设置 › 智能体可用数据 › 受保护的Microsoft连接。",
      shows:
        "在此版本中，智能体可以查找和下载SharePoint文件、读取邮件以及撰写草稿，但无法发送邮件。你可以分别允许每一项，一开始全部阻止。",
      needs:
        "管理员必须已批准你的组织。你现有的Microsoft连接不会改变。关闭此实验功能会隐藏连接，但不会断开连接。",
      caption: "智能体可以做什么",
    },
    "microsoft-folder-pin": {
      name: "服务器上的Microsoft文件夹",
      desc: "每个Microsoft连接可在服务器上保留一个OneDrive或SharePoint文件夹。",
      where: "设置 › 智能体可用数据 › Microsoft账号卡片。",
      shows:
        "选择文件夹、查看所需空间并跟踪复制进度。你可以停止同步，并保留服务器上的副本。",
      needs:
        "需要Microsoft工作账号的文件访问权限，且服务器有足够空间。隐藏此实验功能不会停止正在同步的文件夹。",
      caption: "服务器上的文件夹",
    },
    "workspace-header-c2a": {
      name: "工作区页眉：图块和按钮",
      desc: "工作区的图标、名称和提示音组成统一的页眉。小型操作按钮位于图块旁边。",
      where: "在工作区页面顶部。在手机上，按钮位于图块下方。",
      shows:
        "“新建对话”带有可见的文字标签。“新建工作树”在桌面端保留文字标签；在手机上，可通过?模式查看其图标的说明。按钮的提示会说明各项操作。",
      needs: "不需要其他实验功能。关闭后会恢复当前的页眉，不会更改工作区设置。",
      caption: "图块和操作",
    },
    "new-shell": {
      name: "新外壳",
      desc: "侧边栏旁的窄位置栏，以及汇总等待事项、工作区和共用归档的工作区页面。",
      where: "侧边栏旁的位置栏和工作区页面。",
      shows:
        "位置栏中有工作区、产出、计划、浏览器、资源和搜索。工作区页面按日、周和月显示等待中的对话、工作区和所有工作区的归档。",
      needs: "不需要其他实验功能。开启后立即显示新外壳；关闭后没有任何变化。",
      caption: "位置和工作区",
    },
    "side-answer": {
      name: "旁路回答",
      desc: "在工作进行时从旁边问一个问题。回答显示在消息输入框上方，不会打断智能体。",
      where:
        "智能体工作时消息输入框上方的“在旁边提问”按钮，以及输入框中的 /aside 命令。",
      shows:
        "在输入框上方的卡片中显示问题、等待和回答。可以把回答放入输入框或关闭卡片；关闭的回答在发送下一条消息前可以重新打开。",
      needs:
        "使用该对话的模型和思考级别，并与原来的工作一起使用你自己的额度。只读取文件、不做修改；原智能体看不到问题和回答。",
      caption: "旁路回答",
    },
    "agent-show": {
      name: "让智能体显示界面",
      desc: "请智能体显示浏览器或解释某个按钮。",
      where: "在你自己的对话中。",
      shows: "回复中会保留“显示”按钮。如果你正在看这段对话，也可以直接显示。",
      needs: "无需开启其他实验功能。智能体不会代你按按钮。",
      caption: "显示",
    },
  },
  picture: {
    waiting: "3项等待你回应",
    waitingWhy: "图片压缩、…",
    goThrough: "打开下一项",
    composer: "给智能体写消息…",
    iconRows: "图标原型的设计方向",
    railIcons: "侧边导航图标",
    pilot: "将pilot.16部署到测试服务器",
    now: "刚刚",
    browser: "浏览器",
    browserWaits: "Netvisor正在等你操作",
  },
  reload: "读取已保存的选择",
  intro:
    "这些是你现在就可以试用的未完成功能，今后仍可能更改或移除。你的选择保存在账号中，并应用于你的所有设备。",
  readError: "无法读取你的选择。请重新读取已保存的选择。",
  off: "关闭",
  on: "开启",
  writeError: "无法保存你的选择。请先读取已保存的选择，再重试。",
  where: "位置",
  shows: "显示内容",
  needs: "使用条件",
  pausedByRule:
    "管理员已在此服务器上排除此实验功能，因此它已暂停。你的选择会保留，重新允许后即会再次生效。",
  coming: "此版本暂不可用。",
});
