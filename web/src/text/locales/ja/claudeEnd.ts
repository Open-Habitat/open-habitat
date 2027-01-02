import { locale } from "../../../i18n";
import { claudeEndText } from "../../claudeEnd";

export default locale("ja", claudeEndText, {
  bell: "Claudeにサインイン",
  phone: "サインイン",
  byDay: (day) => `${day}までにClaudeにサインインし直してください`,
  byToday: "今日中にClaudeにサインインし直してください",
  anyDay: "Claudeのサインインはいつ切れてもおかしくありません",
  mayHaveEnded: "Claudeのサインインが切れている可能性があります",
  afterDay: "この日を過ぎると、Claudeが応答しなくなることがあります。",
  afterEnd: "サインインが切れると、Claudeは応答しなくなります。",
  renew: "サインインし直す",
  renewed: (day) =>
    `Claudeにサインインしました。次回は${day}までにサインインし直してください。`,
  scheduleTitle:
    "Claudeのサインイン状態がスケジュール実行に影響する可能性があります",
  scheduleEnded: "Claudeのサインインが切れています",
  scheduleWhen: (name, day) => `${name}（${day}）`,
  scheduleRisk: "実行前にClaudeのサインインが切れる可能性があります",
  scheduleStopped: "Claudeのサインインが切れているため実行されません",
  scheduleFallback: "Claudeのサインインが切れている場合は代替モデルを試します",
});
