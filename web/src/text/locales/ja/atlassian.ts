import { locale } from "../../../i18n";
import { atlassianText } from "../../atlassian";

export default locale("ja", atlassianText, {
  approval: "管理者の承認が必要な場合",
  help: "依頼文をコピーして、管理者に渡してください。Habitatからは何も送信しません。",
  request:
    "自分のAtlassianアカウントで、Open Habitatのエージェントを通じてJiraとConfluenceを使いたいと考えています。Connectors → Atlassian MCP serverの設定、Read/Search権限と必要な場合はWrite権限、Rovoの利用資格、私のプロジェクトとページの権限を確認してください。サインインには、ネイティブのループバックリダイレクト http://127.0.0.1:<割り当てられたポート>/callback/… を使います。まず、サポート対象のドメインですでに許可されているか確認してください。必要な場合、Atlassianのドキュメントに記載されているルールは http://127.0.0.1:*/** です。このルールはHabitatだけでなく、ほかのネイティブのループバッククライアントも許可します。IPアドレスの許可リストがある場合は、Habitatサーバーの送信元IPアドレスを許可する必要があります。使い始める前に、要求した権限と実際に付与された権限の両方を一緒に確認させてください。",
  copy: "依頼文をコピー",
  reauthorize:
    "新しい許可を求める前に、以前のサインインを削除します。サインインを最後まで済ませないと、この接続はサインアウトしたままになります。",
  refused:
    "Atlassianへのサインインが拒否されました。自分で拒否したか、組織のポリシーでブロックされた可能性があります。",
});
