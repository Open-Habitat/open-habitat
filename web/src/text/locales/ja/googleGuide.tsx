import { locale } from "../../../i18n";
import { googleGuideText } from "../../googleGuide";

const em = (text: string) => <em>{text}</em>;

export default locale("ja", googleGuideText, {
  audienceTitle: "Google：接続できるアカウント",
  stepAudience: "対象のアカウント",
  stepBrand: "名前とプライバシー",
  stepBrandOrg: "アプリ名",
  stepPublish: "公開",
  stepWorkspace: "仕事用アカウント",
  stepReady: "試す",
  question: "どのGoogleアカウントがこのサーバーに接続できるようにしますか？",
  org: {
    name: "組織のアカウントのみ",
    body: "自分の組織のGoogle Workspaceアカウントだけが接続できます。Googleの警告もユーザー数の上限もありません。",
  },
  personal: {
    name: "個人のアカウントも",
    body: "個人のGmailを含む、すべてのGoogleアカウントが接続できます。Workspaceは不要ですが、公開されたプライバシーポリシーと自分のドメインが必要です。Googleは、未確認のアプリだという警告を表示します。上限は、プロジェクトの全期間を通じて新規ユーザー100人です。仕事用アカウントの管理者は、接続をブロックできます。",
  },
  smallGroup:
    "家族や小さな会社など、顔ぶれのわかる少人数での利用に向いています。一般公開のサービスには向きません。",
  notStored:
    "ここでの選択は、この手順の案内だけに使います。Habitatは選択を保存せず、Googleの設定も変更しません。",
  chooseFirst: "先に、接続できるアカウントを選んでください。",
  existingNote:
    "認証情報は設定済みです。Googleでの選択は、Habitatからは見えません。",
  checkInGoogle: "Googleで対象を確認",
  keepConnections:
    "この案内を進めても、認証情報、接続、アクセスレベルは変わりません。",
  orgAlready: "AudienceのページにInternalと表示されていれば、変更は不要です。",
  apisPersonal:
    "このサーバー専用のGoogle Cloudプロジェクトを選び、次のAPIを有効にしてください：",
  ownProject:
    "テスト用サーバーには別のプロジェクトを使ってください。ユーザー数の上限はプロジェクトごとに数えられます。",
  external:
    "Externalでは、すべてのGoogleアカウントが許可されます。このような小規模な利用ではGoogleの確認は必須ではありませんが、警告が表示されます。",
  supportEmail: "<管理用のメールアドレス>",
  supportNote:
    "自分のアカウントのアドレス、または自分が管理するグループです。接続するユーザーに表示されます。",
  homepage: "https://<自分のドメイン>/",
  privacy: "https://<自分のドメイン>/privacy",
  terms: "https://<自分のドメイン>/terms",
  domain: "<自分のドメイン>",
  domainNote:
    "自分が所有するドメインが必要です。GoogleはSearch Consoleで所有権を確認します。localhostは使えません。",
  privacyNote:
    "アプリをGoogleの確認に提出しない場合でも、プライバシーポリシーは必要です。エージェントが何を読むか、データをどこに保存するか、言語モデルのプロバイダーなど誰に渡るかを書いてください。Habitatは内容を確認しません。責任を負うのは、アプリを設定する管理者自身です。",
  termsNote:
    "利用規約が必須かどうかは、Googleの説明の間で食い違っています。入力しておいてください。",
  previewTitle: "権限の画面の前にユーザーに表示される内容",
  previewNote:
    "Googleの英語の画面では「Advanced › Go to … (unsafe)」と進みます。ほかの言語での表記と、…の部分にどの名前が表示されるかは確認できていません。ブランドの確認が済むまで、Googleはアプリの名前とロゴを表示しません。",
  restricted:
    "gmail.modifyとdriveはGoogleの制限付きスコープ、カレンダーと連絡先は機密性の高いスコープです。そのため、このアプリには警告とユーザー数の上限が適用されます。スコープを狭めても、なくなりません。",
  makeExternal: (button) => (
    <>User typeがInternalの場合は、先に{em(button)}を選んでください。</>
  ),
  publishWhere: "Publishing statusには何と表示されていますか？",
  testingWarn:
    "Testingの間は、Test usersに追加した人（最大100人）だけが接続でき、接続は7日で期限切れになります。",
  publishNow: (button) => <>{em(button)}を選び、確定してください。</>,
  productionOk:
    "公開済みです。ただし、Googleの確認を受けたわけではなく、ユーザーには引き続き警告が表示されます。",
  capTitle: "ユーザー数の上限",
  cap: "プロジェクトの全期間を通じて、新規ユーザー100人までです。接続を解除しても、クライアントを入れ替えても、数はリセットされません。",
  capWhere: "ここで使用済みの人数を確認できます。",
  noVerification: "この使い方では、確認（verification）の申請は不要です。",
  publishInGoogle:
    "公開はGoogle側で行います。Habitatに認証情報を保存しても、何も公開されません。",
  workspaceLead:
    "ユーザーの勤務先などの組織がアプリをブロックしている場合、警告を通過しても接続できません。組織の管理者は、このアプリを信頼済みにできます。次の文を管理者に送ってください：",
  workspaceMsgTitle: "管理者へのメッセージ",
  workspaceMsg: (id) =>
    `こんにちは。そちらの組織の方が、私の運用するOpen Habitatサーバーに仕事用アカウントを接続しようとしていますが、組織の設定でアプリがブロックされています。承認していただける場合は、次の手順でアプリを信頼済みにできます。\n\nAdmin console › Security › Access and data control › API controls › Manage App Access › Configure new app\n次のClient IDで検索してください：${id}\n組織または部門を選択 › Trusted › Finish\n\n変更の反映には最長24時間かかることがあります。`,
  workspaceRole: "その組織のAdmin consoleのService Settings権限が必要です。",
  trustedNote:
    "Trustedは、その組織だけに適用されます。Googleの確認ではなく、個人のアカウントには何の変化もありません。",
  trustedWarning:
    "その組織のユーザーには、おそらく警告が表示されなくなりますが、Googleはそう明言していません。",
  workspaceLater:
    "この手順は、Googleに接続をブロックされたという連絡があった場合だけ必要です。",
  savedNote:
    "認証情報を保存しました。サインインできるかどうかは、まだわかりません。",
  readyPersonal: [
    "「設定 › エージェント用データ › Google」で、個人のGmailアカウントを接続します。",
    "Googleの警告が表示されたら、「Advanced › Go to … (unsafe)」と進みます。",
    "「フルアクセス」と「読み取り専用」の両方のレベルを試します。どちらも同じクライアントを使います。",
    "エージェントに、最新のメッセージを読むように頼みます。",
  ],
  readyOrg: [
    "「設定 › エージェント用データ › Google」で、組織のアカウントを接続します。",
    "エージェントに、最新のメッセージを読むように頼みます。",
  ],
  migrationNote:
    "Internalのときに許可された接続が変更後も残るとは、Googleの説明では保証されていません。おそらく使えますが、確認してください。",
  readyExisting: [
    "変更前に接続していたアカウントで、エージェントにGmailを読むように頼みます。",
    "個人のGmailアカウントを新しく接続します。Googleの警告が表示されたら、Advancedから進みます。",
    "以前の接続が使えない場合は、本人が「エージェント用データ」で接続し直します。新しいクライアントを作成したり、すべての接続を切ったりしないでください。",
    "Testingのときに許可された接続は、変更後も期限切れになります。公開後に接続し直してください。",
  ],
  unconfirmed: "未検証",
  placeholder:
    "説明用の図で、Googleの実際の画面ではありません。実際の画面の画像は、あとで追加します。",
  alt: {
    warning: "未確認のアプリに対するGoogleの警告の説明図",
    warningOpen: "Advancedを開いた状態の、Googleの警告の説明図",
    audience: "Google Auth platformのAudienceページの説明図",
  },
  copied: "コピーしました",
  done: "完了",
  audienceMenu: "対象のアカウント…",
});
