import { formatNumber, locale } from "../../../i18n";
import { sharesText } from "../../shares";

export default locale("zh-TW", sharesText, {
  title: "產出",
  summary: (pub: number, own: number, past: number, named: number) =>
    `${formatNumber(pub)}個公開，${named ? `${formatNumber(named)}個與指定人員共享，` : ""}${formatNumber(own)}個僅自己可見，${formatNumber(past)}個已過期或移除`,
  filters: {
    all: "全部",
    public: "公開",
    named: "指定人員",
    private: "僅自己",
    past: "已過期",
  },
  empty: "還沒有產出",
  emptyHelp:
    "代理提供給你的檢視和檔案會顯示在這裡，無論是僅自己可見還是通過連結共享。",
  loading: "正在載入產出…",
  failed: "無法載入產出。",
  retry: "重試",
  gone: "內容已移除",
  unknown: "對話不可用",
  archived: "已封存",
  count: (n: number) => `${formatNumber(n)}個產出`,
  shared: (date: string) => `創建於${date}`,
  from: "來自對話",
  ended: (date: string) => `公開存取已於${date}結束`,
  hint: "在公開存取結束之前，任何擁有該地址的人都可以開啟此內容。",
  address: "共享地址",
  noMatches: "此分組中沒有產出。",
});
