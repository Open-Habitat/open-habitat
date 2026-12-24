import { locale } from "../../../i18n";
import { viewOfferText } from "../../viewOffer";

export default locale("ja", viewOfferText, {
  bytes: (n) => `${n} B`,
  kilobytes: (n) => `${n} KB`,
  megabytes: (n) => `${n} MB`,
  label: (title) => `エージェントが作ったビュー：${title}`,
  failed:
    "ビューを開けませんでした。削除されたか、接続が切れた可能性があります。",
});
