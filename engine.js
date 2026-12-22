// Pure logic: reads a brief, ranks the techniques, assembles the prompt. No DOM access here.

const byId = Object.fromEntries(TECH.map(t => [t.id, t]));
const clean = s => String(s || '').trim();
const linesOf = s => clean(s).split(/\n+/).map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);
const sentence = s => { s = clean(s); return !s || /[.!?:)\]}"”]$/.test(s) ? s : s + '.'; };
const lower1 = s => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const words = s => (clean(s).match(/\S+/g) || []).length;

// Phrases that settle the kind of task whatever other words appear. Checked in order.
const SURE = [
  ['prompt', /\b(improve|fix|rewrite|optimi[sz]e|refine|better|review|shorten)\b[^.]{0,30}\bprompts?\b/i],
  ['debug', /\b(review|check|debug|fix|refactor|optimi[sz]e|test|find|explain why)\b[^.]{0,40}\b(code|scripts?|functions?|bugs?|errors?|formulas?|query|crash\w*|exceptions?)\b|\b(not working|doesn'?t work|stack trace)\b/i],
  ['teach', /^(please |can you |could you )?(explain|teach|help me (understand|learn|study))\b/i],
  ['classify', /^(please |can you |could you )?(sort|label|tag|group|classify|categori[sz]e|triage|route|organi[sz]e)\b[^.]*\b(by|into|as|positive|urgent)\b/i],
  ['analyze', /\b(evaluate|review|assess|screen|shortlist|rank|score|check|look at)\b[^.]{0,40}\b(cvs?|resum[eé]s?|candidates|applicants|applications|data|statements?|surveys?|feedback|contracts?|results|reports?|essays?)\b/i],
  ['agent', /\b(automate|every (day|week|month|morning)|multi-?agent|ai agent)\b/i],
  ['code', /\b(write|create|make|build|generate|need)\b[^.]{0,30}\b(function|program|sql|regex|python|javascript|typescript|java|css|html|code)\b|\b(build|create|make|develop|design|code)\s+(me\s+)?(a|an|my|the)\s+([\w-]+\s+){0,2}(app|website|site|web ?page|landing page|bot|api|component|extension|tool|game)\b(?!\s+(name|copy|description|logo))/i],
  ['analyze', /\b(predict|forecast)\b[^.]{0,60}\b(data|spreadsheet|sales|numbers|figures)\b/i],
  ['plan', /\b(i want to|help me|how (do|can) i)\b[^.]{0,60}\b(in|within) (\d+|two|three|six|a) (days?|weeks?|months?|years?)\b|\b(make|create|set|plan)( me)? (a|my) ([\w-]+ )?budget\b/i],
  ['plan', /\b(timetable|itinerary|road ?map|meal plan|(workout|study|weekly|daily|cleaning) (plan|schedule|routine))\b(?!\s+(app|website|tool))/i],
  ['summarize', /^(please |can you |could you )?(summari[sz]e|condense|shorten|recap|tl;?dr)\b/i],
  ['research', /\b(research|find out|latest|look up|what'?s new|current (rules|law|price|news))\b/i],
  ['decide', /^(is it better|what should (i|we)|which|what('?s| is) the best|should (i|we)|compare|help me (choose|decide|pick))\b|\b(vs\.?|versus)\s/i],
  ['write', /^(please |can you |could you |help me )?(write|draft|compose|rewrite|reply|translate|proofread|edit)\b(?![^.]{0,40}\b(code|script in|function|program|query|regex|sql|python|javascript|class|component)\b)/i],
  ['ideas', /\b(ideas?|brainstorm|names? for|name my|come up with|slogans?)\b/i],
];

function detectType(goal) {
  const g = clean(goal);
  if (!g) return 'general';
  const sure = SURE.find(x => x[1].test(g));
  if (sure) return sure[0];
  const start = g.split(/\s+/).slice(0, 5).join(' ');
  let best = 'general', top = 0;
  for (const [id, t] of Object.entries(TYPES)) {
    const all = (g.match(t.kw) || []).length, early = (start.match(t.kw) || []).length;
    const score = Math.min(all, 4) + early * 3;
    if (score > top) { top = score; best = id; }
  }
  return best;
}

// The checks behind the "how specific is this brief" meter.
function specificity(S, type) {
  const T = TYPES[type], answered = T.ask.filter(a => clean(S.f[a[0]])).length;
  const vague = [...new Set((S.goal.toLowerCase().match(/[a-z]+/g) || []).filter(w => Object.hasOwn(VAGUE, w) && !(w === 'best' && clean(S.f.criteria))))].slice(0, 4);
  const all = [S.goal, S.constraints, S.length, S.success, ...Object.values(S.f)].join(' ');
  return {
    vague,
    checks: [
      [words(S.goal) >= 8, 'goal', 'Say more about the task: what, for what purpose, and in what situation'],
      [!vague.length, 'goal', 'Replace the vague words'],
      [answered >= 2, 'f-' + (T.ask.find(a => !clean(S.f[a[0]])) || T.ask[0])[0], 'Answer the questions for this kind of task'],
      [!!clean(S.audience), 'audience', 'Name the reader'],
      [!!clean(S.constraints), 'constraints', 'Add a limit or a must-have'],
      [!!clean(S.length) || !!clean(S.format), 'format', 'Set the format or length'],
      [!!clean(S.success), 'success', 'Say how you will know that it worked'],
      [/\d/.test(all), 'length', 'Add at least one number'],
      T.needs ? [!!clean(S.source), 'source', `Paste the ${T.needs}, or leave the marked gap`] : [!!clean(S.source) || answered === T.ask.length, 'source', 'Add background that only you know'],
    ],
  };
}

function readBrief(S) {
  const type = S.type === 'auto' ? detectType(S.goal) : S.type, T = TYPES[type];
  const text = [S.goal, S.constraints, S.format, S.length, ...Object.values(S.f)].join(' ');
  // Exact and technical tasks keep their own role: a bug in a shop's code needs an engineer, not a marketer.
  const field = ['code', 'debug', 'math', 'prompt', 'classify', 'extract'].includes(type) ? null : FIELDS.find(f => f[1].test(S.goal));
  const spec = specificity(S, type), gaps = spec.checks.filter(x => !x[0]).length;
  const wanted = +(clean(S.length).match(/\d[\d,]*/) || ['0'])[0].replace(/,/g, '');
  const pages = /page/i.test(S.length) && wanted >= 2, short = wanted > 0 && !pages && wanted < 600;
  return {
    type, T, spec, gaps,
    field: field ? field[0] : '', fieldRole: field ? field[2] : '', fieldRule: field ? field[3] : '', fieldName: field ? field[4] : '',
    hi: S.stakes === 'high', cheap: S.budget === 'low', rich: S.budget === 'high', often: S.reuse === 'often', tools: S.tools === 'yes', model: S.model,
    ex: S.ex.filter(e => clean(e.i) && clean(e.o)).length, bad: !!clean(S.bad), src: !!clean(S.source), needs: !!T.needs,
    audience: !!clean(S.audience), success: !!clean(S.success), format: !!clean(S.format),
    opts: !!clean(S.f.options) || /\b(options?|compare|versus|vs|trade-?offs?|alternatives|strategies)\b/i.test(S.goal),
    num: /\d/.test(text) || /\b(numbers?|financial|statistic\w*|percent\w*|revenue|cost|price|ratio|spreadsheet)\b/i.test(text),
    fresh: /\b(current|latest|today|this (week|month|year)|recent|news|prices?|now)\b/i.test(text),
    json: /\b(json|csv|api|database|spreadsheet|yaml|xml)\b/i.test([S.format, S.goal].join(' ')),
    long: words(text) > 70, longout: !short && (pages || wanted >= 600 || /\b(article|report|guide|essay|chapter|handbook|white ?paper|course|manual|ebook)\b/i.test([S.goal, S.f.kind, S.format].join(' '))),
    parts: clean(S.goal).split(/[.;?!]\s+|,\s+|\band\b|\bthen\b/i).filter(x => words(x) > 1).length,
  };
}

function rank(c) {
  return TECH.map(t => {
    const hits = t.fit.filter(f => f[1](c)).map(f => ({ w: f[0], why: typeof f[2] === 'function' ? f[2](c) : f[2] }));
    const score = Math.max(3, Math.min(98, hits.reduce((a, h) => a + h.w, t.base)));
    const up = hits.filter(h => h.w > 0).sort((a, b) => b.w - a.w), down = hits.filter(h => h.w < 0).sort((a, b) => a.w - b.w);
    return { id: t.id, score, up, down };
  }).sort((a, b) => b.score - a.score);
}

// Chain-of-Thought and Tree-of-Thought both set out the working, so one makes the other redundant.
const coveredBy = (id, stack) => (id === 'cot' && stack.includes('tot') ? 'tot' : id === 'tot' && stack.includes('cot') ? 'cot' : null);

// One technique from the "shots" group, one lead, then the best supporting techniques the budget allows.
function recommend(c, ranked = rank(c)) {
  const shot = ranked.find(r => byId[r.id].group === 'shots');
  const rest = ranked.filter(r => byId[r.id].group !== 'shots');
  const weight = r => r.score - (byId[r.id].support ? 24 : 0);
  const lead = [...rest].sort((a, b) => weight(b) - weight(a))[0];
  const cap = c.cheap ? 2 : c.rich ? 4 : 3, stack = [shot.id];
  const add = r => {
    const t = byId[r.id];
    if (stack.includes(r.id) || (t.group && stack.some(i => byId[i].group === t.group))) return;
    if (t.heavy && !c.rich && stack.some(i => byId[i].heavy)) return;
    if (coveredBy(r.id, stack)) return;
    stack.push(r.id);
  };
  const useful = lead.score >= 50;
  if (useful) add(lead);
  for (const r of rest) if (stack.length <= cap && r.score >= 60) add(r);
  return { stack, lead: useful ? lead.id : shot.id };
}

function verdict(r, rec) {
  if (r.id === rec.lead) return 'Best fit';
  if (rec.stack.includes(r.id)) return 'Use it';
  if (byId[r.id].group === 'shots' && r.score < 60) return 'Skip';
  if (coveredBy(r.id, rec.stack)) return 'Optional';
  return r.score >= 58 ? 'Worth adding' : r.score >= 38 ? 'Optional' : 'Skip';
}
const reasonFor = r => (r.score >= 38 ? r.up[0] || r.down[0] : r.down[0] || r.up[0])?.why || byId[r.id].use;

const key = s => clean(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);

function schemaFor(S, c) {
  if (c.type === 'classify') {
    const labels = linesOf(S.f.labels).map(l => l.split(/[:–—]/)[0].trim()).filter(Boolean);
    const list = labels.length ? [...labels, 'unsure'].map(l => JSON.stringify(l)).join(' | ') : '"{{label A}}" | "{{label B}}" | "unsure"';
    return `[\n  {\n    "item": string,          // short copy of the item\n    "reason": string,        // ten words or fewer, written before the label\n    "label": ${list},\n    "confidence": "high" | "medium" | "low"\n  }\n]`;
  }
  if (c.type === 'extract') {
    const fields = clean(S.f.fields).split(/[,\n;]+/).map(key).filter(Boolean);
    const list = fields.length ? fields : ['{{field_1}}', '{{field_2}}'];
    return `{\n  "records": [\n    {\n${list.map(f => `      "${f}": string | number | null`).join(',\n')}\n    }\n  ],\n  "problems": string[]       // unclear or conflicting values\n}`;
  }
  return `{\n${c.T.tmpl.map(([h, d]) => `  "${key(h)}": string | array  // ${d}`).join('\n')}\n}`;
}

// Returns [{title, when, blocks:[{side, title, rows:[{t, note, by}]}]}]
function compose(S, stack) {
  const c = readBrief(S), T = c.T, on = id => stack.includes(id), xml = S.syntax === 'xml';
  const goal = sentence(S.goal) || '{{describe the task}}';
  const opts = linesOf(clean(S.f.options).replace(/,\s*/g, '\n')), crit = clean(S.f.criteria);
  const wrap = (tag, title, rows, side = 'system') => {
    rows = rows.filter(r => r && r.t).map(r => ({ ...r }));
    if (!rows.length) return null;
    if (tag) {
      const open = xml ? `<${tag}>` : S.syntax === 'md' ? `## ${title}` : `${title}:`;
      rows[0].t = open + (tag === 'task' && !xml && S.syntax !== 'md' ? ' ' : '\n') + rows[0].t;
      if (xml) rows[rows.length - 1].t += `\n</${tag}>`;
    }
    return { side, title, rows };
  };

  // Role and task
  const roleText = clean(S.role) || c.fieldRole || T.role;
  const who = /^(an?|the)\s/i.test(roleText) ? lower1(roleText) : (/^[aeiou]/i.test(roleText) ? 'an ' : 'a ') + lower1(roleText);
  const role = on('role') ? wrap('', 'Role', [{ t: `You are ${who}. ${T.view}`, note: byId.role.note, by: 'role' }]) : null;
  const task = wrap('task', 'Task', [{ t: goal, note: on('role') ? 'The whole job in a sentence or two. Everything below only makes it more precise.' : 'It opens with the job itself. No role is set, because this task does not depend on a voice.' }], 'user');

  // Context and source
  const ctxRows = [];
  if (clean(S.audience)) ctxRows.push({ t: `Who it is for: ${sentence(S.audience)}` });
  for (const [k, label, , dest] of T.ask) if (dest === 'c' && clean(S.f[k])) ctxRows.push({ t: k === 'options' ? `Options to consider: ${sentence(opts.join(', '))}` : `${LABELS[k] || label}: ${sentence(clean(S.f[k]).replace(/\n+/g, '; '))}` });
  if (clean(S.source) && !T.needs) ctxRows.push({ t: `Background: ${clean(S.source)}` });
  if (ctxRows[0]) ctxRows[0].note = 'Facts that only you know. The model cannot guess these, and they change the answer more than any clever wording.';
  const context = wrap('context', 'Context', ctxRows, 'user');
  const srcTag = T.needs ? key(T.needs.split(' or ')[0].replace('items to label', 'items')) : '';
  const source = T.needs ? wrap(srcTag, T.needs[0].toUpperCase() + T.needs.slice(1), [{ t: clean(S.source) || `{{paste the ${T.needs} here}}`, note: clean(S.source) ? 'Your material sits above the instructions. With long texts, putting the instructions last tends to work better.' : 'A marked gap. Replace it before you send, or fill it from your own program each time.' }], 'user') : null;

  // Requirements
  const req = [];
  for (const [k, label, , dest] of T.ask) if (dest === 'r' && clean(S.f[k])) {
    const l = linesOf(S.f[k]);
    req.push({ t: l.length > 1 ? `- ${LABELS[k] || label}:\n${l.map(x => `  - ${x}`).join('\n')}` : `- ${LABELS[k] || label}: ${sentence(l[0])}` });
  }
  const limits = linesOf(S.constraints);
  limits.forEach(x => req.push({ t: `- ${sentence(x)}` }));
  if (clean(S.length)) req.push({ t: `- Length: ${sentence(lower1(clean(S.length)))}` });
  if (clean(S.tone)) req.push({ t: `- Tone: ${sentence(lower1(clean(S.tone)))}` });
  const own = req.length;
  const blind = c.type === 'research' && !c.tools && !c.src; // no way to look anything up
  (blind ? ['Name a source only if you are certain that it exists. Otherwise mark the claim "to check".', T.rules[1]] : T.rules).forEach(x => req.push({ t: `- ${x}` }));
  if (blind) req.push({ t: '- You cannot search from here. Say where your knowledge may be out of date.', note: 'The model has no search here. Asking it for sources anyway is how made-up citations happen.' });
  if (c.type === 'research' && !blind) req.push({ t: '- If you cannot look things up, say so and mark each claim that needs checking.' });
  if (c.fieldRule) req.push({ t: `- ${c.fieldRule}`, note: `Added because your request is about ${c.fieldName}. Someone in that field would insist on it.` });
  if (S.lean && !/missing|invent/i.test(T.rules.join(' '))) req.push({ t: '- If something important is missing or you are unsure, say so. Do not guess.' });
  if (on('ground')) req.push({ t: `- Use only the ${T.needs || 'source text'}. If it does not contain the answer, write "Not in the source".`, note: 'Permission to say "not there" is what stops a made-up answer.', by: 'ground' });
  if (req[0] && !req[0].note) req[0].note = own ? 'Your limits come first, one per line, so that each can be followed and checked.' : 'Default rules for this kind of task. Your own limits will appear above them.';
  const requirements = wrap('requirements', 'Requirements', req);

  // Method: every active technique adds steps at its own phase
  const steps = [];
  const step = (p, by, t, note) => steps.push({ p, by, t, note });
  if (on('clarify')) step(5, 'clarify', `Before you start, ask me up to five questions about anything that would change your answer, most important first. Give a suggested default with each one. Then stop and wait for my reply. If I answer "go", use your defaults and list them.`, byId.clarify.note);
  if (on('step')) step(20, 'step', `Step back before you work on the details. Answer this broader question in two to four sentences: "${T.step}" Use that principle in every step below.`, byId.step.note);
  if (on('outline')) step(28, 'outline', 'Write an outline first: three to seven headings, each with one line that states its point. Put them in the order the reader needs.', byId.outline.note);
  if (on('l2m')) step(30, 'l2m', 'Break the task into the smallest questions that must be answered. List them from easiest to hardest. Answer them in that order and use the earlier answers in the later ones.', byId.l2m.note);
  if (on('plan')) step(32, 'plan', 'Write a short numbered plan that covers every requirement. Then carry it out one number at a time and mark each as done. If the plan has to change, say what changed and why.', byId.plan.note);
  if (on('ground')) step(40, 'ground', `Copy the passages of the ${T.needs || 'source text'} that matter for this task, word for word, each with its page, section or line. Build your answer on these passages.`, byId.ground.note);
  if (on('react')) step(50, 'react', `Work in a loop, using ${clean(S.f.toolset) ? 'these tools: ' + lower1(clean(S.f.toolset).replace(/[.\n]+$/g, '').replace(/\n+/g, ', ')) : c.type === 'research' ? 'web search' : 'the tools listed here: {{tool name: when to use it}}'}.\n   Thought: what you need to find out next, and why.\n   Action: one tool call.\n   Observation: what came back, copied and not improved.\n   Stop when you have enough evidence or after eight rounds. If a tool fails twice, say so. Never make up an observation.`, byId.react.note);
  if (on('pot')) step(55, 'pot', 'For anything that needs calculating, write a short Python program with clearly named variables, run it, and use its output. Print the steps in between. If you cannot run code, say so and mark the result as unchecked.', byId.pot.note);
  if (on('tot') && c.type === 'ideas') step(64, 'tot', 'Open three directions that differ in kind. List two or three ideas in each. Score each direction from 1 to 10 for originality and for fit with the requirements. Drop the weakest, and develop more ideas in the other two.', byId.tot.note);
  else if (on('tot')) {
    const named = opts.length > 1, inTask = c.type === 'decide' && /\b(compare|versus|vs|or|between)\b/i.test(S.goal);
    step(64, 'tot', `Explore ${named ? `each of these paths separately: ${opts.join('; ')}` : inTask ? 'each option named in the task as a separate path. If there are fewer than three, add one that differs in kind' : 'three paths that differ in kind, not only in detail'}. For each path, give:\n   - how it would work here, with concrete figures\n   - its advantages, disadvantages and main risk\n   - a score from 1 to 10 for ${crit ? 'each criterion you were given' : 'cost, effort, risk and fit with the requirements'}\n   - your estimate of its chance of success\n   Drop the weakest path. Take the remaining paths one level further. If one breaks a requirement, go back and replace it.\n   Choose the best path and say exactly why the runner-up lost.`, byId.tot.note);
  }
  if (on('cot')) step(60, 'cot', c.model === 'reason' ? 'Think this through carefully before you answer. Choose your own approach and check the result before you give it.' : `Work through the problem one step at a time. For each step, say what you are working out, show the working, and state the result you carry forward. Do not give the answer until the last step is finished.`, c.model === 'reason' ? 'Kept short on purpose. A reasoning model plans its own steps, and a script can get in its way.' : byId.cot.note);
  if (on('debate')) step(70, 'debate', `Hold a short debate between ${T.panel[0]}, ${T.panel[1]} and ${T.panel[2]}. Each one states a position and the strongest objection to the others. Then a neutral judge decides by one rule: which position best meets the requirements above?`, byId.debate.note);
  const split = on('chain');
  // The first working step sets the task up, so it comes before any reasoning technique.
  T.do.forEach((d, i) => { if (!(on('tot') && c.type === 'decide' && i === 1)) step(i === 0 ? 45 : 80, '', d, i === 0 ? `A working step for this kind of task: ${T.n.toLowerCase()}.` : ''); });
  if (on('density')) step(86, 'density', `Write a first summary${clean(S.length) ? ` of ${lower1(clean(S.length))}` : ''}. Then do this three times: find one to three important facts that are missing, and rewrite at the same length so that they fit. Show every version and mark the one that reads best.`, byId.density.note);
  if (on('cove')) step(90, 'cove', 'List the factual claims in your draft. For each one, write a question that could prove it wrong, and answer it without looking back at the draft. Correct whatever does not hold up.', byId.cove.note);
  if (on('refine')) step(94, 'refine', `Score the draft from 1 to 5 against ${clean(S.success) ? 'each point under "Done when"' : 'each requirement'}. Quote the three weakest places and rewrite them. Repeat once if any score is below 4.`, byId.refine.note);
  steps.sort((a, b) => a.p - b.p);
  const method = (list, extra = []) => {
    const rows = [...list, ...extra].map((s, i) => ({ t: `${i + 1}. ${s.t}`, note: s.note, by: s.by }));
    return wrap('method', 'Method', rows);
  };

  // Examples
  const given = S.ex.filter(e => clean(e.i) && clean(e.o)), want = stack.map(i => byId[i].shots || 0).reduce((a, b) => Math.max(a, b), 0);
  const shotId = stack.find(i => byId[i].shots), exRows = [];
  if (want) {
    const n = shotId === 'few' ? Math.max(3, Math.min(6, given.length)) : want;
    for (let i = 0; i < n; i++) {
      const e = given[i] || { i: `{{example ${i + 1}: input}}`, o: `{{example ${i + 1}: the exact answer you want}}` };
      exRows.push({ t: xml ? `<example>\n<input>${clean(e.i)}</input>\n<output>${clean(e.o)}</output>\n</example>` : `Example ${i + 1}\nInput: ${clean(e.i)}\nOutput: ${clean(e.o)}`, by: i ? '' : shotId, note: i ? '' : byId[shotId].note });
    }
  }
  if (on('contrast')) {
    const b = clean(S.bad) || '{{a bad answer you have received}}', w = clean(S.badwhy) || '{{why it is wrong}}';
    exRows.push({ t: xml ? `<bad_example>\n<output>${b}</output>\n<why_it_fails>${w}</why_it_fails>\n</bad_example>` : `Bad example (do not copy)\nOutput: ${b}\nWhy it fails: ${w}`, by: 'contrast', note: byId.contrast.note });
  }
  const notJson = on('schema') && given.some(e => !/^\s*[[{]/.test(e.o));
  if (exRows.length) exRows.unshift({ t: notJson ? 'These show which answer is right for each input. Give your own answer in the JSON shape described under the output format, not in the short form used here.' : 'These show the format and the standard. Do not reuse their content.' });
  const examples = wrap('examples', 'Examples', exRows);

  // Output
  const outRows = [];
  if (on('schema')) outRows.push({ t: `Return only valid JSON in this shape, with no text before or after it. Use null for anything that is missing.\n${schemaFor(S, c)}`, by: 'schema', note: byId.schema.note });
  else if (on('template')) outRows.push({ t: `Fill in this template. Keep the headings and their order. If a section has nothing in it, write "None".\n${T.tmpl.map(([h, d]) => `### ${h}\n[${d}]`).join('\n')}`, by: 'template', note: byId.template.note });
  else outRows.push({ t: clean(S.format) ? sentence(S.format) : blind ? 'A direct answer first, then the evidence with how sure you are of each claim, then what remains uncertain.' : T.out, note: clean(S.format) ? 'The format you asked for.' : 'A default format for this kind of task. Set your own under Format to replace it.' });
  if (on('template') && clean(S.format)) outRows.push({ t: `Format inside the template: ${sentence(S.format)}` });
  const shows = ['cot', 'tot', 'debate', 'l2m', 'step', 'cove', 'refine'].some(on);
  if (shows && !on('schema')) outRows.push({ t: xml ? 'Put your working inside <thinking> tags and the finished result inside <answer> tags.' : 'Put your working under the heading "Working" and the finished result under the heading "Answer".', note: 'The working is kept apart from the result, so you can skip it or check it.' });
  if (shows && on('schema')) outRows.push({ t: 'Do the working before the JSON and leave it out of the JSON.' });
  const output = wrap('output_format', 'Output format', outRows);

  // Done when, and the repeated essentials
  const doneRows = [...linesOf(S.success), ...T.checks].map(x => ({ t: `- ${sentence(x)}` }));
  if (doneRows[0]) doneRows[0].note = 'The finish line. It gives the model, and you, something to check the answer against.';
  const done = S.lean ? null : wrap('done_when', 'Done when', doneRows);
  const essentials = [...limits.slice(0, 2), ...(clean(S.f.limit) ? [`Rule out: ${lower1(linesOf(S.f.limit).join('; '))}`] : []), ...(clean(S.length) ? [`Keep to the length: ${lower1(clean(S.length))}`] : [])].slice(0, 3);
  const bulk = [context, source, requirements, examples].filter(Boolean).flatMap(b => b.rows).reduce((a, r) => a + r.t.length, 0) + steps.reduce((a, s) => a + s.t.length, 0);
  const reminder = !S.lean && (bulk > 1100 || c.hi) ? wrap('reminder', 'Most important', [{ t: (essentials.length ? essentials : [T.rules[0]]).map(x => `- ${sentence(x)}`).join('\n') + '\n- If information is missing or you are unsure, say so. Do not guess.', note: 'The essentials again, at the end. In a long prompt, the last lines carry extra weight.' }], 'user') : null;

  const only = a => a.filter(Boolean);
  let prompts;
  if (split) {
    const handoff = (tag, title, t, note) => wrap(tag, title, [{ t, note, by: 'chain' }], 'user');
    const part = (n, what) => wrap('this_step', 'This step', [{ t: `This is step ${n} of 3. ${what}`, note: n === 1 ? byId.chain.note : '', by: n === 1 ? 'chain' : '' }], 'user');
    const A = steps.filter(s => s.p < 60), B = steps.filter(s => s.p >= 60 && s.p < 85), C = steps.filter(s => s.p >= 85);
    prompts = [
      { title: 'Prompt 1: prepare', when: 'Send first', blocks: only([role, task, part(1, 'Prepare the material. Do not write the final answer yet.'), context, source, requirements, method(A, [{ t: 'List the facts, limits and open questions that the next step needs.' }]), wrap('output_format', 'Output format', [{ t: 'Short notes under three headings: Facts, Limits, Open questions.', note: 'Short notes travel to the next prompt better than full prose.' }])]) },
      { title: 'Prompt 2: draft', when: 'Paste in the answer from prompt 1', blocks: only([role, task, part(2, 'Write the full draft from the notes.'), handoff('notes', 'Notes', '{{answer from prompt 1}}', 'Pass on the notes only, once you have read them. A mistake here grows in every later step.'), requirements, method(B), examples, output]) },
      { title: 'Prompt 3: check and finish', when: 'Paste in the answer from prompt 2', blocks: only([role, task, part(3, 'Check the draft and return the finished version.'), handoff('draft', 'Draft', '{{answer from prompt 2}}', 'A fresh message reviews the draft more strictly than the one that wrote it.'), requirements, done, method(C, [{ t: `Compare the draft with every requirement${S.lean ? '' : ' and every "Done when" line'}. Fix whatever fails.` }, { t: 'Return the finished version first, then a list of what you changed.' }]), reminder]) },
    ];
  } else {
    prompts = [{ title: 'Your prompt', when: 'Send once', blocks: only([role, task, context, source, requirements, method(steps), examples, output, done, reminder]) }];
  }

  if (on('sc')) {
    const n = c.rich || c.hi ? 5 : 3;
    prompts[0].title = 'Prompt 1: the question'; prompts[0].when = `Send ${n} times, each in a new chat`; prompts[0].runs = n;
    prompts[0].blocks[0].rows[0].note = [`Send this ${n} times, each in a new chat. In the same chat, later answers copy the earlier ones.`, prompts[0].blocks[0].rows[0].note].filter(Boolean).join(' ');
    prompts.push({ title: 'Prompt 2: compare the answers', when: 'Paste in every answer', blocks: only([
      wrap('', 'Task', [{ t: `Below are ${n} independent answers to the same task. Find the most reliable result.`, by: 'sc', note: byId.sc.note }]),
      wrap('task', 'Original task', [{ t: goal }], 'user'),
      wrap('answers', 'Answers', [{ t: Array.from({ length: n }, (_, i) => `${i + 1}. {{answer from run ${i + 1}}}`).join('\n') }], 'user'),
      wrap('method', 'Method', [{ t: '1. Write down only the final result of each answer.' }, { t: '2. Group the results that mean the same thing and count each group.' }, { t: '3. Where the answers differ, find the first step at which they part and say which one is right.', note: 'The point where the answers part is usually where the task is unclear. Fix it in prompt 1.' }, { t: '4. Choose the most common result, unless you can show that it is wrong.' }]),
      wrap('output_format', 'Output format', [{ t: `The chosen result, the agreement (for example, ${n - 1} of ${n}), and what caused any disagreement. If fewer than half agree, say that the result is not reliable.` }]),
    ]) });
  }

  if (on('meta')) {
    const draft = c.type === 'prompt' ? clean(S.source) || '{{paste your current prompt here}}' : plain(prompts[0]);
    const about = c.type === 'prompt' ? only([clean(S.f.issue) && `What goes wrong now: ${sentence(S.f.issue)}`, clean(S.f.ideal) && `What a perfect answer looks like: ${sentence(S.f.ideal)}`, clean(S.audience) && `Who uses it: ${sentence(S.audience)}`, ...limits.map(sentence)]) : [];
    prompts = [{ title: 'Prompt 1: improve the prompt', when: 'Send first, then use the improved prompt it returns', blocks: only([
      wrap('', 'Role', [{ t: 'You are a senior prompt engineer. Improve the draft prompt below so that a model gets it right the first time. Do not carry out the draft prompt yourself.', by: 'meta', note: byId.meta.note }]),
      c.type === 'prompt' ? wrap('goal', 'Goal', [{ t: goal }], 'user') : null,
      about.length ? wrap('what_i_know', 'What I know', [{ t: about.map(x => `- ${x}`).join('\n'), note: 'A description of the failure is the most useful thing you can give. Paste a bad answer too if you have one.' }], 'user') : null,
      wrap('draft_prompt', 'Draft prompt', [{ t: draft, note: c.type === 'prompt' ? 'Your current prompt, unchanged.' : 'The prompt built from your request. The model reviews it here and does not run it.' }], 'user'),
      wrap('method', 'Method', [
        { t: '1. Quote every line that could be read two ways, conflicts with another line, or cannot be checked.' },
        { t: '2. Imagine three inputs: a typical one, an awkward one and one that should be refused. Say where the draft would fail on each.', note: 'Trying awkward inputs finds the gaps that rereading misses.' },
        { t: '3. Rewrite the prompt to fix those problems. Keep the goal and every {{gap}} exactly as they are. Remove anything that does no work.' },
      ]),
      wrap('output_format', 'Output format', [{ t: 'The improved prompt in one code block, then up to five changes with the reason for each, then any question only I can answer.', note: 'The list of changes shows you what was wrong, so your next draft starts out better.' }]),
    ]) }];
  }
  return { c, prompts };
}

const LABELS = { situation: 'The situation', done: 'Already tried', want: 'A good answer gives', kind: 'Kind of piece', effect: 'What the reader should do afterwards', points: 'Must include', decision: 'What it will be used for', keep: 'Must keep', drop: 'Leave out', labels: 'Labels and their rules', unsure: 'Unclear items', fields: 'Fields', format: 'Value format', question: 'Question to answer', focus: 'Look most closely at', bar: 'What counts as important', given: 'Given', unit: 'Form of the answer', criteria: 'Criteria, in order of importance', limit: 'Rule out', when: 'Time frame', who: 'Available people and resources', fixed: 'Cannot change', stack: 'Language and tools', io: 'Input and output', edge: 'Awkward cases to handle', symptom: 'Expected and actual behaviour', priority: 'Priorities', scope: 'Scope', trust: 'Sources', use: 'What the answer is for', count: 'Number of ideas', tried: 'Already tried or ruled out', taste: 'Liked before', knows: 'The learner already knows', able: 'The learner should be able to', link: 'Comparisons they relate to', toolset: 'Tools', stop: 'Stop when', approve: 'Ask for approval before', issue: 'What goes wrong now', ideal: 'What a perfect answer looks like' };

const blockText = b => b.rows.map(r => r.t).join('\n');
const plain = p => p.blocks.map(blockText).join('\n\n');
const gapsIn = text => [...new Set(text.match(/\{\{[^{}]+\}\}/g) || [])];
