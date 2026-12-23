{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const FIRST = 6; // suggestions shown before "Show all"

let st = { q: '', type: 'auto', f: {}, audience: '', constraints: '', open: null, all: false, details: false, home: true };
let hits = [], tailored = {}, fills = {}, runs = {}, note = {}, busy = null, lastExample = -1, fieldsFor = '';

$('type').innerHTML = Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${esc(t.n[0].toLowerCase() + t.n.slice(1))}</option>`).join('');

// ---------- turn the request into one prompt per technique
function search() {
  const type = st.type === 'auto' ? detectType(st.q) : st.type;
  const S = { ...BLANK, goal: st.q, type, f: st.f, audience: st.audience, constraints: st.constraints, tools: type === 'research' || type === 'agent' ? 'yes' : 'no', syntax: 'plain', lean: true };
  const c = readBrief(S), ranked = rank(c), rec = recommend(c, ranked), score = Object.fromEntries(ranked.map(r => [r.id, r.score]));
  const lead = ranked.find(r => r.id === rec.lead);

  // The best technique of each family first, so the suggestions differ in kind, then the next best overall.
  const pick = [lead];
  const want = r => r && !pick.includes(r) && r.score >= 38 && !pick.some(p => coveredBy(r.id, [p.id]));
  for (const fam of Object.keys(FAMILIES)) { if (byId[lead.id].fam === fam) continue; const r = ranked.find(x => byId[x.id].fam === fam); if (want(r)) pick.push(r); }
  for (const r of ranked) if (pick.length < FIRST && want(r)) pick.push(r);
  const top = [lead, ...pick.slice(1).sort((a, b) => b.score - a.score)];

  hits = [...top, ...ranked.filter(r => !top.includes(r))].map((r, i) => {
    const t = byId[r.id], base = t.group === 'shots' ? [r.id] : ['zero', r.id];
    if (score.role >= 60 && !['role', 'zero', 'meta'].includes(r.id)) base.push('role');
    const prompts = compose(S, base).prompts;
    return { id: r.id, t, prompts, why: reasonFor(r), first: i < top.length, best: i === 0, weak: r.score < 38 };
  });
  $('type').value = type;
  return type;
}
// What the user typed into a red gap replaces it everywhere, whichever prompt type is open.
const GAP = /\{\{[^{}]+\}\}/g;
const fill = s => s.replace(GAP, m => (fills[m] || '').trim() || m);
const raw = h => tailored[h.id] || h.prompts.map(plain);
const texts = h => raw(h).map(fill);
const openGaps = h => gapsIn(raw(h).join('\n')).filter(g => !/^\{\{answer from/.test(g));
const joined = h => { const x = texts(h); return x.length === 1 ? x[0] : x.map((t, i) => `--- ${h.prompts[i].title}. ${h.prompts[i].when}. ---\n\n${t}`).join('\n\n\n'); };

// ---------- drawing
const gaps = s => s.replace(GAP, m => `<b>${m}</b>`);
const shown = s => gaps(esc(fill(s)));
const body = (h, i) => tailored[h.id] ? shown(tailored[h.id][i]) : h.prompts[i].blocks.map(b => b.rows.map(r => r.by === h.id ? `<mark>${shown(r.t)}</mark>` : shown(r.t)).join('\n')).join('\n\n');
function snippet(h) {
  const rows = h.prompts.flatMap(p => p.blocks.flatMap(b => b.rows)), own = rows.find(r => r.by === h.id) || rows.find(r => /^Method:/.test(r.t));
  return (own || rows[0]).t.replace(/^[A-Z][a-z ]+:\n/, '').replace(/^\d+\. /, '').replace(/\s+/g, ' ');
}
function card(h) {
  const open = st.open === h.id, many = h.prompts.length > 1, marks = !tailored[h.id] && h.prompts.some(p => p.blocks.some(b => b.rows.some(r => r.by === h.id)));
  const need = open ? openGaps(h) : [];
  const key = [marks && `Highlighted: what ${h.t.n} adds.`, need.length && 'Red: fill this in below.'].filter(Boolean).join(' ');
  return `<article class="hit ${h.weak ? 'weak' : ''}" data-hit="${h.id}">
    <div class="head"><h2><button type="button" data-open="${h.id}" aria-expanded="${open}">${esc(h.t.n)}</button>${h.best ? '<span>Best fit</span>' : ''}</h2><button type="button" class="copy" data-copy="${h.id}">${many ? `Copy all ${h.prompts.length}` : 'Copy'}</button></div>
    <p class="why">${esc(h.why)}</p>
    ${open ? `<div class="full">${h.prompts.map((p, i) => `${many ? `<div class="part"><span>${esc(p.title)}. ${esc(p.when)}.</span><button type="button" class="link" data-copy="${h.id}" data-i="${i}">Copy</button></div>` : ''}<pre>${body(h, i)}</pre>`).join('')}
      ${key ? `<p class="key">${esc(key)}</p>` : ''}
      ${need.length ? `<div class="fills">${need.map((g, i) => `<div><label for="gap-${i}">${esc(g[2].toUpperCase() + g.slice(3, -2))}</label><textarea id="gap-${i}" rows="1" data-gap="${esc(g)}">${esc(fills[g] || '')}</textarea></div>`).join('')}</div>` : ''}
      ${runBar(h)}
      <div class="answers">${(runs[h.id] || []).map((a, n) => answer(h, a, n)).join('')}</div>
      <ul class="notes">${h.t.tips.map(x => `<li>${esc(x)}</li>`).join('')}<li>Usual mistake: ${esc(h.t.slip[0].toLowerCase() === 'a' || /^["“]|^JSON/.test(h.t.slip) ? h.t.slip : h.t.slip[0].toLowerCase() + h.t.slip.slice(1))}</li>${h.t.src ? `<li>Research: <a href="https://arxiv.org/abs/${h.t.src[1]}">${esc(h.t.src[0])}</a></li>` : ''}</ul>
      <button type="button" class="link" data-open="${h.id}">Close</button></div>`
    : `<p class="snip">${gaps(esc(snippet(h)))}</p><button type="button" class="link" data-open="${h.id}" aria-label="See the full ${esc(h.t.n)} prompt">See full prompt</button>`}
  </article>`;
}
function options() {
  const by = {}; for (const m of allModels()) (by[m.group] ||= []).push(m);
  return Object.entries(by).map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(m => `<option value="${esc(m.ref)}" ${m.ref === current ? 'selected' : ''}>${esc(m.n)}</option>`).join('')}</optgroup>`).join('');
}
function runBar(h) {
  const mine = busy?.id === h.id, msg = `<p class="msg" role="status">${esc(note[h.id] || '')}</p>`;
  if (!allModels().length) return HOSTED ? '' : canSignIn ? `<div class="runbar"><button type="button" class="main" data-free>Start free</button><button type="button" class="link" data-keys>I have an API key</button></div><p class="key">Start free signs you in to OpenRouter and runs this prompt on a free model.</p>` : `<div class="runbar"><button type="button" class="main" data-keys>Choose a model to run this prompt</button></div>`;
  return `<div class="runbar"><select id="runmodel" aria-label="Model">${options()}</select><button type="button" class="main" data-run="${h.id}">${mine && busy.what === 'run' ? 'Stop' : runs[h.id]?.length ? 'Run again' : 'Run'}</button><button type="button" class="link" data-tailor="${h.id}">${mine && busy.what === 'tailor' ? 'Stop' : tailored[h.id] ? 'Back to the original' : 'Tailor to my task'}</button></div>${h.id === 'react' ? '<p class="key">Models cannot search the web from this page, so a ReAct answer here may contain invented results. Use this prompt in a tool that has web search.</p>' : ''}${msg}`;
}
const answer = (h, a, n) => `<section class="answer"><div class="part"><span>${esc(a.model)}${a.secs ? `<i>, ${a.secs} ${a.secs === 1 ? 'second' : 'seconds'}</i>` : ''}</span><span><button type="button" class="link" data-copyans="${h.id}" data-n="${n}">Copy</button> <button type="button" class="link" data-drop="${h.id}" data-n="${n}">Remove</button></span></div>${a.steps.map((s, i) => `${a.steps.length > 1 ? `<h3>${esc(s.title)}</h3>` : ''}<div class="md" id="${a.key}-${i}">${s.text ? md(s.text) : `<p class="key">${s.state}</p>`}</div>`).join('')}</section>`;

