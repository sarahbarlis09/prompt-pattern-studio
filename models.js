// API keys, sign-in, model lists and calls. A key goes only to the company it belongs to.
// On claude.ai a page cannot contact other services, so there the only model is Claude.

const HOSTED = !!window.claude?.use;
const NOT_CHAT = /whisper|tts|orpheus|guard|embed|rerank|moderation|ocr|speech|transcri|compound|image|imagine|video|audio|realtime|live|robotics|computer-use|search/i;

const bearer = k => ({ Authorization: `Bearer ${k}` });
const last = id => id.split('/').pop();
const plainList = d => (Array.isArray(d) ? d : d.data || []).filter(m => m.id && !NOT_CHAT.test(m.id));
const byName = (a, b) => a.n.localeCompare(b.n);
const newest = (a, b) => (b.created || 0) - (a.created || 0);

// starts: how the company's keys begin, only where that is unique to the company.
// list: turns the company's own model list into [{ id, n }]. prefer: the default, a cheaper model where usage is billed.
const PROVIDERS = {
  openrouter: {
    n: 'OpenRouter', base: 'https://openrouter.ai/api/v1', check: '/key', starts: /^sk-or-/, site: 'https://openrouter.ai/settings/keys', cost: 'has free models',
    prefer: [/^auto-free$/],
    list(d) {
      const open = plainList(d).filter(m => (m.is_open_weight || m.hugging_face_id) && !/^~|:(batch|tee)$/.test(m.id) && String(m.architecture?.output_modalities || 'text') === 'text');
      const all = open.map(m => { const free = m.id.endsWith(':free'); return { id: m.id, n: String(m.name || m.id).replace(/\s*\(free\)$/i, ''), free, group: free ? 'OpenRouter, free' : 'OpenRouter, uses credits' }; }).sort((a, b) => b.free - a.free || byName(a, b));
      return all.some(m => m.free) ? [{ id: 'auto-free', n: 'Free model, picked for you', free: true, group: 'OpenRouter, free' }, ...all] : all;
    },
  },
  groq: { n: 'Groq', base: 'https://api.groq.com/openai/v1', starts: /^gsk_/, site: 'https://console.groq.com/keys', cost: 'has a free plan', prefer: [/gpt-oss-120b/, /llama-3\.3-70b/, /qwen/], list: d => plainList(d).filter(m => m.active !== false).map(m => ({ id: m.id, n: last(m.id) })).sort(byName) },
  openai: {
    n: 'OpenAI', base: 'https://api.openai.com/v1', kind: 'responses', starts: /^sk-(proj|svcacct)-|^sk-[A-Za-z0-9]{20}T3BlbkFJ/, site: 'https://platform.openai.com/api-keys', cost: 'billed by use',
    prefer: [/^gpt-[\d.]+-mini$/, /^gpt-.*mini/, /^gpt-/],
    list(d) { const l = plainList(d).filter(m => /^(gpt-|chatgpt-|o\d)/.test(m.id) && !/instruct/.test(m.id)), ids = new Set(l.map(m => m.id)); return l.filter(m => !ids.has(m.id.replace(/-\d{4}-\d{2}-\d{2}$/, '')) || !/-\d{4}-\d{2}-\d{2}$/.test(m.id)).sort(newest).map(m => ({ id: m.id, n: m.id })); },
  },
  anthropic: {
    n: 'Anthropic', base: 'https://api.anthropic.com/v1', models: '/models?limit=100', kind: 'anthropic', starts: /^sk-ant-/, site: 'https://platform.claude.com/keys/api-keys', cost: 'billed by use',
    auth: k => ({ 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }),
    prefer: [/haiku/, /sonnet/], list: d => plainList(d).map(m => ({ id: m.id, n: m.display_name || m.id, max: m.max_tokens })),
  },
  google: {
    n: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta', models: '/models?pageSize=200', kind: 'gemini', starts: /^(AIza|AQ\.)/, site: 'https://aistudio.google.com/apikey', cost: 'billed by use on some plans',
    auth: k => ({ 'x-goog-api-key': k }), prefer: [/gemini-[\d.]+-flash$/, /flash/],
    list: d => (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /\/(gemini|gemma)/.test(m.name) && !NOT_CHAT.test(m.name)).map(m => ({ id: last(m.name), n: m.displayName || last(m.name) })),
  },
  xai: { n: 'xAI', base: 'https://api.x.ai/v1', starts: /^xai-/, site: 'https://console.x.ai/team/default/api-keys', cost: 'billed by use', prefer: [/mini|fast/], list: d => plainList(d).sort(newest).map(m => ({ id: m.id, n: m.id })) },
  deepseek: { n: 'DeepSeek', base: 'https://api.deepseek.com', site: 'https://platform.deepseek.com/api_keys', cost: 'billed by use', prefer: [/flash|chat/], list: d => plainList(d).map(m => ({ id: m.id, n: m.id })) },
  mistral: { n: 'Mistral', base: 'https://api.mistral.ai/v1', site: 'https://admin.mistral.ai/organization/api-keys', cost: 'billed by use', prefer: [/small-latest/, /flash|nano/], list: d => plainList(d).filter(m => m.capabilities?.completion_chat !== false).map(m => ({ id: m.id, n: m.id })).sort(byName) },
  cerebras: { n: 'Cerebras', base: 'https://api.cerebras.ai/v1', starts: /^csk-/, site: 'https://cloud.cerebras.ai', cost: 'billed by use', prefer: [/gpt-oss/], list: d => plainList(d).map(m => ({ id: m.id, n: m.id })) },
  huggingface: { n: 'Hugging Face', base: 'https://router.huggingface.co/v1', check: 'https://huggingface.co/api/whoami-v2', starts: /^hf_/, site: 'https://huggingface.co/settings/tokens', cost: 'billed by use', prefer: [/gpt-oss-120b/, /llama/i], list: d => plainList(d).map(m => ({ id: m.id, n: last(m.id) })).sort(byName) },
  together: { n: 'Together AI', base: 'https://api.together.xyz/v1', starts: /^tgp_/, site: 'https://api.together.ai/settings/projects/~current/api-keys', cost: 'billed by use', prefer: [/gpt-oss/i, /llama/i], list: d => plainList(d).filter(m => !m.type || m.type === 'chat').map(m => ({ id: m.id, n: m.display_name || last(m.id) })).sort(byName) },
};
for (const P of Object.values(PROVIDERS)) { P.auth ||= bearer; P.models ||= '/models'; P.kind ||= 'chat'; }
const FREE_FIRST = [/nemotron.*ultra/, /glm-/, /intellect/, /gemma.*31b/, /gemma/]; // free models, strongest first

