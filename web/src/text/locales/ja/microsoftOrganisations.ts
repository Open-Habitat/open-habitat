import { locale } from "../../../i18n";
import { microsoftOrganisationsText } from "../../microsoftOrganisations";

export default locale("ja", microsoftOrganisationsText, {
  orgsButton: "組織",
  orgsName: (n, names) => `組織、${n}件：${names}`,
  levelsName: (set, missing) =>
    missing
      ? `アクセスレベル、${set}。不足しているものを設定してください。`
      : `アクセスレベル、${set}`,

  dialogTitle: "Microsoft 365：組織",
  own: "自分の組織",
  ownUnnamed: "自分の組織",
  stateOwn: "アプリの作成時に承認済み",
  stateUnknown: "承認の有無はサーバーから確認できません",
  consentOpen: "承認",
  consentOf: (label) => `承認：${label}`,
  removeOf: (label) => `${label}を外す`,
  addOrg: "組織を追加",
  done: "完了",
  back: "戻る",
  cancel: "キャンセル",
  more: "詳しい情報",
  lessMore: "詳しい情報を隠す",
  moreList: [
    "これらの組織のユーザーは、Microsoft 365を接続できます。組織の名前は、このサーバーのユーザー全員に表示されます。",
    "このリストはセキュリティの境界ではありません。アプリは全組織で共通で、ユーザー自身のエージェントはHabitatを通さずにサインインできます。顧客のデータへのアクセスを制限するのは、顧客側のEntraです（Assignment required、承認の取り消し、ゲストアカウントの削除）。",
  ],
  noShared:
    "ほかの組織のユーザーが接続できるのは、複数組織用のアプリを設定したあとです（「アクセスレベル › 複数の組織」）。",
  listInvalid:
    "サーバーの組織リストが正しくないため、共通のアプリはどの組織でも使えません。修正できるのはサーバー上だけです。",
  setupOff: "ブラウザからの組織の変更は、サーバーの設定でオフになっています。",

  addTitle: "組織を追加",
  labelField: "名前",
  labelHint: "このサーバーのユーザーに表示されます。",
  tenantField: "Tenant ID",
  errLabel: "名前を入力してください。",
  errTenant: "Tenant ID（GUID）を入力してください。",
  errDuplicate: (label) => `すでにリストにあります：${label}。`,
  limitShort:
    "顧客のデータへのアクセスを制限するのは、このリストではなく、顧客自身のEntraです。",
  moreAdd: [
    "Tenant IDは、顧客のEntra admin centerのOverview › Tenant IDで確認できます。",
    "このリストが制御するのは、Habitatを通る経路だけです。アプリは全組織で共通で、ユーザー自身のエージェントやコマンドラインは、Habitatを通さずにそのサインインを使えます。",
  ],
  addSave: "追加",
  added: (label) => `${label}を追加しました。`,

  consentTitle: (label) => `承認：${label}`,
  consentLead: "顧客の管理者にこのメッセージを送ってください。",
  consentOwn: "自分の組織は、アプリを作成したときに承認済みです。",
  consentNone: "この組織用のアプリはまだないため、承認するものはありません。",
  publisherUnknown: "<自分の組織の名前>",
  messageLabel: "顧客の管理者へのメッセージ",
  messageCopy: "メッセージをコピー",
  teamsBox: "Teamsのメッセージの読み取りも依頼",
  teamsBoxHint:
    "オフにすると、リンクにTeamsのメッセージの権限が含まれません。メールとファイルは使えますが、Teamsは使えません。",
  linksTitle: "リンクのみ",
  linkCopy: (level) => `「${level}」のリンクをコピー`,
  copied: "コピーしました。",
  moreConsent: [
    "組織が承認したかどうかは、サーバーからは確認できません。最初のサインインでわかります。承認されていない場合は、サインインしたユーザーにメッセージとリンクが表示されます。",
    "一部のアクセスレベルだけを承認することもできます。",
    "Teamsのメッセージなど、アプリに新しい権限が加わった場合は、自分の組織を含むすべての組織がもう一度承認する必要があります。それまでは、以前の権限のまま接続を使えます。",
  ],
  message: (p) =>
    [
      "ご担当者様",
      "",
      `当方のユーザーが、自分に共有されているMicrosoft 365のデータへのアクセスを自分のAIエージェントに許可するためのアプリケーションについて、${p.org}での承認をお願いします。`,
      "",
      `発行元は${p.publisher}です。Microsoftの画面では「未確認」と表示される場合があります。権限は委任されたアクセス許可です。アプリケーションがアクセスできるのは、サインインしたユーザー本人がアクセスできる範囲だけです。`,
      "",
      ...(p.teams
        ? [
            "どのアクセスレベルにも、Teamsのメッセージの読み取りが含まれます（Chat.ReadとChannelMessage.Read.All、いずれも委任）。エージェントは、サインインしたユーザーがメンバーになっているチャットとチャネルのメッセージを読み取ります。これには、ほかの人がそのユーザーに書いたメッセージも含まれます。Microsoftの画面では、委任されたChannelMessage.Read.AllはRead user channel messagesと表示されます。Read all channel messagesはアプリケーションの許可の名前で、このアプリケーションはその許可を要求しません。「フルアクセス」では、エージェントはユーザーの名義でTeamsのメッセージを送信することもできます（ChatMessage.SendとChannelMessage.Send）。送信のたびに、事前に本人の許可を求めます。メッセージの内容は、メールと同じように、ユーザーのエージェントが使う言語モデルに渡されます。エージェントによるTeamsのメッセージの読み取りを希望されない場合は、お知らせください。その権限を含まないリンクをお送りします。",
            "",
          ]
        : [
            "以下のリンクにはTeamsのメッセージの権限が含まれていないため、エージェントはTeamsのチャットとチャネルにアクセスできません。",
            "",
          ]),
      "次のアクセスレベルのうち、1つ以上を承認してください：",
      ...p.links.map((l) => `${l.level}：${l.url}`),
      "",
      "承認にはCloud Application Administratorロールが必要です。承認すると、最後にMicrosoftの空白のページが表示されます。アプリケーションの利用の制限（Assignment required）や削除は、Enterprise applicationsで行えます。",
      "",
      "よろしくお願いいたします。",
      p.publisher,
    ].join("\n"),

  removeTitle: (label) => `${label}を外しますか？`,
  removeBody:
    "この組織のMicrosoft接続は、このサーバーで使えなくなります。Microsoft側では何も取り消されません。",
  removeOwn: "自分の組織のユーザーの接続も使えなくなります。",
  moreRemove: [
    "理由は各ユーザーのカードに表示されます。ファイルは各ユーザーのホームディレクトリに残ります。組織をもう一度追加すると、サインインし直さなくても接続が再開します。",
    "アクセスを完全に止められるのは、その組織の管理者だけです。",
  ],
  removeConfirm: "外す",
  removed: (label) => `${label}を外しました。`,

  waiting: "サーバーの応答を待っています…",
  uncertain:
    "サーバーが応答しなかったため、変更されたかどうか不明です。もう一度試す前に、情報を読み込み直してください。",
  reread: "読み込み直す",
});
