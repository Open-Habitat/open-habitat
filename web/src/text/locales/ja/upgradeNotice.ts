import { locale } from "../../../i18n";
import { upgradeNoticeText } from "../../upgradeNotice";

export default locale("ja", upgradeNoticeText, {
  countdown: {
    title: (at, minutes) =>
      minutes <= 1
        ? `Habitatは${at}にアップデートされます（あと1分未満）`
        : `Habitatは${at}にアップデートされます（あと約${minutes}分）`,
    detail:
      "そのときエージェントは少しの間停止し、アップデート後に続行します。下書きは残り、送信済みで順番を待っているメッセージはアップデート後に届きます。",
    short: (at) => `${at}にアップデート`,
  },
  starting: {
    title: "アップデートを開始します",
    detail:
      "Habitatは数分後に再起動します。ページは自動で再接続します。送信途中のメッセージを再送信しないでください。",
  },
  withdrawn: {
    title: "アップデートは中止されました",
    detail: "Habitatは現在のバージョンのまま動作します。",
  },
  unknown: {
    title: "アップデートの状態は不明です",
    detail:
      "現在、予告されたアップデートが実施されるかどうか、Habitatには分かりません。",
  },
  dismiss: "閉じる",
  habitat: "Habitat",
  told: (version, at) =>
    `${at}のバージョン${version}へのアップデートをエージェントに知らせました。エージェントはそのとき停止し、再び起動されます。`,
  toldIdle: (version, at) =>
    `${at}のバージョン${version}へのアップデートをエージェントに知らせました。次のバックグラウンド処理がそのとき停止するためです：`,
});
