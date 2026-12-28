import type { ReactNode } from "react";
import { locale } from "../../../i18n";
import { agentShowText } from "../../agentShow";

export default locale("zh-CN", agentShowText, {
  show: "显示",
  unavailable: "当前画面没有显示此项。",
  guide: "显示步骤",
  stop: "结束引导",
  showStep: "显示此步骤",
  sent: "消息和附件已发送。",
  stopped: "引导已结束。你可以从回复中继续。",
  attachUnavailable: "当前无法在此对话中添加附件。",
  picking: "从设备中选择文件，或取消以返回。",
  uploading: "正在等待文件添加完成。",
  uploadFailed: "无法添加文件。请查看附件提示了解原因。",
  sending: "正在等待确认消息已发送。",
  sendFailed: "消息未发送。",
  sendUncertain: "尚未确认消息是否发送。请先核实，再决定是否重发。",
  showStepHint: "此步骤当前不在视图中。",
  escape: "按 Esc 键可结束引导。",
  count: (step, total) => `第 ${step} 步，共 ${total} 步`,
  announcement: (count, name, instruction, exitHint) =>
    `${count}：${name}。${instruction}${exitHint}`,
  steps: {
    attach: {
      name: "添加附件",
      instruction:
        "打开文件选择器，从设备中选择文件。你也可以将文件拖到对话中。",
    },
    write: { name: "输入问题", instruction: "输入你想问的关于此文件的问题。" },
    send: {
      name: "发送消息",
      instruction: "点击箭头或按 Enter 键，将问题和文件发送给智能体。",
    },
  },
  share: {
    findOutput: "在对话中找到该成果，或从成果列表中打开它。",
    openOutput: (title) => `打开“${title}”的共享菜单。`,
    publicNote: "知道链接的任何人都可以查看此成果。",
    publicChoice: "如果选择公开共享，知道链接的任何人都可以查看此成果。",
    effect: (names, title) => `${names}将在你点击“共享”后看到“${title}”。`,
    saveEffect: (names, title) => `${names}将在你点击“保存”后看到“${title}”。`,
    laterVersions: "新版本也能看到。",
    done: (names, title) =>
      title
        ? `${names}现在可以查看“${title}”。`
        : `${names}现在可以查看此成果。`,
    already: (names, title) =>
      title ? `${names}已可查看“${title}”。` : `${names}已可查看此成果。`,
    waiting: "正在等待共享确认。",
    steps: {
      open: { name: "打开共享菜单", instruction: "打开成果的共享菜单。" },
      named: { name: "指定的人", instruction: "打开“指定的人”查看名单。" },
      choose: {
        name: "选择人员",
        instruction: "找到并选择你想让其查看此成果的人。",
      },
      save: { name: "确认共享", instruction: "共享前请核对姓名。" },
    },
    reasons: {
      owner: "只有成果的所有者可以共享它。",
      rule: "此服务器不允许与指定的人共享成果。",
      nobody: "此服务器上没有其他可以与你共享此成果的人。",
      person: "已无法与选中的人共享。请重新打开菜单并核对姓名。",
      conflict: "菜单打开时，共享设置发生了变化。请重新打开菜单并核对姓名。",
      output: "无法共享此成果或此版本。",
      service: "目前无法共享。",
      limit: "共享的成果或接收人数已达上限。",
      followed: "已有其他共享在跟随此成果的更新。请查看较早版本的共享设置。",
      unconfirmed: "共享未获确认。请先查明谁可以查看此成果，再重试。",
    },
  },
  targets: {
    "share-output": "与指定的人共享成果",
    "send-attachment": "发送问题和附件",
    "server-browser": "浏览器",
    "server-browser-button": "浏览器按钮",
    "attach-file": "附加文件",
    "model-picker": "模型选择器",
  },
  placed: (name: ReactNode, where: string): ReactNode => (
    <>
      <b>{name}</b>
      {where}
    </>
  ),
  where: {
    upperLeft: "在左上角。",
    upperCenter: "在上方中央。",
    upperRight: "在右上角。",
    middleLeft: "在左侧中央。",
    middleCenter: "在中央。",
    middleRight: "在右侧中央。",
    lowerLeft: "在左下角。",
    lowerCenter: "在下方中央。",
    lowerRight: "在右下角。",
    besideField: "在消息输入框旁边。",
    gone: "当前没有显示。",
  },
});
