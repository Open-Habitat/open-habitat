import { locale } from "../../../i18n";
import { speechSettingsText } from "../../speechSettings";

export default locale("ja", speechSettingsText, {
  savedEu: "キーを保存しました。SonioxのEUリージョンで受け付けられました。",
  savedUs:
    "キーを保存しました。既定のEUリージョンではなく、Sonioxの米国リージョンで受け付けられました。",
  fromConsole: "Sonioxのコンソール",
  rejected: (link) => (
    <>
      キーは保存していません。SonioxのEUと米国のどちらのリージョンにもないため、間違っているか、取り消されたキーです。新しいキーを
      {link}
      で取得してください。
    </>
  ),
  unavailable:
    "Sonioxに接続できなかったため、キーは保存していません。少し待ってからもう一度お試しください。",
  limit:
    "Sonioxの使用上限に達したため、キーは保存していません。少し待ってからもう一度お試しください。",
  apiKey: "SonioxのAPIキー",
  notKey: "Sonioxのキーではないようです。",
  cancel: "キャンセル",
  save: "保存",
  more: "権限と保管",
  permissions:
    "Sonioxのコンソールでキーに必要な権限は、Temporary API keysとSpeech-to-text, real-timeだけです。",
  reading: "Sonioxのキーを読み取っています…",
  readFailed: "Sonioxのキーを読み取れませんでした。",
  reload: "再読み込み",
  key: "Sonioxのキー",
  none: "キーがありません。音声入力にはキーが必要です。",
  admins: (suffix, region) => `管理者のキー …${suffix}（${region}）。`,
  own: (suffix, region) => `自分のキー …${suffix}（${region}）。`,
  addOwn: "自分のキーを追加",
  replace: "キーを変更",
  remove: "削除",
  saveNote:
    "保存するときに、Sonioxでキーを確認し、リージョンを判別します。保存したキーは二度と表示されません。",
  uncertain:
    "Sonioxのキーの変更を確認できませんでした。キーの状態を確認してください。",
  stored: (file) => (
    <>
      キーはファイル{file}
      に保存され、自分のエージェントはこのキーを使えます。
    </>
  ),
  given: {
    seeded: "人にキーを配布",
    replaced: "人のキーを以前のものから新しいものに交換",
    already_current: "人にはすでに配布済み",
    kept: "人は自分のキーを使用",
    not_reached: "人には届かず",
    unknown: "人は結果を確認できず",
  },
  siteReading: "音声入力のキーを読み取っています…",
  siteReadFailed: "音声入力のキーを読み取れませんでした。",
  siteIntro:
    "自分のキーを持っていない全員が、音声入力にこのキーを使います。利用料金はあなたに請求されます。",
  siteKey: "共有Sonioxキー",
  siteKeyState: (suffix, region, date) =>
    `…${suffix}（${region}）、${date}から使用中。`,
  siteNone: "共有キーはありません。",
  giving: "キーを確認し、参加済みのユーザーに配布しています…",
  missed: "届かなかったユーザーには、キーをもう一度保存すると配布されます。",
  siteCopy:
    "全員のホームディレクトリにキーのコピーが置かれ、各ユーザーのエージェントもそのキーを使えます。コピーを無効にするには、Sonioxのコンソールでキーを変更するしかありません。",
  siteJoined:
    "参加済みのユーザーにはすぐに、新しいユーザーには最初のサインイン時にキーが配布されます。",
  siteLimit: "同時に音声入力できる数の上限は、キーを使う全員で共有します。",
});
