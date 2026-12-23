import type { Locale } from '@senkiro/contracts';
import { AccountError, type AuthMethods, type HeldOp } from '@senkiro/sync-client';
import { formatTemplate, SegmentedControl } from '@senkiro/ui-kit';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { useStore } from 'zustand';
import styles from '../../modules/modules.module.css';
import own from './AccountPanel.module.css';
import { createPasskeys, PasskeyError, passkeysAvailable } from './passkeys.ts';
import { PROFILE_MESSAGES, type ProfileMessages } from './profile-messages.ts';
import { saveJson } from './save-json.ts';
import type { SyncController, SyncState } from './sync-controller.ts';

const OAUTH_PENDING_KEY = 'senkiro.oauth-pending';
const PROVIDER_NAMES: Readonly<Record<string, string>> = { github: 'GitHub', google: 'Google' };

function describeError(error: unknown, copy: ProfileMessages): string {
  if (error instanceof AccountError) {
    return copy.errors[error.reason];
  }
  return error instanceof PasskeyError ? copy.passkeyErrors[error.reason] : copy.errors.server;
}

/** Focus follows to what a finished action has put above the control that is gone now. */
function moveTo(target: HTMLElement | null) {
  target?.focus({ preventScroll: true });
  target?.scrollIntoView?.({ block: 'nearest' });
}

/** The account section of a build with a sync server. */
export function AccountPanel({
  controller,
  baseUrl,
  lang,
}: {
  controller: SyncController;
  baseUrl: string;
  lang: Locale;
}) {
  const copy = PROFILE_MESSAGES[lang];
  const state = useStore(controller.store);
  const [notice, setNotice] = useState<string | null>(null);
  const [oauthReturned, setOauthReturned] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const accountId = state.account?.accountId;
  const shownAccountId = useRef(accountId);

  useEffect(() => {
    const pending = sessionStorage.getItem(OAUTH_PENDING_KEY) !== null;
    sessionStorage.removeItem(OAUTH_PENDING_KEY);
    let active = true;
    void controller.request('open').then(() => {
      if (active && pending && controller.store.getState().result.status === 'signed-out') {
        setOauthReturned(true);
      }
    });
    return () => {
      active = false;
    };
  }, [controller]);

  useEffect(() => {
    // Signing in, signing out and deleting replace the form that had the focus.
    if (shownAccountId.current !== accountId && document.activeElement === document.body) {
      if (controller.store.getState().result.status !== 'unknown') {
        moveTo(top.current);
      }
    }
    shownAccountId.current = accountId;
  }, [accountId, controller]);

  return (
    <>
      <div ref={top} tabIndex={-1} className={own.top}>
        <SyncStatus state={state} controller={controller} lang={lang} />
        {state.result.status === 'account-changed' && state.account !== null ? (
          <AccountSwitch
            email={state.account.email}
            declined={state.declinedAccountId === state.result.accountId}
            busy={state.busy}
            controller={controller}
            copy={copy}
          />
        ) : null}
        {notice === null ? null : (
          <p className={styles.notice} role="status" data-account-notice="">
            {notice}
          </p>
        )}
      </div>
      {state.account !== null ? (
        <SignedIn
          key={state.account.accountId}
          account={state.account}
          controller={controller}
          baseUrl={baseUrl}
          copy={copy}
          onDeleted={(count) => setNotice(formatTemplate(copy.deleted, { count: String(count) }))}
        />
      ) : state.result.status === 'unknown' ? null : (
        <>
          {oauthReturned ? (
            <p className={styles.notice} role="alert">
              {copy.oauthReturned}
            </p>
          ) : null}
          <SignIn
            controller={controller}
            baseUrl={baseUrl}
            copy={copy}
            onStart={() => setNotice(null)}
          />
        </>
      )}
    </>
  );
}

const heldKind = ({ entityType }: HeldOp) =>
  entityType === 'ride' || entityType === 'ticket' ? entityType : 'other';

