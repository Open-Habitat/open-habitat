import { locale } from "../../../i18n";
import { agentInstructionsText } from "../../agentInstructions";

export default locale("zh-CN", agentInstructionsText, {
  heading: "智能体指令",
  intro: "智能体会在每次对话开始时读取这份备忘，因此你不必反复说明同样的事情。",
  file: "文件",
  pi: "Pi会读取此文件。",
  claudeImports: "Claude会通过~/.claude/CLAUDE.md读取它。",
  claudeOwn:
    "Claude不会读取此文件：~/.claude/CLAUDE.md中有单独的指令，且没有引用此文件。",
  claudeNone: "文件创建后，Claude就会读取它。",
  claudeUnknown:
    "无法读取~/.claude/CLAUDE.md，因此不确定Claude是否会读取此文件。",
  notYet: "尚不存在",
  modified: (d) => `修改于${d}`,
  ownNote: "智能体不会覆盖已有内容，而是将更改添加到末尾。",
  editWithAgent: "与智能体一起编辑",
  writeWithAgent: "与智能体一起编写",
  emptyTitle: "你还没有备忘。",
  emptyLead:
    "智能体会问你几个问题，然后写好备忘。你也可以在“编辑”标签页中自己编写。",
  editorLabel: "智能体指令",
  loading: "正在读取指令",
  readError: "暂时无法读取指令。",
  retry: "重试",
  unsupported:
    "无法在此处编辑~/.pi/agent/AGENTS.md：它是一个链接、有多个名称，或不是纯文本。请自行编辑，或让智能体处理。",
  tooLarge: "~/.pi/agent/AGENTS.md太大，无法在此处编辑（超过256 KiB）。",
  saveUncertain: "无法确认是否已保存。请重新加载页面并检查指令，然后再保存。",
  saveLogin: "登录会话已结束。请重新登录，然后保存。",
  saveRefused: "指令未保存。请稍后重试。",
  back: "返回指令",
  doneLater: "你可以稍后再做",
  doneLaterLead:
    "未保存任何内容。需要时，可在任意对话中让智能体为你编写备忘，或打开“设置 › 账号 › 智能体指令”。",
  enter: "前往Habitat",
  notes: {
    started: "即将打开对话",
    later: "稍后",
  },
});
