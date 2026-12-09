import { restoreProfile } from './engine.js';

const prefix = 'keybloom.practice.v1.';
const guestKey = prefix + 'guest';
const keyFor = (owner) => (owner ? prefix + 'account.' + owner : guestKey);
const guestStatus = 'Saved on this device';
const conflictStatus =
  'Two devices practiced. Open Account to choose which progress to keep.';
const offlineStatus = 'Saved on this device. Waiting to sync.';
const noop = () => {};

export function createProfileStore({
  onChange = noop,
  onIdentity = noop,
  onStatus = noop,
  showDialog = noop,
  closeDialog = noop,
  accountApi,
  storage,
} = {}) {
  if (!storage) {
    try {
      storage = globalThis.localStorage;
    } catch {
      /* Private browsing may restrict storage. */
    }
  }
  function read(key) {
    try {
      return JSON.parse(storage?.getItem(key) || 'null');
    } catch {
      return null;
    }
  }
  function guest() {
    const entry = read(guestKey);
    return {
      owner: null,
      profile: restoreProfile(entry?.profile),
      stamp: entry?.stamp || null,
    };
  }
  let current = guest();
  let redirectMessage;
  let disposed = false;
  let sequence = 0;
  let timer;
  let lastStatus = '';
  let apiPromise;
  function api() {
    if (!apiPromise)
      apiPromise = accountApi
        ? Promise.resolve(accountApi)
        : import('./account.js')
            .then((m) => m.account)
            .catch((error) => {
              apiPromise = undefined;
              throw error;
            });
    return apiPromise;
  }
  // A social callback can change the signed-in learner. Complete it before any profile read or write.
  const callbackReady = Promise.resolve().then(async () => {
    const client = await api();
    await client.finishRedirect?.();
  }).catch(error => {
    redirectMessage = readableError(error);
  });
  function status(message) {
    if (disposed || message === lastStatus) return;
    lastStatus = message;
    onStatus(message);
  }
  function persist(ctx) {
    const entry = ctx.owner
      ? {
          profile: ctx.profile,
          version: ctx.version,
          dirty: ctx.dirty,
          guestStamp: ctx.guestStamp,
        }
      : { profile: ctx.profile, stamp: ctx.stamp };
    try {
      if (!storage) return false;
      storage.setItem(keyFor(ctx.owner), JSON.stringify(entry));
      return true;
    } catch {
      return false;
    }
  }
  function visible(ctx) {
    return ctx === current && !disposed;
  }
  function publish(ctx) {
    if (visible(ctx)) onChange(ctx.profile);
  }
  function cancelTimer() {
    clearTimeout(timer);
    timer = undefined;
  }
  function schedule(delay) {
    cancelTimer();
    timer = setTimeout(() => {
      timer = undefined;
      void sync();
    }, delay);
    timer.unref?.();
  }
  function consumeGuest(ctx) {
    if (ctx.guestStamp && read(guestKey)?.stamp === ctx.guestStamp) {
      try {
        storage?.removeItem(guestKey);
      } catch {
        /* The cloud copy has already been saved. */
      }
    }
    ctx.guestStamp = null;
  }
  function replaceWithCloud(ctx, remote) {
    ctx.profile = restoreProfile(remote.profile);
    ctx.version = remote.version;
    ctx.dirty = false;
    ctx.guestStamp = null;
    ctx.conflict = null;
    persist(ctx);
    publish(ctx);
    status('Saved to your account');
  }
  function conflict(ctx, remote) {
    ctx.conflict = remote;
    status(conflictStatus);
  }
  async function synchronize(ctx) {
    const client = await api();
    if (!visible(ctx)) return;
    try {
      if (!ctx.loaded) {
        const remote = await client.loadProfile(ctx.owner);
        if (!visible(ctx)) return;
        ctx.loaded = true;
        if (remote.profile) {
          if (ctx.dirty && ctx.version !== remote.version) {
            conflict(ctx, remote);
            return;
          }
          if (!ctx.dirty) {
            replaceWithCloud(ctx, remote);
            return;
          }
        }
        ctx.version = remote.version;
        // Only an empty cloud profile can claim this device's guest practice.
        if (!remote.profile) ctx.dirty = true;
      }
      while (visible(ctx) && ctx.dirty && !ctx.conflict) {
        const revision = ctx.revision;
        const snapshot = JSON.parse(JSON.stringify(ctx.profile));
        const response = await client.saveProfile(
          snapshot,
          ctx.version,
          ctx.owner,
        );
        if (!visible(ctx)) return;
        ctx.version = response.version;
        ctx.dirty = ctx.revision !== revision;
        consumeGuest(ctx);
        persist(ctx);
      }
      if (visible(ctx))
        status(ctx.conflict ? conflictStatus : 'Saved to your account');
    } catch (error) {
      if (!visible(ctx)) return;
      if (error.code === 'conflict') {
        // Read the conflicting version before offering an explicit resolution.
        ctx.loaded = false;
        try {
          const remote = await client.loadProfile(ctx.owner);
          if (!visible(ctx)) return;
          conflict(ctx, remote);
          return;
        } catch {
          /* Fetch the conflict again when connectivity returns. */
        }
      }
      if (error.code === 'signedOut') {
        status('Sign in again to sync progress');
        return;
      }
      const cached = persist(ctx);
      status(
        cached
          ? offlineStatus
          : 'Offline. Progress is only available in this tab.',
      );
      schedule(15_000);
    }
  }
  function sync() {
    cancelTimer();
    const ctx = current;
    if (disposed || !ctx.owner || ctx.conflict) return Promise.resolve();
    if (!ctx.pending)
      ctx.pending = synchronize(ctx).finally(() => {
        ctx.pending = null;
      });
    return ctx.pending;
  }
  function activate(user) {
    const email = user?.email?.trim() || '';
    const owner = user?.id || email.toLowerCase() || null;
    if (current.owner === owner) return;
    cancelTimer();
    let ctx = guest();
    if (owner) {
      const entry = read(keyFor(owner));
      ctx = {
        owner,
        email,
        profile: entry ? restoreProfile(entry.profile) : ctx.profile,
        version: Number.isInteger(entry?.version) ? entry.version : null,
        dirty: Boolean(entry?.dirty),
        guestStamp: entry ? entry.guestStamp : ctx.stamp,
        revision: 0,
        conflict: null,
        loaded: false,
        pending: null,
      };
    }
    current = ctx;
    onIdentity(owner ? { id: owner, email } : null);
    publish(ctx);
    status(owner ? 'Checking saved progress…' : guestStatus);
  }
  async function refreshIdentity() {
    const ticket = ++sequence;
    await callbackReady;
    let user, client;
    try {
      client = await api();
      user = await client.currentUser();
    } catch {
      if (ticket !== sequence || disposed) return;
      const cached = client?.cachedUser?.();
      if (cached) activate(cached);
      status(
        current.owner
          ? offlineStatus
          : 'Practice on this device. Sign-in is offline.',
      );
      cancelTimer();
      timer = setTimeout(() => {
        timer = undefined;
        void refreshIdentity();
      }, 15_000);
      timer.unref?.();
      return;
    }
    if (ticket !== sequence || disposed) return;
    activate(user);
    if (current.owner) await sync();
    else status(guestStatus);
  }
  function save() {
    const ctx = current;
    if (ctx.owner) {
      ctx.revision++;
      ctx.dirty = true;
      const saved = persist(ctx);
      status(
        ctx.conflict
          ? conflictStatus
          : saved
            ? 'Saving to your account…'
            : 'Saving online…',
      );
      if (!ctx.conflict && !ctx.pending && !timer) schedule(1000);
    } else {
      ctx.stamp = globalThis.crypto.randomUUID();
      status(
        persist(ctx) ? guestStatus : 'Progress is only available in this tab',
      );
    }
  }
  async function resolveConflict(choice) {
    const ctx = current;
    const remote = ctx.conflict;
    if (!remote) return;
    if (choice === 'cloud') {
      replaceWithCloud(ctx, remote);
      return;
    }
    if (choice === 'device') {
      ctx.version = remote.version;
      ctx.conflict = null;
      ctx.loaded = true;
      ctx.dirty = true;
      ctx.guestStamp = null;
      persist(ctx);
      await sync();
    }
  }
  function online() {
    void refreshIdentity();
  }
  function onStorage(event) {
    if (!event.key || event.key === 'paramvir.typing.session.v1') online();
  }
  globalThis.addEventListener?.('online', online);
  globalThis.addEventListener?.('storage', onStorage);
  function dispose() {
    disposed = true;
    clearTimeout(timer);
    globalThis.removeEventListener?.('online', online);
    globalThis.removeEventListener?.('storage', onStorage);
  }

  function openAccount(mode = 'login') {
    renderAccountDialog({
      owner: current.owner,
      emailAddress: current.email,
      initialMode: mode === 'register' ? 'register' : 'login',
      conflict: Boolean(current.conflict),
      status: lastStatus,
      showDialog,
      closeDialog,
      api,
      refreshIdentity,
      resolveConflict,
      signOut: async () => {
        const client = await api();
        // The auth client clears its local session synchronously. Drop the private view immediately.
        ++sequence;
        const revocation = client.signOut();
        activate(null);
        closeDialog();
        await revocation;
      },
    });
  }

  return {
    get profile() {
      return current.profile;
    },
    save,
    sync,
    refreshIdentity,
    resolveConflict,
    openAccount,
    dispose,
    ready: Promise.resolve().then(async () => {
      await refreshIdentity();
      if (redirectMessage) status(redirectMessage);
    }),
  };
}

