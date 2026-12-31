import { locale } from "../../../i18n";
import { microsoftProtectedText } from "../../microsoftProtected";

export default locale("ja", microsoftProtectedText, {
  title: "保護されたMicrosoft接続",
  pausedByRule:
    "管理者がこのサーバーの保護されたMicrosoft接続を一時停止しています。エージェントはこれらの接続を使えず、新しい接続も追加できません。接続と選択内容は残っており、接続の解除はできます。",
  intro:
    "エージェントにサインイン情報が見えることはありません。自分のMicrosoftアカウントでエージェントに何を許可するかは、自分で決めます。",
  loading: "接続を読み込んでいます…",
  connect: "Microsoft 365を接続",
  connectAnother: "別の組織を接続",
  signInAgain: "もう一度サインイン",
  disconnect: "接続を解除",
  refresh: "確認",
  retry: "再試行",
  choose: "エージェントに許可することを選択",
  cancel: "キャンセル",
  close: "閉じる",
  done: "完了",
  save: "この選択を保存",
  unknownAccount: "不明なアカウント",

  statusFailed: "接続の状態を読み取れませんでした。",
  unchanged: (time) => `${time}に確認しました。変更はありません。`,
  noApplication: "管理者は、このサーバーでまだどの組織も承認していません。",
  connected: "接続できました。エージェントにはまだ何も許可されていません。",
  signIn: {
    declined: "Microsoftのページでサインインがキャンセルされました。",
    expired: "サインインが途中で終わったか、時間切れになりました。",
    site_limit:
      "サイトのMicrosoft 365のアクセス上限により、サインインできませんでした。",
    application:
      "Microsoftがこのサーバーのアプリケーションを受け付けませんでした。管理者に確認を依頼してください。",
    account_mismatch:
      "Microsoftから別のアカウントの情報が返されたため、接続は作成していません。",
    unavailable: "通信が切れたため、サインインを完了できませんでした。",
    failed: "サインインできませんでした。",
  },
  problem: {
    sign_in:
      "エージェントがMicrosoftを使うには、もう一度サインインする必要があります。選択内容は残っています。",
    withdrawn:
      "管理者がこの組織の利用を取り消したため、エージェントはこの接続を使えません。",
    application:
      "管理者が組織のアプリケーションを変更しました。もう一度サインインしてから、エージェントに許可することを選んでください。",
    unsaved:
      "前回の選択を保存できませんでした。もう一度選ぶまで、エージェントはこの接続を使えません。",
    unreadable:
      "接続の情報を読み取れないため、エージェントはこの接続を使えません。接続を解除して、もう一度接続してください。",
  },

  services: "接続の状態",
  service: { files: "ファイル", mail: "メール", calendar: "予定表" },
  switch: {
    files_read: {
      name: "ファイル名",
      detail:
        "SharePointサイトを探し、ライブラリにあるファイルとフォルダの名前を見ます。",
    },
    files_content: {
      name: "ファイルの内容",
      detail:
        "ファイルの内容を検索し、ファイルをこのサーバーにダウンロードします。",
    },
    mail_read: {
      name: "メールの読み取り",
      detail: "メッセージを読み、検索し、添付ファイルをダウンロードします。",
    },
    mail_drafts: {
      name: "下書き",
      detail: "下書きを作成し、エージェント自身が作成した下書きを変更します。",
    },
    calendar_read: {
      name: "予定表の閲覧",
      detail:
        "自分の予定表の予定（非公開の予定を含む）と、空き時間や予定が入っている時間を確認します。",
    },
  },
  newBadge: "新規",
  serviceState: {
    allowed: "許可",
    blocked: "ブロック",
    notGranted: "Microsoftで未許可",
    problem: "使用不可",
  },
  agent: "エージェント",
  agentCount: (on, all) => `エージェントのアクセス：${all}件中${on}件を許可`,

  windowTitle: "エージェントのアクセス",
  windowLead:
    "この接続で自分のエージェントに許可することを選んでください。変更は、すでに進行中の作業も含めてすぐに反映されます。",
  bundle: {
    read: {
      name: "読み取りと検索",
      detail: "エージェントが見て、会話に取り込めるもの。",
    },
    change: {
      name: "変更",
      detail: "下書きはOutlookの下書きフォルダに残り、送信は自分で行います。",
    },
  },
  bundleServices: (bundle) => `${bundle}：サービス`,
  allowed: "許可",
  blocked: "ブロック",
  partial: (on, all) => `一部：${all}件中${on}件`,
  notGranted: "Microsoftで未許可",
  notGrantedReason:
    "錠のマークが付いた項目は、組織が許可していません。管理者がMicrosoftで許可を追加したら、もう一度サインインしてください。",
  calendarNotGranted:
    "組織が予定表の読み取りを許可していません。Microsoftの管理者に許可を依頼してください。その後もここに許可が表示されなければ、もう一度サインインしてください。",
  changedElsewhere:
    "選択はすでに別の場所で変更されていました。現在の状態を表示しています。",
  changeFailed: "選択を保存できませんでした。",

  connectTitle: "Microsoft 365を接続",
  connectLead:
    "サインインはMicrosoftのページで行います。最初はエージェントに何も許可されていません。何を許可するかは自分で選びます。",
  organisation: "組織",
  continue: "Microsoftに進む",
  connectFailed: "サインインを開始できませんでした。",

  disconnectTitle: (address) => `${address}の接続を解除しますか？`,
  disconnectLead:
    "サインイン情報と選択内容はこのサーバーから削除され、エージェントはすぐにアクセスできなくなります。Microsoft側では何も削除されません。",
  disconnectFailed: "接続を解除できませんでした。もう一度お試しください。",
});
