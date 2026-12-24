import { locale } from "../../../i18n";
import { googleConnectText } from "../../googleConnect";

export default locale("ja", googleConnectText, {
  note: "このサーバーのアプリは確認されていない、とGoogleが警告することがあります。",
  noteCheck: (host) =>
    `サーバー${host}に心当たりがある場合だけ続けてください。`,
  blocked:
    "Googleに「Access blocked」（アクセスのブロック）と表示された場合は、個人アカウントを許可するよう、このサーバーの管理者に依頼してください。",
  more: "Googleに警告されたり、止められたりしたら？",
  less: "ヘルプを隠す",
  waitLink: "Googleに警告されたり、止められたりしましたか？",
  stoppedGroup: "Googleに止められた場合",
  who: {
    self: "自分で続けられます",
    server: "このサーバーの管理者に確認",
    org: "職場や学校のアカウントの管理者に確認",
    wait: "時間をおいて再試行",
  },
  help: {
    warning: "アプリが未確認だとGoogleが警告する",
    unfamiliar: "名前やページに見覚えがない",
    org: "組織がアプリを許可していない",
    internal: "アプリが組織内のアカウント専用",
    testing: "アプリがテスター専用",
    cap: "アプリのユーザー数が上限に達している",
    rate: "新しいサインインが多すぎる",
  },
  warningBody:
    "サーバーの管理者が独自のアプリをGoogleに登録していて、Googleはそのアプリを審査していません。この警告は、何かが故障しているという意味ではありません。",
  warningCheck: "タブのアドレスが次の文字列で始まる場合だけ続けてください：",
  pathLead: "Googleの表示が英語の場合：",
  pathNote:
    "…の部分には、アプリの名前または識別子が入ります。Googleの表示が英語以外の場合は、文言が異なることがあります。その文言は確認していません。",
  noWarning: "警告が表示されなくても、問題はありません。",
  unfamiliarBody:
    "続けないでください。Googleのタブを閉じ、この画面をキャンセルして、Googleでアプリがどの名前で表示されるかをサーバーの管理者に確認してください。",
  noShare:
    "Googleのパスワードや戻り先のアドレスを必要とする人はいません。エージェントを含め、誰にも教えないでください。",
  orgBody:
    "職場や学校のアカウントの管理者は、Googleの管理コンソールで、この識別子を使ってアプリを信頼できます。承認が反映されるまで1日かかることがあります。個人のGmailアカウントには影響しません。",
  clientId: "アプリの識別子（client ID）",
  internalBody:
    "現在、このアプリが受け付けるのは、管理者の組織のアカウントだけです。組織のアカウントでサインインするか、個人アカウントも許可するよう管理者に依頼してください。",
  testingBody:
    "このアプリはまだテスト段階です。自分のアカウントをテスターに追加するか、アプリを公開するよう、サーバーの管理者に依頼してください。",
  capBody:
    "Googleは、未確認のアプリに新しく接続できる人数を制限しています。この上限はリセットされません。サーバーの管理者に知らせてください。",
  rateBody:
    "Googleは、新しいユーザーが増える速さを制限しています。時間をおいてもう一度お試しください。繰り返し起きる場合は、サーバーの管理者に知らせてください。",
  code: "Googleのエラーコード：",
  retryNoHelp: "もう一度試しても解決しません。",
  stoppedAtGoogle:
    "Googleのページでサインインを中止しました。何も接続していません。Googleをもう一度開いて続けるか、キャンセルできます。",
  googleError: (code) =>
    `Googleがエラー${code}でサインインを終了しました。何も接続していません。Googleをもう一度開くか、キャンセルできます。`,
  grantLead: "エージェントが使えるようになったサービス",
  grantNo: "許可されていません",
  grantPartial:
    "不足している権限は、あとでもう一度サインインすると許可できます。",
  placeholder: "説明用の図です。Googleの実際の画面ではありません。",
  alt: {
    warning: "Googleの警告の説明図：Advancedリンク",
    warningOpen: "Googleの警告の説明図：Go to … (unsafe)リンク",
  },
});