const actions = {
  login: ['Sign in', 'Sign in'],
  register: ['Create an account', 'Create account'],
  verify: ['Verify your email', 'Verify email'],
  forgot: ['Reset your password', 'Send code'],
  reset: ['Choose a new password', 'Save password'],
};
const button = (action, label) =>
  `<button type="button" class="button" data-action="${action}">${label}</button>`;
const label = (text, field) =>
  `<label>${text}<input ${field} required></label>`;

function renderAccountDialog({
  owner,
  emailAddress,
  initialMode,
  conflict,
  status,
  showDialog,
  closeDialog,
  api,
  refreshIdentity,
  resolveConflict,
  signOut,
}) {
  function body() {
    return document.getElementById('modal-body');
  }
  if (owner) {
    const choices = conflict
      ? '<p>Both devices have practice that the other device has not saved. Choose the profile you want to continue with.</p>' +
        button('cloud', 'Use account progress') +
        button('device', 'Keep this device’s progress')
      : '';
    showDialog(
      'Your account',
      `<div class="account-form"><p data-email></p><p data-status></p>${choices}${button('logout', 'Sign out')}</div>`,
    );
    const root = body();
    root.querySelector('[data-email]').textContent = emailAddress || 'Signed in';
    root.querySelector('[data-status]').textContent = status;
    root.querySelector('[data-action=logout]').onclick = signOut;
    for (const action of ['cloud', 'device']) {
      const target = root.querySelector(`[data-action=${action}]`);
      if (target)
        target.onclick = async () => {
          await resolveConflict(action);
          closeDialog();
        };
    }
    return;
  }

  let email = '';
  function screen(mode, notice = '') {
    const [title, submitLabel] = actions[mode];
    const needsCode = mode === 'verify' || mode === 'reset';
    const needsPassword =
      mode === 'login' || mode === 'register' || mode === 'reset';
    const isNewPassword = mode === 'register' || mode === 'reset';
    const intro = {
      login: 'Sign in to continue your practice on another device.',
      register: 'Save your typing progress with a free account.',
      verify: 'Enter the verification code sent to your email.',
      forgot: 'Enter your email to request a password reset code.',
      reset: 'Enter the code from your email and choose a new password.',
    };
    const password = needsPassword
      ? label(
          isNewPassword ? 'New password (10 or more characters)' : 'Password',
          `name="password" type="password" autocomplete="${isNewPassword ? 'new-password' : 'current-password'}" ${isNewPassword ? 'minlength="10"' : ''}`,
        )
      : '';
    const code = needsCode
      ? label(
          'Email code (6 digits)',
          'name="code" type="text" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6"',
        )
      : '';
    const alternate =
      mode === 'login'
        ? button('register', 'Create an account') +
          button('forgot', 'Forgot password?')
        : (needsCode ? button('resend', 'Resend code') : '') +
          button('login', 'Back to sign in');
    showDialog(
      title,
      `<form class="account-form"><p>${intro[mode]}</p>${(mode === 'register' || mode === 'login') ? '<div class="social-sign-in" hidden></div>' : ''}${label('Email', 'name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false"')}${code}${password}
    <p class="account-message" role="status" aria-atomic="true"></p><button class="button primary" type="submit">${submitLabel}</button><div class="account-links actions">${alternate}</div></form>`,
    );
    const form = body().querySelector('form');
    const message = form.querySelector('[role=status]');
    const emailInput = form.elements.namedItem('email');
    emailInput.value = email;
    message.textContent = notice;
    const initialField =
      emailInput.value && emailInput.checkValidity()
        ? form.elements.namedItem('code') ||
          form.elements.namedItem('password') ||
          emailInput
        : emailInput;
    initialField.focus();
    const stillOpen = () =>
      form.isConnected && Boolean(form.closest('dialog')?.open);
    const busy = (value) =>
      form.querySelectorAll('button').forEach((b) => {
        b.disabled = value;
      });
    const social = form.querySelector('.social-sign-in');
    if (social) {
      void api().then(async client => {
        const enabled = await client.providers();
        if (!stillOpen()) return;
        for (const [id, display] of [['Google', 'Google'], ['SignInWithApple', 'Apple']]) {
          if (!enabled.includes(id)) continue;
          const option = document.createElement('button');
          option.type = 'button';
          option.className = 'button';
          option.textContent = 'Continue with ' + display;
          option.disabled = form.querySelector('[type=submit]').disabled;
          option.onclick = async () => {
            busy(true);
            message.textContent = 'Opening ' + display + '…';
            try {
              const identity = await client.startProvider(id);
              if (identity) {
                // The Mac authentication window returns to this document. Web sign-in loads a new page.
                if (stillOpen()) closeDialog();
                await refreshIdentity();
              }
            } catch (error) {
              if (stillOpen()) message.textContent = readableError(error);
            } finally {
              if (stillOpen()) busy(false);
            }
          };
          social.append(option);
        }
        social.hidden = !social.childElementCount;
      }).catch(() => { /* Email sign-in remains usable if provider discovery is offline. */ });
    }
    for (const b of form.querySelectorAll('[data-action]')) {
      b.onclick = async () => {
        email = emailInput.value.trim();
        if (b.dataset.action !== 'resend') {
          screen(b.dataset.action);
          return;
        }
        if (!emailInput.reportValidity()) return;
        busy(true);
        try {
          const client = await api();
          if (mode === 'reset') await client.forgotPassword(email);
          else await client.resend(email);
          message.textContent = 'A new code was sent. Check your email.';
          form.elements.namedItem('code').focus();
        } catch (e) {
          message.textContent = readableError(e);
        } finally {
          busy(false);
        }
      };
    }
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      email = emailInput.value.trim();
      const passwordValue = form.elements.namedItem('password')?.value;
      const codeValue = form.elements.namedItem('code')?.value.trim();
      busy(true);
      message.textContent = 'Working…';
      try {
        const client = await api();
        if (mode === 'login') {
          await client.signIn(email, passwordValue);
          if (stillOpen()) closeDialog();
          await refreshIdentity();
        } else if (mode === 'register') {
          const result = await client.signUp(email, passwordValue);
          if (stillOpen())
            screen(
              result.confirmed ? 'login' : 'verify',
              result.confirmed ? 'Account created. Sign in to continue.' : '',
            );
        } else if (mode === 'verify') {
          await client.confirm(email, codeValue);
          if (stillOpen())
            screen('login', 'Email verified. Sign in to save your progress.');
        } else if (mode === 'forgot') {
          await client.forgotPassword(email);
          if (stillOpen()) screen('reset');
        } else {
          await client.resetPassword(email, codeValue, passwordValue);
          if (stillOpen())
            screen('login', 'Password updated. You can sign in now.');
        }
      } catch (error) {
        if (stillOpen() && error.code === 'UserNotConfirmedException')
          screen('verify');
        else message.textContent = readableError(error);
      } finally {
        busy(false);
      }
    };
  }
  screen(initialMode);
}

function readableError(error) {
  return error.code && error.message
    ? error.message
    : 'Could not reach the account service. Check your connection and try again.';
}
