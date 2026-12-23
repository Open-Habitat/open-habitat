import { locale } from "../../../i18n";
import { toolOutcomeActionText, toolOutcomeText } from "../../toolOutcome";

export default locale("zh-CN", toolOutcomeText, {
  microsoft_not_allowed:
    "你的设置不允许智能体执行此操作，因此未向Microsoft发送任何请求。",
  microsoft_not_granted:
    "你的组织未在Microsoft中授予此权限，因此未发送任何请求。",
  microsoft_sign_in_required:
    "你需要重新登录Microsoft，因此未向Microsoft发送任何请求。",
  microsoft_write_unknown:
    "Microsoft未确认此更改。更改可能已经生效。请先检查结果，再决定是否重试。",
  microsoft_read_failed: "未能从Microsoft读取到结果。",
  microsoft_start_failed: "Microsoft工具无法启动。请在“集成”中检查账号连接。",
  microsoft_queue_full: "Microsoft连接的请求队列已满。",
  signal_delivery_unknown:
    "Signal未确认消息是否已发送。请先检查消息，再决定是否重新发送。",
  whatsapp_delivery_unknown:
    "WhatsApp未确认消息是否已发送。请先检查消息，再决定是否重新发送。",
});

locale("zh-CN", toolOutcomeActionText, {
  microsoft_not_allowed: "更改设置",
  microsoft_not_granted: "查看连接",
  microsoft_sign_in_required: "重新登录",
});