// Limit this page to the companies it is meant to talk to.
if (!HOSTED) {
  const hosts = new Set(Object.values(PROVIDERS).flatMap(P => [P.base, P.check]).filter(u => /^https/.test(u)).map(u => new URL(u).origin)), m = document.createElement('meta');
  m.httpEquiv = 'Content-Security-Policy';
  m.content = `connect-src ${[...hosts].join(' ')}; object-src 'none'; base-uri 'none'`;
  document.head.append(m);
}

const conn = {};      // provider -> { key, models }
const lost = {};      // provider -> { key, why }: a saved key that did not connect this time
let claudeAsk = null; // set on claude.ai when the viewer allows it
let current = '';     // "provider|model id"

const box = (s, k, v) => { try { const b = window[s]; if (v === undefined) return JSON.parse(b.getItem(k)); if (v === null) b.removeItem(k); else b.setItem(k, JSON.stringify(v)); return true; } catch { return null; } };
const keep = {
  read() { for (const s of ['sessionStorage', 'localStorage']) { const v = box(s, 'pps-keys'); if (v && typeof v === 'object') return { keys: v, remembered: s === 'localStorage' }; } return { keys: {}, remembered: false }; },
  write(remember) {
    const keys = Object.fromEntries([...Object.entries(lost), ...Object.entries(conn)].filter(([, c]) => c.key).map(([p, c]) => [p, c.key])), any = Object.keys(keys).length;
    box('sessionStorage', 'pps-keys', any && !remember ? keys : null); box('localStorage', 'pps-keys', any && remember ? keys : null);
  },
  model(v) { return v === undefined ? box('localStorage', 'pps-chosen') || '' : box('localStorage', 'pps-chosen', v); },
};

