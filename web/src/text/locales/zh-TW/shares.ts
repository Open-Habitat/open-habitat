import { formatNumber, locale } from "../../../i18n";
import { sharesText } from "../../shares";

export default locale("zh-TW", sharesText, {
  title: "產出",
  summary: (pub: number, own: number, past: number, named: number) =>
    `${formatNumber(pub)}個公開，${named ? `${formatNumber(named)}個與選定的人共用，` : ""}${formatNumber(own)}個只有你能看，${formatNumber(past)}個已過期或移除`,
  filters: {
    all: "全部",
    public: "公開",
    named: "選定的人",
    private: "只有你",
    past: "已過期",
  },
  empty: "還沒有產出",
  emptyHelp:
    "代理提供給你的檢視畫面和檔案會顯示在這裡，不論是私人的，還是以連結分享的。",
  loading: "正在載入產出…",
  failed: "無法載入產出。",
  retry: "重試",
  gone: "項目已移除",
  unknown: "無法使用對話",
  archived: "已封存",
  count: (n: number) => `${formatNumber(n)}個產出`,
  shared: (date: string) => `建立於${date}`,
  from: "來自對話",
  ended: (date: string) => `已於${date}停止公開`,
  hint: "停止公開之前，任何有網址的人都能開啟這個項目。",
  address: "分享網址",
  noMatches: "這個分類中沒有產出。",
});
