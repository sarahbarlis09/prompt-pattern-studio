// API keys, model lists and calls. Keys go only to the provider they belong to.
// On claude.ai a page cannot contact other services, so there the only model is Claude.

const HOSTED = !!window.claude?.use;

const PROVIDERS = {
  groq: {
    n: 'Groq', base: 'https://api.groq.com/openai/v1', check: '/models', prefix: 'gsk_', site: 'https://console.groq.com/keys',
    about: 'Open models such as gpt-oss and Qwen, run on fast hardware. It has a free plan with usage limits.',
    prefer: [/gpt-oss-120b/, /llama-3\.3-70b/, /qwen/, /gpt-oss/],
  },
  openrouter: {
    n: 'OpenRouter', base: 'https://openrouter.ai/api/v1', check: '/key', prefix: 'sk-or-', site: 'https://openrouter.ai/settings/keys',
    about: 'One key for about 150 open models, including Llama, Qwen, DeepSeek, Gemma and Mistral. Some are free, up to 50 messages a day.',
    prefer: [/nemotron.*ultra.*:free$/, /glm.*:free$/, /gemma.*:free$/, /:free$/],
  },
};
const NOT_CHAT = /whisper|tts|orpheus|guard|embed|rerank|moderation|ocr|speech|transcri|compound/i;

// Without a server, limit this page to the two providers it is meant to talk to.
if (!HOSTED) {
  const m = document.createElement('meta');
  m.httpEquiv = 'Content-Security-Policy';
  m.content = `connect-src ${Object.values(PROVIDERS).map(p => new URL(p.base).origin).join(' ')}; object-src 'none'; base-uri 'none'`;
  document.head.append(m);
}

const conn = {};      // provider -> { key, models }
let claudeAsk = null; // set on claude.ai when the viewer allows it
let current = '';     // "provider|model id"

const keep = {
  read() { for (const s of ['sessionStorage', 'localStorage']) { try { const v = JSON.parse(window[s].getItem('pps-keys')); if (v) return { keys: v, remembered: s === 'localStorage' }; } catch { /* storage blocked */ } } return { keys: {}, remembered: false }; },
  write(remember) {
    const keys = Object.fromEntries(Object.entries(conn).map(([p, c]) => [p, c.key]));
    for (const s of ['sessionStorage', 'localStorage']) { try { window[s].removeItem('pps-keys'); if (Object.keys(keys).length && (s === 'localStorage') === !!remember) window[s].setItem('pps-keys', JSON.stringify(keys)); } catch { /* storage blocked */ } }
  },
  model(v) { try { if (v === undefined) return localStorage.getItem('pps-model') || ''; localStorage.setItem('pps-model', v); } catch { return ''; } },
};

class ApiError extends Error { constructor(status, detail, wait) { super(detail || String(status)); this.status = status; this.detail = detail; this.wait = wait; } }
async function failure(r, key) {
  let d = '';
  try { const t = await r.text(); try { const j = JSON.parse(t); d = j.error?.metadata?.raw || j.error?.message || j.message || ''; } catch { d = t; } } catch { /* no body */ }
  d = String(d).replaceAll(key, '(key)').replace(/\s+/g, ' ').trim().slice(0, 220);
  return new ApiError(r.status, d, Number(r.headers.get('retry-after')) || 0);
}
const get = async (url, key) => { const r = await fetch(url, { headers: { Authorization: `Bearer ${key}` } }); if (!r.ok) throw await failure(r, key); return r.json(); };

function readModels(p, data) {
  let list = (data.data || []).filter(m => m.id && !NOT_CHAT.test(m.id));
  if (p === 'groq') return list.filter(m => m.active !== false).map(m => ({ id: m.id, n: m.id.split('/').pop(), group: 'Groq' })).sort((a, b) => a.n.localeCompare(b.n));
  list = list.filter(m => (m.is_open_weight || m.hugging_face_id) && !/^~|:(batch|tee)$/.test(m.id) && String(m.architecture?.output_modalities || 'text') === 'text');
  return list.map(m => { const free = m.id.endsWith(':free'); return { id: m.id, n: String(m.name || m.id).replace(/\s*\(free\)$/i, ''), free, group: free ? 'OpenRouter, free' : 'OpenRouter, uses credits' }; }).sort((a, b) => b.free - a.free || a.n.localeCompare(b.n));
}

