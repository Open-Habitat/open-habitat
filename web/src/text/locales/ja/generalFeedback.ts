import { locale } from "../../../i18n";
import { generalFeedbackText } from "../../generalFeedback";

export default locale("ja", generalFeedbackText, {
  title: "Habitatへのフィードバック",
  lead: "特定の箇所ではなく、Habitat全体についてのフィードバックです。",
  partHow:
    "特定の箇所の説明が間違っている場合は、この画面を閉じ、その箇所にポインターを合わせてFキーを押してください。",
  label: "どのような内容ですか？",
  placeholder: "うまく動かないこと、足りないもの、気に入っていることなど",
  need: "先に内容を入力してください。",
  facts:
    "入力済みのGitHubイシューが新しいタブで開きます。このイシューは公開されます。含まれるのは、入力したテキスト、Open Habitatのバージョン、言語だけです。このサーバーには何も残りません。",
  done: "GitHubで開きました。GitHubでSubmitを押すと、フィードバックが送信されます。",
  finishFirst:
    "入力した内容が失われないように、先にフィードバックを送信するかキャンセルしてください。",
  close: "閉じる",
  back: "戻る",
});
