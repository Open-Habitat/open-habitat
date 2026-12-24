import { locale } from "../../../i18n";
import { agentNoticeText } from "../../agentNotice";

export default locale("ja", agentNoticeText, {
  label: "エージェントからのお知らせ",
  close: "お知らせを閉じる",
  notPersisted: "このお知らせは履歴に保存されませんでした。",
  persistenceUnknown: "履歴に保存できたか確認できませんでした。",
  temporary: "このお知らせは一時的なものです。",
});
