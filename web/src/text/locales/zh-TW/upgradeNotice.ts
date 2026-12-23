import { locale } from "../../../i18n";
import { upgradeNoticeText } from "../../upgradeNotice";

export default locale("zh-TW", upgradeNoticeText, {
  countdown: {
    title: (at, minutes) =>
      minutes <= 1
        ? `Habitat將於${at}更新，還有不到一分鐘`
        : `Habitat將於${at}更新，還有約${minutes}分鐘`,
    detail:
      "屆時代理會短暫停止，並在更新後繼續工作。你的草稿會保留，你也仍然可以傳送訊息。",
    short: (at) => `${at}更新`,
  },
  starting: {
    title: "更新即將開始",
    detail:
      "Habitat會在幾分鐘後重新啟動。頁面會自動重新連線；請勿重新傳送尚未完成傳送的訊息。",
  },
  withdrawn: {
    title: "更新已取消",
    detail: "Habitat會繼續使用目前版本。",
  },
  unknown: {
    title: "更新狀態未知",
    detail: "Habitat目前無法確定已宣佈的更新是否會繼續。",
  },
  dismiss: "關閉",
  habitat: "Habitat",
  told: (version, at) =>
    `已告知代理將於${at}更新到版本${version}：屆時代理會停止並重新啟動。`,
  toldIdle: (version, at) =>
    `已告知代理將於${at}更新到版本${version}，因為屆時它的以下背景任務會停止：`,
});
