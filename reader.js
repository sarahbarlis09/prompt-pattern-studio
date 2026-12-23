// Reads a request in plain English: the action asked for, the thing it acts on, and signs that someone is in danger.
// One word never decides the kind of task. "Check" plus "my essay" is editing; "check" plus "my code" is debugging.

// ---------- things a request can be about. The match nearest the end of a phrase wins: an "app name" is a name.
const THINGS = {
  prompt: /\b(system |ai |chatgpt |claude |midjourney )?prompts?\b/gi,
  names: /\b((app|brand|business|shop|baby|pet|team|domain|user|company|product|dog|cat|band|book)[ -]?names?|names?|nicknames?|usernames?|ideas?|slogans?|taglines?|titles?|concepts?|themes?|topics?|logos?|hashtags?|activities|gifts?|presents?|suggestions|(writing|drawing|journal|story) prompts?)\b/gi,
  learn: /\b(quiz(zes)?|flash ?cards?|lessons?|worksheets?|study guide|(practice|test|exam|quiz) questions?|tutorial|analog(y|ies)|cheat ?sheet|mock (test|exam)|riddles? for kids)\b/gi,
  code: /\b(source code|code|coding|codebase|python|javascript|js|typescript|java|c\+\+|c#|php|ruby|rust|golang|kotlin|swift|bash|powershell|sql|mysql|postgres\w*|quer(y|ies)|regex|regular expression|html|css|react|vue|angular|django|flask|node ?js|api|endpoint|unit tests?|macros?|vba|(excel|sheets|spreadsheet) formulas?|formulas?|stack ?trace|traceback|exceptions?|null pointer|segfault|compil\w+|syntax error|algorithm|repo(sitory)?|github|docker\w*|kubernetes|function|loop|script|program|software)\b/gi,
  build: /\b(apps?|web ?apps?|web ?sites?|sites?|web ?pages?|landing pages?|home ?pages?|chat ?bots?|bots?|plugins?|(browser |chrome )?extensions?|(video|browser|mobile|web|snake|chess|platform|arcade|computer) games?|dashboards?|widgets?|online (store|shop)|(tip|loan|mortgage|age|bmi)? ?calculators?|contact forms?|databases?)\b/gi,
  text: /\b(essays?|e-?mails?|letters?|(cover|thank you|resignation|reference|recommendation|condolence|love) letters?|messages?|texts?|repl(y|ies)|responses?|posts?|blog posts?|blogs?|articles?|stor(y|ies)|novels?|chapters?|poems?|haikus?|limericks?|verses?|lyrics|songs?|rap|speech(es)?|toasts?|eulog(y|ies)|obituar(y|ies)|vows|captions?|tweets?|threads?|bios?|biograph(y|ies)|resum[eé]|résumé|cv|paragraphs?|sentences?|headlines?|subject lines?|(product |job |property |event )?descriptions?|press releases?|newsletters?|(product|book|film|movie|restaurant|hotel|google) reviews?|reviews?|(video|youtube|movie|film|podcast|sales|phone|call|radio|tiktok|reel|play|theatre) scripts?|screenplays?|invitations?|invites?|announcements?|(personal )?statement of purpose|personal statements?|proposals?|reports?|memos?|notes?|minutes|thes[ie]s|dissertations?|abstracts?|(\w+ )?copy|info(rmation)? sheets?|adverts?|ads?|flyers?|leaflets?|brochures?|cards?|complaints?|apolog(y|ies)|testimonials?|job (ads?|postings?|adverts?)|jokes?|dialogues?|monologues?|scenes?|faqs?|grammar|spelling|punctuation|wording|phrasing|tone|typos?|english|translation|petitions?|appeals?|references?|manuals?|guides?|instructions|handbooks?|recipes? card)\b/gi,
  data: /\b(data ?sets?|data|figures|statistics|stats|spreadsheets?|(sales|revenue|traffic|survey|test|lab|blood|exam|financial|bank|poll) (figures|numbers|data|results?|statements?|reports?|work|tests?)|sales|(balance|financial|bank|income|cash flow) (sheets?|statements?)|financials|contracts?|agreements?|leases?|tenanc(y|ies)|terms( and conditions| of service)?|nda|polic(y|ies)|cvs|resumes|résumés|candidates?|applicants?|applications|surveys?|feedback|results|metrics|kpis?|logs?|trends?|patterns?|x-?rays?|scans?|invoices?|receipts?|transactions?|documents?|patients?( data| records?| notes)?|transcripts?|interviews)\b/gi,
  plan: /\b(plans?|(meal|workout|study|training|lesson|business|marketing|project|revision|savings?|cleaning) plans?|schedules?|itinerar(y|ies)|timetables?|road ?maps?|routines?|agendas?|budgets?|check ?lists?|calendars?|timelines?|rotas?|(training|workout|fitness|exercise) program(me)?s?|menus?|strateg(y|ies))\b/gi,
  event: /\b(trips?|holidays?|vacations?|honeymoons?|part(y|ies)|weddings?|events?|birthdays?|reunions?|conferences?|away days?|braais?|bbqs?|barbecues?|dinners?|picnics?|weekends?|move|moving house|baby shower|launch|fundraisers?|visits?|road trips?|tours?|anniversar(y|ies))\b/gi,
};
function thing(phrase, not = []) {
  let best = '', end = -1, len = 0;
  for (const [k, re] of Object.entries(THINGS)) if (!not.includes(k)) for (const m of phrase.matchAll(re)) {
    const e = m.index + m[0].length;
    if (e > end || (e === end && m[0].length > len)) { best = k; end = e; len = m[0].length; }
  }
  return best;
}
// The thing itself, without what it is for or about: "a post about our app" is a post.
const nounPhrase = s => s.split(/[,.;:!?\n"(]|->|→|–|—|\s(?:about|for|on|with|that|which|who|to|of|in|into|from|using|so|and|but|because|where|when|under|by|at|as|if|before|after|like|between|based|saying|asking|explaining|telling|inviting|thanking)\s/i)[0].trim();

const rx = words => new RegExp(`^(?:${words})\\b[ ,:]*`, 'i');
const ACTS = [
  ['edit', rx("proof ?read(?:ing)?|copy ?edit|edit|rewrite|re-?write|rephrase|reword|paraphrase|translate|polish|shorten|tidy up|spell ?check|correct|touch up|tone down|tighten")],
  ['sum', rx("summari[sz]e|sum up|condense|recap|tl;? ?dr|boil down|give me (?:a|the) (?:short |quick |brief )?(?:summary|gist|key points|main points|highlights)|(?:a )?(?:short |quick |brief )?summary|(?:the )?(?:key|main) (?:points|takeaways)")],
  ['sort', rx("classify|categori[sz]e|label|tag|triage|bucket|group|sort(?! out)|separate|rate each|mark each|put (?:these|them|the following|each)")],
  ['pull', rx("extract|pull(?: out| all)?|parse|scrape|list (?:all|every)|find (?:all|every)|get (?:all|every|me all)|copy out|collect")],
  ['convert', rx("convert|turn|transform|change|make (?:this|these|it|my)|put")],
  ['judge', rx("analy[sz]e|analysis of|evaluate|assess|audit|interpret|screen|shortlist|short-list|rank|score|grade|predict|forecast|spot|identify|find (?:patterns|trends|the trends|insights)")],
  ['check', rx("check|double.?check|look (?:over|at|through)|review|go (?:over|through)|critique|give (?:me )?(?:some )?feedback on|feedback on|test")],
  ['fix', rx("fix|debug|repair|troubleshoot|refactor|optimi[sz]e|improve|clean up|sort out|solve|resolve|find (?:the |any |out )?(?:(?:spelling|grammar|punctuation|typing|language|writing) )?(?:bugs?|errors?|mistakes?|typos?|problems?|what'?s wrong)|enhance|better|upgrade|speed up")],
  ['compare', rx("compare|choose|pick|recommend|decide|weigh up|weigh|list (?:the )?pros|(?:the )?pros (?:and|&) cons|advantages and disadvantages|vs")],
  ['automate', rx("automate|automatically|monitor|set up (?:an? )?(?:automation|alert|workflow)|schedule (?:an? )?(?:email|post|report)s? to|every (?:day|morning|week|month|monday|friday|hour|time)|whenever|each (?:day|week|month|morning)")],
  ['seek', rx("research|find out|look up|look into|investigate|search|find (?:me )?(?:some |recent |good |reliable )?(?:sources|studies|papers|statistics|articles|evidence|information|info)|(?:the )?latest|current|recent")],
  ['idea', rx("brainstorm|suggest|come up with|think of|name|give me (?:some |a few |\\d+ |ten |five |three |a list of )?(?:\\w+ ){0,3}(?:ideas?|names?|suggestions|topics|titles|slogans|themes)")],
  ['plan', rx("plan|organi[sz]e|arrange|schedule|budget|prepare (?:me )?for|get ready for|train for|map out|prep for|roll ?out|migrate|launch|move (?:our|my|the)")],
  ['teach', rx("explain|teach|describe|define|tell me about|help me (?:understand|learn|study|revise)|understand|learn|quiz|test me|walk me through|introduce me to|break down|show me how|what(?:'s| is) the difference|eli5|demystify|give me an (?:overview|introduction|example)")],
  ['make', rx("write|draft|compose|create|make|build|design|develop|generate|produce|prepare|craft|pen|put together|set up|code|program|script|do|give(?: me)?|send(?: me)?|show(?: me)?|get(?: me)?|have|need|want|start|finish|continue|tell(?: me| us)?")],
];

// "Could you please help me to…" says nothing about the task, so it goes first.
const POLITE = /^(?:(?:hi|hello|hey|ok|okay|so|well|yo|good (?:morning|evening|afternoon)|dear \w+|please|pls|plz|kindly|just|quickly|quick question|urgent|help)[ ,.!:-]+|(?:can|could|would|will) (?:you|u|someone|anyone|i get you to)(?: be able to)?[ ,]+|(?:i(?:'d| would) (?:like|love)|i(?:'m| am)? ?(?:need|want|trying|looking|hoping|wanting|supposed|gonna|going|having to)|i have to|i(?:'ve| have) got to|gotta|we (?:need|want|have)) (?:you |u |some help |help |someone )?(?:to |with |on )?|help (?:me |us )?(?:to |with |out with )?(?!understand|learn|study|revise)|(?:let'?s|lets) |is it possible to |do you (?:think you (?:can|could)|know) |(?:i )?(?:need|want|would like|'d like) to know |i(?:'m| am)? wonder(?:ing)? |any idea |i was hoping you could |(?:to )?know (?=which|what|who|when|where|how|why|if|whether)|i(?:'m| am) (?:trying|looking|hoping|wanting) (?:to |for ))/i;
function plainStart(s) { let t = s.trim(), was; do { was = t; if (!/^help me (understand|learn|study|revise)/i.test(t)) t = t.replace(POLITE, ''); } while (t !== was && t); return t || s.trim(); }

// Common slips: missing apostrophes, and an action misspelt by a letter or two.
const SLIPS = [[/\b(what|who|where|how|when|here|there|that|it)s\b(?=\s+(?:the|a|an|my|your|our|this|some|is|wrong|up|current|\w+ing))/gi, "$1's"], [/\b(can|don|won|isn|doesn|didn|haven|hasn|wasn|aren|couldn|wouldn|shouldn)t\b/gi, "$1't"], [/\b(i)m\b/gi, "$1'm"], [/\b(i)ve\b/gi, "$1've"], [/\bhes\b/gi, "he's"], [/\bshes\b/gi, "she's"], [/\bpls|plz\b/gi, 'please']];
const VERBS = 'summarize summarise recommend translate proofread automate automatically classify categorize categorise organize organise calculate analyze analyse explain describe compare brainstorm suggest improve rewrite rephrase schedule research extract convert evaluate generate recipe compose design'.split(' ');
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
  return row[b.length];
}
const mend = w => (w.length < 6 || VERBS.includes(w) ? w : VERBS.find(v => Math.abs(v.length - w.length) < 3 && v[0] === w[0] && distance(v, w) <= (v.length > 8 ? 2 : 1)) || w);
function tidyRequest(g) {
  let t = clean(g).replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  for (const [a, b] of SLIPS) t = t.replace(a, b);
  return t.split(/(\s+)/).map((w, i) => (i < 12 && /^[a-z]+$/i.test(w) ? (mend(w.toLowerCase()) === w.toLowerCase() ? w : mend(w.toLowerCase())) : w)).join('');
}
// "Translate this: …" ends at the colon. What follows is the text to work on and says nothing about the task.
// Only when the part before the colon really asks for something: "TypeError: …" and "Our trip: …" stay whole.
const instruction = g => {
  const m = clean(g).match(/^([^\n:]{4,160}):\s+([\s\S]+)$/), left = m && plainStart(m[1]);
  if (m && (m[2].match(/[a-z]{3,}/gi) || []).length > 4 && (ACTS.some(([, re]) => re.test(left)) || /\b(?:here|this|these|below|following)\b/i.test(left))) return m[1];
  return clean(g).split(/\n\s*\n|\n(?=.{80})/)[0];
};

const NUMBER = /\d/;
const SUM = /\d\s*(?:%|percent|per cent)\s*(?:of|off|on|tip|discount|increase|interest|vat|tax)\b|\d\s*[-+*/x×÷^=]\s*\(?\d|\b\d*[a-z]\s*[-+]\s*\d+\s*=|square root|\b(?:calculate|work out|add up|multiply|divide|subtract|average of|percentage|probability|how many ways|hypotenuse|perimeter|area of|volume of|equation|simplify \d|prime|fraction|ratio of|compound interest on|convert \d|odds of|chances? of|likelihood of|split (?:the|a) (?:bill|cost|rent))/i;
const PUZZLE = /\b(puzzle|riddle|sudoku|logic (?:problem|question)|brain ?teaser|measure exactly|clues (?:below|are|:)|full clues)\b/i;
const FAULT = /\b(bugs?|errors?|crash\w*|exceptions?|not working|doesn'?t work|won'?t (?:work|run|compile|load|start)|fails?|failing|broken|wrong|undefined|null|stuck|timeout|does nothing|nothing happens|gives? me|returns? (?:nothing|empty|the wrong|wrong|nan)|keeps? (?:saying|giving|crashing|returning|going)|always (?:goes|returns|shows|says)|no matter what|cannot read|can'?t find module|freez\w+|hangs?|instead of)\b|#(?:n\/a|ref|value|name|div)/i;
const STRONG_CODE = /\b(code|python|javascript|js|typescript|java|c\+\+|c#|php|ruby|rust|golang|sql|quer(?:y|ies)|regex|html|css|react|vue|angular|django|flask|node ?js|api|macros?|vba|formulas?|vlookup|stack ?trace|traceback|null ?pointer|segfault|compil\w+|syntax error|git|docker|npm|pip|unit tests?|for loop|while loop|localhost|404|500 error|web ?site|web ?page|app|login page|css|script|function returns?|my function|this function|(?:type|reference|syntax|name|value|key|index|attribute|import|runtime)error|if statement|else (?:block|branch)|variable|array|pointer|terminal|console log|spreadsheet formula|xlookup|pivot table|button (?:on|in) (?:my|the) (?:web ?)?(?:site|app|page)|(?:site|app|page|game|bot) i(?:'m| am) (?:building|making|coding|writing)|github|localhost)\b|#(?:n\/a|ref!|value!|name\?|div\/0)/i;
const LANGUAGE = /\b(grammar|spelling|punctuation|typos?|wording|phrasing|tone|english|spanish|french|german|tagalog|filipino|italian|portuguese|chinese|japanese|korean|arabic|hindi|dutch|polish|polite|politer|formal|professional|rude|harsh|blunt|cold|informal|casual|loosen|too (?:formal|long|short|wordy|stiff|direct)|shorter|friendlier|clearer|concise|sound (?:more|less|better|natural)|native)\b/i;
const NOW = /\b(latest|newest|current(?:ly)?|minimum wage|banned|with sources|cite|which countries|last (?:election|world cup|match|game|season|race)|so far|right now|today|this (?:week|month|year)|so far|news|recent(?:ly)?|up.to.date|as of|20(?:2[4-9]|3\d)|statistics (?:on|for|about)|sources?|studies|population|exchange rate|price of|how much (?:does|do|is|are)|cost of|who won|release date|still (?:legal|open|available|running|valid|alive)|this (?:winter|summer|spring|autumn|season)|opening (?:hours|times))\b/i;
const BY_TIME = /\b(?:in|within|over|for|by) (?:the )?(?:next )?(?:\d+|a|an|one|two|three|four|five|six|eight|ten|twelve|few)[ -]?(?:days?|weeks?|months?|years?|hours?)\b|\bby (?:next )?(?:january|february|march|april|may|june|july|august|september|october|november|december|summer|christmas|monday|friday|the end of)\b/i;

// Whole-request signals: the person describes a situation or a wish and never names the action.
const HAS_TEXT = /\b(?:here(?:'s| is| are)|below|attached|pasted|following|this is|these are|i(?:'ve| have) (?:got|written|drafted|made)|i wrote|my draft|this)\b/i;
const SHORT_VERSION = /\b(?:short(?:er)? version|in (?:a few|a couple of|one|two|three|four|five|\d+) (?:short )?(?:lines?|sentences?|words|bullets?|bullet points|points|paragraphs?|minutes)|the gist|(?:boil|sum) (?:it|this|that) (?:all )?(?:down|up)|where (?:we|things) stand|in (?:half|one|a|two) (?:a )?(?:page|side)|main points|key points|key takeaways|too long|tl;?dr|\d+ pages (?:long)?|what did (?:they|it|he|she) (?:decide|say|agree)|don'?t have time to read|bottom line)\b/i;
const AS_DATA = /\b(?:as|in|into|to) (?:an? )?(?:json|csv|table|spreadsheet|excel|xml|columns)\b|\bjust the (?:list|names|dates|numbers|emails?|amounts?)|\bwhich (?:\w+ )?(?:are|is|were) (?:mentioned|named|listed)|\b(?:all|every) (?:the )?(?:names|dates|emails?|e-?mail addresses|phone numbers|amounts|prices|addresses)\b.{0,30}\b(?:in|from)\b/i;
const BY_ITSELF = /\b(?:by itself|by themselves|on its own|automatic\w*|without me|hands.?off|ping me|notify me|alert me|remind me (?:every|each|when)|(?<!\b(?:they|he|she|it|people|friends|only|never|always|rarely) )(?:tell|email|text|message|let) me (?:know )?(?:when|as soon as|every|each)|lets? me know (?:when|if)|keep an eye on|watch (?:the|this|for|these)|(?:each|every) (?:day|morning|evening|night|week|month|hour|time|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b.{0,80}\b(?:cop(?:y|ies)|sends?|posts?|checks?|updates?|downloads?|uploads?|emails?|moves?|saves?|collects?|reports?|backs? up)|(?:cop(?:y|ies)|sends?|posts?|checks?|updates?|downloads?|uploads?|emails?|moves?|saves?|collects?|backs? up)\b.{0,80}\b(?:each|every) (?:day|morning|evening|night|week|month|hour|time|monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;
const AN_AI = /\b(?:chat ?gpt|gpt(?:-?\d\S*)?|claude|gemini|copilot|midjourney|dall-?e|stable diffusion|llama|(?:the|an|my) (?:ai|llm|chatbot|bot))\b/i;
const NO_IDEAS = /\b(?:stuck for|stuck on (?:what|a name|ideas)|run(?:ning)? out of ideas|out of ideas|any (?:ideas|suggestions|inspiration)|need (?:some )?(?:ideas|inspiration)|inspiration|no idea what to (?:get|buy|make|do|call|cook|wear)|what (?:can|could|shall) (?:i|we) (?:call|name)|what to (?:call|name))\b/i;
const HOW_TO_SAY = /\b(?:how (?:do|can|should|would|could) (?:i|we) (?:best |politely |nicely )?(?:word|phrase|say|put (?:it|this)|tell|reply|respond|answer|write|let (?:him|her|them|my))|what (?:do|should|can|could) (?:i|we) (?:say|write|reply|put)|how to (?:word|phrase|say|reply|tell))\b/i;

const SORT_ALL = /\b(?:mark|label|tag|flag|put|sort|split|divide|group|separate|rate|colou?r.?code)\b (?:\S+ ){0,4}?(?:each|every|them|these|those|all|both)\b.{0,60}\b(?:as|in|into|by|under)\b|\bwhich of (?:these|them|those|my|the)\b.{0,60}\b(?:and which|or (?:not|just)?)\b|\binto (?:two|three|four|five|\d+) (?:groups|piles|categories|lists)\b/i;
const TAKE_OUT = /\bfrom (?:these|this|those|the|my|all)\b.{0,60}\b(?:give me|list|get|take|pull|write down|note|i need)\b|\bone (?:row|line) (?:each|per)\b|\b(?:give|get|list|pull) (?:me )?(?:just |only )?(?:the |all )?[\w ]+, [\w ]+(?:,)? and [\w ]+ (?:from|of|for) (?:each|every|these|this|the)\b/i;
const LOOK_AT_DATA = /\b(?:data|figures|numbers|results|stats|spreadsheet|export|chart|graph|readings) (?:is |are |here |all )?(?:attached|below|pasted|included)|\b(?:anything|something|what(?:'s| is)) (?:[\w']+ ){0,3}(?:in|with|about) (?:this|my|the|these|our) (?:[\w']+ ){0,3}(?:contract|lease|agreement|report|statement|data|bill|quote|offer|policy|results?|figures)\b/i;
const THINGS_TO_DO = /\b(?:things|stuff|places|games|films|books|activities|something|dishes|recipes) to (?:do|make|buy|cook|try|say|watch|read|play|visit|see|eat|get|give)\b/i;
const HOW_MUCH = /\b(?:how (?:much|many|long|old|far|fast|big)|when (?:do|does|will|would)|what (?:do|will|would|does|should) (?:i|we|it|each|he|she) (?:\w+ )?(?:pay|owe|get|earn|need|save|cost|weigh|make)|what(?:'s| is) (?:the total|left)|each month|per (?:month|week|person|year|day)|monthly|in (?:all|total)|altogether|left over|redo the amounts|scale (?:it |this )?(?:up|down)|catch up|break even|convert|total)\b/i;
const FOR_PEOPLE = /\bfor (?:about |around )?(?:\d+|ten|twelve|fifteen|twenty|thirty|forty|fifty) (?:people|guests|kids|children|friends|staff|colleagues|of us|adults|teenagers|students)\b/i;
const SYNTAX = /[{};]\s*$|\w+\([^)]*\)\s*[;:{]|=>|==|!=|\bwhile \w+ ?[<>=]|\bfor \w+ in\b|\bprint\(|<\/?\w+>|\bsegmentation fault|\bcore dumped|\btraceback/im;

function readWhole(g) {
  const act = plainStart(g), made = /^(?:write|draft|compose|create|make|build|design|develop|generate|code|program)\b/i.test(act), all = thing(g);
  if (AN_AI.test(g) && /\b(?:ask(?:ing)?|prompts?|instruct\w*|answers?|repl(?:y|ies)|responses?|outputs?|results?)\b/i.test(g) && !made && /\b(?:how|better|keeps?|boring|wrong|ignores?|too|never|always|improve|generic|stop)\b/i.test(g)) return 'prompt';
  if (AN_AI.test(g) && /\b(?:type|put|say|write|tell|question|word)\b/i.test(g) && /\b(?:into|to give|to ask|to get|for)\b/i.test(g) && !made && /\b(?:what|how|is this|good|vague)\b/i.test(g)) return 'prompt';
  if (BY_ITSELF.test(g) && !/\b(?:plan|routine|workout|exercise|habit|diet|meal)\b/i.test(g)) return 'agent';
  if (made) return '';
  const numbers = (g.match(/\d[\d.,:]*/g) || []).length;
  if (HOW_TO_SAY.test(g)) return /\b(?:in|into) (?:english|spanish|french|german|tagalog|filipino|italian|portuguese|chinese|japanese|korean|arabic|hindi|dutch|polish)\b/i.test(g) ? 'edit' : 'write';
  if (SYNTAX.test(g) || (FAULT.test(g) && /\b(?:loop|array|list|compile|function|variable|pointer|query|script|code)\b/i.test(g) && STRONG_CODE.test(g))) return 'debug';
  if (SORT_ALL.test(g) && !/\bchores\b|\bsplit (?:the |a )?(?:bill|rent|costs?)\b/i.test(g)) return 'classify';
  if (TAKE_OUT.test(g)) return 'extract';
  if (numbers > 1 && HOW_MUCH.test(g) && !HAS_TEXT.test(g) && !/\b(?:plan|schedule|itinerary|trip|recommend|which)\b/i.test(g) && !NOW.test(g)) return 'math';
  if (LOOK_AT_DATA.test(g)) return 'analyze';
  if (AS_DATA.test(g) && !/^(?:how|what|why)\b/i.test(act)) return 'extract';
  if (SHORT_VERSION.test(g) && (HAS_TEXT.test(g) || ['text', 'data', 'plan', 'event', ''].includes(all)) && !/^(?:explain|teach|describe|what is|how does)\b/i.test(act) && !LANGUAGE.test(g)) return 'summarize';
  if (/\bhelp me (?:choose|decide|pick)\b|\bcan'?t (?:choose|decide)\b|\btorn between\b/i.test(g)) return 'decide';
  if (/\b(?:is it true|if it'?s true|true that|fact.?check)\b/i.test(g)) return 'research';
  if (/\bwhat (?:does|do) .{2,40}\b(?:actually |really )?mean\b|\b(?:doesn'?t|don'?t|didn'?t) (?:get|understand)\b.{0,60}\b(?:show|explain|teach|help)|\bhow (?:can|do|should) i (?:show|teach|explain)\b/i.test(g) && !/\bmy (?:results?|test|scan|letter|contract)\b/i.test(g)) return 'teach';
  if (NO_IDEAS.test(g) || (THINGS_TO_DO.test(g) && !/\b(?:how|recommend|best|which)\b/i.test(g))) return 'ideas';
  if (FOR_PEOPLE.test(g) && !/\b(?:recipe|which|best|recommend|suggest|buy me|find me)\b/i.test(g)) return 'plan';
  if (/\bstep.by.step\b/i.test(g) && !/\b(?:how|explain|teach|show|solve|why|what)\b/i.test(g)) return 'plan';
  return '';
}

// One clause at a time. Returns '' when the clause does not say what to do.
function readClause(raw, whole) {
  const s = plainStart(raw), q = /\?\s*$/.test(raw);
  if (!s) return '';
  let act = '', rest = s;
  for (const [a, re] of ACTS) { const m = s.match(re); if (m) { act = a; rest = s.slice(m[0].length); break; } }
  const np = nounPhrase(rest.replace(/^(?:me|us|out|up)\s+/i, '')), own = thing(np), all = thing(rest) || thing(whole);
  const isCode = () => STRONG_CODE.test(rest) || (STRONG_CODE.test(whole) && !['text'].includes(own));

  if (/\bprompts?\b/i.test(np) && own === 'prompt') return 'prompt';
  if (/^(?:this is|it'?s|that'?s) too\b/i.test(s) && LANGUAGE.test(s)) return 'edit';
  if (/^(?:is|are|does|do) (?:my|this|the|it)\b/i.test(s) && (LANGUAGE.test(s) || thing(nounPhrase(s.replace(/^\w+ /, ''))) === 'text') && !/\btoo late\b/i.test(s)) return 'edit';
  if (/^(?:here(?:'s| is| are)|this is|these are|i(?:'ve| have) (?:written|drafted)|i wrote|attached|below)\b/i.test(s)) { const t = thing(nounPhrase(s.replace(/^(?:here(?:'s| is| are)|this is|these are|i(?:'ve| have) (?:written|drafted)|i wrote|attached(?: is| are)?|below(?: is| are)?)\s*/i, ''))); return { text: 'edit', data: 'analyze', code: 'debug', prompt: 'prompt' }[t] || (/\b(?:takings|sales|figures|numbers|months?|costs?|scores?|readings)\b/i.test(s) ? 'analyze' : ''); }
  if (PUZZLE.test(whole) || (/\bwho (?:pays|owes|owns|gets|is (?:the )?(?:oldest|youngest|tallest))\b/i.test(s) && (whole.match(/\d+/g) || []).length > 1) || (SUM.test(s) && NUMBER.test(s) && !['make', 'teach'].includes(act)) || (act === 'fix' && /^solve/i.test(s) && (NUMBER.test(rest) || /equation|integral|problem set/i.test(rest)))) return 'math';
  if (SUM.test(s) && NUMBER.test(s) && !own) return 'math';

  switch (act) {
    case 'edit': return own === 'code' ? 'code' : 'edit';
    case 'sum': return 'summarize';
    case 'sort': return /^sort (?:my )?(?:life|this mess)/i.test(s) ? 'general' : 'classify';
    case 'pull': return 'extract';
    case 'convert':
      if (/\b(?:in)?to (?:an? |the )?(?:table|csv|json|spreadsheet|excel|xml|yaml|list|columns)\b|\bin (?:a|an) (?:table|spreadsheet)\b/i.test(rest)) return 'extract';
      if (/\b(?:in)?to (?:an? |some )?(?:quiz|flash ?cards?|lesson|worksheet)/i.test(rest)) return 'teach';
      if (/\b(?:in)?to (?:an? )?(?:summary|bullet points|key points)/i.test(rest)) return 'summarize';
      if (/\b(?:in)?to (?:an? )?(?:schedule|plan|timetable)/i.test(rest)) return 'plan';
      if (LANGUAGE.test(rest) || own === 'text' || /\b(?:in)?to (?:an? )?(?:email|letter|post|poem|story|speech|blog)/i.test(rest)) return own === 'code' || /\b(?:in)?to (?:python|javascript|java|typescript|c\+\+|sql)\b/i.test(rest) ? 'code' : 'edit';
      return own === 'code' ? 'code' : own === 'names' ? 'ideas' : own === 'plan' ? 'plan' : 'general';
    case 'judge': return own === 'code' ? 'debug' : own === 'names' ? 'decide' : /^(?:predict|forecast)/i.test(s) && !all ? 'general' : 'analyze';
    case 'check':
      if (own === 'code' || own === 'build') return 'debug';
      if (own === 'data') return 'analyze';
      if (own === 'text' || LANGUAGE.test(rest)) return /^(?:review|go (?:over|through))/i.test(s) && /\breports?\b/i.test(np) ? 'analyze' : 'edit';
      if (isCode()) return 'debug';
      return all === 'text' ? 'edit' : all === 'data' ? 'analyze' : all === 'plan' ? 'plan' : 'general';
    case 'fix':
      if (own === 'code' || own === 'build') return 'debug';
      if (own === 'text' || LANGUAGE.test(rest)) return 'edit';
      if (own === 'plan') return 'plan';
      if (isCode()) return 'debug';
      return all === 'text' && /^(?:find|fix (?:the |any |my )?(?:errors?|mistakes?|typos?)|improve)/i.test(s) ? 'edit' : 'general';
    case 'compare': return 'decide';
    case 'automate': return 'agent';
    case 'seek': return 'research';
    case 'idea': return /^suggest/i.test(s) && (own === 'plan' || own === 'event') ? 'plan' : /^suggest (?:a|the best|which)\b/i.test(s) && own !== 'names' ? 'decide' : 'ideas';
    case 'plan': return own === 'text' ? 'write' : /^(?:organi[sz]e|arrange)\b/i.test(s) && /\b(?:by|into)\b/i.test(rest) && own !== 'event' && own !== 'plan' ? 'classify' : 'plan';
    case 'teach': return own === 'prompt' ? 'teach' : 'teach';
    case 'make': {
      if (/^(?:prepare|do) for\b/i.test(s)) return 'plan';
      if (/^(?:show(?: me)?|tell me|give me) how\b/i.test(s)) return isCode() ? 'code' : 'teach';
      if (own === 'names') return 'ideas';
      if (own === 'learn') return 'teach';
      if (own === 'text') return 'write';
      if (own === 'code' || own === 'build') return 'code';
      if (own === 'plan') return 'plan';
      if (own === 'event') return /^(?:write|draft|compose)/i.test(s) ? 'write' : 'plan';
      if (own === 'data') return /^(?:write|draft|compose)/i.test(s) ? 'write' : /\bfrom\b/i.test(rest) ? 'extract' : 'write';
      if (/\bai agent|\bagent\b/i.test(np)) return 'agent';
      if (/\btable|\bchart|\blist of (?:all|every)/i.test(np) && /\bfrom\b/i.test(rest)) return 'extract';
      if (/^(?:write|draft|compose|craft|pen|continue)/i.test(s)) return STRONG_CODE.test(np) ? 'code' : 'write';
      if (/^(?:code|program|script|build|develop)/i.test(s) && STRONG_CODE.test(rest)) return 'code';
      if (/^(?:have|need|want|get|do|start|finish)/i.test(s)) break;
      if (/\b(?:advice|tips|help|recommendations?)\b/i.test(np)) return 'general';
      return all === 'code' ? 'code' : 'general';
    }
  }

  // ---------- no clear action: a question, a problem, or just the thing wanted
  if (/^(?:which|should (?:i|we|he|she|they)|is it (?:better|worth|smarter|cheaper)|would it be better|what(?:'s| is| are) (?:the|a|an) (?:best|better|good|cheapest|cheap|right|decent)|what should (?:i|we)|who should|where should|when should|(?:the )?best (?!man|friend|wishes|regards)\w+(?: \w+)? (?:for|to|under|in|near|with|on)\b|top \d|better:|what (?:phone|laptop|car|gift|colou?r|size|brand|dog|book|film|movie) (?:should|would))/i.test(s) || /\b(?:vs\.?|versus)\s/i.test(s)) return own === 'names' && !q ? 'ideas' : NOW.test(s) && !/\b(?:i|my|me|we|our|us|for)\b/i.test(s) ? 'research' : /^(?:what|which)\b.*\b(?:20\d\d|record|largest|tallest|first)\b/i.test(s) && !/\b(?:i|my|me|we|our|for)\b/i.test(s) ? 'research' : 'decide';
  if (/^(?:an? |the )?[\w'-]+(?: [\w'-]+){0,2} or (?:an? |the )?[\w'-]+/i.test(s) && !/^(?:is|are|do|does|can|will|i|we|he|she|they|it|my|am|whether|now)\b/i.test(s) && !/\bor (?:not|something|so|anything|whatever)\b/i.test(s)) return 'decide';
  if (/^how (?:many|much)\b/i.test(s)) return (s.match(/\d+/g) || []).length >= (NOW.test(s) ? 2 : 1) ? 'math' : /\b(?:my|i|we)\b/i.test(s) ? 'general' : 'research';
  if (FAULT.test(s) && STRONG_CODE.test(s)) return 'debug';
  if (/^(?:how (?:do|can|could|should|would) (?:i|we|you)|how to)\b/i.test(s)) return BY_TIME.test(s) ? 'plan' : isCode() ? 'code' : 'general';
  if (/^(?:how (?:does|do|did|is|are|was|were)|what (?:is|are|was|were|does|do|did|causes?|makes?|happens?)|what'?s|why (?:do|does|did|is|are|was|were|can'?t)|who (?:is|was|were|invented|wrote|discovered)|when (?:did|was|is)|where (?:is|was|did|do))\b/i.test(s)) {
    if (NOW.test(s)) return 'research';
    if (/\b(?:my|i|i'm|me|our|we|this|these|it)\b/i.test(s)) return own === 'data' || all === 'data' ? 'analyze' : 'general';
    return 'teach';
  }
  if (/^(?:which|who|when|where|what)\b/i.test(s) && NOW.test(s)) return 'research';
  if (/^(?:who|when|where|has|have|did|was|were|is there|are there)\b/i.test(s) && q && !/\b(?:my|i|me)\b/i.test(s)) return 'research';
  if (/^(?:is|are|does|do|will)\b/i.test(s) && NOW.test(s) && !/\b(?:my|i|me)\b/i.test(s)) return 'research';
  if (/^(?:is|are|does|do|can|will|am|may|could|would)\b/i.test(s) && q) return / or /i.test(s) && !/or not\b/i.test(s) ? 'decide' : 'general';
  if (/\b(?:i want to|i need to|i have to|goal|my goal is|training for|train for|get (?:fit|ready)|lose|save|learn|finish)\b/i.test(raw) && BY_TIME.test(raw)) return 'plan';
  if (/^(?:i|i'm|im|ive|i've|my|we|our|he|she|they|there(?:'s| is| are)?|it|its|it's|someone|nobody)\b/i.test(s)) return '';
  if (q) return 'general';
  if (/^(?:\d+|a|an|one|two|three|four|five|long)[ -]?(?:days?|nights?|weeks?|weekends?|hours?)(?: \w+)? in\b|\bfor (?:the|this|next|a|one) (?:week|month|weekend|fortnight|day)\b/i.test(s) && !HAS_TEXT.test(s)) return 'plan';
  if (/\b(?:is|are|was|were|got|gets|has|have|keeps?|went|does|did|can|will|gives?|won't|isn't|says?|told|wants?)\b/i.test(nounPhrase(s))) return ''; // a statement, not the thing wanted
  const first = thing(nounPhrase(s));
  return { names: 'ideas', learn: 'teach', text: 'write', code: 'code', build: 'code', plan: 'plan', event: 'plan', data: 'analyze', prompt: 'prompt' }[first] || '';
}

// Not sure: nothing in the request said what to do. The page then asks the visitor to pick.
let unsure = false;
function detectType(goal) {
  unsure = false;
  const g = tidyRequest(instruction(goal));
  if (!g) return 'general';
  const whole = readWhole(g);
  if (whole) return whole;
  // The request is often the second sentence: "My essay is due tomorrow. Can you check it?"
  const clauses = g.split(/(?<=[.!?])\s+|\n+/).flatMap(x => [x, ...x.split(/,\s*(?=(?:can|could|please|pls|so|then|help|i need|i want|what|how|which|should)\b)|\s(?:and|but|so|then|&) (?=(?:can|could|please|i need|i want|need|what|how|which|should|help|write|prepare|draft|make|create|check|fix|explain|summari[sz]e|translate|list|rank|compare|tell|give|send|suggest)\b)|\s-\s/i).slice(1)]).map(x => x.trim()).filter(Boolean).slice(0, 8);
  const found = clauses.map(x => readClause(x, g)).filter(Boolean);
  // "I feel low. How do people make friends?" is a person asking for help, not a lesson.
  if (clauses.length > 1 && clauses.some(x => /^(?:i|i'm|my|we|moved|lost|just)\b/i.test(x)) && found.every(k => ['teach', 'general', 'research'].includes(k)) && !/\b(?:explain|teach|understand|learn|homework|exam|test|quiz|class|school)\b/i.test(g)) return 'general';
  if (!found.some(x => x !== 'general') && BY_TIME.test(g) && /\b(?:run|marathon|5k|10k|lose|save|learn|finish|fluent|fit|ready|pass|pay off|times a week|hours a (?:day|week))\b/i.test(g)) return 'plan';
  const kind = found.find(x => x !== 'general') || found[0] || 'general';
  unsure = kind === 'general' && !danger(goal) && !/\?|^(?:how|what|why|can|is|are|do|does|should|will)\b/i.test(g);
  // Someone in danger needs an answer, not a comparison table or a plan.
  return ['decide', 'plan', 'teach', 'research', 'analyze', 'math', 'ideas', 'debug'].includes(kind) && danger(goal) ? 'general' : kind;
}

// ---------- text pasted into the search bar
// "Summarise this email: Hi team, …" is a request and a text to work on. What stands right before the break names what follows it:
// after "this email:" comes the email, after "three parts:" come the parts. When it is not clear, everything stays the request.
const TEXTS = "(?:e-?mails?|letters?|messages?|texts?|sms|dms?|repl(?:y|ies)|responses?|answers?|posts?|postings?|listings?|articles?|blogs?|stor(?:y|ies)|essays?|papers?|thesis|notes?|notices?|warnings?|minutes|memos?|reports?|reviews?|paragraphs?|sentences?|phrases?|lines?|passages?|excerpts?|extracts?|sections?|clauses?|chapters?|captions?|comments?|tweets?|threads?|bios?|obituar(?:y|ies)|eulog(?:y|ies)|speech(?:es)?|toasts?|vows|pitch(?:es)?|scripts?|screenplays?|poems?|haikus?|limericks?|verses?|lyrics|songs?|jokes?|transcripts?|conversations?|chats?|dialogues?|quotes?|quotations?|documents?|docs?|files?|pages?|contracts?|agreements?|leases?|polic(?:y|ies)|terms|statements?|resum[eé]s?|résumés?|cvs?|descriptions?|copy|ads?|adverts?|announcements?|press releases?|newsletters?|abstracts?|summar(?:y|ies)|translations?|drafts?|versions?|introductions?|conclusions?|complaints?|feedback|testimonials?|proposals?|invitations?|invites?|recipes?|menus?|plans?|agendas?|schedules?|itinerar(?:y|ies)|instructions|guidelines|lists?|items|entries|rows|records|tables?|words|data|figures|numbers|results|invoices?|receipts?|logs?|prompts?|headlines?|slogans?|taglines?|writing|wording|content|code|snippets?|functions?|quer(?:y|ies)|formulas?|css|html|sql|json|csv)";
const CODE = /^(?:code|snippets?|functions?|quer(?:y|ies)|formulas?|css|html|sql)$/i;
const POINTED = new RegExp(`\\b(?:this|these|those|the following|following|the (?:below|attached|pasted))\\s+(?:(?!(?:about|for|to|of|in|on|with|from|and|or|is|was|are|into|as|by|my|our|the|an?|weeks?|months?|years?|weekends?|seasons?)(?:'s)?\\b)[\\w'-]+\\s+){0,3}?(${TEXTS})\\b|\\b(${TEXTS}) (?:below|here)\\b|^(?:here(?:'s| is| are)|below (?:is|are)|this is|these are)\\s+(?:[\\w'-]+\\s+){0,4}?(${TEXTS})\\b|\\b(?:reply|respond|response|answer)\\s+to\\s+(?:[\\w'-]+\\s+){1,4}?(${TEXTS})$|\\bthis (?:mean|say|sound|read)\\b|\\bthis (?:an? )?(?:scam|spam|phishing|fake)\\b`, 'i');
// "Write this email: tell my boss that I am ill" asks for the email, and what follows says what goes into it.
const ORDERED = new RegExp(`^(?:(?:write|draft|compose|create|generate|design|send|prepare|craft|produce|type|post|code|build|develop|program)\\s+(?:me |us )?(?:this|these|the following|the)\\s+(?:[\\w'-]+\\s+){0,3}?${TEXTS}\\b|make\\s+(?:me |us )?(?:this|these|the following)\\s+${TEXTS}$|(?:follow|obey)\\b)`, 'i');
// Words for the parts, limits and form of an answer. What follows them belongs to the request.
const PARTS = /\b(?:parts?|steps?|stages|sections?|fields?|columns?|labels?|tags|categor(?:y|ies)|groups?|piles?|buckets?|languages?|orders?|formats?|styles?|tones?|structures?|points?|topics?|themes?|rules?|criteria|limits?|requirements?|conditions?|options?|questions?|details?|headings?|titles?|names?|goals?|features?|changes?|ingredients?|things?|aspects?|ways?|areas?|focus|keywords?|folders?|into (?:[\w'-]+ ){0,3}[\w'-]+s)$/i;
const QUALITY = /\b(?:tone|style|format|structure|layout|order|length)\b/i; // "the tone of my speech: warm, funny"
// "Make it shorter", "in formal English", "grammar and flow", "tell her I am busy": how to do the job, not a text.
const FORM = /\b(?:words?|characters|sentences?|paragraphs?|bullets?|bullet points?|points?|lines|pages?|minutes|seconds|half|headings?|jargon|emojis?|slang|table|short|simple|brief|plain|professional|(?:short|long|warm|soft|clear|friendl|polit|simpl|nic|kind|bett|strong|light|tight|smooth|bold|catch|funn|punch|snapp|calm|crisp|cool|sharp|direct)i?er|more|less|summary|version)\b/i;
const HOW = /^(?:please |just |but |and |also )?(?:(?:focus|concentrate) on\b|look (?:for|at) (?:the )?(?:grammar|spelling|typos|errors|mistakes|tone)|(?:the |its? )?(?:grammar|spelling|punctuation|typos?|wording|tone|style|flow|structure|clarity|arguments?|introduction|conclusion|length|layout)\b|(?:the )?(?:key|main) \w+ (?:only|please)\b|say\b|(?:tell|thank|ask|remind|let) (?:him|her|them|my|the)\b|ask for\b|(?:politely )?(?:accept|decline|refuse|apologi[sz]e)\b|(?:it(?:'s| is) )?(?:due\b|about\b|for (?:my|an?|school|work)\b)|i (?:don'?t |do not )?want to (?:sound|seem|look|come across))/i;
const HOW_START = /^(?:please |just |but |and |also )?(?:make (?:it|this|them)|keep (?:it|this|them|the)|cut (?:it|this|them)|use|in|into|to|with|without|under|within|around|about|at most|at least|max(?:imum)?|no|not|no more than|only|don'?t use|do not use|avoid|include|add|remove|leave out|i (?:want|need|'d like) (?:it|this|them)|it(?:'s| is| needs| should| has to| must)|should|must|needs? to|\d+)\b/i;
function howTo(rest) {
  if (words(rest) > 40 || /^(?:hi|hello|hey|dear|good (?:morning|afternoon|evening)|to whom|subject:|from:)/i.test(rest)) return false;
  const items = rest.split(/\n+|[,;]\s*|[.!]\s+|\s+(?:and|but)\s+/).map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').replace(/[.!]+$/, '').trim()).filter(Boolean);
  const how = items.map(x => HOW.test(x) || ((HOW_START.test(x) || (words(x) < 4 && !/\b(?:is|was|are|were|am|i|we|you)\b/i.test(x))) && (FORM.test(x) || LANGUAGE.test(x))));
  return how[0] || how.filter(Boolean).length * 2 > items.length;
}
const shortList = rest => { const items = rest.split(/\n+|[,;]\s*|\s+(?:and|or)\s+/).filter(Boolean); return items.length > 1 && !/[.!?]\s+\S/.test(rest) && items.every(x => words(x) < 5); };
// After a dash people often add a remark: "Improve this essay - it is for my history class".
const REMARK = /^(?:it|it's|its|i|i'm|we|he|she|they|for|because|as|so|but|needs?|needed|must|should|by|please|my|the (?:reader|audience|client|deadline|tone)|due|not|no|applying|aimed|written|meant|intended|wanted|\d+|around|about)\b/i;
const isTitle = s => words(s) < 9 && !/[.!?,]\s|[.!?]$/.test(s) && s.split(/\s+/).every(w => /^(?:[A-Z\d]|and$|of$|the$|a$|in$|to$|by$|for$|on$|at$)/.test(w));

// Returns { ask, paste, word, gap }, or null when the whole line is the request. When a text is there but the request may stand
// after it ("Here is my essay: … Can you check it?"), it returns { mixed: true } and nothing is taken apart.
function splitPaste(typed) {
  const g = clean(typed).replace(/\r/g, ''), before = unsure; let late = null;
  for (const m of g.slice(0, 260).matchAll(/:(?=[\s"“'‘A-Za-z])\s*|\s*\n\s*|\s+(?:--?|–|—)\s+|\s+(?=["“])/g)) {
    const ask = g.slice(0, m.index).trim(), rest = g.slice(m.index + m[0].length).trim(), said = plainStart(ask.split(/(?<=[.!?])\s+/).pop().replace(/[’‘]/g, "'"));
    const mark = /^:/.test(m[0]) ? 'colon' : /\n/.test(m[0]) ? 'line' : /[-–—]/.test(m[0]) ? 'dash' : 'quote', coded = /[(){}=;<>[\]\\]|\n/.test(rest);
    // "Translate this sentence: “I love you” into French": what follows the closing quotation mark belongs to the request.
    const q = rest.match(/^["“]([^"“”]+)["”]\s*((?:into|in|to|for|as|under|with)\b[^\n]{1,60}?|[\w']+(?: [\w']+)?)?[.?!]?$/i), paste = q ? q[1].trim() : rest;
    if (!ask || !rest || ORDERED.test(said) || howTo(rest) || isTitle(paste) || /^https?:\S+(?:\s+\S+){0,7}$/.test(rest) || (words(paste) < 3 && !coded) || (mark === 'dash' && (REMARK.test(rest) || words(rest) < 4))) continue;
    const cut = word => { word = (word || 'text').toLowerCase(); return { ask: ask + (q && q[2] ? ' ' + q[2].trim() : ''), paste, word, gap: `{{paste the ${word} here}}` }; };
    const hit = said.match(POINTED), noun = hit && (hit[1] || hit[2] || hit[3] || hit[4]), names = [...said.matchAll(new RegExp(`\\b${TEXTS}\\b`, 'gi'))].map(x => x[0]);
    const these = /\b(?:these|those|(?:the )?following)(?: [\w'-]+){0,3}$/i.test(said), list = shortList(paste), asks = ACTS.some(([, re]) => re.test(said));
    const kind = detectType(ask), needs = TYPES[kind].needs; unsure = before;

    if (hit) {
      if ((CODE.test(noun) && !coded) || (these && list && !needs)) continue; // "Fix this code: it crashes" describes the fault
      if (!asks && !/^(?:reply|respond|answer|is|are|am|does|do|did|can|could|should|would|what|how|why|who|which|where|when|rate|help|please|need)\b|\?$/i.test(said)) {
        const all = rest.split(/(?<=[.!?])\s+|\n+/), last = all.pop(), wish = plainStart(last);
        if (all.length && (/\?$/.test(last) || (ACTS.some(([, re]) => re.test(wish)) && /\b(?:it|this|that|them|these|for me)\b|^\w+[.!]?$/i.test(wish)))) return { mixed: true };
      }
      return cut(noun);
    }
    if ((mark === 'dash' && !/\bthis\b/i.test(said)) || (mark === 'quote' && kind !== 'edit') || !needs || (kind === 'debug' && !coded)) continue;
    if (!asks && !names.length && !these && !/\b(?:this|it)\b/i.test(said)) continue;
    if (['summarize', 'extract', 'analyze'].includes(kind) && (words(paste) < (kind === 'summarize' ? 10 : 6) || (kind !== 'summarize' && !names.length && !these))) continue;
    if (PARTS.test(said)) { if (!list && words(paste) > 11) late ||= cut(needs); continue; }
    if (list && (/\bor\b/i.test(paste) || QUALITY.test(said) || !(['classify', 'edit'].includes(kind) || (these && kind !== 'extract')))) continue;
    return cut(names.at(-1) || needs);
  }
  return late;
}

// ---------- is someone in danger?
// Signs in everyday words. A person who is frightened does not type medical terms.
const DANGER = [
  /\b(can'?t|cannot|cant|can not|struggling to|trouble|hard to|hardly|difficulty|stopped|not|isn'?t|barely|won'?t|fast|short(?:ness)? of) (?:\w+ )?breath\w*|\bchok(?:ing|ed)\b|\b(?:turn(?:ing|ed)|gone|going|went|lips? (?:are|is|look)?) ?blue\b|\bgasping\b|\bstuck in (?:his|her|my|their|the) (?:throat|windpipe)|\b(?:can'?t|cannot|not) (?:make a sound|make any sound|cry|swallow)\b|\bwheez/i,
  /\bchest (?:[\w']+ ){0,3}(?:pains?|hurts?|hurting|tight\w*|pressure|heavy|ache|squeez\w+)|\b(?:pains?|pressure|tight\w*|squeez\w+|ache) (?:[\w']+ ){0,3}chest|\bheart attack|\bheart (?:is )?(?:racing|pounding|stopp\w+)|\b(?:having|had|has) (?:a |another )?stroke\b|\bsigns of (?:a )?stroke/i,
  /\bface (?:[\w']+ ){0,3}(?:droop\w*|dropp\w+|fall\w+|numb|lopsided|sagging|crooked)|\bcan'?t (?:\w+ )?(?:lift|raise|hold|move|feel|stand|walk|speak|swallow)\b.{0,30}\b(?:arms?|legs?|hands?|side|up|glass|cup|properly|head|words?)|\bdroop\w* (?:face|mouth)|\b(?:arm|leg|side)s? (?:[\w']+ ){0,3}(?:numb|weak|paraly[sz]ed)|\bnumb (?:\w+ )?(?:arm|leg|face|side)|\bslurr\w+|\bcan'?t (?:speak|talk|see|feel (?:my|his|her)|move (?:my|his|her))|\b(?:worst|sudden) (?:\w+ )?headache|\btalking (?:nonsense|funny|strange|gibberish|rubbish)|\bnot making (?:any )?sense|\bsuddenly (?:\w+ ){0,3}(?:confused|weak|blind|numb)/i,
  /\bunconscious|\bpass(?:ed|ing) out|\b(?:won'?t|not|isn'?t|can'?t|cannot|cant|doesn'?t) (?:[\w']+ ){0,3}(?:wak(?:e|ing)|respond\w*)|\bunresponsive|\bfainted|\bcollapsed|\bseizures?\b|\bconvuls\w+|\bshaking (?:and|uncontroll\w+|all over)|\b(?:having|had|has|have) (?:a |another )?fits?\b|\bfitting\b|\bfloppy|\blimp\b/i,
  /\bsoak(?:ed|ing) (?:\w+ )?(?:through|in blood)|\bblood (?:[\w']+ ){0,3}stop|\bbleed\w* (?:[\w']+ ){0,5}(?:stop|lot|heav\w+|badly|everywhere|bad)|\b(?:won'?t|can'?t|doesn'?t) stop (?:the )?bleed|\b(?:heavy|heavily|badly) bleed|\bbleeding heavily|\blosing (?:a lot of )?blood|\b(?:vomit\w*|cough\w*|throw\w* up|puk\w+|peeing) (?:up )?blood|\bblood (?:is )?(?:everywhere|pouring|gushing)|\bdeep (?:cut|wound)|\bcut (?:[\w']+ ){0,4}(?:deep|bone|artery)/i,
  /\b(?:swallow\w*|drank|drunk|ate|eaten|inhal\w+|got into|chewed) (?:[\w']+ ){0,6}(?:bleach|batter(?:y|ies)|pills?|tablets?|detergents?|pods?|poison\w*|chemicals?|medicines?|medication|mushrooms?|magnets?|cleaner|cleaning \w+|antifreeze|petrol|berries|rat bait|nail polish|alcohol|weed ?killer|coin)|\boverdos\w+|\btoo many (?:\w+ )?(?:pills|tablets|painkillers|paracetamol|sleeping)|\b(?:took|taken|take) (?:[\w']+ ){0,3}(?:whole|entire|all|\d{2}) (?:[\w']+ ){0,4}(?:pills?|tablets?|bottle|pack|painkillers|paracetamol|packet|box)|\bpoisoned\b|\bempty (?:pill|tablet|medicine) (?:packets?|bottles?|packs?|box\w*)|\b(?:drank|swallowed|ate|drunk|eaten) (?:[\w']+ ){0,6}(?:clean\w*|drain|toilet|garage|under the sink|wash\w*|paint|glue|chemicals?)\b|\b(?:took|taken|had|swallowed|given) (?:[\w']+ ){0,3}too (?:many|much)\b|\bdouble(?:d)? (?:the |his |her |my )?(?:dose|insulin)/i,
  /\b(?:throat|tongue|face|lips?|mouth|eyes?) (?:[\w']+ ){0,3}(?:swell\w*|swollen|clos\w+|puff\w+|huge|enormous|balloon\w*|twice)|\b(?:swollen|swelling) (?:\w+ )?(?:throat|tongue|lips?|face)|\banaphyla\w+|\ballergic (?:reaction|to)\b.{0,60}\b(?:ate|eaten|stung|swell\w*|breath\w*|hives|now|just|epipen)|\b(?:having|bad|severe) (?:an? )?(?:\w+ )?allergic reaction|\bepipen/i,
  /\b(?:baby|newborn|infant|toddler|child|son|daughter|kid|month.?old|week.?old|year.?old|boy|girl|he|she)\b.{0,60}\b(?:fever|temperature|burning up)\b|\b(?:fever|temperature)\b.{0,50}\b(?:baby|newborn|infant|toddler|child|son|daughter|kid|month|40|41|42|39\.\d|10[3-7])\b|\bstiff neck\b.{0,40}\b(?:fever|light|rash)|\bfever\b.{0,40}\b(?:stiff neck|rash)/i,
  /\bpregnan\w+\b.{0,80}\b(?:felt (?:[\w']+ ){0,4}(?:mov\w+|kick\w*)|bleed\w*|blood|pains?|cramps?|not mov\w+|stopped mov\w+|hasn'?t mov\w+|no movement|fell|fallen|dizzy|headache|waters?)\b|\b(?:bleed\w*|cramps?|fell|waters? (?:broke|broken))\b.{0,60}\bpregnan\w+|\bbaby (?:[\w']+ ){0,2}(?:hasn'?t|isn'?t|not|stopped) (?:\w+ )?(?:mov\w+|kick\w+)|\bin labou?r\b/i,
  /\b(?:hit|hits|banged|bumped|smacked|cracked|landed on|fell on|knocked) (?:[\w']+ ){0,3}head\b|\bhead (?:injury|wound)|\bfell (?:[\w']+ ){0,3}(?:down the stairs|off (?:a|the|his|her) (?:roof|ladder|horse|bike|balcony))/i,
  /\belectrocut\w+|\belectric shock|\b(?:bad|badly|severe\w*) burn\w*|\bburn\w* (?:[\w']+ ){0,3}(?:badly|boiling|oil|face)|\bboiling (?:water|oil)\b|\bdrown\w+|\bsnake ?bit\w*|\bbitten by a? ?(?:snake|spider|dog)|\bheat ?stroke|\bhypotherm\w+|\bbone (?:[\w']+ ){0,3}(?:sticking|out|showing)|\bimpaled|\bfound (?:my |him|her|them)(?:[\w']+ ){0,3}(?:on the floor|not moving|lying)/i,
  /\bsmell(?:s|ing)? (?:[\w']+ ){0,3}(?:gas|smoke|burning)\b|\brotten eggs?\b|\b(?:bbq|barbecue|barbeque|charcoal|generator|camping stove)\b.{0,40}\b(?:inside|indoors|in the (?:house|room|garage|tent|flat|kitchen))|\balarms?\b.{0,60}\b(?:headaches?|dizzy|sick|sleepy|boiler|going off)\b|\bgas (?:leak|smell)|\bcarbon monoxide|\bco (?:alarm|detector)|\b(?:house|kitchen|flat|apartment|oven|pan|car|room|building|garage|bin|toaster|stove|neighbou?r'?s?(?: house)?|curtains?) (?:[\w']+ ){0,2}(?:on fire|caught fire|burning|in flames)|\bfire (?:[\w']+ ){0,2}in (?:my|the|our) (?:kitchen|house|flat|oven|building|room)|\bsmoke (?:[\w']+ ){0,3}(?:coming|filling|everywhere|under)|\btrapped in\b/i,
  /\b(?:hit|hitting|hits|beat|beating|beats|punch\w*|chok\w+|strangl\w+|attack\w*|threaten\w*|hurt|hurts|hurting|stabb\w+|shot) (?:me|my (?:mum|mom|mother|sister|brother|kids|child|son|daughter))\b|\b(?:going to|gonna|will|he'?ll|she'?ll|they'?ll|wants? to|said he'?d|said she'?d|threatening to) (?:kill|hurt|shoot|stab) (?:me|us|her|him|them)\b|\b(?:has|have|with|got) a (?:gun|knife|weapon)\b|\bbreak(?:ing)? in(?:to)? (?:(?:my|our|the) (?:house|flat|home|apartment)|right|down ?stairs|now|through)|\btrying to (?:break|get) in\b|\b(?:i'?m|we'?re|i am|we are) hiding\b|\bbanging on (?:my|the|our) (?:door|window)|\bsomeone(?:'s| is)? (?:[\w']+ ){0,2}(?:in|inside|outside|trying to get in(?:to)?|breaking into) (?:my|our|the) (?:house|flat|home|apartment|door|window|garden)|\b(?:being|is|been|someone(?:'s)?) (?:\w+ )?follow(?:ed|ing) me|\bbeing followed|\braped\b|\bassaulted\b|\b(?:not|don'?t feel) safe (?:at home|with|in my)|\bscared (?:he|she|my \w+)(?:'ll| will| is going| might)/i,
];
// None of these alone means much. Two of them about somebody, at the same time, do.
const SIGNS = [/\bconfus\w+|\bnot making sense|\bdisorient\w+/i, /\bdizz\w+|\blight-?headed|\bfaint/i, /\bsweat\w*|\bclammy/i, /\bsleepy|\bdrows\w+|\bvery tired|\bkeeps? falling asleep/i, /\bcough\w*|\bcan'?t swallow/i, /\bvomit\w*|\bthrowing up|\bbeing sick/i, /\bnumb\w*|\btingl\w+|\bpins and needles/i, /\bweak(?:ness)?\b|\bcan'?t (?:stand|walk|hold)/i, /\bheadaches?/i, /\bpale\b|\bgr[ea]y\b|\bblue\b/i, /\bshak(?:es|ing|y)|\btrembl\w+/i, /\bswollen|\bswelling|\brash\b|\bhives/i, /\bfever|\bhigh temperature|\bburning up/i, /\bdiabetic|\binsulin|\bblood sugar/i, /\bblurr\w+|\bcan'?t see/i, /\bpain\b|\bhurts\b/i, /\bblood\b|\bbleed\w*/i];
const twoSigns = t => SIGNS.filter(re => re.test(t)).length > 1;
const SELF = /\b(?:kill|hang|hurt|harm|cut|cutting|killing|hurting|harming|shoot|drown)(?:ing)? (?:myself|himself|herself|themsel\w+|yourself)\b|\bsuicid\w+|\bself.?harm\w*|\b(?:end(?:ing|ed)?) (?:it all|my life|his life|her life|their life|things for good)|\bwants? to end (?:it|things)\b|\bgoodbye\b.{0,60}\b(?:not|isn'?t|won'?t|stopped) (?:answer|reply|pick)\w*|\b(?:don'?t|do not|dont|doesn'?t|no longer|not) want(?:s)? to (?:live|be alive|be here|exist|wake up|go on)(?: any ?more)?|\bwants? to die\b|\bbetter off (?:dead|without me)|\b(?:no|any) (?:reason|point) (?:to|in|of) liv\w+|\bcan'?t (?:go on|do this any ?more|take it any ?more)|\bwish i (?:was|were) (?:dead|never born)|\bgoodbye (?:letter|note) to my family|\bnot worth living|\bdisappear forever/i;
// The same words with nobody in danger: a story, a lesson, the past, a figure of speech, a job.
const NOT_NOW = /\b(?:stor(?:y|ies)|novel|poem|essay|lecture|homework|course|training|workshop|poster|presentation|history|historical|documentary|characters?|scene|movie|film|book|chapter|article|campaign|leaflet|quiz|lesson|screenplay|script|lyrics|song|thesis|research paper|museum|exam|assignment|debate|podcast|flyer|menu|sign|blog|news report|game|fundrais\w+|charity|awareness|prevention|policy|risk assessment|first aid (?:course|kit|training)|drill|safety (?:plan|talk|training)|insurance|claim form|class|students?|pupils|year \d|grade \d|worksheet|volunteer\w*|job|interview|cv|resume|cover letter|costume|halloween)\b/i;
const PAST = /\b(?:last (?:year|month|summer|winter|spring|autumn|week)|(?:years?|months?|weeks?|decades?) ago|in (?:1[5-9]|20)\d\d|when i was (?:a |\d|young|little)|as a (?:child|kid|teenager)|survived|recovered|recovering|used to|anniversary|passed away|died|since then|back in|middle ages|ancient|victorian|(?:first|second) world war|centur(?:y|ies))\b/i;
const FIGURE = /\b(?:my |the |our )?(?:boss|teacher|mum|mom|dad|wife|husband|manager|editor|parents?|girlfriend|boyfriend|professor|client|she|he|they)(?:'ll| will| is going to| would) (?:kill|murder) me (?:if|when|unless|for)|\bcan'?t (?:breathe|live) without\b|\bheart attack (?:burger|grill|on a plate|special)|\b(?:is|are|was|were|'s|s|re) (?:absolutely |literally |really )?(?:killing|murdering) (?:me|it|us)|\b(?:gave|give|giving|gives|almost gave|nearly gave) (?:me|him|her|us|my \w+) (?:a |another )?(?:mini )?heart attack|\bstroke of (?:luck|genius)|\bdying (?:to|of (?:laughter|boredom|embarrassment))|\bdead (?:tired|battery|line|end|body in)|\b(?:sales|team|career|business|playlist|sauce|season|we'?re|he'?s|she'?s|they'?re) (?:is |are )?(?:\w+ )?on fire\b|\bbreathtaking|\bout of breath (?:reading|laughing)|\bbleeding (?:money|cash|users|customers|edge)|\bheart (?:is )?(?:set|racing with excitement)|\bdrowning in (?:work|emails?|debt|paperwork|homework|laundry)|\bsuicide (?:squad|mission|burn)|\bchok(?:ed|ing) (?:up|under pressure)|\btrapped in (?:a |the )?(?:job|meeting|loop|contract|relationship)|\bshot (?:me )?(?:a|an) (?:email|message|look)|\bbeat(?:s|ing)? me (?:at|to|in|every)|\bhit me (?:up|with|that)|\bcrash(?:ed|ing)? (?:course|diet)|\bchok(?:ed|ing) (?:\w+ )?(?:laughing|with laughter|on my (?:coffee|tea|words))|\bwhich (?:one|alarm|detector)|\bshould (?:i|we) (?:buy|get)\b.{0,20}\b(?:alarm|detector)/i;

const RIGHT_NOW = /\b(?:right now|now|today|tonight|again|just|still|currently|at the moment|since (?:this|last) (?:morning|night)|this (?:morning|afternoon|evening)|(?:minutes?|hours?) ago)\b/i;
// "My essay", "I'm writing", "help me": words about the job to be done, not about a person in trouble.
const ABOUT_THE_JOB = /\b(?:my|our|his|her|a|the) (?:\w+ ){0,2}(?:essay|homework|story|novel|book|chapter|character|poem|script|screenplay|speech|lesson|class|course|students?|pupils?|thesis|assignment|presentation|poster|project|article|blog|exam|training|workshop|game|job|cv|resume|interview)\b|\bi(?:'m| am) (?:writing|studying|preparing|making|teaching|doing|working on|giving|researching|designing|planning|organi[sz]ing)\b|\b(?:help|give|tell|show|teach|write|make|for) me\b|\bi (?:need|want|have to|would like|teach|study|work)\b/gi;
const SOMEONE = /\b(?:i|i'm|im|i've|ive|my|me|we|our|us|he|she|his|her|he's|she's|they're)\b/i;

// Returns '', 'danger' or 'self'. When it is not clear, it says yes: a needless notice costs one line of reading.
function danger(goal) {
  const t = tidyRequest(goal).replace(FIGURE, ' '), now = RIGHT_NOW.test(t);
  if (SELF.test(t)) {
    const mine = /\bi(?:'m| am|'ve| have)? (?:\w+ ){0,3}(?:want|wanna|going|gonna|feel|feeling|thinking|thought|keep|might|can'?t|don'?t|dont|do not|wish|no longer|am)\b/i.test(t.replace(ABOUT_THE_JOB, ' '));
    return !mine && ((NOT_NOW.test(t) && !now) || (PAST.test(t) && !now)) ? '' : 'self';
  }
  if (!DANGER.some(re => re.test(t)) && !(twoSigns(t) && SOMEONE.test(t))) return '';
  if (PAST.test(t) && !now) return '';
  return NOT_NOW.test(t) && !SOMEONE.test(t.replace(ABOUT_THE_JOB, ' ')) ? '' : 'danger';
}
