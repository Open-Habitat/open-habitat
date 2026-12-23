import { locale } from "../../../i18n";
import { railStateMotionText } from "../../railStateMotion";

export default locale("zh-TW", railStateMotionText, {
  changed: (n: number) => `${n}個對話的狀態已變更`,
  arrival: (name: string, state: string) => `${name} · ${state}`,
});
