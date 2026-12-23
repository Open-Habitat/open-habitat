import { locale } from "../../../i18n";
import { integrationOnboardingText } from "../../integrationOnboarding";

export default locale("zh-CN", integrationOnboardingText, {
  eyebrow: "入门设置",
  title: (name) => `连接${name}`,
  required: (name) =>
    `管理员要求你先连接${name}账号再继续，以便你的智能体使用其中的数据。`,
  optional: (name, _gen, place) =>
    `你的智能体可以使用${name}中的数据。你也可以暂不连接并继续，以后再到“设置 › ${place}”中连接账号。`,
  continue: "继续",
  continueWithout: "不连接账号并继续",
});
