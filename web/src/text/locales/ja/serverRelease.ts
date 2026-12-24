import { locale } from "../../../i18n";
import { serverReleaseText } from "../../serverRelease";

export default locale("ja", serverReleaseText, {
  title: "サーバーの新しいリリース",
  update: "サーバーのアップデート",
  release: "リリース",
  prerelease: "プレリリース",
  details: "リリースの詳細を見る",
  newer: (tag) => `Open Habitat ${tag}が公開されました。`,
  bellBody:
    "変更点と、アップデートの前にサーバーの運用担当者が確認することを見られます。",
  checked: (date) => `${date}に確認`,
  loading: "リリースを確認しています…",
  current: "動作中のバージョンより新しいリリースは見つかりませんでした。",
  unknown:
    "動作中のバージョンを、公開されているリリースと比較できませんでした。",
  unavailable:
    "リリースを確認できませんでした。しばらくしてからもう一度お試しください。",
  expired: "リリースの情報が古くなっています。もう一度確認してください。",
  retry: "もう一度確認",
  later: "明日知らせる",
  dismiss: "このリリースを非表示",
  restore: "お知らせを再表示",
  hidden: "このリリースのお知らせは、このブラウザでは非表示です。",
  snoozed: (date) => `${date}に、このブラウザでもう一度お知らせします。`,
  saveError: "お知らせの設定をこのブラウザに保存できませんでした。",
  running: "サーバーで動作中",
  runningVersion: (version) => `動作中：${version}`,
  predecessor:
    "アップデートの経路：対応しているアップデート元のバージョンは確認していません。",
  preflight:
    "このお知らせは、サーバー機の事前チェックもメンテナンスの承認もしません。",
  prepare: "アップデートを準備",
  adviceTitle: "アップデートの準備",
  advice:
    "対応しているアップデート元のバージョンを、リリースの手順で確認してください。停止時間を決める前に、別のメンテナンス用接続で計画を確認するよう、サーバーの運用担当者に依頼してください。途中のリリースを経由する必要があるかもしれません。",
  advisoryOnly:
    "この画面からは、サーバー機のチェックもアップデートのインストールも実行しません。",
  askNotice: "ほかの人には何を伝えればよいですか？",
  answerNotice:
    "メッセージの例：「メンテナンスを予定しています。日時は別途お知らせします。進行中の作業は中断される可能性があるため、停止の前に作業を保存してください。」",
  askUnreachable: "Habitatが開かないときは？",
  answerUnreachable:
    "すでに始まっているアップデートの状態を、別のメンテナンス用接続で確認するよう、サーバーの運用担当者に依頼してください。ブラウザが応答しないというだけの理由で、2回目のアップデートを始めないでください。",
  releaseNotes: "このリリースの変更点（GitHub）",
  instructions: "このリリースへのアップデート手順（GitHub）",
  back: "リリースの詳細に戻る",
  close: "閉じる",
});