class ApiError extends Error { constructor(status, detail, wait) { super(detail || String(status)); this.status = status; this.detail = detail; this.wait = wait; } }
const short = (d, key) => String(d ?? '').replaceAll(key || '\u0000', '(key)').replace(/\s+/g, ' ').trim().slice(0, 220);
async function failure(r, key) {
  let d = '';
  try { const t = await r.text(); try { let j = JSON.parse(t); if (Array.isArray(j)) j = j[0]; d = j.error?.metadata?.raw || j.error?.message || j.message || j.detail || j.error || ''; if (typeof d === 'object') d = JSON.stringify(d); } catch { d = t; } } catch { /* no body */ }
  return new ApiError(r.status, short(d, key), Number(r.headers.get('retry-after')) || 0);
}
const badKey = e => e.status === 401 || ([400, 403].includes(e.status) && /api.?key/i.test(e.detail) && /invalid|incorrect|not valid/i.test(e.detail));

// ---------- whose key is this?
// People paste keys with quotes, "Bearer", or a whole line from a settings file.
const cleanKey = s => String(s).trim().replace(/^(export\s+)?\w*(key|token)\s*[=:]\s*/i, '').replace(/^bearer\s+/i, '').replace(/^["'`]+|["'`;,]+$/g, '').trim();
// Only a unique beginning counts. A key is never tried on several companies to see which one accepts it.
const whose = key => Object.keys(PROVIDERS).find(p => PROVIDERS[p].starts?.test(key)) || '';
// Keys that must never go into a website, or that cannot run a model.
const refuse = key => /^sk-(ant-)?admin|^sk-ant-api01-|^tgo_/.test(key) ? 'This is an admin key. It can change your whole account, so never paste it into a website. Create a normal API key instead.' : /^sk-ant-o[ar]t/.test(key) ? 'This is a login token for a Claude account, not an API key. Keep it private, and create an API key instead.' : '';

async function connect(p, input) {
  const P = PROVIDERS[p], key = cleanKey(input);
  if (!key) throw new ApiError(0, 'Paste your key first.');
  if (refuse(key)) throw new ApiError(0, refuse(key));
  if (/[^\x21-\x7e]/.test(key)) throw new ApiError(0, 'There is a space or an unusual character in that key. Copy it again.');
  const owner = whose(key);
  if (owner && owner !== p) throw new ApiError(0, `That is a key for ${PROVIDERS[owner].n}, not ${P.n}.`);
  const get = async path => { const r = await fetch(/^https/.test(path) ? path : P.base + path, { headers: P.auth(key) }); if (!r.ok) throw await failure(r, key); return r.json(); };
  if (P.check) await get(P.check);
  const models = P.list(await get(P.models)).map(m => ({ group: P.n, ...m }));
  if (!models.length) throw new ApiError(0, `${P.n} accepted the key but lists no chat models for it.`);
  conn[p] = { key, models }; delete lost[p];
  return models.length;
}
const defaultOf = p => { const l = conn[p].models; return `${p}|${(PROVIDERS[p].prefer.map(x => l.find(m => x.test(m.id))).find(Boolean) || l[0]).id}`; };
function disconnect(p) { delete conn[p]; delete lost[p]; if (!findModel(current)) { const q = Object.keys(conn)[0]; current = q ? defaultOf(q) : ''; } }
function choose(ref) { current = ref; keep.model(ref); }

const allModels = () => [...(claudeAsk ? [{ ref: 'claude|claude', n: 'Claude', group: 'Claude' }] : []), ...Object.entries(conn).flatMap(([p, c]) => c.models.map(m => ({ ...m, ref: `${p}|${m.id}` })))];
const findModel = ref => allModels().find(m => m.ref === ref);
const providerOf = ref => PROVIDERS[ref.split('|')[0]]?.n || 'Claude';

// ---------- Start free: the visitor signs in to OpenRouter, which gives this page a key of their own
const canSignIn = !HOSTED && /^https?:$/.test(location.protocol) && !!window.crypto?.subtle;
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function startSignIn(resume, remember) {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48))), state = b64(crypto.getRandomValues(new Uint8Array(18)));
  if (!box('sessionStorage', 'pps-signin', { verifier, state, remember, resume })) throw new ApiError(0, 'This browser blocks the storage that sign-in needs. Allow it for this page, or paste an API key instead.');
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  // A spending cap and an end date, in case the account has credits or the key is left behind.
  location.assign('https://openrouter.ai/auth?' + new URLSearchParams({ callback_url: location.origin + location.pathname, code_challenge: challenge, code_challenge_method: 'S256', state, key_label: 'Prompt pattern studio', limit: '1', expiration: remember ? '30-days' : '1-day' }));
}
// Runs once at load. Takes the one-time code out of the address bar straight away.
function returnFromSignIn() {
  const saved = box('sessionStorage', 'pps-signin'), q = new URLSearchParams(location.search);
  if (!saved) return null;
  box('sessionStorage', 'pps-signin', null);
  if (q.has('code') || q.has('error') || q.has('state')) history.replaceState(null, '', location.pathname);
  return { resume: saved.resume, remember: !!saved.remember, verifier: saved.verifier, code: q.get('state') === saved.state ? q.get('code') : null };
}
async function finishSignIn({ code, verifier }) {
  if (!code) throw new ApiError(0, 'Sign-in was not finished. Choose Start free to try again.');
  const r = await fetch(PROVIDERS.openrouter.base + '/auth/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }) });
  const key = r.ok && (await r.json()).key;
  if (!key) throw new ApiError(0, 'OpenRouter did not complete the sign-in. Choose Start free to try again.');
  await connect('openrouter', key); choose(defaultOf('openrouter'));
}

// ---------- asking a model: each company has its own request and its own way of streaming the answer
const user = t => [{ role: 'user', content: t }];
const KINDS = {
  chat: {
    url: P => P.base + '/chat/completions',
    body: (m, t, ids) => ({ model: ids[0], ...(ids.length > 1 ? { models: ids } : {}), messages: user(t), stream: true }),
    read: j => { const c = j.choices?.[0], x = c?.delta?.content; return { add: Array.isArray(x) ? x.filter(y => y.type === 'text').map(y => y.text).join('') : x, cut: c?.finish_reason === 'length', used: j.model }; },
  },
  responses: {
    url: P => P.base + '/responses', body: (m, t) => ({ model: m.id, input: t, stream: true, store: false }),
    read: j => ({ add: j.type === 'response.output_text.delta' ? j.delta : '', cut: j.type === 'response.incomplete' && j.response?.incomplete_details?.reason !== 'content_filter', no: j.response?.incomplete_details?.reason === 'content_filter', err: j.type === 'response.failed' ? j.response?.error?.message || 'The answer failed.' : j.type === 'error' ? j.message : '' }),
  },
  anthropic: {
    url: P => P.base + '/messages', body: (m, t) => ({ model: m.id, max_tokens: Math.min(m.max || 8192, 16000), messages: user(t), stream: true }),
    read: j => ({ add: j.type === 'content_block_delta' && j.delta?.type === 'text_delta' ? j.delta.text : '', cut: j.type === 'message_delta' && j.delta?.stop_reason === 'max_tokens', no: j.delta?.stop_reason === 'refusal' }),
  },
  gemini: {
    url: (P, m) => `${P.base}/models/${encodeURIComponent(m.id)}:streamGenerateContent?alt=sse`, body: (m, t) => ({ contents: [{ role: 'user', parts: [{ text: t }] }] }),
    read: j => { const c = j.candidates?.[0]; return { add: (c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''), cut: c?.finishReason === 'MAX_TOKENS', no: !!j.promptFeedback?.blockReason || c?.finishReason === 'SAFETY' }; },
  },
};
const tidy = s => s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();

// Sends one message and resolves { text, cut, used }. onText gets the whole answer so far.
async function ask(ref, prompt, { signal, onText } = {}) {
  const p = ref.slice(0, ref.indexOf('|')), m = findModel(ref);
  if (p === 'claude') { const r = await claudeAsk(prompt, { signal, cache: false, modelTier: 'default', onText: ({ text }) => onText?.(text) }); return { text: r.text, cut: r.truncated }; }
  const P = PROVIDERS[p], K = KINDS[P.kind], { key, models } = conn[p];
  // "Picked for you" names up to three free models, so a busy one is skipped. Paid models are never in this list.
  const free = models.filter(x => x.free && x.id !== 'auto-free'), place = x => { const i = FREE_FIRST.findIndex(y => y.test(x.id)); return i < 0 ? 99 : i; };
  const ids = m.id === 'auto-free' ? [...free].sort((a, b) => place(a) - place(b)).slice(0, 3).map(x => x.id) : [m.id];
  const r = await fetch(K.url(P, m), { method: 'POST', signal, headers: { ...P.auth(key), 'Content-Type': 'application/json' }, body: JSON.stringify(K.body(m, prompt, ids)) });
  if (!r.ok) throw await failure(r, key);
  const reader = r.body.getReader(), dec = new TextDecoder();
  let buf = '', text = '', cut = false, no = false, used = '';
  const line = l => {
    if (!l.startsWith('data:')) return;
    const d = l.slice(5).trim(); if (!d || d === '[DONE]') return;
    let j; try { j = JSON.parse(d); } catch { return; }
    const x = K.read(j), err = x.err || j.error?.message || (typeof j.error === 'string' ? j.error : '');
    if (err) throw new ApiError(Number(j.error?.code) || (/overloaded/i.test(j.error?.type || '') ? 529 : 500), short(err, key));
    if (x.used) used = x.used;
    if (x.cut) cut = true;
    if (x.no) no = true;
    if (x.add) { text += x.add; onText?.(tidy(text)); }
  };
  for (;;) {
    const { done, value } = await reader.read();
    buf += done ? dec.decode() : dec.decode(value, { stream: true });
    const parts = buf.split(/\r?\n/); buf = done ? '' : parts.pop();
    parts.forEach(line);
    if (done) break;
  }
  text = tidy(text).trim();
  if (!text) throw new ApiError(-1, no ? 'The model declined to answer this prompt. Reword it, or pick another model.' : cut ? 'The model used its whole limit on thinking and gave no answer. Try a shorter prompt or another model.' : 'The model sent back an empty answer. Try again, or pick another model.');
  const real = ids.length > 1 && used ? models.find(x => x.id === used || x.id === used + ':free')?.n || used : '';
  return { text, cut, used: real };
}

function explain(e, ref) {
  const P = ref ? providerOf(ref) : 'the provider', says = e.detail ? ` ${P} says: “${e.detail}”` : '';
  if (e.name === 'AbortError' || e.code === 'aborted') return 'Stopped.';
  if (P === 'Claude') return e.code === 'not_granted' ? 'Claude is not allowed to answer on this page. The prompts work without it.' : e.code === 'rate_limited' ? 'You have reached your Claude limit for now. Try again later.' : 'Claude could not answer. Try again in a moment.';
  if (!(e instanceof ApiError)) return `Could not reach ${P}. Check your internet connection, or pause your ad blocker for this page.`;
  if (e.status <= 0) return e.detail;
  if (/\bCORS\b/.test(e.detail)) return `${P} does not let your organization use its key on a web page. Try a key from another account or provider.`;
  if (badKey(e)) return `${P} did not accept this key. Copy it again, or create a new one.`;
  if (e.status === 402) return `This model needs credits on your ${P} account. Pick a free model, or add credits.${says}`;
  if (e.status === 404) return `This model is not available right now. Pick another one.${says}`;
  if (e.status === 413) return `The prompt is too long for this model on your plan. Shorten it, or pick another model.${says}`;
  if (e.status === 429) return `You have reached a limit for this model. ${e.wait ? `Try again in ${e.wait} seconds` : 'Wait a minute'}, or pick another model.${says}`;
  if (e.status >= 500) return `${P} is having trouble with this model. Try again, or pick another one.${says}`;
  return `${P} refused the request.${says}`;
}
