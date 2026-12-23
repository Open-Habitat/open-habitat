import { locale } from "../../../i18n";
import { integrationOnboardingText } from "../../integrationOnboarding";

export default locale("zh-TW", integrationOnboardingText, {
  eyebrow: "初始設定",
  title: (name) => `連線${name}`,
  required: (name) =>
    `管理員要求你先連線${name}帳號再繼續，以便你的代理使用其中的資料。`,
  optional: (name, _gen, place) =>
    `你的代理可以使用${name}中的資料。你也可以暫不連線並繼續，以後再到「設定 › ${place}」中連線帳號。`,
  continue: "繼續",
  continueWithout: "不連線帳號並繼續",
});
