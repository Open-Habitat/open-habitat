import { locale } from "../../../i18n";
import { iprallyText } from "../../iprally";

export default locale("ja", iprallyText, {
  scope:
    "エージェントは特許を検索し、あなたがIPRallyに保存した作業内容を読み取れます。IPRallyの内容は一切変更できません。",
  signIn: "IPRallyにサインイン",
  approve: "新しいタブでサインインし、リクエストを承認してください。",
  expected: "最後のページは読み込まれないことがありますが、問題ありません。",
  paste:
    "ブラウザのアドレスバーから最後のページのアドレス全体をコピーし、ここに貼り付けてください。",
  correctAddress:
    "ブラウザのアドレスバーにある、最後のページのアドレス全体を貼り付けてください。",
  expired: "IPRallyのサインインの有効期限が切れました。",
  trouble: "サインインできない場合",
  cancelled: "サインインをキャンセルした",
  reopen: "IPRallyをもう一度開き、リクエストを承認してください。",
  retryHelp:
    "「再試行」を選び、IPRallyにサインインして、リクエストを承認してください。",
  retry: "再試行",
  access: "利用権限が必要",
  accessHelp:
    "IPRallyのProfessionalまたはLiteライセンスと、会社から与えられた利用権限が必要です。",
  company: "会社のサインインがうまくいかない",
  companyHelp:
    "会社でシングルサインオンを使っている場合は、会社のサインイン設定を確認するよう、IPRallyの管理者に依頼してください。",
  show: "依頼文を表示",
  copied: "依頼文をコピーしました。",
  help: "依頼文をコピーして、会社のIPRally管理者に渡してください。Habitatからは何も送信しません。",
  request:
    "自分のIPRallyアカウントを使い、IPRallyのMCPサーバー（https://mcp.iprally.com/mcp）を通じて、Open HabitatのエージェントからIPRallyを利用したいと考えています。私のアカウントにProfessionalまたはLiteライセンスとMCPの利用権限があるか、確認をお願いします（IPRallyのSettings › Company › Users & Roles › Permissions）。サインインにはネイティブアプリ用のループバックのリダイレクト先http://127.0.0.1:<割り当てられたポート>/callback/…を使います。アプリケーションは、Client ID Metadata Document（https://pi.dev/oauth/…/client.json）によってPiクライアントとして識別されます。会社でシングルサインオンを使っている場合は、会社のドメインがIPRallyに設定されているかも確認をお願いします。",
  copy: "依頼文をコピー",
  reauthorize:
    "更新では、まず保存済みのサインイン情報を使います。IPRallyがそれを受け付けなくなっている場合は、IPRallyのページでもう一度サインインします。",
  refused: "IPRallyへのサインインを完了できませんでした。",
});
