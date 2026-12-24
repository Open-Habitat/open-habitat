import { formatDate, locale } from "../../../i18n";
import { googleSignInText } from "../../googleSignIn";

const pilotEnd = () =>
  formatDate(new Date("2027-01-09"), {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  });

export default locale("ja", googleSignInText, {
  label: "Google AI Ultraのサインイン",
  subscription: "Google AI Ultraプラン",
  signedOut:
    "Google AI Ultraプランでサインインすると、Geminiのモデルを選べるようになります。サインイン情報は、このサーバーの自分のユーザーだけに保存されます。",
  signedInModels: (models) =>
    `サインイン済み。${models}Googleは7日後にサインインを終了します。終了したら、もう一度サインインしてください。`,
  terms: () =>
    `Googleの試験提供は${pilotEnd()}までです。Googleのガイドは無償サービスのデータ利用条件を参照しており、その条件では、送信した内容とモデルの応答をGoogleがサービスの改善に使うことが認められています。`,
  pending: "Googleのサインインが進行中です。",
  unavailableLong:
    "Googleのサインインは利用できません。サーバーのランタイムと、自分の~/.piディレクトリの権限を確認してください。",
  refusedRow:
    "Googleが保存済みのサインインを拒否しました。サーバー側では更新できません。もう一度サインインしてください。",
  signInUnknown: "Googleのサインインを確認できませんでした。",
  signedIn: "サインイン済み",
  notAvailable: "利用できません",
  signIn: "Googleでサインイン",
  signInAgain: "もう一度サインイン",
  interrupt: "Googleのサインインを中止",
  check: "Googleのサインインを確認",
  step1:
    "1. Googleのページを開き、AI Ultraプランを契約しているアカウントでサインインします。ここにパスワードは入力しません。",
  open: "Googleのサインインを開く（新しいタブ）",
  step2:
    "2. サインインすると、ブラウザはhttp://127.0.0.1で始まるアドレスを開こうとして、エラーページを表示します。これは想定どおりの動作です。ブラウザのアドレスバーからアドレス全体をコピーして、ここに貼り付けてください。",
  confirm: "アドレスを確認",
  waitingLong: "Googleの確認を待っています。アドレスは再送信されません。",
  preparing: "サインインを準備しています",
  windowStep1: "Googleのページでサインイン",
  windowStep2: "ブラウザのアドレスバーのアドレスを貼り付け",
  addressHelp:
    "サインインすると、ブラウザはhttp://127.0.0.1で始まるアドレスを開こうとして、エラーページを表示します。これは想定どおりの動作です。アドレスバーからアドレス全体をコピーしてください。",
  windowWait: "確認を待つ",
  waiting: "Googleの確認を待っています",
  cancel: "キャンセル",
  checkFailed:
    "Googleの接続を確認できませんでした。状態をもう一度確認しますが、アドレスは再送信しません。",
  rejected:
    "このアドレスは今回のサインインのものではないため、使用しませんでした。最後に開いたGoogleのサインインを終えてから、アドレスをコピーしてください。",
});
