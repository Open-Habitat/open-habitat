import { locale } from "../../../i18n";
import { workspaceSubscriptionsText } from "../../workspaceSubscriptions";

export default locale("ja", workspaceSubscriptionsText, {
  title: "サブスクリプション",
  personal: "個人のサインイン",
  name: "サブスクリプション名",
  add: "ChatGPTのサインインを追加",
  connect: "再接続",
  openDevice: "ChatGPTを開いてコードを入力",
  waiting: "サインインを待っています…",
  cancel: "キャンセル",
  empty: "ワークスペースなし",
  workspaceCount: (count: number) => `ワークスペース ${count} 件`,
  moveWorkspace: "ワークスペースを移動…",
  pickWorkspace: "ワークスペースを選ぶ",
  pickSignIn: "サインインを選ぶ",
  change: (workspace: string) => `${workspace}のサインインを選択`,
  choose: "ワークスペースのサインインを選択",
  chooseHint: "会話を始めるにはサインインを選んでください。",
  usage: "使用量：不明",
  external:
    "VS CodeやSSHで自分で起動したエージェントは、個人のサインインを使います。",
  busy: "サインインを変更する前に、このワークスペースの会話や作業を停止してください。",
  changed:
    "ワークスペースのサインインが変わりました。選択を確認してやり直してください。",
  mismatch:
    "別のChatGPTアカウントでサインインしました。以前のサインインは変更していません。",
  duplicate: "このChatGPTアカウントはすでに使われています。",
  blocked: "設定でワークスペースのサインインを確認してください。",
  quota: "このサインインの利用上限に達しました。下書きは残っています。",
  requestFailed:
    "このサインインでのリクエストに失敗しました。再送信する前に下書きを確認してください。",
  readOnly:
    "これは以前のサインインでの会話です。読むか、新しい会話を始められます。",
  experimentOff:
    "このワークスペースは引き続き別のアカウントを使います。メッセージを送信するには、「設定 › 実験的な機能」で「ワークスペースのサブスクリプション」をオンにしてください。",
  withheld:
    "このリリースではワークスペースのサブスクリプションを利用できません。「設定 › AI › サブスクリプション」でワークスペースを個人のサインインに戻し、新しい会話を始めてください。",
  unavailable:
    "ワークスペースのサインインを確認できませんでした。何も送信していません。",
  restricted: "別のサインインを使うワークスペースではこの操作はできません。",
  transfer: "会話のサインインが異なるため、テキストを転送しませんでした。",
  expired: "コードの有効期限が切れました。もう一度サインインを始めてください。",
  reconnectRequired: "もう一度サインインが必要",
});