function drawModel() {
  const m = findModel(current), b = $('modelbtn');
  b.hidden = HOSTED; b.textContent = m ? m.n.replace(/^[^:]+: /, '').replace(/,.*/, '') : 'Choose a model'; b.title = m ? `${m.n}, ${providerOf(current)}` : '';
  $('pick').hidden = !m; $('model').innerHTML = options();
}
const count = n => `${n} ${n === 1 ? 'model' : 'models'}`;
function drawKeys() {
  $('have').innerHTML = Object.entries(conn).map(([p, c]) => `<p class="ok">${PROVIDERS[p].n}: ${count(c.models.length)} <button type="button" class="link" data-off="${p}">Remove</button></p>`).join('');
  $('free').hidden = !!conn.openrouter;
  $('free').querySelector('button').hidden = !canSignIn;
  if (!canSignIn) $('freenote').innerHTML = 'Start free needs the website version: <a href="https://sarahbarlis09.github.io/prompt-pattern-studio/">open it here</a>.';
  const gone = Object.entries(lost);
  $('keymsg').innerHTML = gone.map(([p, l]) => `${esc(l.why)}${l.key ? ` <button type="button" class="link" data-retry="${p}">Try again</button> <button type="button" class="link" data-off="${p}">Remove</button>` : ''}`).join('<br>');
}

