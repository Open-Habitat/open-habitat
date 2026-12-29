import { locale } from "../../../i18n";
import { serverProcessesText } from "../../serverProcesses";

export default locale("ja", serverProcessesText, {
  title: "サーバー上のプログラム",
  disclosure:
    "管理者はプログラム名、メモリ・プロセッサ・ディスクの使用状況、実行中の作業数を確認できます。タイトル、コマンド、ファイル、メッセージは見られません。",
  off: "他の利用者の作業はここでは読み取られません。サーバーの運用担当者は site.json で server_census: true を設定し、変更を適用すると有効にできます。",
  unavailable:
    "現在、他の利用者のプログラムを読み取れません。自分の作業は下に表示されます。サーバーの運用担当者は site.json の server_census 設定と読み取りサービスの状態を確認できます。",
  loading: "サーバー上のプログラムを読み込んでいます…",
  partial:
    "一部のプログラムを読み取れませんでした。取得できなかった数値はダッシュで表示されます。",
  empty: "表示できるプログラムはありません。",
  noMatch: "検索に一致するプログラムはありません。",
  search: "プログラムまたはアカウントを検索",
  sort: "アカウントの並べ替え",
  sortPrograms: "プログラムの並べ替え",
  total: "合計",
  account: "アカウント",
  program: "プログラム",
  memory: "メモリ",
  cpu: "コア数",
  disk: "ディスク",
  work: "作業",
  mode: "表示",
  programs: "プログラム一覧",
  groups: "作業別",
  unknown: "その他のプログラム",
  missing: "測定値なし",
  service: "システムサービス",
  unbound: "その他のアカウント",
  unnamed: "名前のないアカウント",
  other: "その他のプログラム",
  conversation: "会話",
  worker: "ワーカー",
  managed_process: "管理対象のプログラム",
  unassociated: "作業への関連付けなし",
  note: "アカウントのメモリやディスクの合計値が分からない場合は、そのアカウント内で最も大きいプログラムの測定値で並べ替えます。プログラム間で同じメモリが重複して数えられることがあります。ディスクの数値は毎秒の読み書き量で、使用済み容量ではありません。",
});
