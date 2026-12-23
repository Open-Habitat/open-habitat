import { locale } from "../../../i18n";
import { sectionFilterText } from "../../sectionFilter";

export default locale("zh-TW", sectionFilterText, {
  narrowed: (shown, all) => `${shown}/${all}，共${all}個`,
  menu: {
    yours: "按工作區篩選「輪到你」",
    running: "按工作區篩選「正在執行」",
  },
  workspaces: "工作區",
  all: "全部",
  done: "完成",
  notSaved: "未能儲存選擇。請重試。",
  emptyNarrowed: (workspace) => `沒有來自${workspace}的內容。`,
  showAll: (count) => `顯示全部（${count}）`,
  kept: "已開啟，不在篩選範圍內",
});
