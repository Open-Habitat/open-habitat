import { locale } from "../../../i18n";
import { upgradeNoticeText } from "../../upgradeNotice";

export default locale("zh-CN", upgradeNoticeText, {
  countdown: {
    title: (at, minutes) =>
      minutes <= 1
        ? `Habitat将于${at}更新，还有不到一分钟`
        : `Habitat将于${at}更新，还有约${minutes}分钟`,
    detail:
      "届时智能体会短暂停止，并在更新后继续工作。你的草稿会保留，已发送但仍在等待的消息会在更新后送达。",
    short: (at) => `${at}更新`,
  },
  starting: {
    title: "更新即将开始",
    detail:
      "Habitat会在几分钟后重新启动。页面会自动重新连接；请勿重新发送尚未完成发送的消息。",
  },
  withdrawn: {
    title: "更新已取消",
    detail: "Habitat会继续使用当前版本。",
  },
  unknown: {
    title: "更新状态未知",
    detail: "Habitat目前无法确定已宣布的更新是否会继续。",
  },
  dismiss: "关闭",
  habitat: "Habitat",
  told: (version, at) =>
    `已告知智能体将于${at}更新到版本${version}：届时智能体会停止并重新启动。`,
  toldIdle: (version, at) =>
    `已告知智能体将于${at}更新到版本${version}，因为届时它的以下后台任务会停止：`,
});
