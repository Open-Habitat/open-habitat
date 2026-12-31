import { locale } from "../../../i18n";
import { serverProcessesText } from "../../serverProcesses";

export default locale("ja", serverProcessesText, {
  title: "サーバー上のプログラム",
  disclosureTitle: "管理者が確認できる情報",
  disclosure:
    "管理者はプログラム名、メモリ・プロセッサ・ディスクの使用状況、実行中の作業数を確認できます。タイトル、コマンド、ファイル、メッセージは見られません。",
  off: "他の利用者の作業はここでは読み取られません。サーバーの運用担当者は「site.json」で「server_census: true」を設定し、変更を適用すると有効にできます。",
  unavailable:
    "現在、他の利用者のプログラムを読み取れません。自分の作業は下に表示されます。サーバーの運用担当者は「site.json」の「server_census」設定と読み取りサービスの状態を確認できます。",
  loading: "サーバー上のプログラムを読み込んでいます…",
  partial: "一部のプログラムを読み取れませんでした。",
  empty: "表示できるプログラムはありません。",
  noMatch: "検索に一致するプログラムはありません。",
  search: "プログラムまたはアカウントを検索",
  account: "アカウント",
  work: "作業",
  unknown: "その他のプログラム",
  shellTools: "シェルツール",
  missing: "測定値なし",
  service: "システムサービス",
  servicePrograms: "サービスのプログラム",
  dashNote: "ダッシュ（–）は測定値がないことを示します。ゼロではありません。",
  memoryMB: (value) => `${value} MB`,
  memoryGB: (value) => `${value} GB`,
  memoryUnderMB: "1 MB未満",
  unbound: "その他のアカウント",
  unboundNote:
    "「その他のアカウント」は、このサーバー上にある、Habitatへのサインインには使われていないLinuxアカウントです。",
  unnamed: "名前のないアカウント",
  other: "その他のプログラム",
  estimate: "推定値",
  memoryNote:
    "≈ メモリの推定値では、共有メモリを重複して数えることがあります。",
  diskNote:
    "ディスクの数値は、プロセスごとの測定値のうち最大の値です。合計ではありません。",
  ownLink: "自分の作業に移動",
});
