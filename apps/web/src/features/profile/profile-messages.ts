import type { Locale } from '@senkiro/contracts';
import type { AccountErrorReason, HeldOp, SyncFailureReason } from '@senkiro/sync-client';
import type { PasskeyFailure } from './passkeys.ts';

export interface ProfileMessages {
  heading: string;
  localOnly: string;
  loading: string;
  methodsFailed: string;
  noMethods: string;
  intro: string;
  mode: string;
  signIn: string;
  signUp: string;
  email: string;
  password: string;
  passwordHint: string;
  noRecovery: string;
  uploads: string;
  submitSignIn: string;
  submitSignUp: string;
  working: string;
  /** `{provider}` placeholder. */
  oauth: string;
  oauthReturned: string;
  passkeySignIn: string;
  passkeyAdd: string;
  passkeyAdded: string;
  signedInAs: string;
  signOut: string;
  signOutNote: string;
  status: string;
  statuses: Record<
    'unknown' | 'signedOut' | 'syncing' | 'synced' | 'offline' | 'failed' | 'blocked' | 'local',
    string
  >;
  /** `{time}` placeholder. */
  syncedAt: string;
  /** `{time}` placeholder. */
  retryAt: string;
  noRetry: string;
  syncNow: string;
  failures: Record<SyncFailureReason, string>;
  localError: string;
  /** `{count}` placeholder. */
  held: string;
  heldReasons: Record<Exclude<HeldOp['code'], 'SYNTHETIC_RECORD'>, string>;
  heldKinds: Record<'ride' | 'ticket' | 'other', string>;
  heldKept: string;
  /** `{count}` placeholder. */
  unreadable: string;
  switchTitle: string;
  /** `{email}` placeholder. */
  switchBody: string;
  switchForever: string;
  switchAdvice: string;
  switchConfirm: string;
  switchCancel: string;
  switchDeclined: string;
  switchReconsider: string;
  data: string;
  exportLocal: string;
  exportLocalNote: string;
  exportAccount: string;
  exportAccountNote: string;
  exportBackup: string;
  exported: string;
  exportFailed: string;
  deleteAccount: string;
  deleteTitle: string;
  deleteBody: string;
  deleteLocal: string;
  /** `{email}` placeholder. */
  deleteAcknowledge: string;
  deleteConfirm: string;
  cancel: string;
  /** `{count}` placeholder. */
  deleted: string;
  deleteFailed: string;
  signedOutMeanwhile: string;
  errors: Record<AccountErrorReason, string>;
  passkeyErrors: Record<PasskeyFailure, string>;
  newRides: string;
  showNewRides: string;
}

