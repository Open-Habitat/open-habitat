import { settingsIndexLocale } from "../../settingsIndex";

export default settingsIndexLocale("zh-CN", {
  tili: {
    label: "账号",
    rows: {
      account: {
        label: "个人资料和退出登录",
        desc: "来自GitHub的姓名和头像。在此浏览器中退出登录。",
      },
      "git-identity": {
        label: "Git身份",
        desc: "提交的作者信息。保存在全局~/.gitconfig文件中。",
      },
      "sign-in": {
        label: "登录",
        desc: "重命名或移除通行密钥，或添加新的通行密钥。",
      },
      instructions: {
        label: "智能体指令",
        desc: "智能体在每次对话开始时读取的说明。Pi和Claude读取同一个文件。",
      },
    },
  },
  laitteet: {
    label: "设备",
    rows: {
      "device-link": {
        label: "在手机上登录",
        desc: "显示登录码，在另一台设备上打开Habitat，无需再次登录GitHub。",
      },
      sessions: {
        label: "已登录的设备",
        desc: "你已登录的浏览器和手机。可以让某台设备退出登录。",
      },
    },
  },
  avaimet: {
    label: "密钥",
    intro: "此账号的SSH和age公钥，管理员设置访问权限或机密信息时需要用到。",
    rows: {
      "account-keys": {
        label: "账号公钥",
        desc: "SSH和age密钥的公钥部分及指纹。如果缺少密钥，可以为此账号创建。",
      },
    },
  },
  vaaralliset: {
    label: "有风险的功能",
    intro: "默认关闭。每项功能都会让Habitat之外的内容影响你的智能体的行为。",
    rows: {
      "conversation-links": {
        label: "对话链接",
        desc: "打开链接会在你的工作区中新建对话，并在输入框中填入预先准备的消息。",
      },
    },
  },
  tekoaly: {
    label: "AI",
    intro: "你的智能体使用的模型，以及提供这些模型的订阅或密钥。",
    rows: {
      "default-model": {
        label: "默认模型",
        desc: "新对话使用的模型和推理强度。",
      },
      models: {
        label: "模型",
        desc: "你的模型列表及其默认推理强度。",
      },
      "agent-work": {
        label: "智能体的工作过程",
        desc: "对话中默认如何显示思考过程和工具。",
      },
      chatgpt: {
        label: "ChatGPT订阅",
        group: "订阅",
        desc: "使用ChatGPT订阅（Codex）登录，将其模型加入模型选择器。",
      },
      claude: {
        label: "Claude订阅",
        group: "订阅",
        desc: "使用Claude订阅登录，将其模型加入模型选择器。",
      },
      "google-ai": {
        label: "Google AI Ultra套餐",
        group: "订阅",
        desc: "如果已连接Google AI Ultra，可以检查其状态或重新登录。",
      },
      "api-keys": {
        label: "API密钥",
        group: "API密钥",
        desc: "你自己的模型提供商密钥。使用费用由密钥所有者承担。",
      },
    },
  },
  tilannekatsaus: {
    label: "进展摘要",
    intro:
      "回到对话时，用简短的摘要说明目前的进展。摘要保存在对话的历史记录中，但不会进入智能体的记忆。",
    rows: {
      "recap-automatic": {
        label: "自动生成进展摘要",
        desc: "自动生成进展摘要，或关闭此功能。",
      },
      "recap-delay": {
        label: "生成摘要前的静默时间",
        desc: "对话静默达到此时长后，摘要卡片会自动显示在对话上方。",
      },
      "recap-model": {
        label: "模型",
        desc: "用于生成进展摘要的模型。绝不使用Fable或Opus模型。",
      },
      "recap-level": {
        label: "摘要范围",
        group: "范围",
        desc: "进展摘要读取和写入多少内容。",
      },
      "recap-messages": {
        label: "读取的消息",
        group: "范围",
        desc: "你最近的消息和智能体的回复。",
      },
      "recap-history": {
        label: "历史记录读取上限",
        group: "范围",
        desc: "达到上限时，会省略最早的消息。",
      },
      "recap-message": {
        label: "单条消息读取上限",
        group: "范围",
        desc: "对于较长的消息，读取其开头部分。",
      },
      "recap-turns": {
        label: "首次生成的最早时机",
        group: "范围",
        desc: "当对话达到这个数量的问答时。",
      },
      "recap-words": {
        label: "摘要长度",
        group: "范围",
        desc: "用一句或几句话说明已完成的工作。",
      },
      "recap-next": {
        label: "“下一步”行",
        group: "范围",
        desc: "一个后续步骤或障碍。",
      },
      "recap-response": {
        label: "回复上限",
        group: "范围",
        desc: "模型的回复会在此处截断。",
      },
    },
  },
  sanelu: {
    label: "听写",
    rows: {
      "speech-key": {
        label: "Soniox密钥",
        desc: "你自己或管理员的密钥，听写功能用它将你的语音转写到消息输入框。",
      },
    },
  },
  kaytto: {
    label: "用量",
    rows: {
      "site-api-own-use": {
        label: "服务器服务",
        desc: "你自己对服务器服务的用量，以及适用于你的每日限额。",
      },
    },
  },
  koodipalvelut: {
    label: "代码托管服务",
    intro: "工作区从这些服务克隆，智能体也向这些服务推送。",
    rows: {
      github: {
        label: "GitHub",
        desc: "用于克隆工作区和供智能体推送的登录。",
      },
      gitea: { label: "Gitea", desc: "你的Gitea服务器的访问令牌。" },
      gitlab: { label: "GitLab", desc: "GitLab服务器的访问令牌。" },
      workspaces: {
        label: "已导入的工作区",
        group: "已导入的工作区",
        desc: "每个工作区使用哪个服务的凭据进行同步。",
      },
    },
  },
  tiedot: {
    label: "智能体可用数据",
    intro: "你的智能体可以使用的邮件、日历、通讯录和文件。",
    rows: {
      google: { label: "Google", desc: "Gmail、日历、通讯录和云端硬盘。" },
      atlassian: {
        label: "Atlassian",
        desc: "供你的智能体使用的Jira和Confluence。",
      },
      trello: {
        label: "Trello",
        desc: "供你的智能体使用的Trello看板和卡片。",
      },
      iprally: {
        label: "IPRally",
        desc: "让你的智能体使用你自己的IPRally账号检索专利。",
      },
      microsoft: {
        label: "Microsoft 365",
        desc: "Outlook、日历、通讯录、OneDrive和SharePoint。",
      },
      "protected-microsoft": {
        label: "受保护的Microsoft连接",
        desc: "决定智能体可以在你的Microsoft账号中做什么。",
      },
      apple: {
        label: "Apple（iCloud）",
        desc: "使用App专用密码访问iCloud邮件、日历和通讯录。",
      },
      dropbox: {
        label: "Dropbox",
        desc: "文件会同步到你的主目录。",
      },
      imap: {
        label: "邮件（IMAP）",
        desc: "使用用户名和密码连接的邮件服务器。",
      },
      caldav: {
        label: "日历（CalDAV）",
        desc: "其他服务的日历，例如Fastmail或Nextcloud。",
      },
      carddav: {
        label: "通讯录（CardDAV）",
        desc: "其他服务的通讯录，例如Fastmail或Nextcloud。",
      },
      slack: {
        label: "Slack",
        desc: "Slack频道和消息的只读访问权限。",
      },
      "web-search": {
        label: "网页搜索（Brave）",
        desc: "供自身不带网页搜索功能的模型使用的搜索密钥。",
      },
    },
  },
  omatkoneet: {
    label: "自己的电脑",
    intro: "智能体可以通过你自己的Tailscale网络，用SSH使用你自己的电脑。",
    rows: {
      "own-machines-tailscale": {
        label: "Tailscale",
        desc: "Habitat在你的Tailscale网络中的专用设备：连接或断开连接。",
      },
      "own-machines": {
        label: "电脑",
        desc: "智能体可以访问的电脑：添加、更新访问权限或移除。",
      },
    },
  },
  ulkoasu: {
    label: "外观",
    rows: {
      theme: {
        label: "主题",
        desc: "“跟随系统”会采用设备的设置。仅适用于此浏览器。",
      },
      language: {
        label: "语言",
        desc: "界面语言。适用于你的所有设备。",
      },
    },
  },
  aanet: {
    label: "声音",
    rows: {
      "attention-sound-on": {
        label: "声音",
        desc: "智能体完成工作或需要你注意时，播放短促的提示音。默认关闭；适用于你的所有设备。",
      },
      "attention-sound-default": {
        label: "提示音",
        desc: "共有十种提示音；点击即可播放并选用。",
      },
      "attention-sound-length": {
        label: "提示音长度",
        desc: "短或长，统一应用于所有提示音。",
      },
      "attention-sound-in-view": {
        label: "正在查看的对话",
        group: "何时播放",
        desc: "对话已在你眼前时保持静音，或仍然播放。",
      },
      "attention-sound-night": {
        label: "夜间静音",
        group: "何时播放",
        desc: "按照设备的本地时间，在你选择的时段内保持静音。",
      },
      "attention-sound-workspaces": {
        label: "工作区提示音",
        group: "工作区提示音",
        desc: "为每个工作区设置不同的提示音，一听就知道哪个已完成。",
      },
      "attention-sound-device": {
        label: "此设备上的声音",
        group: "在此设备上",
        desc: "仅将此浏览器静音。",
      },
      "attention-sound-volume": {
        label: "音量",
        group: "在此设备上",
        desc: "此浏览器的音量和测试音。",
      },
    },
  },
  editori: {
    label: "编辑器",
    rows: {
      editor: {
        label: "工作区编辑器",
        desc: "在手机上始终使用CodeMirror 6。",
      },
    },
  },
  tila: {
    label: "存储空间",
    rows: {
      usage: {
        label: "使用情况",
        desc: "你的主目录占用了多少空间，以及还剩多少空间。",
      },
      trash: {
        label: "回收站",
        group: "回收站",
        desc: "已删除但可以恢复的工作区。",
      },
    },
  },
  kokeelliset: {
    label: "实验功能",
    intro: "尚未完成、但已经可以试用的功能。所作选择适用于你的所有设备。",
    rows: {
      "quick-model-choice": {
        label: "快速选择模型",
        desc: "无需滚动长列表，快速选择模型及其推理强度。",
      },
      multiplayer: {
        label: "让其他人加入对话",
        desc: "邀请此服务器上的其他人加入你与智能体的对话。",
      },
      "subscription-usage": {
        label: "订阅用量",
        desc: "查看你的Claude订阅已使用多少。",
      },
      "conversation-handoff": {
        label: "对话交接",
        desc: "你的智能体可以在同一工作区的新对话中准备下一阶段的工作。",
      },
      "microsoft-protected": {
        label: "受保护的Microsoft连接",
        desc: "登录时不让智能体看到登录信息，并限制它能做什么。",
      },
      "microsoft-folder-pin": {
        label: "服务器上的Microsoft文件夹",
        desc: "将一个OneDrive或SharePoint文件夹保留在服务器上。",
      },
      "open-question-pages": {
        label: "待答问题页面",
        desc: "阅读智能体的说明，点击按钮或用自己的话回答。",
      },
      "reply-display-hint": {
        label: "告知智能体哪些回复结尾已显示",
        desc: "你的消息可以告诉智能体，最近有多少条回复的结尾曾在此标签页中显示。",
      },
      "line-review": {
        label: "审查更改",
        desc: "对已更改文件中的行添加评论。",
      },
      "internal-sharing": {
        label: "服务器内共享",
        desc: "与服务器上的指定人员共享产出内容。",
      },
      "following-shares": {
        label: "随新版本更新的共享",
        desc: "指定的人可从同一共享中看到智能体的新版本。",
      },
      "antigravity-conversations": {
        label: "Antigravity对话",
        desc: "在对话中试用Antigravity。",
      },
      "site-rules": {
        label: "规则设置页面",
        desc: "查看当前生效的规则及其来源。管理员可编辑规则。",
      },
      "site-text": {
        label: "站点规则",
        desc: "为管理员打开共用的站点规则编辑器。",
      },
      "site-api-keys": {
        label: "站点API密钥",
        desc: "向服务器管理员显示共用的API密钥设置。",
      },
      "taskfleet-owner-pi": {
        label: "私人Pi试用",
        desc: "在只有你能打开的单独对话中试用Pi。",
      },
      "worktree-cleanup-rule": {
        label: "工作树清理规则",
        desc: "查看工作树的检查日期，以及工作副本为何保留。",
      },
      "explain-in-ordinary-use": {
        label: "日常使用中的说明",
        desc: "部分的名称会扩展为说明，也可以把说明固定在原处。",
      },
      "agent-show": {
        label: "让智能体显示界面",
        desc: "请智能体显示浏览器或解释某个按钮。",
      },
      "new-shell": {
        label: "新外壳",
        desc: "窄位置栏，以及汇总等待事项、工作区和共用归档的工作区页面。",
      },
      "side-answer": {
        label: "旁路回答",
        desc: "在工作进行时从旁边问一个问题；回答显示在消息输入框上方。",
      },
    },
  },
  palvelin: {
    label: "服务器",
    rows: {
      "server-name": {
        label: "服务器名称",
        desc: "在侧栏中显示给所有人。",
      },
      "server-language": {
        label: "默认语言",
        desc: "供尚未自行选择语言的用户使用。",
      },
      "server-version": {
        label: "版本",
        desc: "服务器当前运行的版本。",
      },
      "server-release": {
        label: "服务器更新",
        desc: "检查是否有比当前运行版本更新的Open Habitat版本。",
      },
      "server-ai": {
        label: "此服务器上的AI",
        desc: "服务器所在地，以及入门设置中提供的模型。",
      },
      "server-site-api-keys": {
        label: "站点API密钥",
        desc: "设置共用的API密钥，以及可以使用它们的地址。",
      },
    },
  },
  palvelinintegraatiot: {
    label: "集成",
    rows: {
      "server-google": {
        label: "Google",
        desc: "用户能否在此服务器上使用该服务。",
      },
      "server-microsoft": {
        label: "Microsoft 365",
        desc: "用户能否在此服务器上使用该服务。",
      },
      "server-apple": {
        label: "Apple（iCloud）",
        desc: "用户能否在此服务器上使用该服务。",
      },
      "server-imap": {
        label: "邮件（IMAP）",
        desc: "用户能否在此服务器上使用该服务。",
      },
      "server-caldav": {
        label: "日历（CalDAV）",
        desc: "用户能否在此服务器上使用该服务。",
      },
      "server-carddav": {
        label: "通讯录（CardDAV）",
        desc: "用户能否在此服务器上使用该服务。",
      },
      "server-dropbox": {
        label: "Dropbox",
        desc: "用户能否在此服务器上使用该服务。",
      },
      "server-brave": {
        label: "Brave（网页搜索）",
        desc: "供自身不带网页搜索功能的模型使用的共用搜索密钥。",
      },
    },
  },
  aiavain: {
    label: "AI密钥",
    rows: {
      "site-key": {
        label: "站点AI密钥",
        desc: "供没有自己的订阅或密钥的用户使用。",
      },
      "site-key-copies": {
        label: "已加入的用户",
        desc: "在设置密钥之前加入，或收到旧密钥的用户。",
      },
    },
  },
  saneluavain: {
    label: "听写密钥",
    rows: {
      "site-speech-key": {
        label: "共用的Soniox密钥",
        desc: "所有没有自己密钥的用户都使用它进行听写。",
      },
    },
  },
  kayttoonotto: {
    label: "入门设置",
    rows: {
      "onboarding-route": {
        label: "入门设置步骤",
        desc: "新用户首次登录时需要完成的步骤。",
      },
      "onboarding-preview": {
        label: "用户看到的界面",
        desc: "以新用户的视角查看入门设置。",
      },
    },
  },
  kayttajat: {
    label: "用户和访问权限",
    rows: {
      "access-add": {
        label: "允许GitHub账号",
        desc: "谁可以登录此服务器。",
      },
      "access-people": {
        label: "用户",
        desc: "已加入、尚未登录和已移除的用户。",
      },
      "view-links-admin": {
        label: "已分享的链接",
        desc: "用户分享的视图链接；可移除被滥用的链接。",
      },
    },
  },
  keskustelut: {
    label: "对话",
    rows: {
      "live-limit-memory": {
        label: "内存",
        desc: "服务器的内存，以及按上限计算可能使用的内存量。",
      },
      "live-limit-default": {
        label: "每人上限",
        desc: "每个人可以同时运行多少个对话。",
      },
      "live-limit-people": {
        label: "用户",
        desc: "为某个用户单独设置上限。",
      },
    },
  },
  levy: {
    label: "磁盘空间",
    rows: {
      disk: { label: "磁盘", desc: "主目录所在的磁盘。" },
      "default-limit": {
        label: "默认存储限额",
        desc: "新用户的存储限额。不影响现有用户。",
      },
      "user-limits": {
        label: "用户存储限额",
        desc: "每个用户的存储用量和限额。",
      },
    },
  },
  saannot: {
    label: "规则",
    rows: {
      "rule-ai-routes": {
        label: "AI服务",
        desc: "Habitat中可以使用哪些订阅和API密钥。",
      },
      "rule-own-keys": {
        label: "个人API密钥",
        desc: "用户是否可以使用自己的按用量计费的密钥。",
      },
      "rule-microsoft": {
        label: "Microsoft 365 访问上限",
        desc: "Habitat 允许的最高 Microsoft 365 访问级别。",
      },
      "rule-google": {
        label: "Google访问限制",
        desc: "允许完全访问或只读访问Google，或停用Google连接。",
      },
      "rule-dropbox": {
        label: "Dropbox访问限制",
        desc: "只读可以查看整个Dropbox，但不能修改。仅应用文件夹可以修改该文件夹的内容，但不能访问其他文件夹。",
      },
      "rule-mail": {
        label: "邮件、日历和通讯录",
        desc: "Habitat中是否可以使用IMAP、CalDAV和CardDAV账号（包括iCloud）。",
      },
      "rule-server-browser": {
        label: "服务器浏览器",
        desc: "允许普通浏览器会话、使用不保存的会话，或关闭服务器浏览器。",
      },
      "rule-own-machines": {
        label: "自己的电脑",
        desc: "是否允许通过 Habitat 的 Tailscale 连接访问自己的电脑。",
      },
      "rule-read-page": {
        label: "网页阅读器",
        desc: "智能体能否使用独立的网页阅读工具。",
      },
      "rule-vscode": {
        label: "工作区VS Code",
        desc: "能否用服务器上的VS Code打开工作区。这不影响文本编辑器。",
      },
      "rule-editor": {
        label: "编辑器扩展",
        desc: "Habitat编辑器可以加载哪些扩展。",
      },
      "rule-schedules": {
        label: "计划运行",
        desc: "每位用户可以启用的计划数量。",
      },
      "rule-links": {
        label: "公开链接",
        desc: "视图和智能体所提供文件的公开链接最多可保持有效多久。",
      },
      "rule-shared": {
        label: "共享对话",
        desc: "是否可以邀请他人加入对话，以及是否可以授予对方完全访问权限。",
      },
      "rule-experiments": {
        label: "实验功能",
        desc: "用户可以为自己开启哪些实验功能。",
      },
      "rule-files": {
        label: "智能体提供的文件",
        desc: "智能体一次提供的文件总大小上限。",
      },
    },
  },
});
