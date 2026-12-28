import type { ReactNode } from "react";
import { locale } from "../../../i18n";
import { agentShowText } from "../../agentShow";

export default locale("ja", agentShowText, {
  show: "表示",
  unavailable: "今の画面にはこの項目が表示されていません。",
  targets: {
    "server-browser": "ブラウザ",
    "server-browser-button": "ブラウザボタン",
    "attach-file": "ファイルを添付",
    "model-picker": "モデルの選択",
  },
  placed: (name: ReactNode, where: string): ReactNode => (
    <>
      <b>{name}</b>
      {where}
    </>
  ),
  where: {
    upperLeft: "は左上にあります。",
    upperCenter: "は上中央にあります。",
    upperRight: "は右上にあります。",
    middleLeft: "は左中央にあります。",
    middleCenter: "は中央にあります。",
    middleRight: "は右中央にあります。",
    lowerLeft: "は左下にあります。",
    lowerCenter: "は下中央にあります。",
    lowerRight: "は右下にあります。",
    besideField: "はメッセージ欄の横にあります。",
    gone: "は今は表示されていません。",
  },
});
