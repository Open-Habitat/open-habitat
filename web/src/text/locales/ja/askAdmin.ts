import { locale } from "../../../i18n";
import { askAdminText } from "../../askAdmin";

export default locale("ja", askAdminText, {
  line: (failed) =>
    failed
      ? "Microsoftが管理者の承認を求めたのでしょうか？"
      : "Microsoftは管理者の承認を求めていますか？",
  take: "エージェントに任せる",
  showMessage: "メッセージを表示",
  showMessageThem: "相手に見せるメッセージを表示",
  messageTitle: "管理者へのメッセージ",
  messageIntro:
    "お世話になっております。\n\n組織のOpen Habitat用Microsoft 365アプリの承認をお願いします。次のリンクから承認していただけますか？",
  messageLevel: (levelName) => `アクセスレベルは${levelName}です。`,
  messageAppId: (clientId) => `アプリIDは${clientId}です。`,
  messageThanks: "よろしくお願いいたします。",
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
