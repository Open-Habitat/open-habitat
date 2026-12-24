import { locale } from "../../../i18n";
import { upgradeNoticeText } from "../../upgradeNotice";

export default locale("zh-TW", upgradeNoticeText, {
  countdown: {
    title: (at, minutes) =>
      minutes <= 1
        ? `Habitat將於${at}更新，剩不到一分鐘`
        : `Habitat將於${at}更新，大約還有${minutes}分鐘`,
    detail:
      "屆時代理會短暫停止，更新後再繼續。你的草稿會保留，已傳送但仍在等候的訊息會在更新後送達。",
    short: (at) => `${at}更新`,
  },
  starting: {
    title: "開始更新",
    detail:
      "Habitat會在幾分鐘後重新啟動。頁面會自動重新連線；請勿重新傳送尚未傳送完成的訊息。",
  },
  withdrawn: {
    title: "已取消更新",
    detail: "Habitat會繼續使用目前版本。",
  },
  unknown: {
    title: "更新狀態不明",
    detail: "Habitat目前無法得知先前公告的更新是否會進行。",
  },
  dismiss: "關閉",
  habitat: "Habitat",
  told: (version, at) =>
    `已告知代理，Habitat將於${at}更新至版本${version}：代理屆時會停止並重新啟動。`,
  toldIdle: (version, at) =>
    `已告知代理，Habitat將於${at}更新至版本${version}，因為下列背景工作屆時會停止：`,
});
