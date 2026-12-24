import { locale } from "../../../i18n";
import { serverVersionText } from "../../serverVersion";

export default locale("ja", serverVersionText, {
  missing: "取得できませんでした",
  older: "このタブは古いバージョンで動作しています。",
  reload: "再読み込み",
  current: "このタブは最新です。",
  unchecked: "このタブのバージョンはまだ確認していません。",
  version: "バージョン",
  desc: "サーバーで現在動いているバージョン。",
  line: (version) => <>サーバーのバージョン：{version}</>,
});
