import { locale } from "../../../i18n";
import { defaultModelUpdateText } from "../../defaultModelUpdate";

export default locale("ja", defaultModelUpdateText, {
  offer: (model) =>
    `${model}が使えるようになりました。切り替えない限り、既定のモデルは変わりません。`,
  moved: (from, to) =>
    `Habitatが設定した既定のモデルを${from}から${to}に更新しました。思考レベルは変わりません。`,
  accept: "既定のモデルを切り替える",
  undo: "以前のモデルに戻す",
  dismiss: "通知を閉じる",
  retry: "選択を確認できませんでした。もう一度お試しください。",
});
