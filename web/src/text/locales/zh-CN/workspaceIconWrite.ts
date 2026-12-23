import { locale } from "../../../i18n";
import { workspaceIconWriteText } from "../../workspaceIconWrite";

export default locale("zh-CN", workspaceIconWriteText, {
  refusals: {
    icon_invalid: "图标未保存：该值不是有效的图标。",
    icon_config_unsupported:
      "图标未保存：页面无法逐行编辑当前格式的.open-habitat.yaml。请自行编辑icon行。",
    workspace_busy: "图标未保存：工作区正在进行另一项更改。请稍后重试。",
    workspace_changed:
      "图标未保存：工作区发生了变化。请重新加载页面，然后重试。",
  },
  commitNotes: {
    uncommitted: "图标已保存，但更改尚未提交。你可以让智能体提交这些更改。",
    commit_failed:
      "图标已保存到.open-habitat.yaml，但Git没有接受提交。该文件仍待提交。",
  },
  refused: "图标未保存。",
  uncertain: "无法确认图标是否已保存。页面会重新读取状态。",
});
