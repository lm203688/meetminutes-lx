/* MeetMinutes business module: meeting minutes CRUD + Gemini AI summarization + soft limits.
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }.
   ctx.db / ctx.gemini / ctx.settings / ctx.limit are attached by earlier factory modules.
   Manual-entry and AI limits are soft (localStorage, resettable by clearing storage). */
import { makeLimit } from './limit.js';

export const MODULE = {
  id: 'meetings',
  title: 'Meetings',
  order: 70,
  async init(ctx) {
    const api = makeMeetings(ctx.config, ctx);
    ctx.meetings = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeMeetings(config, ctx) {
  const cfg = config || {};
  const manualLimit = makeLimit({ prefix: cfg.limitPrefix || 'meetminutes_manual_', max: cfg.manualMax || 10 });
  const aiLimit = (ctx && ctx.limit) || makeLimit({ prefix: 'meetminutes_ai_', max: 20 });
  let editingId = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function nowIso() { return new Date().toISOString(); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function itemsText(a) { return Array.isArray(a) ? a.filter(Boolean).join('\n') : String(a || ''); }
  function lines(s) { return String(s || '').split('\n').filter(Boolean); }

  async function list() {
    const rows = await ctx.db.getAll('meetings');
    return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  async function add(rec) {
    if (!ctx.pro.isPro() && !manualLimit.canUse()) {
      return { ok: false, error: 'Manual-entry limit reached for this month (up to ' + manualLimit.max + '). Pro removes the limit.' };
    }
    rec = Object.assign({ source: 'manual', date: today(), createdAt: nowIso(), updatedAt: nowIso() }, rec);
    const id = await ctx.db.add('meetings', rec);
    manualLimit.recordUsage();
    return { ok: true, id };
  }

  async function update(id, changes) { changes.updatedAt = nowIso(); return ctx.db.update('meetings', id, changes); }
  async function remove(id) { return ctx.db.remove('meetings', id); }

  async function generate(transcript, opts) {
    opts = opts || {};
    if (!ctx.pro.isPro() && !aiLimit.canUse()) {
      return { ok: false, error: 'AI generation limit reached for this month (up to ' + aiLimit.max + '). Pro removes the limit.' };
    }
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const r = await ctx.gemini.extract(transcript, { apiKey: key, mock: !!opts.mock, provider: 'gemini' });
    if (!r.ok) return r;
    aiLimit.recordUsage();
    return r;
  }

  async function testKey() {
    return (ctx.settings && ctx.settings.getKey())
      ? ctx.gemini.testConnection(ctx.settings.getKey())
      : { ok: false, message: 'No key. Add your Gemini key in Settings.' };
  }

  function render(el) {
    el.innerHTML =
      '<div class="panel narrow">' +
        '<h2>Meeting minutes</h2>' +
        '<div class="row between"><p class="muted small" data-x="limits"></p>' +
        '<button class="ghost" data-x="upgrade">Upgrade to Pro ($19)</button></div>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3 data-x="formTitle">New meeting note</h3>' +
        '<label><span>Meeting title</span><input data-x="title" placeholder="Client kickoff — Q1" /></label>' +
        '<div class="grid2">' +
          '<label><span>Date</span><input data-x="date" type="date" /></label>' +
          '<label><span>Transcript (paste)</span><input data-x="transcript" placeholder="Paste raw transcript text" /></label>' +
        '</div>' +
        '<label><span>Summary / decisions</span><textarea data-x="summary" rows="3" placeholder="Key decisions and outcomes..."></textarea></label>' +
        '<label><span>Action items (one per line)</span><textarea data-x="items" rows="3" placeholder="Send contract to Jane | Jane | 2026-01-15"></textarea></label>' +
        '<div class="row"><button class="primary" data-x="save">Save note</button>' +
        '<button class="ghost" data-x="cancel" hidden>Cancel edit</button></div>' +
        '<p class="muted small" data-x="formNote"></p>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>Summarize with AI</h3>' +
        '<label><span>Paste transcript</span><textarea data-x="aiText" rows="4" placeholder="Paste the full transcript or raw notes here."></textarea></label>' +
        '<div class="row"><button class="primary" data-x="gen">Summarize</button>' +
        '<button class="ghost" data-x="test">Test key</button>' +
        '<label class="inline"><input data-x="mock" type="checkbox" /> Mock (offline test)</label></div>' +
        '<p class="muted small" data-x="aiStatus">Bring your own key (Settings). Requests go directly to Gemini; we are not in the middle.</p>' +
      '</div>' +
      '<div class="panel narrow"><h3>Minutes list</h3><div data-x="list"></div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const upgradeBtn = el.querySelector('[data-x="upgrade"]');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => ctx.pro && ctx.pro.openCheckout());
    const refresh = () => { renderLimits(); renderList(); };
    const renderLimits = () => {
      q('limits').textContent = 'Free limits this month — manual: ' + manualLimit.remaining() + '/' + manualLimit.max +
        ' · AI: ' + aiLimit.remaining() + '/' + aiLimit.max + '.';
    };
    const clearForm = () => {
      q('title').value = ''; q('date').value = today(); q('transcript').value = '';
      q('summary').value = ''; q('items').value = ''; q('formTitle').textContent = 'New meeting note';
      q('cancel').hidden = true; q('formNote').textContent = ''; editingId = null;
    };
    const fillForm = (r) => {
      q('title').value = r.title || ''; q('date').value = r.date || today();
      q('transcript').value = r.transcript || ''; q('summary').value = r.summary || '';
      q('items').value = itemsText(r.actionItems);
    };
    const save = async () => {
      const rec = {
        title: q('title').value.trim(), date: q('date').value || today(),
        transcript: q('transcript').value.trim(), summary: q('summary').value.trim(),
        actionItems: q('items').value.trim()
      };
      if (!rec.title) { q('formNote').textContent = 'Enter a meeting title.'; return; }
      if (editingId != null) { await update(editingId, rec); q('formNote').textContent = 'Updated.'; }
      else {
        const r = await add(rec);
        if (!r.ok) { q('formNote').textContent = r.error; return; }
        q('formNote').textContent = 'Saved.';
      }
      clearForm(); refresh();
    };
    const renderList = async () => {
      const rows = await list();
      const box = q('list');
      if (!rows.length) { box.innerHTML = '<p class="empty">No meeting notes yet. Add one above or summarize with AI.</p>'; return; }
      box.innerHTML = '<div class="table-wrap"><table class="mini"><thead><tr>' +
        '<th>Title</th><th>Date</th><th>Summary</th><th>Actions</th><th></th></tr></thead><tbody>' +
        rows.map((r) => '<tr><td>' + esc(r.title) + '</td><td>' + esc(r.date) + '</td><td>' +
          esc((r.summary || '').slice(0, 80)) + '</td><td>' +
          lines(r.actionItems).map((a) => '<div class="muted small">' + esc(a) + '</div>').join('') + '</td>' +
          '<td><button class="btn-inline" data-edit="' + r.id + '">Edit</button>' +
          '<button class="btn-inline danger" data-del="' + r.id + '">Delete</button></td></tr>').join('') +
        '</tbody></table></div>';
      box.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', async () => {
        const r = await ctx.db.get('meetings', Number(b.dataset.edit));
        if (!r) return;
        editingId = Number(b.dataset.edit); fillForm(r);
        q('formTitle').textContent = 'Edit note #' + r.id; q('cancel').hidden = false;
        el.scrollIntoView({ behavior: 'smooth' });
      }));
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('Delete this meeting note?')) return;
        await remove(Number(b.dataset.del)); refresh();
      }));
    };

    q('save').addEventListener('click', save);
    q('cancel').addEventListener('click', () => { clearForm(); });
    q('gen').addEventListener('click', async () => {
      const text = q('aiText').value.trim();
      if (!text) { q('aiStatus').textContent = 'Paste a transcript first.'; return; }
      const mock = q('mock').checked;
      q('aiStatus').textContent = mock ? 'Summarizing (mock)...' : 'Summarizing…';
      const r = await generate(text, { mock });
      if (!r.ok) { q('aiStatus').textContent = r.error; return; }
      const d = r.data || {};
      q('title').value = d.title || q('title').value;
      q('summary').value = d.summary || q('summary').value;
      q('items').value = itemsText(d.actionItems);
      q('formTitle').textContent = 'New note (from AI) — review and save';
      q('aiStatus').textContent = 'Summarized. Review the form, edit if needed, then Save.';
      q('aiText').value = '';
      renderLimits();
    });
    q('test').addEventListener('click', async () => {
      q('aiStatus').textContent = 'Testing…';
      const r = await testKey();
      q('aiStatus').textContent = r.message;
    });
    refresh();
  }

  return { list, add, update, remove, generate, testKey, render, limits: { manual: manualLimit, ai: aiLimit } };
}