function SyncStatus({
  state: { result, busy, account },
  controller,
  lang,
}: {
  state: SyncState;
  controller: SyncController;
  lang: Locale;
}) {
  const copy = PROFILE_MESSAGES[lang];
  const time = (at: number) =>
    new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(
      at,
    );
  const status = busy
    ? 'syncing'
    : result.status === 'signed-out'
      ? 'signedOut'
      : result.status === 'account-changed'
        ? 'blocked'
        : result.status === 'local-error'
          ? 'local'
          : result.status === 'failed'
            ? result.reason === 'offline'
              ? 'offline'
              : 'failed'
            : result.status;
  const held = new Map<string, { op: HeldOp; count: number }>();
  if (result.status === 'synced') {
    for (const op of result.held) {
      const key = `${heldKind(op)}:${op.code}`;
      held.set(key, { op, count: (held.get(key)?.count ?? 0) + 1 });
    }
  }
  return (
    <div className={styles.section} data-sync-status={status}>
      <div className={own.status} role="status" aria-label={copy.status}>
        <span className={own.mark} data-mark={status} aria-hidden="true" />
        <strong>{copy.statuses[status]}</strong>
        {!busy && result.status === 'synced' ? (
          <span className={own.when}>
            {formatTemplate(copy.syncedAt, { time: time(result.at) })}
          </span>
        ) : null}
        {!busy && result.status === 'failed' ? (
          <span className={own.when} data-retry-at={result.retryAt ?? undefined}>
            {result.retryAt === null
              ? copy.noRetry
              : formatTemplate(copy.retryAt, { time: time(result.retryAt) })}
          </span>
        ) : null}
      </div>
      {result.status === 'failed' ? (
        <p className={styles.notice}>{copy.failures[result.reason]}</p>
      ) : null}
      {result.status === 'local-error' ? (
        <p className={styles.notice} role="alert">
          {copy.localError}
        </p>
      ) : null}
      {result.status === 'synced' && result.held.length > 0 ? (
        <div className={styles.notice} data-sync-held={result.held.length}>
          <p className={own.flush}>
            {formatTemplate(copy.held, { count: String(result.held.length) })}
          </p>
          <ul className={own.list}>
            {[...held].map(([key, { op, count }]) => (
              <li key={key}>
                {copy.heldKinds[heldKind(op)]} × {count}
                {op.code === 'SYNTHETIC_RECORD' ? null : ` · ${copy.heldReasons[op.code]}`}
              </li>
            ))}
          </ul>
          <p className={own.flush}>{copy.heldKept}</p>
        </div>
      ) : null}
      {result.status === 'synced' && result.unreadable > 0 ? (
        <p className={styles.notice} data-sync-unreadable={result.unreadable}>
          {formatTemplate(copy.unreadable, { count: String(result.unreadable) })}
        </p>
      ) : null}
      {(account !== null && result.status !== 'account-changed') ||
      result.status === 'failed' ||
      result.status === 'local-error' ? (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            data-sync-now=""
            disabled={busy}
            onClick={() => void controller.request('manual')}
          >
            {copy.syncNow}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function AccountSwitch({
  email,
  declined,
  busy,
  controller,
  copy,
}: {
  email: string;
  declined: boolean;
  busy: boolean;
  controller: SyncController;
  copy: ProfileMessages;
}) {
  const title = useId();
  const body = useId();
  const question = useRef<HTMLElement>(null);
  useEffect(() => moveTo(question.current), []);
  if (declined) {
    return (
      <div className={styles.section} data-account-switch="declined">
        <p className={styles.notice} role="status">
          {copy.switchDeclined}
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            onClick={controller.reconsiderAccountSwitch}
          >
            {copy.switchReconsider}
          </button>
        </div>
      </div>
    );
  }
  return (
    <section
      ref={question}
      tabIndex={-1}
      className={own.decision}
      role="alertdialog"
      aria-labelledby={title}
      aria-describedby={body}
      data-account-switch="ask"
    >
      <h4 id={title} className={own.decisionTitle}>
        {copy.switchTitle}
      </h4>
      <div id={body} className={own.decisionBody}>
        <p>{formatTemplate(copy.switchBody, { email })}</p>
        <p>
          <strong>{copy.switchForever}</strong>
        </p>
        <p>{copy.switchAdvice}</p>
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.button}
          data-switch="cancel"
          disabled={busy}
          onClick={controller.declineAccountSwitch}
        >
          {copy.switchCancel}
        </button>
        <button
          type="button"
          className={styles.button}
          data-switch="confirm"
          disabled={busy}
          onClick={() => void controller.confirmAccountSwitch()}
        >
          {copy.switchConfirm}
        </button>
      </div>
    </section>
  );
}

function SignIn({
  controller,
  baseUrl,
  copy,
  onStart,
}: {
  controller: SyncController;
  baseUrl: string;
  copy: ProfileMessages;
  onStart: () => void;
}) {
  const [methods, setMethods] = useState<AuthMethods | 'loading' | 'failed'>('loading');
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hint = useId();
  // The server may have come back since the methods were asked for.
  const { result } = useStore(controller.store);
  const offline = result.status === 'failed';

  useEffect(() => {
    if (offline) {
      setMethods('failed');
      return;
    }
    let active = true;
    setMethods('loading');
    controller.getAuthMethods().then(
      (value) => active && setMethods(value),
      () => active && setMethods('failed'),
    );
    return () => {
      active = false;
    };
  }, [controller, offline]);

  const attempt = async (action: () => Promise<void>) => {
    onStart();
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(describeError(cause, copy));
    } finally {
      setBusy(false);
    }
  };

  if (methods === 'loading') {
    return <p role="status">{copy.loading}</p>;
  }
  if (methods === 'failed') {
    return <p className={styles.lead}>{copy.methodsFailed}</p>;
  }
  const signUp = methods.signUp && methods.emailAndPassword;
  const registering = signUp && mode === 'sign-up';
  const passkey = methods.passkey && passkeysAvailable();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = {
      email: String(form.get('email') ?? '').trim(),
      password: String(form.get('password') ?? ''),
    };
    void attempt(() =>
      registering ? controller.signUp(credentials) : controller.signIn(credentials),
    );
  };
  return (
    <div className={styles.section} data-sign-in="">
      <p className={styles.lead}>{copy.intro}</p>
      {!methods.emailAndPassword && !passkey && methods.oauth.length === 0 ? (
        <p className={styles.notice}>{copy.noMethods}</p>
      ) : (
        <p className={styles.notice}>{copy.uploads}</p>
      )}
      {signUp ? (
        <SegmentedControl
          label={copy.mode}
          value={mode}
          block
          options={[
            { value: 'sign-in', label: copy.signIn },
            { value: 'sign-up', label: copy.signUp },
          ]}
          onValueChange={(next) => {
            setMode(next);
            setError(null);
          }}
        />
      ) : null}
      {methods.emailAndPassword ? (
        <form className={styles.form} onSubmit={submit} data-account-form={mode}>
          {registering ? (
            <p className={styles.notice} data-no-recovery="">
              {copy.noRecovery}
            </p>
          ) : null}
          <label className={styles.field}>
            {copy.email}
            <input
              className={styles.input}
              type="email"
              name="email"
              autoComplete="username"
              required
            />
          </label>
          <label className={styles.field}>
            {copy.password}
            <input
              className={styles.input}
              type="password"
              name="password"
              autoComplete={registering ? 'new-password' : 'current-password'}
              aria-describedby={registering ? hint : undefined}
              required
            />
          </label>
          {registering ? (
            <span id={hint} className={own.hint}>
              {copy.passwordHint}
            </span>
          ) : null}
          <div className={styles.actions}>
            <button type="submit" className={`${styles.button} ${own.submit}`} disabled={busy}>
              {busy ? copy.working : registering ? copy.submitSignUp : copy.submitSignIn}
            </button>
          </div>
        </form>
      ) : null}
      {error === null ? null : (
        <p className={styles.notice} role="alert" data-account-error="">
          {error}
        </p>
      )}
      {passkey || methods.oauth.length > 0 ? (
        <div className={styles.actions}>
          {passkey ? (
            <button
              type="button"
              className={styles.button}
              data-passkey="sign-in"
              disabled={busy}
              onClick={() =>
                void attempt(() => controller.signInWith(() => createPasskeys(baseUrl).signIn()))
              }
            >
              {copy.passkeySignIn}
            </button>
          ) : null}
          {methods.oauth.map((provider) => (
            <button
              key={provider}
              type="button"
              className={styles.button}
              data-oauth={provider}
              disabled={busy}
              onClick={() =>
                void attempt(async () => {
                  const url = await controller.startOAuth(provider, window.location.href);
                  sessionStorage.setItem(OAUTH_PENDING_KEY, provider);
                  window.location.assign(url);
                })
              }
            >
              {formatTemplate(copy.oauth, { provider: PROVIDER_NAMES[provider] ?? provider })}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SignedIn({
  account,
  controller,
  baseUrl,
  copy,
  onDeleted,
}: {
  account: { accountId: string; email: string };
  controller: SyncController;
  baseUrl: string;
  copy: ProfileMessages;
  onDeleted: (deletedOps: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const [backup, setBackup] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [canAddPasskey, setCanAddPasskey] = useState(false);

  useEffect(() => {
    if (!passkeysAvailable()) {
      return;
    }
    let active = true;
    controller.getAuthMethods().then(
      (methods) => active && setCanAddPasskey(methods.passkey),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [controller]);

  const attempt = async (action: () => Promise<string | null>, failure?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await action();
      setMessage(text === null ? null : { text, failed: false });
    } catch (error) {
      setMessage({ text: failure ?? describeError(error, copy), failed: true });
    } finally {
      setBusy(false);
    }
  };

  const exportAccount = () =>
    attempt(async () => {
      const outcome = await controller.exportAccount();
      if (outcome.status === 'signed-out') {
        return copy.signedOutMeanwhile;
      }
      if (outcome.status === 'failed') {
        throw new Error(outcome.message);
      }
      saveJson(JSON.stringify(outcome.data, null, 2), 'senkiro-account');
      setBackup(outcome.data.backup.text);
      return copy.exported;
    }, copy.exportFailed);

  return (
    <div className={styles.section} data-signed-in="">
      <dl className={styles.facts}>
        <dt>{copy.signedInAs}</dt>
        <dd className={own.email}>{account.email}</dd>
      </dl>
      <div className={styles.actions}>
        {canAddPasskey ? (
          <button
            type="button"
            className={styles.button}
            data-passkey="add"
            disabled={busy}
            onClick={() =>
              void attempt(async () => {
                await createPasskeys(baseUrl).add();
                return copy.passkeyAdded;
              })
            }
          >
            {copy.passkeyAdd}
          </button>
        ) : null}
        <button
          type="button"
          className={styles.button}
          data-account-export=""
          disabled={busy}
          onClick={() => void exportAccount()}
        >
          {copy.exportAccount}
        </button>
        <button
          type="button"
          className={styles.button}
          data-sign-out=""
          disabled={busy}
          onClick={() =>
            void attempt(async () => {
              await controller.signOut();
              return null;
            })
          }
        >
          {copy.signOut}
        </button>
      </div>
      <p className={own.hint}>{copy.exportAccountNote}</p>
      <p className={own.hint}>{copy.signOutNote}</p>
      {message === null ? null : (
        <p className={styles.notice} role={message.failed ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}
      {backup === null ? null : (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            data-account-export="backup"
            onClick={() => saveJson(backup, 'senkiro-journeys')}
          >
            {copy.exportBackup}
          </button>
        </div>
      )}
      {deleting ? (
        <DeleteAccount
          account={account}
          controller={controller}
          copy={copy}
          onCancel={() => setDeleting(false)}
          onDeleted={onDeleted}
        />
      ) : (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            data-delete-account="open"
            disabled={busy}
            onClick={() => setDeleting(true)}
          >
            {copy.deleteAccount}
          </button>
        </div>
      )}
    </div>
  );
}

function DeleteAccount({
  account,
  controller,
  copy,
  onCancel,
  onDeleted,
}: {
  account: { accountId: string; email: string };
  controller: SyncController;
  copy: ProfileMessages;
  onCancel: () => void;
  onDeleted: (deletedOps: number) => void;
}) {
  const title = useId();
  const body = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => cancel.current?.focus(), []);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      const outcome = await controller.deleteAccount(account.accountId);
      if (outcome.status === 'deleted') {
        onDeleted(outcome.deletedOps);
        return;
      }
      setError(outcome.status === 'signed-out' ? copy.signedOutMeanwhile : copy.deleteFailed);
    } catch {
      setError(copy.deleteFailed);
    }
    setBusy(false);
  };

  return (
    <section
      className={own.decision}
      role="alertdialog"
      aria-labelledby={title}
      aria-describedby={body}
      data-delete-account="confirm"
    >
      <h4 id={title} className={own.decisionTitle}>
        {copy.deleteTitle}
      </h4>
      <div id={body} className={own.decisionBody}>
        <p>{copy.deleteBody}</p>
        <p>
          <strong>{copy.deleteLocal}</strong>
        </p>
      </div>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(event) => setAcknowledged(event.currentTarget.checked)}
        />
        <span>{formatTemplate(copy.deleteAcknowledge, { email: account.email })}</span>
      </label>
      {error === null ? null : (
        <p className={styles.notice} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button
          ref={cancel}
          type="button"
          className={styles.button}
          disabled={busy}
          onClick={onCancel}
        >
          {copy.cancel}
        </button>
        <button
          type="button"
          className={styles.button}
          data-delete-account="final"
          disabled={busy || !acknowledged}
          onClick={() => void remove()}
        >
          {busy ? copy.working : copy.deleteConfirm}
        </button>
      </div>
    </section>
  );
}
