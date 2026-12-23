import { locale } from "../../../i18n";
import { recapCardText } from "../../recapCard";

export default locale("zh-CN", recapCardText, {
  failures: {
    no_message: "此对话还没有消息。",
    no_model: "没有找到可用于生成进展摘要的已登录模型。",
    model_interactive_only:
      "未生成进展摘要：此模型仅用于对话。你可以在AI设置中为进展摘要另选模型。",
    capability_off: "未生成回顾：本站规则已暂停使用该模型。",
    model_error: "模型没有回应生成进展摘要的请求。",
    model_timeout: "模型没有及时回应。",
    model_incomplete: "模型的回复不完整。",
    invalid_response: "无法根据模型的回复生成进展摘要。",
    superseded: "进展摘要完成之前，对话又有了新内容。",
    busy: "上一份进展摘要仍在生成。",
    write_failed: "未能将进展摘要保存到对话中。",
    history_unavailable: "无法读取对话的历史记录。",
    command_unavailable: "智能体没有提供进展摘要功能。",
    controller_unavailable: "生成进展摘要时，与智能体的连接中断。",
    outcome_unknown: "智能体没有报告进展摘要的结果。",
    not_written: "进展摘要没有保存到对话中。",
  },
  timeoutAction:
    "请稍后重试。如果反复出现，请在设置中为进展摘要选择更快的模型。",
  unavailable: "连接或控制功能不可用。",
  pending: "正在生成进展摘要。",
  label: "对话的进展摘要",
  heading: "进展摘要",
  refresh: "刷新进展摘要",
  create: "生成进展摘要",
  settings: "进展摘要设置",
  dismiss: "关闭进展摘要",
  creating: "正在生成进展摘要",
  next: "下一步",
  empty: "继续之前，可以先生成一份简短的进展摘要。",
  unverifiable: "无法检查进展摘要。请重新加载页面。",
  uncertain: "无法确定进展摘要是否已生成。请重新加载页面查看。",
  failed: "未能生成进展摘要。",
  retry: "请重试。",
});
