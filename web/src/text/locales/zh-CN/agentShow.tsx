import type { ReactNode } from "react";
import { locale } from "../../../i18n";
import { agentShowText } from "../../agentShow";

export default locale("zh-CN", agentShowText, {
  show: "显示",
  unavailable: "当前画面没有显示此项。",
  targets: {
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
