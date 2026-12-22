# Prompt pattern studio

Type what you want an AI to do. Get ready-to-use prompts, one per prompting technique, best fit first.

**Open it:** https://sarahbarlis09.github.io/prompt-pattern-studio/

## What it does

- Works out what kind of task you typed and ranks 25 prompting techniques for it, from zero-shot and few-shot to Chain-of-Thought, Tree-of-Thought, ReAct and meta-prompting.
- Writes a full prompt for each technique, highlights the part that the technique adds, and gives short notes, the usual mistake and the research paper where there is one.
- Runs any prompt on an open model through [Groq](https://console.groq.com/keys) or [OpenRouter](https://openrouter.ai/settings/keys), and keeps every answer on the page so you can compare models.

You can copy prompts without a key. You need your own API key only to run them on the page.

## Your API key

- The page has no server. Your key goes from your browser straight to Groq or OpenRouter, and the page's code is blocked from sending data anywhere else. The only other thing it loads is its font, from Google Fonts.
- Your key is forgotten when you close the tab, unless you tick "Remember my keys on this computer". Then it is stored, unencrypted, in that browser. Do not tick it on a shared computer.
- Never put a key in these files or in an issue.

## Good to know

- The ranking comes from hand-written rules in `data.js`. It is guidance, not a benchmark.
- Models cannot search the web from this page, so check any facts and sources in their answers.

## Run it on your own computer

Download the files, keep them in one folder and open `index.html`. There is nothing to install or build.

| File | What is in it |
| --- | --- |
| `index.html`, `style.css` | The page and its look |
| `data.js` | Task types, techniques, notes and scoring rules |
| `engine.js` | Reads the request, ranks the techniques and writes the prompts |
| `models.js` | API keys, model lists and calls to the providers |
| `app.js` | Everything you click |
