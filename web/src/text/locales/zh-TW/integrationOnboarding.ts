import { locale } from "../../../i18n";
import { integrationOnboardingText } from "../../integrationOnboarding";

export default locale("zh-TW", integrationOnboardingText, {
  eyebrow: "初始設定",
  title: (name) => `連接${name}`,
  required: (name) =>
    `管理員要求你先連接${name}帳號再繼續，讓你的代理能使用其中的資料。`,
  optional: (name, _gen, place) =>
    `你的代理可以使用${name}中的資料。你也可以先略過，之後再到「設定 › ${place}」連接帳號。`,
  continue: "繼續",
  continueWithout: "不連接帳號，直接繼續",
});
