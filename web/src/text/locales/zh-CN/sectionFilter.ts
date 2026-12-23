import { locale } from "../../../i18n";
import { sectionFilterText } from "../../sectionFilter";

export default locale("zh-CN", sectionFilterText, {
  narrowed: (shown, all) => `${shown}/${all}，共${all}个`,
  menu: {
    yours: "按工作区筛选“轮到你”",
    running: "按工作区筛选“正在运行”",
  },
  workspaces: "工作区",
  all: "全部",
  done: "完成",
  notSaved: "未能保存选择。请重试。",
  emptyNarrowed: (workspace) => `没有来自${workspace}的内容。`,
  showAll: (count) => `显示全部（${count}）`,
  kept: "已打开，不在筛选范围内",
});