function draw() {
  document.body.classList.toggle('home', st.home);
  $('results').hidden = st.home;
  if (st.home) return;
  const type = search();
  drawFields(type);
  const a = document.activeElement, had = a?.id && $('list').contains(a) ? [a.id, a.selectionStart, a.selectionEnd] : null;
  $('list').innerHTML = hits.filter(h => h.first || st.all).map(card).join('');
  if (had && $(had[0])) { $(had[0]).focus({ preventScroll: true }); try { $(had[0]).setSelectionRange(had[1], had[2]); } catch { /* not a text field */ } }
  $('all').textContent = st.all ? 'Show fewer' : `Show all ${hits.length} prompt types`;
}
function drawFields(type) {
  $('details').hidden = !st.details;
  $('more-details').textContent = st.details ? 'Hide details' : 'Add details';
  $('more-details').setAttribute('aria-expanded', st.details);
  if (fieldsFor === type) return;
  fieldsFor = type;
  const field = (id, l, ph, v) => `<div><label for="${id}">${esc(l)}</label><input id="${id}" placeholder="${esc(ph.split('\n')[0])}" value="${esc(v || '')}"></div>`;
  $('details').innerHTML = TYPES[type].ask.map(([k, l, ph]) => field('f-' + k, l, ph, st.f[k])).join('') + field('audience', 'Who is it for?', 'A manager with five minutes to read it', st.audience) + field('constraints', 'Any limits?', 'Under 200 words, no jargon', st.constraints);
}

// ---------- events
const say = t => { $('say').textContent = t; };
const changed = () => { busy?.ctl.abort(); tailored = {}; runs = {}; note = {}; say(''); };
function submit() {
  st.q = $('q').value.trim();
  if (!st.q) return $('q').focus();
  st.type = 'auto'; st.f = {}; st.home = false; st.open = null; st.all = false; fieldsFor = ''; fills = {}; changed(); draw();
  if (location.hash !== '#prompts') location.hash = 'prompts';
  $('q').blur(); scrollTo(0, 0);
}
function goHome() { st = { ...st, q: '', audience: '', constraints: '', details: false, home: true }; $('q').value = ''; draw(); $('q').focus(); }
$('search').addEventListener('submit', e => { e.preventDefault(); submit(); });
$('q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
$('example').onclick = () => { let n; do n = Math.floor(Math.random() * EXAMPLES.length); while (n === lastExample); lastExample = n; $('q').value = EXAMPLES[n]; submit(); };
$('logo').onclick = () => { if (st.home) return; if (location.hash === '#prompts') location.hash = ''; goHome(); };
addEventListener('hashchange', () => { if (location.hash !== '#prompts' && !st.home) goHome(); });
$('type').onchange = e => { st.type = e.target.value; st.open = null; changed(); draw(); };
$('more-details').onclick = () => { st.details = !st.details; draw(); if (st.details) $('details').querySelector('input').focus(); };
$('all').onclick = () => { st.all = !st.all; draw(); };
let timer;
$('details').addEventListener('input', e => {
  const { id, value } = e.target; if (id.startsWith('f-')) st.f[id.slice(2)] = value; else st[id] = value;
  clearTimeout(timer); timer = setTimeout(() => { changed(); draw(); }, 200);
});
async function copy(btn, text) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); }
  catch { const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); }
  const old = btn.dataset.label || (btn.dataset.label = btn.textContent);
  btn.textContent = ok ? 'Copied' : 'Copying is blocked'; setTimeout(() => { btn.textContent = old; }, 1600);
}
$('list').addEventListener('click', e => {
  const b = e.target.closest('button'), d = b && b.dataset; if (!b) return;
  if (d.open) { st.open = st.open === d.open ? null : d.open; draw(); const n = document.querySelector(`[data-hit="${d.open}"]`); n.querySelector('h2 button').focus({ preventScroll: true }); if (n.getBoundingClientRect().top < 0) n.scrollIntoView(); }
  else if (d.copy) { const h = hits.find(x => x.id === d.copy); copy(b, d.i ? texts(h)[+d.i] : joined(h)); }
  else if (d.tailor) tailor(hits.find(x => x.id === d.tailor));
  else if (d.run) run(hits.find(x => x.id === d.run));
  else if ('keys' in d) openKeys();
  else if ('free' in d) goFree();
  else if (d.copyans) { const a = runs[d.copyans][+d.n]; copy(b, a.steps.length > 1 ? a.steps.map(s => `${s.title}\n\n${s.text}`).join('\n\n\n') : a.steps[0].text); }
  else if (d.drop) { const a = runs[d.drop][+d.n]; if (busy?.entry === a) busy.ctl.abort(); runs[d.drop].splice(+d.n, 1); draw(); }
});
$('list').addEventListener('input', e => {
  const g = e.target.dataset.gap; if (!g) return;
  fills[g] = e.target.value; const h = hits.find(x => x.id === st.open);
  document.querySelectorAll(`[data-hit="${h.id}"] .full > pre`).forEach((p, i) => { p.innerHTML = body(h, i); });
});
$('list').addEventListener('change', e => { if (e.target.id === 'runmodel') { choose(e.target.value); drawModel(); } });

