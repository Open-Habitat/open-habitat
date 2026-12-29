import { locale } from "../../../i18n";
import { experimentalFeaturesText } from "../../experimentalFeatures";

export default locale("ja", experimentalFeaturesText, {
  features: {
    "taskfleet-owner-pi": {
      name: "自分だけのPi試用",
      desc: "自分だけが開ける別の会話でPiを試します。",
      where: "自分のワークスペースのページ。試用できる場合に表示します。",
      shows:
        "メッセージと、1回限りの許可リクエスト。ほかの人は招待できません。",
      needs:
        "サーバーがこの試用に対応している必要があります。通常のPiの会話は変わりません。",
      caption: "自分だけのPi試用",
    },
    "antigravity-conversations": {
      name: "Antigravityの会話",
      desc: "自分のワークスペースの会話で、GoogleのエージェントAntigravityを試します。既定のエージェントはPiのままです。",
      where: "新しい会話のモデルを選ぶところ。",
      shows: "返信、ツール、許可リクエスト。会話にほかの人は招待できません。",
      needs:
        "自分のインストール環境で、自分のアカウントでのみ使ってください。AntigravityのCLIをインストールし、HabitatではなくCLIでサインインします。この実験的機能をオフにすると、Antigravityの会話は停止します。",
      caption: "Antigravity",
    },
    "microsoft-protected": {
      name: "保護されたMicrosoft接続",
      desc: "エージェントに見られずにMicrosoftにサインインし、エージェントができることを決めます。",
      where: "「設定 › エージェント用データ › 保護されたMicrosoft接続」。",
      shows:
        "このバージョンでエージェントができるのは、SharePointのファイルの検索とダウンロード、メールの閲覧、下書きの作成です。メッセージは送信できません。それぞれを個別に許可します。最初はどれも許可されていません。",
      needs:
        "管理者が所属組織を承認している必要があります。現在のMicrosoft接続は変わりません。この実験的機能をオフにすると接続は表示されなくなりますが、解除はされません。",
      caption: "エージェントができること",
    },
    "microsoft-folder-pin": {
      name: "サーバー上のMicrosoftフォルダ",
      desc: "Microsoft接続ごとに、OneDriveまたはSharePointのフォルダを1つサーバーに置いておきます。",
      where: "「設定 › エージェント用データ」のMicrosoftアカウントのカード。",
      shows:
        "フォルダを選び、必要な容量を確認し、コピーの進み具合を見られます。同期をやめても、サーバーのコピーは残せます。",
      needs:
        "Microsoftの職場アカウントのファイルへのアクセス権と、サーバーの空き容量。この実験的機能を非表示にしても、すでに同期中のフォルダの同期は止まりません。",
      caption: "サーバー上のフォルダ",
    },
    "schedule-continuation": {
      name: "同じ会話で続けるスケジュール",
      desc: "スケジュールの実行を同じ会話で続けます。",
      where: "スケジュールのページの「会話」。",
      shows: "会話ごとの実行一覧と、以前のメッセージをまとめた編集可能なメモ。",
      needs:
        "スケジュールごとに設定します。共有済みまたはアーカイブ済みの会話には新しい実行が追加されません。",
      caption: "同じ会話で続ける",
    },
    "side-answer": {
      name: "補足回答",
      desc: "作業の途中で、横から1つ質問します。回答はメッセージ欄の上に表示され、エージェントの作業を中断しません。",
      where:
        "エージェントが作業しているときのメッセージ欄の上にある「横で質問」ボタンと、欄内の/asideコマンド。",
      shows:
        "質問、待機中、回答を欄の上のカードに表示します。回答をメッセージ欄へ入れるかカードを閉じられます。閉じた回答は次のメッセージまで開き直せます。",
      needs:
        "会話のモデルと思考レベル、そしてあなた自身の利用枠を使います。ファイルは変更しません。Claudeのサブスクリプションではファイルを読み込めません。",
      caption: "補足回答",
    },
  },
  picture: {
    folder: "月の庭のスケッチ",
    scheduleConversation: "温室の週次点検",
    trialMessage: "袋ごとに種の数を数えて。",
    trialAction: "種.csvを読み取る",
    sideQuestion: "レポートはどこに保存しましたか？",
    sideReply: "docsフォルダです。",
  },
  reload: "保存済みの選択を読み込む",
  intro:
    "未完成ですが、すでに試せる機能です。今後、変更や廃止の可能性があります。選択はアカウントに保存され、自分のすべてのデバイスに適用されます。",
  readError:
    "選択を読み込めませんでした。保存した選択をもう一度読み込んでください。",
  off: "オフ",
  on: "オン",
  writeError:
    "選択を保存できませんでした。もう一度試す前に、保存した選択を読み込んでください。",
  where: "場所",
  shows: "表示内容",
  needs: "条件",
  coming: "このバージョンでは利用できません。",
  pausedByRule:
    "管理者がこのサーバーでこの実験的機能を許可していないため、一時停止中です。選択は残っていて、許可されるとまた有効になります。",
});
