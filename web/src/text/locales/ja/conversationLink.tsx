import { formatNumber, locale } from "../../../i18n";
import { conversationLinkText } from "../../conversationLink";

export default locale("ja", conversationLinkText, {
  mark: "リンクからのメッセージです。まだ何も送信していません。",
  markGroup: "リンクからのメッセージ",
  remove: "リンクのメッセージを削除",
  cardHead:
    "リンクからのメッセージです。メッセージ欄に書きかけのメッセージがあるため、置き換えていません。",
  append: "自分のメッセージの後ろに追加",
  replace: "置き換える",
  dismiss: "破棄",
  offTitle: "リンクのメッセージは入力していません",
  offBody: (workspace) => (
    <>
      会話リンクは許可されていないため、リンクはワークスペース「{workspace}
      」で新しい会話を開いただけです。設定で許可すると、設定を閉じたときにメッセージがメッセージ欄に入ります。
    </>
  ),
  openSetting: "設定を開く",
  hiddenTitle: "ワークスペースは非表示です",
  hiddenBody: (workspace) => (
    <>
      リンク先は、非表示のワークスペース「{workspace}
      」です。このまま会話を始められます。再表示しない限り、ワークスペースは非表示のままです。
    </>
  ),
  restore: "ワークスペースを再表示",
  droppedTitle: "リンクのメッセージを除外しました",
  droppedLong: (length, limit) =>
    `メッセージは${formatNumber(length)}文字ありました。リンクのメッセージは${formatNumber(limit)}文字までです。指示の一部だけでは全体と意味が変わることがあるため、まったく表示していません。`,
  droppedCut:
    "リンクが途中で切れていたため、メッセージが完全ではありませんでした。指示の一部だけでは全体と意味が変わることがあるため、まったく表示していません。",
  missingTitle: "ワークスペースが見つかりません",
  missingBody: (workspace, kept) => (
    <>
      リンクはワークスペース「{workspace}
      」で新しい会話を開くものですが、その名前のワークスペースは自分のアカウントにありません。
      {kept ? "リンクのメッセージは下に残っています。" : null}
    </>
  ),
  copy: "メッセージをコピー",
  copied: "メッセージをコピーしました",
  notCopied: "メッセージをコピーできませんでした",
  otherWithMessage: "このメッセージを使って別のワークスペースで開始",
  other: "別のワークスペースで新しい会話を開始",
  noOther: "ほかのワークスペースはありません。",
  opening: "リンクを開いています…",
  signInTitle: "サインインするとリンク先に進みます",
  signInBody: (workspace) => (
    <>
      ワークスペース「{workspace}
      」での新しい会話です。サインインの間、リンクのメッセージはこのブラウザに保存され、サインインサービスには渡りません。
    </>
  ),
});
