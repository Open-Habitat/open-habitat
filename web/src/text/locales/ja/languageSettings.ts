import { locale } from "../../../i18n";
import { languageSettingsText } from "../../languageSettings";

export default locale("ja", languageSettingsText, {
  label: "言語",
  desc: "表示言語。自分のすべてのデバイスに適用されます。「システムに合わせる」では、サーバーの既定の言語、次にブラウザの言語に従います。",
  system: "システムに合わせる",
  systemNote: "サーバーの既定、次にブラウザの言語。",
  serverSystemNote: "それぞれのブラウザの言語に従います。",
  notes: {
    fi: "フィンランド語の表示。",
    "en-US": "アメリカ英語のつづりと数値の形式。",
    "en-GB": "イギリス英語のつづりと数値の形式。",
    "zh-CN": "簡体字中国語。",
    "zh-TW": "繁体字中国語、台湾の用語。",
    ja: "日本語の表示。",
  },
  beta: (note) => `${note}Beta：AIによる下訳で、母語話者による確認中です。`,
  error:
    "言語の設定を確認できませんでした。やり直す前に、保存済みの設定を読み込み直してください。",
  reload: "保存済みの選択を読み込む",
  serverLabel: "既定の言語",
  serverDesc:
    "自分で言語を選んでいないユーザーと、サインインページに使う言語。「システムに合わせる」では、それぞれのブラウザの言語に従います。",
  serverError: "既定の言語を保存できませんでした。もう一度お試しください。",
});