// ---------- models and keys
$('sites').innerHTML = Object.values(PROVIDERS).map(P => `<li><a href="${P.site}" target="_blank" rel="noopener">${P.n}</a>, ${P.cost}</li>`).join('');
$('provider').innerHTML = '<option value="">Choose…</option>' + Object.entries(PROVIDERS).map(([p, P]) => `<option value="${p}">${P.n}</option>`).join('');
const redraw = () => { drawKeys(); drawModel(); draw(); };
function openKeys() { drawKeys(); drawModel(); $('keys').showModal(); }
let hush;
const toast = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(hush); hush = setTimeout(() => { $('toast').hidden = true; }, 7000); };

// Names the company as soon as the key is typed or pasted, and asks only when the key does not say.
function readKey() {
  const key = cleanKey($('key').value), p = whose(key);
  $('who').hidden = !(key.length > 11 && !p && !refuse(key));
  $('keymsg').textContent = refuse(key) || p ? refuse(key) || `This is a key for ${PROVIDERS[p].n}.` : !$('who').hidden ? 'Several companies use keys that look like this one.' : '';
  return refuse(key) ? '' : p || ($('who').hidden ? '' : $('provider').value);
}
async function turnOn() {
  const btn = $('connect'), p = readKey(); if (btn.disabled) return;
  if (!p) { if (refuse(cleanKey($('key').value))) return; if (!$('who').hidden) $('provider').focus(); else { $('keymsg').textContent = $('key').value.trim() ? 'That looks too short for a key. Copy it again.' : 'Paste your key first.'; $('key').focus(); } return; }
  btn.disabled = true; btn.textContent = 'Checking…';
  let msg = '';
  try { const n = await connect(p, $('key').value); choose(defaultOf(p)); keep.write($('remember').checked); $('key').value = ''; $('provider').value = ''; $('who').hidden = true; redraw(); msg = `${PROVIDERS[p].n} is connected. ${n > 1 ? `Pick any of its ${n} models above.` : 'Its model is selected.'}`; $('keys').scrollTo(0, 0); $('model').focus(); }
  catch (e) { msg = explain(e, p + '|'); }
  btn.disabled = false; btn.textContent = 'Connect'; $('keymsg').textContent = msg;
}
async function restore(p, k) {
  try { await connect(p, k); }
  catch (e) { lost[p] = badKey(e) ? { why: `${PROVIDERS[p].n} no longer accepts the saved key.${p === 'openrouter' && canSignIn ? ' Choose Start free to get a new one.' : ' Paste a new one.'}` } : { key: k, why: `Could not connect to ${PROVIDERS[p].n} with the saved key.` }; }
}
async function goFree() {
  try { await startSignIn({ ...st, fills, q: st.home ? $('q').value : st.q }, $('remember').checked); }
  catch (e) { if (!$('keys').open) openKeys(); $('keymsg').textContent = explain(e); }
}
$('modelbtn').onclick = openKeys;
$('done').onclick = () => $('keys').close();
$('connect').onclick = turnOn;
$('key').addEventListener('input', readKey);
$('key').addEventListener('paste', () => setTimeout(() => { if (readKey()) turnOn(); }));
$('key').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); turnOn(); } });
$('provider').onchange = () => { if ($('provider').value) turnOn(); };
$('keys').addEventListener('click', async e => {
  if (e.target === $('keys')) return $('keys').close();
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if ('free' in d) goFree();
  else if (d.off) { disconnect(d.off); keep.write($('remember').checked); redraw(); }
  else if (d.retry) { await restore(d.retry, lost[d.retry].key); if (!findModel(current) && conn[d.retry]) choose(defaultOf(d.retry)); keep.write($('remember').checked); redraw(); }
});
$('model').onchange = e => { choose(e.target.value); drawModel(); draw(); };
$('remember').onchange = e => keep.write(e.target.checked);

