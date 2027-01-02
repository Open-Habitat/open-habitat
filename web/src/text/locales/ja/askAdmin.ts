import { locale } from "../../../i18n";
import { askAdminText } from "../../askAdmin";

export default locale("ja", askAdminText, {
  line: (failed) =>
    failed
      ? "Microsoftが管理者の承認を求めたのでしょうか？"
      : "Microsoftは管理者の承認を求めていますか？",
  take: "エージェントに任せる",
  consentRequired: "組織の管理者がこの接続を承認する必要があります。",
  showMessage: "メッセージを表示",
  messageTitle: "管理者へのメッセージ",
  messageIntro:
    "お世話になっております。\n\n組織のOpen Habitat用Microsoft 365アプリの承認をお願いします。次のリンクから承認していただけますか？",
  messageLevel: (levelName) => `アクセスレベルは${levelName}です。`,
  messageAppId: (clientId) => `アプリIDは${clientId}です。`,
  messageThanks: "よろしくお願いいたします。",
  allows: {
    full: "エージェントは、メール、予定表、連絡先、ファイルの読み取りと編集、Teamsのメッセージの閲覧、および本人の名義でのメールやTeamsメッセージの送信ができます。送信のたびに、事前に本人の許可を求めます。予定を変更すると招待が送信され、ファイルを共有できる場合もあります。",
    nosend:
      "エージェントは、メール、予定表、連絡先、ファイルの読み取りと編集、Teamsのメッセージの閲覧、メールの下書きの作成ができますが、メールやTeamsメッセージは送信できません。予定を変更すると招待が送信され、ファイルを共有できる場合もあります。",
    drafts:
      "エージェントは、メール、Teamsのメッセージ、予定表、連絡先、ファイルを読み取り、メールを整理して下書きを作成できます。アカウントからは、メール、Teamsメッセージ、予定の招待、共有リンクのいずれも送信されません。",
    read: "エージェントは、メール、Teamsのメッセージ、予定表、連絡先、ファイルを読み取れますが、変更も送信もできません。",
  },
  unverified:
    "公開元が確認されていないため、Microsoftのページに「Unverified」と表示されることがあります。下にあるアプリIDが、ページに表示されたIDと一致するか確認してください。承認後、ページに「This is not the right page.」と表示されることがありますが、これは通常の表示で、閉じて問題ありません。",
  cannotApprove: {
    site_rule:
      "このサイトのMicrosoft 365ルールにより、このアクセスレベルは承認できません。",
    application_missing:
      "このサーバーにはこのアクセスレベルのMicrosoft 365アプリがないため、管理者は承認できません。",
    tool_unavailable:
      "必要なツールがないため、このサーバーではMicrosoft 365にサインインできません。",
    personal_account:
      "個人のMicrosoftアカウントには、承認する組織の管理者がいません。",
  },
  openConversation: "会話を開く",
  notSent: "Habitatはこのメッセージを自動では送信しません。",
  afterCopied:
    "メッセージを管理者に送ってください。承認されたら、アカウントを接続し直してください。",
  adminQuestion: "自分が管理者ですか？",
  adminLink: "承認ページを開く",
  backToCode: "コードに戻る",
  restart: "最初からやり直す",
  close: "閉じる",
  done: "完了",
  cancelFailed:
    "サインインをキャンセルできなかったため、エージェントには引き継ぎませんでした。もう一度お試しください。",
  workspaceError:
    "ワークスペースを開けなかったため、新しい会話を開けませんでした。もう一度試すか、「ワークスペース」でワークスペースを作成してください。",
  conversationError:
    "会話を開けませんでした。やり直す前に、ワークスペースの会話とエージェントのサインインを確認してください。",
  sendError:
    "会話は開きましたが、依頼が届いたか確認できませんでした。もう一度試す前に、会話を確認してください。",
  unavailable: "現在、エージェントを利用できません。",
  task: (levelName, conversation) =>
    conversation
      ? `職場アカウントの接続を最後まで進めてください。アクセスレベル${levelName}で試しましたが、Microsoftが管理者の承認を求めています。接続できたら、会話「${conversation}」で知らせてください。`
      : `職場アカウントの接続を最後まで進めてください。アクセスレベル${levelName}で試しましたが、Microsoftが管理者の承認を求めています。`,
});
