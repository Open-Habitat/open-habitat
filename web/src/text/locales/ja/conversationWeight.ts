import { locale } from "../../../i18n";
import { conversationWeightText } from "../../conversationWeight";

export default locale("ja", conversationWeightText, {
  nearTitle: "会話が大きくなっています",
  near: (size) =>
    `この会話はすでに${size}あり、その大半は画像です。512 MBを超えると、以前のメッセージの読み込みが遅くなり、エージェントの再開にも時間がかかります。`,
  nearShort: (size) =>
    `この会話はすでに${size}あります。512 MBを超えると遅くなります。`,
  heavyTitle: "会話が非常に大きくなっています",
  heavy: (size) =>
    `この会話は${size}あるため、最新のメッセージから開きます。以前のメッセージの読み込みは遅く、エージェントの再開にも時間がかかります。新しい会話で続けてください。この会話は引き続き読むことができ、アーカイブもできます。`,
  heavyShort: (size) =>
    `${size}：以前のメッセージの読み込みが遅くなっています。新しい会話で続けてください。`,
  newConversation: "新しい会話",
  dismiss: "了解",
});
