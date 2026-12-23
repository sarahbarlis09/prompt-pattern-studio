# Prompt Pattern Studio

Type what you want an AI to do. Get ready-to-use prompts, one per prompting technique, best fit first.

**Open it:** https://sarahbarlis09.github.io/prompt-pattern-studio/

## What it does

- Works out what kind of task you typed and ranks 26 types of prompt for it, from zero-shot and few-shot to Chain-of-Thought, Tree-of-Thought, ReAct and meta-prompting.
- Zero-shot is just your request, with nothing added or left out. The page only fixes missing apostrophes, "i", the first capital and the end of the sentence. One-shot, two-shot and few-shot are your request plus one, two or three examples, which you write yourself. Every other type adds one technique, with its own steps. When none of the special techniques fits better, the best fit is "Detailed instructions".
- Writes a full prompt for each technique, highlights the part that the technique adds, and gives short notes, the usual mistake and the research paper where there is one.
- Runs any prompt on a model you choose, and keeps every answer on the page so you can compare models.

You can copy prompts without an account.

## Running prompts

- **Start free:** sign in to [OpenRouter](https://openrouter.ai) and the page uses a free model. No API key needed. If one free model is busy, it tries another free one.
- **Use your own API key:** paste it into the one box. The page recognises the company from how the key starts and lists its models. It works with OpenRouter, Groq, OpenAI, Anthropic, Google Gemini, xAI, DeepSeek, Mistral, Cerebras, Hugging Face and Together AI.
- If several companies use keys that look alike, the page asks you which one it is. It never tries a key on different companies to find out.
- Free models are run by other companies, so do not paste anything private.

## Your API key

- The page has no server and never stores your key. It is kept in memory only, and is gone when you close or reload the page.
- Your key goes from your browser straight to the company it belongs to.
- A security rule in `index.html` lets the page connect only to the companies listed above, run only scripts from its own web address, and show only its own images. The one other thing it loads is its fonts, from Google Fonts. Links that you click still open normally.
- The key that Start free creates expires after one day and is requested with a 1 US dollar spending cap. OpenRouter lets you change both before you approve. You can delete the key in your OpenRouter settings.
- With a paid provider, set a spending limit in your account first.
- Never put a key in these files or in an issue.

## Good to know

- The page works out the kind of task from written rules. In a test with requests it had never seen, it was right in 60 of 85. If it guessed wrong or says that it is not sure, pick the kind of task under the search bar.
- The ranking comes from hand-written rules in `data.js`. It is guidance, not a benchmark.
- Models cannot search the web from this page, so check any facts and sources in their answers.
- Text that you paste is put between marks and labelled as material, so that instructions hidden in it are less likely to be followed. That lowers the risk but does not remove it.
- You can paste a text straight after your request, as in "Summarise this email: …". The page then puts it into its own box, where you can check it. In a test with requests it had never seen, it separated 40 of 45 pasted texts, and it kept 34 of 35 ordinary requests whole. If it does not separate your text, use the box in the prompt instead.
- "Tailor to my task" sends the prompt to the model without your pasted text. If the rewritten prompt has lost the marks or the rule about pasted text, the page keeps the original and says why. It does not check whether a step or an example got lost, so read the result through.
- The background moves slowly. It stands still for visitors whose device is set to show less motion.

## Run it on your own computer

Download the files, keep them in one folder and open `index.html`. There is nothing to install or build. Start free works only on the website, so use an API key here.

| File | What is in it |
| --- | --- |
| `index.html`, `style.css` | The page, its look and its security rule |
| `reader.js` | Works out the kind of task and separates pasted text from the request |
| `data.js` | Task types, professions, techniques, notes and scoring rules |
| `engine.js` | Ranks the techniques, writes the prompts and checks prompts that a model has rewritten |
| `models.js` | Sign-in, API keys, model lists and calls to each company |
| `app.js` | Everything you click |
| `icons.js`, `logo.svg` | The small drawings and the logo |
| `tests/` | Checks and the requests they use |

## Changing the site

- Open `tests/index.html` from a web server after each change, and compare the scores. It also clicks through the real page with scripted answers. Every list called `bad` must be empty.
- When a request is misread, fix the pattern behind it. Do not add a rule for that one sentence.
- The rules have been adjusted to the request sets in `tests/`, so a high score there proves only that nothing broke. To measure quality, have someone else write new requests.
- When you change a `.js` or `.css` file, raise the number after `?v=` in `index.html`. Otherwise returning visitors can get a mix of old and new files for a few minutes.