export const PROFILE_MESSAGES: Record<Locale, ProfileMessages> = {
  'zh-CN': {
    heading: '账户与同步',
    localOnly:
      '这个版本没有配置同步服务。行程、足迹和收藏只保存在本机，应用不会上传任何数据。换设备时请用备份文件搬运。',
    loading: '正在询问服务器支持哪些登录方式…',
    methodsFailed: '服务器没有应答，暂时不能登录。本机记录不受影响。',
    noMethods: '这台服务器没有开放任何登录方式。',
    intro: '不登录也能使用全部功能。账户只用来在你的设备之间同步行程和收藏。',
    mode: '登录或注册',
    signIn: '登录',
    signUp: '注册',
    email: '邮箱',
    password: '密码',
    passwordHint: '至少 10 个字符。',
    noRecovery:
      '服务器没有邮件服务：忘记密码后无法找回，也无法重置。请把密码存进密码管理器，注册后最好再添加一个通行密钥。',
    uploads: '登录后，本机已有的全部行程和收藏会上传到这个账户。',
    submitSignIn: '登录并同步',
    submitSignUp: '注册并同步',
    working: '处理中…',
    oauth: '用 {provider} 继续',
    oauthReturned: '第三方登录没有完成，目前仍是未登录状态。',
    passkeySignIn: '用通行密钥登录',
    passkeyAdd: '添加通行密钥',
    passkeyAdded: '已添加通行密钥。忘记密码时可以用它登录。',
    signedInAs: '当前账户',
    signOut: '退出登录',
    signOutNote: '退出后本机数据保留。',
    status: '同步状态',
    statuses: {
      unknown: '尚未同步',
      signedOut: '未登录',
      syncing: '同步中',
      synced: '已同步',
      offline: '离线',
      failed: '同步失败',
      blocked: '等待你确认',
      local: '本机数据库出错',
    },
    syncedAt: '{time} 完成',
    retryAt: '将在 {time} 自动重试',
    noRetry: '不会自动重试',
    syncNow: '立即同步',
    failures: {
      offline: '服务器没有应答：可能没有网络，或服务器暂时不可用。新记录先留在本机。',
      'rate-limited': '请求太频繁，服务器要求稍后再试。',
      server: '服务器出错。新记录先留在本机。',
      'protocol-mismatch': '应用与服务器的版本不兼容。请刷新页面更新应用；仍不行时需要更新服务器。',
      'invalid-request': '服务器拒绝了这次请求。本机数据没有变化。',
      'invalid-response': '服务器的应答不符合约定，已丢弃。本机数据没有变化。',
    },
    localError: '无法打开或写入本机数据库，这次没有同步。',
    held: '有 {count} 条记录没有上传，其他设备上看不到：',
    heldReasons: {
      MALFORMED_OP: '操作记录的格式不符合约定',
      UNSUPPORTED_ENTITY_TYPE: '服务器还不支持这类记录',
      INVALID_PAYLOAD: '内容不符合约定',
      CLOCK_TOO_FAR_AHEAD: '记录时间超前，请检查本机时钟；之后会自动重试',
      OP_ID_CONFLICT: '编号冲突，之后会自动重试',
      PAYLOAD_TOO_LARGE: '记录太大',
      REQUEST_TOO_LARGE: '记录超过服务器一次能接收的大小',
    },
    heldKinds: { ride: '行程', ticket: '纪念票', other: '其他记录' },
    heldKept: '这些记录仍完整保存在本机。',
    unreadable: '有 {count} 条记录来自更新版本的应用，已保存；更新应用后显示。',
    switchTitle: '本机历史属于另一个账户',
    switchBody:
      '这台设备上的行程曾与另一个账户同步。继续的话，本机的全部历史（包括来自那个账户的行程和收藏）都会上传到 {email}。',
    switchForever: '合并之后无法再分开。',
    switchAdvice: '想让两个账户各自独立，请取消，并为另一个账户使用单独的浏览器用户配置。',
    switchConfirm: '全部并入当前账户',
    switchCancel: '取消',
    switchDeclined:
      '已取消。没有上传任何内容，本机和两个账户都没有变化。当前账户不会同步这台设备。',
    switchReconsider: '重新考虑',
    data: '我的数据',
    exportLocal: '导出本机全部数据',
    exportLocalNote: 'JSON 文件，含行程、足迹、收藏和操作记录，可以在 Journey 的备份区恢复。',
    exportAccount: '导出服务器上的全部数据',
    exportAccountNote: '服务器保存的账户、设备列表和完整行程备份，合成一个 JSON 文件。',
    exportBackup: '只保存其中的行程备份（可恢复）',
    exported: '已导出。',
    exportFailed: '导出没有完成，请重试。',
    deleteAccount: '注销账户…',
    deleteTitle: '注销账户',
    deleteBody:
      '服务器上的账户、登录方式、设备列表和全部同步数据会立即永久删除，不能恢复。其他设备会变成未登录。',
    deleteLocal: '每台设备本机的行程和收藏都会保留。建议先导出一份。',
    deleteAcknowledge: '我明白 {email} 在服务器上的数据将永久删除',
    deleteConfirm: '永久注销',
    cancel: '取消',
    deleted: '账户已注销，服务器删除了 {count} 条同步记录。本机数据仍在。',
    deleteFailed: '注销没有完成，账户仍然存在。请重试。',
    signedOutMeanwhile: '登录已过期，请重新登录后再试。',
    errors: {
      'invalid-credentials': '邮箱或密码不正确。',
      'email-taken': '这个邮箱已经注册，请直接登录。',
      'invalid-email': '请填写有效的邮箱地址。',
      'password-too-short': '密码太短，至少需要 10 个字符。',
      'password-too-long': '密码太长。',
      'sign-up-disabled': '这台服务器不开放注册。',
      'rate-limited': '尝试次数过多，请稍后再试。',
      offline: '服务器没有应答，请检查网络后重试。',
      server: '服务器出错，请稍后重试。',
    },
    passkeyErrors: {
      cancelled: '通行密钥操作已取消。',
      'already-registered': '这台设备已经为此账户添加过通行密钥。',
      'sign-in-again': '为了安全，请退出并重新登录后再添加通行密钥。',
      failed: '通行密钥操作没有成功。',
    },
    newRides: '其他设备同步来了新的记录。你正在编辑，所以还没有刷新列表。',
    showNewRides: '放弃编辑并刷新',
  },
  ja: {
    heading: 'アカウントと同期',
    localOnly:
      'このバージョンには同期サーバーが設定されていません。乗車記録、足あと、記念きっぷはこの端末だけに保存され、送信されるデータはありません。端末を替えるときはバックアップファイルで移してください。',
    loading: '利用できるログイン方法を確認しています…',
    methodsFailed:
      'サーバーから応答がないため、いまはログインできません。端末内の記録には影響ありません。',
    noMethods: 'このサーバーで利用できるログイン方法はありません。',
    intro:
      'ログインしなくてもすべての機能を使えます。アカウントは、乗車記録と記念きっぷを自分の端末間で同期するためだけに使います。',
    mode: 'ログインまたは新規登録',
    signIn: 'ログイン',
    signUp: '新規登録',
    email: 'メールアドレス',
    password: 'パスワード',
    passwordHint: '10文字以上。',
    noRecovery:
      'メール送信の仕組みがないため、パスワードを忘れると復旧も再設定もできません。パスワードマネージャーに保存し、登録後にパスキーも追加することをおすすめします。',
    uploads:
      'ログインすると、この端末にあるすべての乗車記録と記念きっぷがアカウントに送信されます。',
    submitSignIn: 'ログインして同期',
    submitSignUp: '登録して同期',
    working: '処理中…',
    oauth: '{provider} で続ける',
    oauthReturned: '外部サービスでのログインは完了していません。未ログインのままです。',
    passkeySignIn: 'パスキーでログイン',
    passkeyAdd: 'パスキーを追加',
    passkeyAdded: 'パスキーを追加しました。パスワードを忘れてもログインできます。',
    signedInAs: '現在のアカウント',
    signOut: 'ログアウト',
    signOutNote: 'ログアウトしても端末内のデータは残ります。',
    status: '同期の状態',
    statuses: {
      unknown: '未同期',
      signedOut: '未ログイン',
      syncing: '同期中',
      synced: '同期済み',
      offline: 'オフライン',
      failed: '同期できませんでした',
      blocked: '確認待ち',
      local: '端末内データベースのエラー',
    },
    syncedAt: '{time} に完了',
    retryAt: '{time} に自動で再試行します',
    noRetry: '自動では再試行しません',
    syncNow: '今すぐ同期',
    failures: {
      offline:
        'サーバーから応答がありません。ネットワークがないか、サーバーが停止しています。新しい記録は端末内に残ります。',
      'rate-limited': 'リクエストが多すぎます。サーバーの指定した時間だけ待ちます。',
      server: 'サーバーでエラーが発生しました。新しい記録は端末内に残ります。',
      'protocol-mismatch':
        'アプリとサーバーのバージョンが合いません。ページを再読み込みしてアプリを更新してください。直らない場合はサーバーの更新が必要です。',
      'invalid-request': 'サーバーがリクエストを拒否しました。端末内のデータは変わっていません。',
      'invalid-response':
        'サーバーの応答が規約に合わないため破棄しました。端末内のデータは変わっていません。',
    },
    localError: '端末内データベースを開けないか書き込めないため、同期しませんでした。',
    held: '{count} 件の記録を送信できませんでした。ほかの端末には表示されません：',
    heldReasons: {
      MALFORMED_OP: '操作履歴の形式が規約に合いません',
      UNSUPPORTED_ENTITY_TYPE: 'サーバーがこの種類の記録に対応していません',
      INVALID_PAYLOAD: '内容が規約に合いません',
      CLOCK_TOO_FAR_AHEAD:
        '記録の時刻が進みすぎています。端末の時計を確認してください。後で自動的に再試行します',
      OP_ID_CONFLICT: '番号が重複しました。後で自動的に再試行します',
      PAYLOAD_TOO_LARGE: '記録が大きすぎます',
      REQUEST_TOO_LARGE: 'サーバーが一度に受け取れる大きさを超えています',
    },
    heldKinds: { ride: '乗車記録', ticket: '記念きっぷ', other: 'その他の記録' },
    heldKept: 'これらの記録は端末内にそのまま残っています。',
    unreadable:
      '新しいバージョンのアプリの記録が {count} 件あります。保存済みで、アプリの更新後に表示されます。',
    switchTitle: 'この端末の履歴は別のアカウントのものです',
    switchBody:
      'この端末の乗車記録は、別のアカウントと同期したことがあります。続けると、そのアカウントから来た記録や記念きっぷも含めて、端末内のすべての履歴が {email} に送信されます。',
    switchForever: '一度まとめると、元のように分けることはできません。',
    switchAdvice:
      '2 つのアカウントを分けておきたい場合はキャンセルし、別のブラウザープロファイルを使ってください。',
    switchConfirm: 'すべて現在のアカウントにまとめる',
    switchCancel: 'キャンセル',
    switchDeclined:
      'キャンセルしました。何も送信しておらず、端末にも両方のアカウントにも変更はありません。この端末は現在のアカウントと同期しません。',
    switchReconsider: 'もう一度選ぶ',
    data: '自分のデータ',
    exportLocal: '端末内の全データを書き出す',
    exportLocalNote:
      '乗車記録、足あと、記念きっぷ、操作履歴を含む JSON ファイルです。Journey のバックアップ欄で復元できます。',
    exportAccount: 'サーバー上の全データを書き出す',
    exportAccountNote:
      'サーバーにあるアカウント、端末の一覧、乗車記録の完全なバックアップを 1 つの JSON ファイルにまとめます。',
    exportBackup: '乗車記録のバックアップだけを保存（復元可能）',
    exported: '書き出しました。',
    exportFailed: '書き出しを完了できませんでした。もう一度お試しください。',
    deleteAccount: 'アカウントを削除…',
    deleteTitle: 'アカウントの削除',
    deleteBody:
      'サーバー上のアカウント、ログイン方法、端末の一覧、すべての同期データを直ちに完全に削除します。元に戻せません。ほかの端末は未ログインになります。',
    deleteLocal:
      '各端末に保存された乗車記録と記念きっぷは残ります。先に書き出しておくことをおすすめします。',
    deleteAcknowledge: '{email} のサーバー上のデータが完全に削除されることを理解しました',
    deleteConfirm: '完全に削除',
    cancel: 'キャンセル',
    deleted:
      'アカウントを削除しました。サーバーから {count} 件の同期記録を削除しました。端末内のデータは残っています。',
    deleteFailed: '削除を完了できませんでした。アカウントは残っています。もう一度お試しください。',
    signedOutMeanwhile: 'ログインの有効期限が切れました。ログインし直してからお試しください。',
    errors: {
      'invalid-credentials': 'メールアドレスまたはパスワードが違います。',
      'email-taken': 'このメールアドレスは登録済みです。ログインしてください。',
      'invalid-email': '有効なメールアドレスを入力してください。',
      'password-too-short': 'パスワードが短すぎます。10文字以上にしてください。',
      'password-too-long': 'パスワードが長すぎます。',
      'sign-up-disabled': 'このサーバーは新規登録を受け付けていません。',
      'rate-limited': '試行回数が多すぎます。しばらくしてからお試しください。',
      offline: 'サーバーから応答がありません。ネットワークを確認してください。',
      server: 'サーバーでエラーが発生しました。後でもう一度お試しください。',
    },
    passkeyErrors: {
      cancelled: 'パスキーの操作をキャンセルしました。',
      'already-registered': 'この端末のパスキーはすでに登録されています。',
      'sign-in-again': '安全のため、ログインし直してからパスキーを追加してください。',
      failed: 'パスキーの操作に失敗しました。',
    },
    newRides: 'ほかの端末から新しい記録が届きました。編集中のため、一覧はまだ更新していません。',
    showNewRides: '編集を破棄して更新',
  },
  en: {
    heading: 'Account and sync',
    localOnly:
      'This build has no sync server. Your rides, footprint and tickets are stored on this device only, and nothing is uploaded. Use a backup file to move to another device.',
    loading: 'Asking the server which sign-in methods it offers…',
    methodsFailed:
      'The server did not answer, so you cannot sign in right now. Records on this device are not affected.',
    noMethods: 'This server offers no way to sign in.',
    intro:
      'Everything works without signing in. An account only syncs your rides and tickets between your devices.',
    mode: 'Sign in or sign up',
    signIn: 'Sign in',
    signUp: 'Sign up',
    email: 'Email',
    password: 'Password',
    passwordHint: 'At least 10 characters.',
    noRecovery:
      'The server cannot send email: a forgotten password can be neither recovered nor reset. Keep it in a password manager and add a passkey after signing up.',
    uploads: 'After you sign in, all rides and tickets on this device are uploaded to the account.',
    submitSignIn: 'Sign in and sync',
    submitSignUp: 'Sign up and sync',
    working: 'Working…',
    oauth: 'Continue with {provider}',
    oauthReturned: 'Signing in with the provider was not completed. You are still signed out.',
    passkeySignIn: 'Sign in with a passkey',
    passkeyAdd: 'Add a passkey',
    passkeyAdded: 'Passkey added. You can sign in with it if you forget your password.',
    signedInAs: 'Signed in as',
    signOut: 'Sign out',
    signOutNote: 'The data on this device stays when you sign out.',
    status: 'Sync status',
    statuses: {
      unknown: 'Not synced yet',
      signedOut: 'Signed out',
      syncing: 'Syncing',
      synced: 'Synced',
      offline: 'Offline',
      failed: 'Sync failed',
      blocked: 'Waiting for your decision',
      local: 'Local database error',
    },
    syncedAt: 'Finished at {time}',
    retryAt: 'Retries automatically at {time}',
    noRetry: 'No automatic retry',
    syncNow: 'Sync now',
    failures: {
      offline:
        'The server did not answer: there may be no network, or the server is down. New records stay on this device for now.',
      'rate-limited': 'Too many requests. The server asked to wait.',
      server: 'The server failed. New records stay on this device for now.',
      'protocol-mismatch':
        'The app and the server are of incompatible versions. Reload the page to update the app; if that does not help, the server needs an update.',
      'invalid-request': 'The server refused the request. Nothing on this device has changed.',
      'invalid-response':
        'The server’s answer was not valid and has been discarded. Nothing on this device has changed.',
    },
    localError:
      'The database on this device could not be opened or written, so nothing was synced.',
    held: '{count} records were not uploaded and are missing on your other devices:',
    heldReasons: {
      MALFORMED_OP: 'its change log entry is not in the expected format',
      UNSUPPORTED_ENTITY_TYPE: 'the server does not support this kind of record yet',
      INVALID_PAYLOAD: 'its content is not in the expected format',
      CLOCK_TOO_FAR_AHEAD: 'dated in the future; check this device’s clock, then it retries',
      OP_ID_CONFLICT: 'its number is already taken; retries by itself',
      PAYLOAD_TOO_LARGE: 'the record is too large',
      REQUEST_TOO_LARGE: 'larger than the server accepts in one request',
    },
    heldKinds: { ride: 'Ride', ticket: 'Commemorative ticket', other: 'Other record' },
    heldKept: 'They are still complete on this device.',
    unreadable:
      '{count} records come from a newer version of the app. They are stored and appear after an update.',
    switchTitle: 'This device’s history belongs to another account',
    switchBody:
      'The rides on this device have been synced with another account. If you continue, the entire history here, including rides and tickets that came from that account, is uploaded to {email}.',
    switchForever: 'Once merged, the two cannot be separated again.',
    switchAdvice:
      'To keep two accounts apart, cancel and use a separate browser profile for the other one.',
    switchConfirm: 'Merge everything into this account',
    switchCancel: 'Cancel',
    switchDeclined:
      'Cancelled. Nothing was uploaded, and nothing changed here or in either account. This device does not sync with the current account.',
    switchReconsider: 'Decide again',
    data: 'My data',
    exportLocal: 'Export everything on this device',
    exportLocalNote:
      'A JSON file with rides, footprint, tickets and the change log. You can restore it under Backups in Journey.',
    exportAccount: 'Export everything on the server',
    exportAccountNote:
      'One JSON file with the account, the device list and the full ride backup held by the server.',
    exportBackup: 'Save only the ride backup in it (can be restored)',
    exported: 'Exported.',
    exportFailed: 'The export did not finish. Please try again.',
    deleteAccount: 'Delete account…',
    deleteTitle: 'Delete account',
    deleteBody:
      'The account, its sign-in methods, the device list and all synced data on the server are deleted immediately and for good. Your other devices will be signed out.',
    deleteLocal:
      'Rides and tickets stored on each device stay there. We suggest exporting a copy first.',
    deleteAcknowledge: 'I understand that the server data of {email} will be deleted for good',
    deleteConfirm: 'Delete for good',
    cancel: 'Cancel',
    deleted:
      'Account deleted. The server removed {count} sync records. The data on this device is still here.',
    deleteFailed: 'The deletion did not finish and the account still exists. Please try again.',
    signedOutMeanwhile: 'Your session has expired. Sign in again and retry.',
    errors: {
      'invalid-credentials': 'Wrong email or password.',
      'email-taken': 'This email is already registered. Sign in instead.',
      'invalid-email': 'Enter a valid email address.',
      'password-too-short': 'The password is too short. Use at least 10 characters.',
      'password-too-long': 'The password is too long.',
      'sign-up-disabled': 'This server does not accept new accounts.',
      'rate-limited': 'Too many attempts. Please try again later.',
      offline: 'The server did not answer. Check your connection and try again.',
      server: 'The server failed. Please try again later.',
    },
    passkeyErrors: {
      cancelled: 'The passkey request was cancelled.',
      'already-registered': 'This device already has a passkey for this account.',
      'sign-in-again': 'For security, sign out and in again before adding a passkey.',
      failed: 'The passkey request did not succeed.',
    },
    newRides:
      'New records arrived from another device. The list has not been refreshed because you are editing.',
    showNewRides: 'Discard edits and refresh',
  },
};
