import { locale } from "../../../i18n";
import { schedulesText } from "../../schedules";

export default locale("ja", schedulesText, {
  title: "スケジュール",
  place: "予定",
  placeSaid: (n) => `予定、${n}件が要確認`,
  lead: (active, attention) =>
    `エージェントがスケジュールに沿って行う作業です。有効${active}件${attention ? `、要確認${attention}件` : ""}。新しいスケジュールは、どの会話からでもエージェントに頼んで作成できます。`,
  empty:
    "スケジュールはまだありません。定期的にしてほしいことを、どの会話からでもエージェントに頼めます。例：「毎週月曜日の朝に、READMEとスクリーンショットが今のアプリと合っているか確認して」。",
  disabled: {
    site_disabled:
      "管理者がこのサーバーのスケジュール実行をオフにしています。保存したスケジュールの確認、一時停止、削除は引き続きできます。",
    site_rules_unavailable:
      "スケジュール実行の制限を確認できませんでした。スケジュールは引き続き表示されます。もう一度試すか、管理者に相談してください。",
  },
  loading: "スケジュールを読み込んでいます…",
  loadFailed: "スケジュールを読み込めませんでした。",
  retry: "再試行",
  notFound: "このスケジュールは見つかりません。削除された可能性があります。",
  list: "スケジュール",
  isNew: "新規",
  runningBadge: "実行中",
  health: {
    ok: "有効",
    paused: "一時停止中",
    failed: "最新の実行が失敗",
    pausedFailures: "自動で一時停止",
    pausedModel: "モデル待ち",
  },
  runNow: "今すぐ実行",
  runAlready: "すでに実行中です",
  pause: "一時停止",
  resume: "再開",
  actions: (name) => `スケジュール「${name}」の操作`,
  change: "会話で変更",
  copyId: (id) => `ID ${id}をコピー`,
  remove: "削除…",
  back: "スケジュール",
  draft: (name, id) => `スケジュール「${name}」（${id}）を変更したい：`,
  weekdaysLong: [
    "日曜日",
    "月曜日",
    "火曜日",
    "水曜日",
    "木曜日",
    "金曜日",
    "土曜日",
  ],
  weekdaysShort: ["日", "月", "火", "水", "木", "金", "土"],
  daily: (t) => `毎日${t}`,
  weekdays: (t) => `平日の${t}`,
  weeklyOne: (d, t) => `毎週${d}の${t}`,
  weeklyMany: (days, t) => `毎週${days}の${t}`,
  monthly: (d, t) => `毎月${d}日の${t}`,
  clock: (hh, mm) => `${hh}:${mm}`,
  full: (weekday, date, time) => `${date}（${weekday}）${time}`,
  date: (d, m) => `${m}/${d}`,
  day: (weekday, date) => `${date}（${weekday}）`,
  nextRun: "次の実行",
  noRuns: {
    person: (day) =>
      `実行予定なし：${day ? `${day}に` : ""}自分で一時停止しました`,
    agent: (day) =>
      `実行予定なし：${day ? `${day}に` : ""}エージェントが一時停止しました`,
    failures: "実行予定なし：3回続けて失敗したため一時停止しました",
    workspace: "実行予定なし：ワークスペースが見つかりませんでした",
    model: "スケジュールを再開するまで実行されません",
    off: "実行予定なし：スケジュール実行はオフです",
  },
  inWorkspace: "ワークスペース",
  promptLabel: "毎回の実行は、スケジューラーのメッセージで始まります",
  scheduler: "スケジューラー",
  changePrompt: "会話で指示や時刻を変更",
  panes: { runs: "実行履歴", origin: "作成元", settings: "設定と上限" },
  runsNone: (first) =>
    first ? `実行はまだありません。初回は${first}` : "実行はまだありません",
  runsCount: (n) => `${n}回`,
  runsRunning: (head, previous) =>
    `${head} · 現在実行中${previous ? `、前回：${previous}` : ""}`,
  runsLatest: (head, latest) => `${head} · 最新：${latest}`,
  state: {
    waiting: "待機中",
    running: "実行中",
    done: "完了",
    asks: "質問あり",
    failed: "失敗",
    skipped: "スキップ",
  },
  late: "、遅れて開始",
  notStarted: "開始できませんでした",
  reason: {
    conversation_busy: "期限までに会話が空きませんでした",
    schedule_paused: "開始前にスケジュールが一時停止されました",
    continuation_paused: "開始前に会話の継続がオフになりました",
    smaller_loadout_or_larger_window:
      "このモデルの記憶には収まりません。ツールを減らすか、より多くの内容を扱えるモデルを選んでください。",
    missed:
      "Habitatは時刻どおりに実行を開始できませんでした。サーバーが動いていなかったか、実行がオフでした",
    previous_running: "前の実行がまだ続いていました",
    start_failed: "エージェントが起動しませんでした",
    turn_error: "失敗の原因は不明です",
    interrupted: "実行が中断されました",
    workspace_missing: "ワークスペースが見つかりませんでした",
    model_unavailable: "スケジュールのモデルまたは認証情報を利用できません",
    schedule_model_required:
      "既定のモデルを特定できなかったため、このスケジュールのモデルを選んでください",
    model_interactive_only:
      "スケジュールのモデルはチャットのみに対応しています",
    capacity: "作業中の会話がすでに多すぎました",
    capability_off: "サイトのルールにより、モデルは一時停止中です",
    site_disabled:
      "この実行が始まる前に、管理者がスケジュール実行を一時停止しました",
    site_rules_unavailable: "スケジュール実行の制限を確認できませんでした",
    start_unavailable: "会話を開始できませんでした",
  },
  noConversation: "会話なし",
  catchUp: (n) => `代わりに${n}回目を実行`,
  minutes: (m) => (m < 1 ? "1分未満" : `${m}分`),
  failure: {
    provider_usage_limit: "モデルプロバイダーの使用枠を使い切りました",
    provider_rate_limit: "モデルプロバイダーがリクエストを制限しました",
    provider_access_denied:
      "モデルプロバイダーがモデルの使用を許可しませんでした",
    window: {
      five_hour: "モデルプロバイダーの5時間の使用枠を使い切りました",
      seven_day: "モデルプロバイダーの1週間の使用枠を使い切りました",
    },
    event: {
      failed: "実行の失敗",
      next: "次の実行",
      reset: "使用枠のリセット",
    },
    resetFor: (model) => `${model}：使用枠のリセット`,
    timeUnknown: "失敗した時刻は不明です。",
    beforeReset:
      "次の実行は使用枠のリセットより前です。その実行が必要な場合は、使用枠が残っているモデルを選んでください。",
    afterReset:
      "使用枠は次の実行より前にリセットされます。次の実行を待つことができます。",
    usageAdvice:
      "使用枠のリセットを待つか、スケジュールに別のモデルを選んでください。",
    rateAdvice:
      "制限が続く場合は、プロバイダーの使用上限を確認するか、スケジュールに別のモデルを選んでください。",
    accessAdvice:
      "モデルプロバイダーにサインインしていることと、アカウントにそのモデルを使う権限があることを確認してください。",
    runAdvice:
      "「実行履歴」からこの実行の会話を開き、エラーの前にエージェントが何をしたか確認してください。",
    noRunAdvice: "次の実行の前に、スケジュールの設定を確認してください。",
    bothAdvice:
      "両方のモデルを利用できるか確認するか、スケジュールに別のモデルまたは予備モデルを選んでください。",
    advice: {
      workspace_missing:
        "スケジュールのワークスペースを利用できるか確認してください。",
      model_unavailable:
        "プロバイダーへのサインインを確認するか、スケジュールに別のモデルを選んでください。",
      schedule_model_required: "スケジュールのモデルを選んでください。",
      model_interactive_only:
        "スケジュール実行に対応したモデルを選んでください。",
      capacity: "実行中の会話のいくつかが終わるまで待ってください。",
    },
    acknowledge: "確認済みにする",
    note: "確認済みにすると、このお知らせだけが消えます。実行は履歴に残ります。",
    acknowledged:
      "失敗した実行を確認済みにしました。「実行履歴」には引き続き表示されます。",
    gone: "この実行は、もう実行履歴にありません。",
    saveFailed: "確認済みにできたかどうか確認できませんでした。",
  },
  conversation: {
    label: "会話",
    change: "変更",
    question: "次の実行はどこで開始しますか？",
    fresh: {
      name: "毎回新しい会話",
      description: "前回までのメッセージを引き継がずに開始します。",
    },
    continue: {
      name: "同じ会話で続ける",
      description:
        "前回の非公開の会話が開いていれば、そこで続けます。アーカイブまたは共有した場合は新しい会話を始めます。",
    },
    saved: "次の実行から変更が反映されます。",
    queued: "実行を受け付けました。会話が使用中なら待機します。",
    waiting: "会話が空くのを待っています。",
    noStart: "この実行の開始位置を開けません。",
    group: "会話",
    groupNote: "行を開くと、その実行の開始位置に移動します。",
    noteFailed: "メモを更新できませんでした。以前の記憶は変わっていません。",
    shortTail: "エージェントの記憶に原文のまま残ったのは3日分未満です。",
    noRoom: (model) =>
      model
        ? `${model} では通常の実行に必要な空きを確保できませんでした。`
        : "通常の実行に必要な空きを確保できませんでした。",
  },
  runsNote:
    "実行ごとに独立した会話になります。スケジュールを削除しても、それらの会話は削除されません。",
  runName: (n) => `${n}回目の実行`,
  openRun: (name, when, state) => `${name}、${when}、${state}：会話を開く`,
  madeIn: (at) => `${at}にエージェントが作成しました。作成した会話：`,
  madeOutside: (at) => `${at}に作成されました。`,
  changedIn: (at, what) => `最後の操作は${at}の${what}です。操作した会話：`,
  changedOutside: (at, what) => `最後の操作は${at}の${what}です。`,
  changedWhat: {
    updated: "変更",
    paused: "一時停止",
    resumed: "再開",
    created: "作成",
  },
  noChanges: "作成後の変更はありません。",
  conversationGone: "もう存在しない会話",
  originSummary: (made, changed) =>
    `${made}にエージェントが作成${changed ? `、${changed}に変更` : ""}`,
  settingsSummary: (model, quiet) =>
    `${model} · ${quiet ? "休止中" : "あなたの番"}`,
  facts: {
    model: "モデル",
    fallback: "予備モデル",
    notify: "実行が終わったとき",
    workspace: "ワークスペース",
    zone: "タイムゾーン",
    limits: "上限",
    id: "ID",
  },
  defaultModel: "既定のモデル",
  chooseModel: "このスケジュールのモデルを選択",
  changeModel: "このスケジュールのモデルを変更",
  changeValue: "変更",
  chooseValue: "選択",
  rowAction: (action, label) => `${label}：${action}`,
  chooseFallback: "このスケジュールの予備モデルを選択",
  fallbackIntro: (model) =>
    `${model}を利用できないとき、予備モデルが実行します。`,
  fallbackSaved: "予備モデルを保存しました。",
  fallbackRemoved: "予備モデルを削除しました。",
  noFallback: "予備モデルなし",
  noFallbackDetail: "モデルを利用できない場合、実行は失敗します。",
  fallbackUnusable: "モデルを利用できませんでした",
  ownModelConflict: "このスケジュールのモデル",
  fallbackConflict: "このスケジュールの予備モデル",
  meteredFull: (name, route) => `${name}、${route}、使用量に応じた課金`,
  meteredRoute: (route) => `${route} · 使用量に応じた課金`,
  meteredNote: (route) => `${route}：使用量に応じた課金です。`,
  meteredOwn: "このスケジュールの実行は使用量に応じて請求されます。",
  meteredFallback: "予備モデルの実行は使用量に応じて請求されます。",
  sameSubscription: (route) =>
    `スケジュールのモデルと同じ${route}です。サブスクリプションの使用枠が尽きると、予備モデルも使えない可能性があります。`,
  fallbackOnRow: (fallback) => `予備：${fallback}`,
  latestFallback: (fallback) => `最新の実行は予備モデル${fallback}で行いました`,
  fallbackUsedTitle: (fallback) =>
    `最新の実行は予備モデル${fallback}で行いました`,
  fallbackUsedBody: (primary, cause) =>
    `${primary}：${cause}。次の実行は、スケジュールのモデルを利用できる場合、再びそのモデルで行われます。`,
  openRunAction: "実行を開く",
  runFallback: (fallback) => `予備モデル：${fallback}`,
  runFallbackReason: (primary, cause) => `${primary}：${cause}`,
  runNeither: "どちらのモデルも失敗しました",
  runNeitherFallback: (fallback, cause) => `予備モデル：${fallback}：${cause}`,
  failureNeither: "どちらのモデルでも実行に失敗しました",
  failureNeitherPrimary: (primary, cause) => `${primary}：${cause}`,
  failureNeitherFallback: (fallback, cause) =>
    `予備モデル：${fallback}：${cause}`,
  modelOnlyHere:
    "この選択はこのスケジュールだけに適用されます。会話のモデルは変わりません。",
  modelPaused:
    "スケジュールは別途再開してください。スキップされた実行が、あとから行われることはありません。",
  interactiveModel: (model) =>
    `${model}はチャットのみに対応しています。スケジュール実行に対応したモデルを選んでください。`,
  modelSaved: "スケジュールのモデルを保存しました。",
  closeModel: "モデルの選択を閉じる",
  modelLoading: "モデルを読み込んでいます…",
  noEligibleModel:
    "「AI設定」で、スケジュール実行に対応したモデルを接続してください。",
  aiSettings: "AI設定を開く",
  chatOnly: "チャットのみ",
  defaultUnknown: "既定のモデルを特定できませんでした",
  defaultUnavailable: "モデルを利用できません",
  defaultOption: "既定",
  defaultWith: (model, source) => `既定：${model}（${source}）`,
  workspaceModel: "ワークスペースの既定",
  piModel: "Piの既定",
  notifyAlways: "実行が終わるたびに「あなたの番」に移す",
  notifyAttention:
    "「休止中」に置く。エージェントが質問したときと実行が失敗したときを除く",
  limits: (active, max) =>
    `有効なスケジュールは${active}/${max}件です。1つのスケジュールの実行は最多で1日1回です。件数の上限は管理者が決めます。`,
  deleteTitle: (name) => `「${name}」を削除しますか？`,
  deleteBody: (runs, workspace) =>
    runs
      ? `スケジュールが削除され、新しい実行は開始されなくなります。これまでの実行${runs}件は、ワークスペース「${workspace}」に通常の会話として残ります。エージェントに頼めば、もう一度作成できます。`
      : "スケジュールが削除され、新しい実行は開始されなくなります。このスケジュールはまだ一度も実行されていません。エージェントに頼めば、もう一度作成できます。",
  keep: "削除しない",
  confirmDelete: "スケジュールを削除",
  paused: (name) =>
    `「${name}」を一時停止しました。再開するまで実行は開始されません。`,
  resumed: (name) => `「${name}」を再開しました。`,
  runStarted:
    "新しい会話として実行を開始しました。「実行履歴」とサイドバーの「実行中」に表示されます。",
  runFailed: (reason) => `実行を開始できませんでした：${reason}。`,
  deleted: (name) =>
    `「${name}」を削除しました。これまでの実行は会話として残ります。`,
  copied: (id) => `ID ${id}をコピーしました。`,
  failed: {
    schedule_limit_reached:
      "有効なスケジュールの数がすでに上限に達しています。先にどれかを一時停止するか、削除してください。",
    run_in_progress: "前の実行がまだ続いています。",
    site_disabled: "管理者がスケジュール実行をオフにしています。",
    schedule_model_required:
      "既定のモデルを特定できませんでした。このスケジュールのモデルを選んでください。",
    model_unavailable: "スケジュールのモデルまたは認証情報を利用できません。",
    model_interactive_only:
      "スケジュールのモデルはチャットのみに対応しています。",
    fallback_model_conflict:
      "予備モデルに、スケジュールのモデルと同じモデルは選べません。",
    other: "操作できませんでした。最新の状態を確認してください。",
  },
  habitat: "Open Habitat",
  runLine: (name, n, at) =>
    `が${at}にスケジュール「${name}」の${n}回目の実行を開始しました。`,
  runLineLate: (name, n, started, due) =>
    `がスケジュール「${name}」の${n}回目の実行を開始したのは${started}でした。予定は${due}でした。`,
  runLinePerson: (name, n, at) =>
    `が${at}にスケジュール「${name}」の${n}回目の実行を開始しました。自分で「今すぐ実行」を選んだためです。`,
  runLineAgent: (name, n, at) =>
    `が${at}に、エージェントの依頼でスケジュール「${name}」の${n}回目の実行を開始しました。`,
  previous: "前回の実行：",
  previousLink: (day, state) => `${day}${state}`,
  firstRun: "これが最初の実行です。",
  openSchedule: "スケジュールを開く",
  scheduleGone: "スケジュールは削除されています。",
  changeLine: {
    created: (name, cadence, workspace) =>
      `エージェントがスケジュール「${name}」を作成しました：${cadence}、ワークスペース「${workspace}」。`,
    updated: (name, cadence, workspace) =>
      `エージェントがスケジュール「${name}」を変更しました：現在は${cadence}、ワークスペース「${workspace}」。`,
    paused: (name) =>
      `エージェントがスケジュール「${name}」を一時停止しました。`,
    resumed: (name) => `エージェントがスケジュール「${name}」を再開しました。`,
    deleted: (name) =>
      `エージェントがスケジュール「${name}」を削除しました。これまでの実行は会話として残ります。`,
  },
  firstAt: (at) => `最初の実行は${at}です。`,
  nextAt: (at) => `次の実行は${at}です。`,
});
