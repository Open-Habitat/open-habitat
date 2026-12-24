import { locale } from "../../../i18n";
import { railStateMotionText } from "../../railStateMotion";

export default locale("ja", railStateMotionText, {
  changed: (n: number) => `${n}件の会話の状態が変わりました`,
  arrival: (name: string, state: string) => `${name} · ${state}`,
});
