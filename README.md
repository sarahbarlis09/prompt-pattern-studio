# Prompt pattern studio

Type what you want an AI to do. Get ready-to-use prompts, one per prompting technique, best fit first.

**Open it:** https://sarahbarlis09.github.io/prompt-pattern-studio/

## What it does

- Works out what kind of task you typed and ranks 25 prompting techniques for it, from zero-shot and few-shot to Chain-of-Thought, Tree-of-Thought, ReAct and meta-prompting.
- Writes a full prompt for each technique, highlights the part that the technique adds, and gives short notes, the usual mistake and the research paper where there is one.
- Runs any prompt on a model you choose, and keeps every answer on the page so you can compare models.

You can copy prompts without an account.

## Running prompts

- **Start free:** sign in to [OpenRouter](https://openrouter.ai) and the page uses a free model. No API key needed. If one free model is busy, it tries another free one.
- **Use your own API key:** paste it into the one box. The page recognises the company from how the key starts and lists its models. It works with OpenRouter, Groq, OpenAI, Anthropic, Google Gemini, xAI, DeepSeek, Mistral, Cerebras, Hugging Face and Together AI.
- If several companies use keys that look alike, the page asks you which one it is. It never tries a key on different companies to find out.

## Your API key

- The page has no server. Your key goes from your browser straight to the company it belongs to, and the page's code can send data only to the companies listed above. The only other thing it loads is its font, from Google Fonts.
- Your key is forgotten when you close the tab, unless you tick "Remember me on this computer". Then it is stored, unencrypted, in that browser. Do not tick it on a shared computer.
- The key that Start free creates has a 1 US dollar spending cap and expires after one day, or after 30 days if you ticked the box. You can delete it sooner in your OpenRouter settings.
- With a paid provider, set a spending limit in your account first.
- Never put a key in these files or in an issue.

## Good to know

- The ranking comes from hand-written rules in `data.js`. It is guidance, not a benchmark.
- Models cannot search the web from this page, so check any facts and sources in their answers.

## Run it on your own computer

Download the files, keep them in one folder and open `index.html`. There is nothing to install or build. Start free works only on the website, so use an API key here.

| File | What is in it |
| --- | --- |
| `index.html`, `style.css` | The page and its look |
| `data.js` | Task types, techniques, notes and scoring rules |
| `engine.js` | Reads the request, ranks the techniques and writes the prompts |
| `models.js` | Sign-in, API keys, model lists and calls to each company |
| `app.js` | Everything you click |

## Changing the site

When you change a `.js` or `.css` file, raise the number after `?v=` in `index.html`. Otherwise returning visitors can get a mix of old and new files for a few minutes.
