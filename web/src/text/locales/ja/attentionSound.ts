import { locale } from "../../../i18n";
import { attentionSoundText } from "../../attentionSound";

export default locale("ja", attentionSoundText, {
  sounds: {
    kalimba: ["カリンバ", "親指ピアノの3つの音。"],
    marimba: ["マリンバ", "木の音板を3回たたく音。"],
    vibrafoni: ["ビブラフォン", "2枚の金属音板のやわらかなビブラート。"],
    "tunnus-puu": ["モチーフ（木）", "マリンバで奏でるHabitatのモチーフ。"],
    pisara: ["しずく", "水面に落ちるしずく。"],
    lasit: ["グラス", "2つのグラスが触れ合う音。"],
    tuulikello: ["チャイム", "風に揺れる5本の管。"],
    kuplat: ["泡", "水面に上がってくる泡。"],
    kulho: ["ボウル", "低く響くシンギングボウル。"],
    jaapuikot: ["つらら", "3本のつららが鳴る澄んだ音。"],
  },
  intro:
    "サウンドをオンにすると、エージェントが作業を終えたときや対応が必要なときに、Habitatが短い音を鳴らします。複数のデバイスでHabitatを開いている場合、音は最後に使ったデバイスだけで鳴り、別のデバイスを使うか、そのデバイスのタブを閉じるかスリープするまで続きます。どのデバイスもまだ使っていないときは、開いているすべてのデバイスで鳴ります。ブラウザを閉じていると鳴りません。",
  on: "サウンド",
  onDesc: "初期状態ではオフです。自分のすべてのデバイスに適用されます。",
  off: "オフ",
  onLabel: "オン",
  sound: "音の種類",
  soundDesc:
    "押すと再生され、その音が選ばれます。ワークスペースに個別の音がある場合は、そちらが優先されます。",
  playing: "再生中",
  selected: "選択中",
  tileLabel: (name: string, desc: string) => `${name}。${desc}`,
  length: "音の長さ",
  lengthDesc:
    "すべての音に共通の設定です。短い音は約0.7秒、長い音は約1.4秒で、余韻が残ります。",
  short: "短い",
  long: "長い",
  when: "鳴らすタイミング",
  inView: "表示中の会話",
  inViewDesc:
    "その会話をすでに表示しているときは鳴りません。別の会話を開いているときや、Habitatがバックグラウンドにあるときに鳴ります。",
  inViewQuiet: "鳴らさない",
  inViewPlays: "それでも鳴らす",
  night: "夜間は鳴らさない",
  nightDesc:
    "選んだ時間帯は、デバイスの時計に合わせてHabitatの音を鳴らしません。Habitatはシステムの通知を送信しないため、ほかのアプリやブラウザ自体の音はこの設定では消えません。ダークテーマは音に影響しません。",
  nightStart: "開始",
  nightEnd: "終了",
  clockHour: (time: string) => time,
  quietHere: "このデバイスでは音が鳴りません",
  quietReasons: (n: number) =>
    n === 1 ? "理由：" : `理由は${n}つあります。すべて解消すると音が鳴ります：`,
  offReason: "すべてのデバイスでオフになっています",
  mutedReason: "このデバイスは消音中です",
  nightReason: (start: string, end: string) =>
    `夜間のため、${start}〜${end}は鳴りません`,
  offRedundant: "サウンドをオンにするまで影響しません",
  enableSounds: "サウンドをオンにする",
  unmute: "消音を解除",
  nightOff: "夜間の消音をオフにする",
  nightSettings: "時間帯を変更",
  previewNight:
    "試聴は夜間でも再生されます。エージェントの音は鳴らないままです。",
  testNight: "テスト音は夜間でも鳴ります。",
  workspaces: "ワークスペースごとの音",
  workspacesDesc:
    "ワークスペースごとに音を変えると、どれが終わったかを音で区別できます。同じ10種類の音から選びます。",
  noWorkspaces: "まだワークスペースはありません。",
  sameAsDefault: (name: string) => `上と同じ（${name}）`,
  workspaceLabel: (workspace: string) => `ワークスペース「${workspace}」の音`,
  listenWorkspace: (workspace: string) =>
    `ワークスペース「${workspace}」の音を試聴`,
  device: "このデバイス",
  deviceDesc:
    "このブラウザだけに適用されます。アカウントメニューの「サウンド」でも同じ消音を切り替えられます。",
  mute: "このデバイスのサウンド",
  muteDesc:
    "たとえば、同じ会話をコンピューターで開いているときに、スマートフォンを消音できます。",
  plays: "鳴らす",
  quiet: "鳴らさない",
  volume: "音量",
  test: "音をテスト",
  mutedNote: "このデバイスは消音中です。ほかのデバイスでは引き続き鳴ります。",
  offNote: "すべてのデバイスでサウンドがオフです。試聴はできます。",
  readError: "サウンドの設定を読み込めませんでした。もう一度お試しください。",
  writeError: "選択を保存できませんでした。もう一度お試しください。",
  retry: "再試行",
  menuRow: "サウンド",
  menuScope: "このデバイスのみ",
  menuDetails: "サウンドの設定",
  stateMuted: "このデバイスでは鳴りません",
  stateNight: (time: string) => `夜間：${time}まで鳴りません`,
  menuOf: (account: string, state: string) => `${account}、${state}`,
  strip: "ワークスペースの設定",
  stripIcon: "アイコン",
  stripName: "名前",
  stripSound: "音",
  iconFrom: {
    derived: "名前から",
    letters: "文字",
    emoji: "絵文字",
    logo: "ロゴ",
  },
  nameLabel: (name: string) => `表示名：${name}。変更`,
  nameField: "表示名",
  nameHint: (folder: string) =>
    `フォルダ${folder}の名前は変わりません。空欄にすると、フォルダ名の表示に戻ります。`,
  cancel: "キャンセル",
  save: "保存",
  soundLabel: (name: string, own: boolean) =>
    `ワークスペースの音：${name}${own ? "" : "（既定と同じ）"}。変更`,
  pickerTitle: "ワークスペースの音",
  pickerHelp: "押すとその音が選ばれます。▶は選ばずに再生します。",
  pickerDefault: "既定と同じ",
  pickerDefaultDetail: (name: string) =>
    `${name} · 既定の音に合わせて変わります`,
  preview: (name: string) => `「${name}」を試聴`,
  close: "閉じる",
  done: "完了",
  lengthNote: {
    short:
      "エージェントが作業を終えたときと同じ、短い音で再生します。長さは「設定」で、すべての音に共通で選びます。",
    long: "エージェントが作業を終えたときと同じ、長い音で再生します。長さは「設定」で、すべての音に共通で選びます。",
  },
});
