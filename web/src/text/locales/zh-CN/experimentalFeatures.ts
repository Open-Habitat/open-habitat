import { locale } from "../../../i18n";
import { experimentalFeaturesText } from "../../experimentalFeatures";

export default locale("zh-CN", experimentalFeaturesText, {
  features: {
    "server-resources": {
      name: "服务器状态",
      desc: "在作业停止之前，及时发现服务器的内存、处理器、磁盘空间和负载。",
      where: "左侧的「服务器」入口和消息输入框旁的提示。",
      shows: "机器的读数和带原因的警告。缺失的读数显示为缺失，而不是零。",
      needs:
        "需要你自行开启此实验功能，且服务器必须允许使用。关闭后会停止采样。",
      caption: "服务器状态",
    },
    "server-work": {
      name: "我的工作明细",
      desc: "查看自己的对话、工作进程和其他进程，以及一份其他占用的估算。",
      where: "在「服务器状态」和此实验开启时，位于服务器页面的图表下方。",
      shows:
        "按对话和工作进程列出自己的工作：程序、进程号、运行时间、内存、处理器和磁盘活动，以及一个「其他占用」合计。界面随后提供。",
      needs:
        "需要你自行开启此实验功能，且服务器必须允许使用。停止功能随后提供；此视图只读取。",
      caption: "我的工作",
    },
    "taskfleet-owner-pi": {
      name: "私人Pi试用",
      desc: "在只有你能打开的单独对话中试用Pi。",
      where: "试用可用时，在你自己的工作区页面上。",
      shows: "消息和一次性权限请求。无法邀请其他人。",
      needs: "服务器必须支持此试用。你的普通Pi对话不受影响。",
      caption: "私人Pi试用",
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
    "schedule-continuation": {
      name: "在同一对话中继续运行计划",
      desc: "让计划回到同一个对话中继续运行。",
      where: "计划页面的「对话」设置。",
      shows: "按对话分组的运行，以及可更正的早期消息笔记。",
      needs: "每个计划需要单独选择。已分享或归档的对话不会接收新的运行。",
      caption: "在同一对话中继续",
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
