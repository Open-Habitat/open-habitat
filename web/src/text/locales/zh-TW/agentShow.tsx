import type { ReactNode } from "react";
import { locale } from "../../../i18n";
import { agentShowText } from "../../agentShow";

export default locale("zh-TW", agentShowText, {
  show: "顯示",
  unavailable: "目前的畫面沒有顯示這個項目。",
  targets: {
    "server-browser": "瀏覽器",
    "server-browser-button": "瀏覽器按鈕",
    "attach-file": "附加檔案",
    "model-picker": "模型選擇器",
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
    middleLeft: "在左側中央。",
    middleCenter: "在中央。",
    middleRight: "在右側中央。",
    lowerLeft: "在左下角。",
    lowerCenter: "在下方中央。",
    lowerRight: "在右下角。",
    besideField: "在訊息輸入框旁邊。",
    gone: "目前沒有顯示。",
  },
});
