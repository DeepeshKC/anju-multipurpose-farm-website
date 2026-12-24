// Authentication gates CMS module execution; backend guards remain authoritative.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const notice = (message, error = false) => {
    const target = el('notice');
    target.textContent = message;
    target.className = error ? 'admin-error' : 'admin-note';
  };
  let state = 'checking', pending = false, modules = null, generation = 0, moduleFailed = false;
  const dirtyChecks = [];
  const dirty = () => dirtyChecks.some(check => { try { return check(); } catch { return true; } });
  function show(authenticated) {
    el('login-section').hidden = authenticated;
    el('cms-section').hidden = !authenticated;
    el('editor-section').hidden = true;
  }
  function lock(message) {
    if (state !== 'active') return;
    state = 'locked'; generation++;
    show(false);
    notice(message + ' Unsaved article changes remain in this page. Do not refresh or close it. Sign in again to continue.', true);
    el('password').focus();
  }
  const accessMessage = 'Administration access could not be verified. If Cloudflare Access has expired, renew it in another tab, then sign in here.';
  function unexpected(response) {
    return response.redirected || /text\/html/i.test(response.headers.get('content-type') || '');
  }
  async function request(url, options = {}) {
    let response;
    try { response = await fetch(url, { credentials: 'same-origin', ...options }); }
    catch { throw new Error('Unable to connect to the administration API. If Cloudflare Access has expired, renew it in another tab.'); }
    if (unexpected(response)) throw new Error(accessMessage);
    let data;
    try { data = await response.json(); }
    catch { throw new Error('Administration API returned an unexpected response.'); }
    if (!response.ok) throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (HTTP ${response.status})`);
    return data;
  }
  window.anjuAuth = Object.freeze({
    registerDirtyCheck(check) { dirtyChecks.push(check); },
    async request(url, options = {}) {
      const target = new URL(url, location.href);
      if (target.origin !== location.origin || !target.pathname.startsWith('/api/admin/')) throw new Error('Invalid protected API URL.');
      if (state !== 'active') throw new Error('Sign in again before retrying this operation.');
      const started = generation;
      let response;
      try { response = await fetch(url, { ...options, credentials: 'same-origin' }); }
      catch { throw new Error('Unable to connect to the administration API. If Cloudflare Access has expired, renew it in another tab.'); }
      if (started !== generation) throw new Error('Authentication changed during the request. Verify the operation before retrying.');
      if (unexpected(response)) { lock(accessMessage); throw new Error(accessMessage); }
      if (response.status === 401) { lock('Your CMS session has expired.'); throw new Error('Session expired. Sign in again and retry manually.'); }
      return response;
    }
  });
  window.addEventListener('beforeunload', event => {
    if (dirty()) { event.preventDefault(); event.returnValue = ''; }
  });
  async function activate() {
    state = 'active'; generation++; show(true); notice('');
    if (!modules) modules = Promise.all([import('./cms-editor.js?v=26c8'), import('./cms-media.js?v=26c8')]);
    try { await modules; }
    catch { moduleFailed = true; console.error('CMS module initialization failed.'); if (state === 'active') lock('CMS initialization failed. Save any unsaved work elsewhere before refreshing.'); }
  }
  el('login-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || state === 'checking' || state === 'active') return;
    pending = true;
    const button = el('login-form').querySelector('[type="submit"]');
    if (button) button.disabled = true;
    notice('Signing in…');
    try {
      const result = await request('/api/admin/login', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:el('password').value})});
      if (result?.ok !== true) throw new Error('Sign-in could not be verified.');
      el('password').value = '';
      const session = await request('/api/admin/session');
      if (session?.authenticated !== true) throw new Error('Sign-in could not be verified.');
      if (moduleFailed) { notice('CMS initialization failed. Refresh only after preserving any unsaved work.', true); return; }
      if (state === 'locked' && modules) { state = 'active'; generation++; show(true); notice('Signed in again. Verify the previous operation and retry manually if needed.'); }
      else location.reload();
    } catch (error) { notice(error.message, true); }
    finally { pending = false; if (button) button.disabled = false; }
  });
  async function logout() {
    if (pending || state !== 'active') return;
    if (dirty() && !window.confirm('Sign out and discard unsaved article changes?')) return;
    pending = true;
    try {
      const result = await request('/api/admin/logout', {method:'POST'});
      if (result?.ok !== true) throw new Error('Sign-out could not be verified.');
      state = 'signed-out'; generation++;
      dirtyChecks.length = 0;
      show(false); location.reload();
    } catch (error) { notice(error.message, true); }
    finally { pending = false; }
  }
  el('cms-logout')?.addEventListener('click', logout);
  el('logout')?.addEventListener('click', logout);
  (async () => {
    try {
      const session = await request('/api/admin/session');
      if (session?.authenticated === true) await activate();
      else { state = 'signed-out'; show(false); }
    } catch (error) {
      state = 'signed-out'; show(false); notice(error.message, true);
      console.error('Admin session check failed.');
    }
  })();
})();
