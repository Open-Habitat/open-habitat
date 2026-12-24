import { locale } from "../../../i18n";
import { inviteText } from "../../serverInvites";

export default locale("ja", inviteText, {
  heading: "招待",
  invite: "招待",
  invitation: "招待",
  note: "招待する相手（任意）",
  noteLong: "メモを短くしてください。",
  admin: "管理者として招待",
  adminLink: "管理者への招待",
  duration: "リンクは1回だけ使えます。有効期間は72時間です。",
  mint: "招待リンクを作成",
  once: "今すぐリンクをコピーしてください。もう一度表示することはできません。",
  address: "招待リンク",
  copy: "リンクをコピー",
  copied: "コピーしました",
  done: "完了",
  cancel: "キャンセル",
  revoke: "招待を取り消す",
  refresh: "招待を更新",
  open: "未使用",
  used: "使用済み",
  revoked: "取り消し済み",
  expires: (date) => `${date}まで有効`,
  createdBy: (name) =>
    name ? `作成者：${name}` : "作成者の名前を取得できません",
  disabled:
    "このサーバーでは、サーバーの運用担当者が新しい招待を許可していません。",
  unavailable:
    "招待の状態を確認できませんでした。もう一度試す前に、一覧を更新してください。",
  full: "招待の一覧がいっぱいです。以前の招待の有効期限が切れると、新しいリンクを作成できます。",
});
