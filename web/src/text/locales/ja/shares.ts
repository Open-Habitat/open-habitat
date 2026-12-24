import { formatNumber, locale } from "../../../i18n";
import { sharesText } from "../../shares";

export default locale("ja", sharesText, {
  title: "成果物",
  summary: (pub, own, past, named) =>
    `公開${formatNumber(pub)}件、${named ? `選んだユーザーに共有${formatNumber(named)}件、` : ""}自分のみ${formatNumber(own)}件、公開終了または削除済み${formatNumber(past)}件`,
  filters: {
    all: "すべて",
    public: "公開",
    named: "選んだユーザー",
    private: "自分のみ",
    past: "公開終了",
  },
  empty: "まだ成果物はありません",
  emptyHelp:
    "エージェントから受け取ったビューとファイルがここに表示されます。自分だけのものも、リンクで共有したものも含みます。",
  loading: "成果物を読み込んでいます…",
  failed: "成果物を読み込めませんでした。",
  retry: "再試行",
  gone: "削除済みの項目",
  unknown: "会話を表示できません",
  archived: "アーカイブ済み",
  count: (n) => `成果物${formatNumber(n)}件`,
  shared: (date) => `${date}に作成`,
  from: "元の会話",
  ended: (date) => `${date}に公開終了`,
  hint: "公開が終わるまで、アドレスを知っている人は誰でも開けます。",
  address: "共有のアドレス",
  noMatches: "この分類の成果物はありません。",
});
