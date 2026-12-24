import { locale } from "../../../i18n";
import { appMessagesText } from "../../appMessages";

export default locale("ja", appMessagesText, {
  failed: "失敗",
  exitCode: (n) => `終了コード${n}`,
  timeout: (s) => `${s}秒でタイムアウト`,
  aborted: "中断",
  clone: {
    interrupted: "中断",
    queued: "順番待ち",
    refused: "開始できず",
    percent: (n) => `${n}%`,
    cloning: "クローン中",
    failed: "失敗",
    done: "完了",
    stopped: "停止",
  },
  replacedMessage: (path) =>
    `${path}を保存し、このファイルへのあなたの変更を置き換えました。続ける前に、ファイルを読み直してください。`,
  storageFull:
    "ストレージがいっぱいです。管理者にストレージの上限の引き上げを依頼してください。",
  deletionUnconfirmed: "ワークスペースを削除できたか確認できませんでした。",
  files: "ファイル",
});
