import { locale } from "../../../i18n";
import { agentInstructionsText } from "../../agentInstructions";

export default locale("ja", agentInstructionsText, {
  heading: "エージェントへの指示",
  intro:
    "エージェントが会話の開始時に毎回読むメモです。同じことを何度も伝える必要がなくなります。",
  file: "ファイル",
  pi: "Piはこのファイルを読みます。",
  claudeImports: "Claudeは~/.claude/CLAUDE.mdを通じてこのファイルを読みます。",
  claudeOwn:
    "Claudeはこのファイルを読みません。~/.claude/CLAUDE.mdには独自の指示があり、このファイルへの参照がありません。",
  claudeNone: "ファイルを作成すると、Claudeもこのファイルを読みます。",
  claudeUnknown:
    "~/.claude/CLAUDE.mdを読み取れなかったため、Claudeがこのファイルを読むかどうかは不明です。",
  notYet: "まだありません",
  modified: (d: string) => `更新：${d}`,
  ownNote: "エージェントは既存の文章を上書きせず、変更を末尾に追加します。",
  editWithAgent: "エージェントと編集",
  writeWithAgent: "エージェントと作成",
  emptyTitle: "メモはまだありません。",
  emptyLead:
    "エージェントがいくつか質問してメモを書きます。「編集」タブで自分で書くこともできます。",
  editorLabel: "エージェントへの指示",
  loading: "指示を読み込んでいます",
  readError: "現在、指示を読み込めません。",
  retry: "再試行",
  unsupported:
    "~/.pi/agent/AGENTS.mdはここでは編集できません。リンクになっているか、複数の名前を持つか、プレーンテキストではありません。自分で直接編集するか、エージェントに頼んでください。",
  tooLarge:
    "~/.pi/agent/AGENTS.mdは大きすぎるため、ここでは編集できません（256 KiB超）。",
  saveUncertain:
    "保存できたか確認できません。もう一度保存する前に、ページを再読み込みして指示の内容を確認してください。",
  saveLogin:
    "サインインの有効期限が切れました。もう一度サインインしてから保存してください。",
  saveRefused:
    "指示は保存されませんでした。しばらくしてからもう一度お試しください。",
  back: "指示に戻る",
  doneLater: "あとで設定できます",
  doneLaterLead:
    "何も保存していません。必要になったら、どの会話からでもエージェントにメモの作成を頼めます。「設定 › アカウント › エージェントへの指示」からも作成できます。",
  enter: "Habitatへ進む",
  notes: {
    started: "会話が開きます",
    later: "あとで",
  },
});
