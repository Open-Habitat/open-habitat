import { locale } from "../../../i18n";
import { integrationOnboardingText } from "../../integrationOnboarding";

export default locale("ja", integrationOnboardingText, {
  eyebrow: "初期設定",
  title: (name) => `${name}を接続`,
  required: (name) =>
    `エージェントが${name}のデータを使えるように、続ける前に自分の${name}アカウントを接続するよう、管理者が求めています。`,
  optional: (name, _gen, place) =>
    `エージェントが${name}のデータを使えるようになります。接続せずに続けて、あとで「設定 › ${place}」でアカウントを接続することもできます。`,
  continue: "続ける",
  continueWithout: "アカウントなしで続ける",
});
