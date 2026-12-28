import { locale } from "../../../i18n";
import { defaultModelUpdateText } from "../../defaultModelUpdate";

export default locale("zh-CN", defaultModelUpdateText, {
  offer: (model) => `${model} 已可用。不切换的话，默认模型将保持不变。`,
  moved: (from, to) =>
    `Habitat 将它设置的默认模型从 ${from} 更新为 ${to}。思考级别不变。`,
  accept: "切换默认模型",
  undo: "恢复原来的模型",
  dismiss: "关闭通知",
  retry: "无法确认你的选择。请重试。",
});