async function connect(p, raw) {
  const P = PROVIDERS[p], key = String(raw).trim();
  if (!key) throw new ApiError(0, `Paste your ${P.n} key first.`);
  const other = Object.values(PROVIDERS).find(o => o !== P && key.startsWith(o.prefix));
  if (other) throw new ApiError(0, `That looks like a key for ${other.n}. Paste it in the ${other.n} box.`);
  if (/[^\x21-\x7e]/.test(key)) throw new ApiError(0, 'That has a space or an unusual character in it. Copy the key again.');
  const checked = await get(P.base + P.check, key);
  const models = readModels(p, P.check === '/models' ? checked : await get(P.base + '/models', key));
  if (!models.length) throw new ApiError(0, `${P.n} accepted the key but lists no chat models for it.`);
  conn[p] = { key, models };
  if (!findModel(current)) { const m = P.prefer.map(x => models.find(y => x.test(y.id))).find(Boolean) || models[0]; choose(`${p}|${m.id}`); }
  return models.length;
}
function disconnect(p) { delete conn[p]; if (!findModel(current)) { const q = Object.keys(conn)[0]; current = q ? `${q}|${conn[q].models[0].id}` : ''; } }
function choose(ref) { current = ref; keep.model(ref); }

const allModels = () => [...(claudeAsk ? [{ ref: 'claude|claude', n: 'Claude', group: 'Claude' }] : []), ...Object.entries(conn).flatMap(([p, c]) => c.models.map(m => ({ ...m, ref: `${p}|${m.id}` })))];
const findModel = ref => allModels().find(m => m.ref === ref);
const providerOf = ref => PROVIDERS[ref.split('|')[0]]?.n || 'Claude';

const tidy = s => s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();

// Sends one message and resolves { text, cut }. onText gets the whole answer so far.
async function ask(ref, prompt, { signal, onText } = {}) {
  const at = ref.indexOf('|'), p = ref.slice(0, at), model = ref.slice(at + 1);
  if (p === 'claude') { const r = await claudeAsk(prompt, { signal, cache: false, modelTier: 'default', onText: ({ text }) => onText?.(text) }); return { text: r.text, cut: r.truncated }; }
  const { key } = conn[p];
  const r = await fetch(PROVIDERS[p].base + '/chat/completions', { method: 'POST', signal, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], stream: true }) });
  if (!r.ok) throw await failure(r, key);
  const reader = r.body.getReader(), dec = new TextDecoder();
  let buf = '', text = '', cut = false;
  const line = l => {
    if (!l.startsWith('data:')) return;
    const d = l.slice(5).trim(); if (!d || d === '[DONE]') return;
    let j; try { j = JSON.parse(d); } catch { return; }
    if (j.error) throw new ApiError(Number(j.error.code) || 500, String(j.error.message || '').replaceAll(key, '(key)').slice(0, 220));
    const c = j.choices?.[0]; if (!c) return;
    if (c.delta?.content) { text += c.delta.content; onText?.(tidy(text)); }
    if (c.finish_reason === 'length') cut = true;
  };
  for (;;) {
    const { done, value } = await reader.read();
    buf += done ? dec.decode() : dec.decode(value, { stream: true });
    const parts = buf.split(/\r?\n/); buf = done ? '' : parts.pop();
    parts.forEach(line);
    if (done) break;
  }
  text = tidy(text).trim();
  if (!text) throw new ApiError(-1, cut ? 'The model used its whole limit on thinking and gave no answer. Try a shorter prompt or another model.' : 'The model sent back an empty answer. Try again, or pick another model.');
  return { text, cut };
}

function explain(e, ref) {
  const P = ref ? providerOf(ref) : 'the provider', says = e.detail ? ` ${P} says: “${e.detail}”` : '';
  if (e.name === 'AbortError' || e.code === 'aborted') return 'Stopped.';
  if (P === 'Claude') return e.code === 'not_granted' ? 'Claude is not allowed to answer on this page. The prompts work without it.' : e.code === 'rate_limited' ? 'You have reached your Claude limit for now. Try again later.' : 'Claude could not answer. Try again in a moment.';
  if (!(e instanceof ApiError)) return `Could not reach ${P}. Check your internet connection, or pause your ad blocker for this page.`;
  if (e.status <= 0) return e.detail;
  if (e.status === 401) return `${P} did not accept this key. Copy it again, or create a new one.`;
  if (e.status === 402) return `This model needs credits on your ${P} account. Pick a free model, or add credits.${says}`;
  if (e.status === 404) return `This model is not available right now. Pick another one.${says}`;
  if (e.status === 413) return `The prompt is too long for this model on your plan. Shorten it, or pick another model.${says}`;
  if (e.status === 429) return `You have reached a limit for this model. ${e.wait ? `Try again in ${e.wait} seconds` : 'Wait a minute'}, or pick another model.${says}`;
  if (e.status >= 500) return `${P} is having trouble with this model. Try again, or pick another one.${says}`;
  return `${P} refused the request.${says}`;
}
