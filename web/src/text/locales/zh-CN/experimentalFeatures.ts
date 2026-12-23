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
      where: "设置 › 服务器。",
      shows: "密钥及其允许访问的主机。保存前请先测试连接。",
      needs:
        "需要管理员权限。关闭此实验功能会隐藏设置，但已保存的密钥仍然有效。",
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
    "reply-display-hint": {
      name: "告知智能体哪些回复的结尾已显示",
      desc: "你发送消息时，智能体可以得知最近有多少条回复的结尾在此标签页中显示了至少一秒。",
      where: "在你的私人Pi对话中，当智能体等待你的消息时。共享对话中不适用。",
      shows:
        "此提示有助于智能体先说明你可能还不知道的结果。显示过并不代表你已阅读或批准任何内容。",
      needs:
        "提示会随你的消息一起发送给模型提供商。通过Claude订阅连接时不使用此提示。仅阅读不会发送提示，也不会启动智能体。",
      caption: "随下一条消息发送的提示",
    },
    "internal-sharing": {
      name: "服务器内共享",
      desc: "与此服务器上指定的人共享视图或文件，无需创建公开链接。",
      where: "在产出的共享菜单中。接收者可从产出 › 与你共享中打开。",
      shows: "接收者只能看到你共享的版本。你可以在同一菜单中撤回访问权限。",
      needs:
        "管理员必须允许内部共享。接收者无需开启此实验功能。关闭此功能不会撤回已有的共享。",
      caption: "指定的人",
    },
    "microsoft-folder-pin": {
      name: "服务器上的Microsoft文件夹",
      desc: "每个Microsoft连接可在服务器上保留一个OneDrive或SharePoint文件夹。",
      where: "设置 › 供智能体使用的数据 › Microsoft账号卡片。",
      shows:
        "选择文件夹、查看所需空间并跟踪复制进度。你可以停止同步，并保留服务器上的副本。",
      needs:
        "需要Microsoft工作账号的文件访问权限，且服务器有足够空间。隐藏此实验功能不会停止正在同步的文件夹。",
      caption: "服务器上的文件夹",
    },
    multiplayer: {
      name: "对话中的其他人",
      desc: "与此服务器的其他用户一起和智能体对话。智能体在所有者的工作区中工作，但回复使用服务器的模型和额度。",
      where: "在对话的人员栏中选择“邀请”；受邀者可在“与你共享”中找到。",
      shows:
        "参与者的消息会以其姓名显示。智能体回复这些消息时不使用工具，除非你让它继续，或授予参与者完全访问权限。",
      needs: "受邀者必须已登录过此服务器。",
      caption: "其他人参与",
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
    "conversation-handoff": {
      name: "对话接续",
      desc: "智能体可以在同一工作区的新对话中准备下一阶段的工作。由你决定是否打开。",
      where: "智能体的提议显示在消息输入框上方。",
      shows: "切换前可以先阅读开场消息。先前的对话及其资料仍可查看。",
      needs: "你的个人对话中的智能体会在启动时收到相关指令。",
      caption: "在新对话中继续",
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
  coming: "即将推出。此版本尚未显示该功能；功能就绪后，你的选择即会生效。",
});
