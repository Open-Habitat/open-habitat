import { locale } from "../../../i18n";
import { zoomText } from "../../zoom";

export default locale("ja", zoomText, {
  ownAccount: "自分のZoomアカウント",
  experiment: "試験機能",
  revoke:
    "Zoom側でもアクセス権の取り消しを試みます。作成済みのミーティングはZoomに残ります。",
  revokeFailed:
    "Habitatから接続を削除しましたが、Zoomでアクセス権を取り消せたか確認できませんでした。Zoomでアプリのアクセス権を削除してください。",
  setup:
    "ユーザーが認可する非公開のZoom General Appを作成します。「Use Public Client OAuth」を有効にし、公開クライアントにリダイレクトURLを登録して、下のスコープを選択してください。ここには公開クライアントIDだけを貼り付けます。",
  siteOff:
    "ユーザー設定からZoomが消え、エージェントは使えなくなります。Zoomのミーティングやアクセス権は削除されません。",
  invalidID: "公開クライアントIDを確認してください。",
  replace: "IDを変更すると、各ユーザーはZoomにサインインし直す必要があります。",
});
