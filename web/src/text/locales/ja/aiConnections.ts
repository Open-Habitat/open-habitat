import { locale } from "../../../i18n";
import { aiConnectionsText } from "../../aiConnections";

export default locale("ja", aiConnectionsText, {
  availableSubscriptions: "サブスクリプションを接続",
  availableKeys: "APIキーを追加",
  otherChinese: "ほかのプロバイダー：中国系",
  otherWestern: "ほかのプロバイダー：欧米系",
  otherReason:
    "このサーバーの管理者は、別の系統のモデルを既定に選んでいます。それでも、自分のアカウントでこれらのプロバイダーを接続できます。料金はプロバイダーからあなたに請求されます。",
  unavailable: "中国本土では利用できません",
  unavailableReason: "これらのプロバイダーは、このサーバーからは使えません。",
  pausedRow: {
    provider:
      "一時停止中：サイトのルールで、このサービスは許可されていません。サインインは残っていて、サービスが許可されるとまた使えます。",
    own_key:
      "一時停止中：サイトのルールで、個人のAPIキーは許可されていません。キーは残っていて、ルールが解除されるとまた使えます。",
    unavailable:
      "一時停止中：サイトのルールを読み取れません。管理者に相談してください。",
  },
  paused: "一時停止中",
  unavailableRow: "このサーバーからは使えません。",
  subscriptionKey: "キーを使うサブスクリプション",
  googleExistingOnly:
    "Google AI Ultraを新しく接続することはできません。ここには、すでに接続済みのものだけが表示されます。",
  superGrok: (apiAvailable) =>
    apiAvailable
      ? "SuperGrokのサブスクリプションは接続できません。xAIの規約では、Piでの利用が認められるかどうかが明確でないためです。GrokはAPIキーで接続できます。"
      : "SuperGrokのサブスクリプションは接続できません。xAIの規約では、Piでの利用が認められるかどうかが明確でないためです。",
  bills: (name) => `料金は${name}からあなたに請求されます。`,
  serviceSite: "プロバイダーのサイト",
  serviceLink: (name) => `プロバイダーのサイトを開く：${name}`,
  region: "アカウントのリージョン",
  providerId: "PiのプロバイダーID",
  connectedRegion: (region) => `${region}（接続済み）`,
  qwenConflict:
    "接続できるQwen Token Planは、リージョンごとに1つだけです。別のプランを接続する前に、現在のプランを外してください。",
  conflict:
    "このプロバイダーには、別の種類の認証情報がすでに保存されています。キーは変更していません。",
  qwenLimit: "接続できるQwen Token Planは、リージョンごとに1つだけです。",
  notOffered: "この接続は、この設定画面からは追加し直せません。",
  retry: "再確認",
  catalogFailed: "利用できるプロバイダーを確認できませんでした。",
  loading: "利用できるプロバイダーを確認しています…",
  add: (name) => `${name}を接続`,
  plan: { personal: "個人プラン", team: "チームプラン" },
});
