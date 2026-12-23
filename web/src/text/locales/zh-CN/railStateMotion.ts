import { locale } from "../../../i18n";
import { railStateMotionText } from "../../railStateMotion";

export default locale("zh-CN", railStateMotionText, {
  changed: (n: number) => `${n}个对话的状态已更改`,
  arrival: (name: string, state: string) => `${name} · ${state}`,
});