// One job at a time. Returns false when the click only stopped the job that was running.
function begin(h, what) {
  if (busy) { const same = busy.id === h.id && busy.what === what; busy.ctl.abort(); if (same) return false; }
  note[h.id] = ''; busy = { id: h.id, what, ctl: new AbortController() }; return busy;
}
const end = job => { if (busy === job) busy = null; draw(); };

async function tailor(h) {
  if (tailored[h.id] && !(busy?.id === h.id && busy.what === 'tailor')) { delete tailored[h.id]; draw(); return; }
  const job = begin(h, 'tailor'); if (!job) return;
  const ref = current, out = [], src = h.prompts.map(plain);
  note[h.id] = `${findModel(ref).n} is rewriting the prompt for your task…`; draw();
  try {
    for (const text of src) {
      const r = await ask(ref, `You are a senior prompt engineer. Rewrite the prompt below so that every line names the specifics of this job. Do not carry out the prompt.\n\n<prompt_to_rewrite>\n${text}\n</prompt_to_rewrite>\n\nRules:\n- Keep the headings, their order and the technique it uses (${h.t.n}: ${h.t.what}).\n- Keep every {{gap}} exactly as written, with its double braces. Do not add facts that are not in the prompt. Where a needed fact is missing, add a {{gap}} that names it.\n- Replace general wording with wording about this task: name the things to compare, check, count or avoid.\n- Remove any line that does not change the result. Do not make the prompt longer than it needs to be.\n\nReturn only the rewritten prompt, with no introduction and no code fence.`, { signal: job.ctl.signal });
      out.push(r.text.trim().replace(/^```\w*\n([\s\S]*)\n```$/, '$1'));
    }
    if (busy === job) { tailored[h.id] = out; note[h.id] = 'Rewritten for your task. Read it through before you use it.'; }
  } catch (e) { if (busy === job) note[h.id] = explain(e, ref); }
  end(job);
}

async function run(h) {
  if (busy?.id === h.id && busy.what === 'run') { busy.ctl.abort(); return; }
  const left = openGaps(h).filter(g => !(fills[g] || '').trim());
  if (left.length) { note[h.id] = `Fill in the ${left.length === 1 ? 'box' : `${left.length} boxes`} above first.`; draw(); document.querySelector(`[data-gap="${CSS.escape(left[0])}"]`)?.focus(); return; }
  const job = begin(h, 'run'); if (!job) return;
  const ref = current, src = texts(h), got = {}, jobs = [], start = Date.now();
  h.prompts.forEach((p, i) => { for (let r = 1; r <= (p.runs || 1); r++) jobs.push({ i, title: p.runs ? `Answer ${r}` : p.title, slot: p.runs ? `{{answer from run ${r}}}` : `{{answer from prompt ${i + 1}}}` }); });
  const a = { key: `a${start}`, model: findModel(ref).n, secs: 0, steps: jobs.map((j, n) => ({ title: j.title, text: '', state: n ? 'Waiting' : 'Thinking…' })) };
  job.entry = a; (runs[h.id] ||= []).unshift(a); draw();
  let n = 0, last = 0;
  const show = () => { const el = $(`${a.key}-${n}`); if (el) el.innerHTML = a.steps[n].text ? md(a.steps[n].text) : `<p class="key">${a.steps[n].state}</p>`; };
  try {
    for (; n < jobs.length; n++) {
      a.steps[n].state = 'Thinking…'; show();
      const input = src[jobs[n].i].replace(/\{\{answer from [^{}]+\}\}/g, m => got[m] ?? m);
      const r = await ask(ref, input, { signal: job.ctl.signal, onText: t => { a.steps[n].text = t; if (Date.now() - last > 90) { last = Date.now(); show(); } } });
      a.steps[n].text = r.text + (r.cut ? '\n\n*The answer was cut off at the length limit.*' : ''); got[jobs[n].slot] = r.text; if (r.used) a.model = r.used; show();
    }
    a.secs = Math.max(1, Math.round((Date.now() - start) / 1000));
  } catch (e) {
    a.steps.slice(n).forEach(s => { s.state = 'No answer'; });
    if (!a.steps.some(s => s.text)) runs[h.id] = (runs[h.id] || []).filter(x => x !== a);
    if (busy === job) note[h.id] = explain(e, ref);
  }
  end(job);
}

