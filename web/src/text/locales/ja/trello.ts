import { locale } from "../../../i18n";
import { trelloText } from "../../trello";

export default locale("ja", trelloText, {
  approval: "管理者の承認が必要な場合",
  help: "依頼文をコピーして、管理者に渡してください。Habitatからは何も送信しません。",
  request:
    "自分のAtlassianアカウントを使い、Trello公式のMCPサーバー（https://mcp.trello.com/v1）を通じて、Open HabitatのエージェントからTrelloを利用したいと考えています。Connectors → Atlassian MCP serverの設定で、Trelloが許可されているか、Read権限と必要に応じてWrite権限があるか、またWorkspaceとボードに対する私の権限について、確認をお願いします。サインインにはネイティブアプリ用のループバックのリダイレクト先http://127.0.0.1:<割り当てられたポート>/callback/…を使います。まず、サポート対象のドメインですでに許可されているかを確認してください。必要な場合、Atlassianのドキュメントに記載されているルールはhttp://127.0.0.1:*/**です。このルールは、Habitatだけでなく、ほかのネイティブのループバッククライアントも許可します。IPアドレスの許可リストがある場合は、Habitatサーバーの送信元IPアドレスを許可する必要があります。私が読み取り専用を選ぶと、Habitatは読み取り権限だけを要求しますが、それより広い権限が与えられることは防げません。エージェントに読み取りだけをさせる場合は、この設定でTrelloを読み取りに制限してください。利用を始める前に、要求した権限と実際に与えられた権限の両方を一緒に確認させてください。",
  copy: "依頼文をコピー",
  workspaces:
    "TrelloのWorkspaceは、Trelloにサインインするときに選びます。別のWorkspaceを使うには、Trelloの接続をもう1つ追加してください。",
  reauthorize:
    "新しい許可を求める前に、この接続の以前のサインイン情報を削除します。ほかのTrelloの接続は残ります。サインインを最後まで終えないと、この接続はサインアウトした状態のままになります。",
  refused:
    "Trelloへのサインインが拒否されました。自分で拒否したか、組織のポリシーでブロックされた可能性があります。",
});
