import { locale } from "../../../i18n";
import { landingText } from "../../landing";

// `connecting` and `slow` are the same as in public/landing-bootstrap.js.
export default locale("ja", landingText, {
  connecting: "サーバーに接続しています…",
  greeting: (name) =>
    `${name}さん、こんにちは。ワークスペースを読み込んでいます…`,
  slow: "接続に普段より時間がかかっています。引き続き待機しています。ページは開いたままで構いません。",
  failedTitle: "接続できませんでした",
  failedDetail:
    "ワークスペースをまだ表示できません。なくなったという意味ではありません。",
  answerTitle: "ワークスペースを読み込めませんでした",
  answerDetail:
    "原因は手元の接続ではありません。この状態が続く場合は、サーバーの管理者に伝えてください。",
  identityTitle: "サインインを確認できませんでした",
  identityDetail:
    "誰のワークスペースを表示するか確認できなかったため、何も表示していません。別のタブで別のアカウントにサインインした場合に起こることがあります。",
  offline: "デバイスがオフラインになっています。",
  waiting: "デバイスがオンラインに戻るのを待っています。",
  stopped: "自動での再接続を停止しました。手動で再試行できます。",
  countdown: (seconds) => `${seconds}秒後に再試行します`,
  trying: "接続を試しています…",
  signIn: "もう一度サインイン",
  retry: "今すぐ再試行",
});
