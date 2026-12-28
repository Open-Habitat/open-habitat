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
  targets: {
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
