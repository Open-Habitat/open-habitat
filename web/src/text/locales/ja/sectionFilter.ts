import { locale } from "../../../i18n";
import { sectionFilterText } from "../../sectionFilter";

export default locale("ja", sectionFilterText, {
  narrowed: (shown, all) => `${all}件中${shown}件`,
  menu: {
    yours: "「あなたの番」をワークスペースで絞り込む",
    running: "「実行中」をワークスペースで絞り込む",
  },
  workspaces: "ワークスペース",
  all: "すべて",
  done: "完了",
  notSaved: "選択を保存できませんでした。もう一度お試しください。",
  emptyNarrowed: (workspace) => `${workspace}の会話はありません。`,
  showAll: (count) => `すべて表示（${count}）`,
  kept: "表示中、絞り込みの対象外",
});