// Small Markdown reader for answers. Everything is escaped first, so an answer can never add code to the page.
function md(src) {
  const inl = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/&lt;br\s*\/?&gt;/gi, '<br>');
  const L = src.replace(/\r/g, '').split('\n'), out = []; let p = [];
  const flush = () => { if (p.length) out.push(`<p>${p.map(inl).join('<br>')}</p>`); p = []; };
  const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim());
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; let m;
    if ((m = l.match(/^\s*(```|~~~)/))) { flush(); const c = []; while (++i < L.length && !L[i].trim().startsWith(m[1])) c.push(L[i]); out.push(`<pre>${esc(c.join('\n'))}</pre>`); }
    else if (/\|/.test(l) && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(L[i + 1] || '')) { flush(); const head = cells(l), rows = []; i++; while (/\|/.test(L[i + 1] || '')) rows.push(cells(L[++i])); out.push(`<div class="scroll"><table><thead><tr>${head.map(c => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); }
    else if ((m = l.match(/^\s*#{1,6}\s+(.*)/))) { flush(); out.push(`<h4>${inl(m[1].replace(/#+\s*$/, ''))}</h4>`); }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { flush(); out.push('<hr>'); }
    else if ((m = l.match(/^(\s*)([-*•]|\d+[.)])\s+(.*)/))) { flush(); out.push(`<p class="li" style="margin-left:${Math.min(4, Math.floor(m[1].replace(/\t/g, '  ').length / 2)) * 20}px"><span>${/\d/.test(m[2]) ? m[2] : '•'}</span><span>${inl(m[3])}</span></p>`); }
    else if (!l.trim()) flush();
    else p.push(l.replace(/^\s*>\s?/, '').trim());
  }
  flush(); return out.join('');
}
addEventListener('claude:export', e => { if (hits.length) e.detail.setRows('#list', hits.map(h => ({ 'Prompt type': h.t.n, Why: h.why, Prompt: joined(h), Notes: h.t.tips.join(' '), 'Usual mistake': h.t.slip }))); });

// ---------- start
function boot(d) {
  if (d && typeof d.q === 'string') { const { fills: kept, ...rest } = d; st = { ...st, ...rest, f: d.f || {} }; fills = kept || {}; $('q').value = d.q; }
  if (!st.home && location.hash !== '#prompts') history.replaceState(null, '', '#prompts');
  draw(); if (st.home && matchMedia('(hover:hover)').matches) $('q').focus();
}
const back = HOSTED ? null : returnFromSignIn();
window.claude?.hot?.snapshot?.(() => ({ ...st, q: st.home ? $('q').value : st.q }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(back?.resume || window.claude?.hot?.data);
if (HOSTED) window.claude.use('sample').then(s => { claudeAsk = s; if (s) { current = 'claude|claude'; draw(); } }, () => {});
else (async () => {
  const chosen = keep.model(), { keys, remembered } = keep.read();
  $('remember').checked = remembered || !!back?.remember; drawModel();
  await Promise.all(Object.entries(keys).filter(([p, k]) => PROVIDERS[p] && typeof k === 'string').map(([p, k]) => restore(p, k)));
  if (findModel(chosen)) current = chosen; else if (Object.keys(conn)[0]) current = defaultOf(Object.keys(conn)[0]);
  if (back) try { await finishSignIn(back); toast('You are signed in, and a free model is ready.'); } catch (e) { toast(explain(e, 'openrouter|')); }
  if (back || Object.keys(keys).length) keep.write($('remember').checked);
  drawModel(); draw();
})();
}
