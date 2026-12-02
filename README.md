# Odoo Typing Test

A one-minute typing test using real model classes from [odoo/odoo](https://github.com/odoo/odoo) **19.0** (Community only), live on https://jonec-odoo.github.io/odoo-typing-test/.

- Press any key to start; the timer runs for 60 seconds. Clicking outside the typing box pauses it until you click back in.
- Indentation after Enter is filled in for you. A wrong key does not advance; type the right one to continue.
- Results: words per minute (5 characters = 1 word), accuracy, and your most-missed characters.
- A link above the passage opens the class on GitHub at the right line.
- **Daily test:** the passage is chosen from the UTC date, so everyone gets the same one each day. Press **Esc** (or "Next model") for passage #2, #3, … of the same daily sequence, which is also the same for everyone.

## How it works

| File | Role |
|---|---|
| `models.json` | List of eligible files and class names (no code). |
| `js/passage.js` | Picks the day's entry (hash of the UTC date and passage number) and fetches the file live from `raw.githubusercontent.com/odoo/odoo/19.0/`, then extracts the class to type. |
| `js/typing.js` | The game: per-character checking, auto-indent, timer. |
| `js/stats.js` | WPM, accuracy, struggled characters. |
| `js/main.js` | Connects the page to the modules above. |
| `tools/build_index.py` | Regenerates `models.json`. |

`models.json` exists because GitHub's API cannot list every file in a repository as large as odoo/odoo without hitting limits. It only says *which* classes to use. Everything you type is fetched from GitHub at play time.

## Run locally

ES modules need a web server (opening `index.html` as a file will not work):

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Regenerate the model list

Needs a local checkout of odoo/odoo on branch 19.0:

```sh
python3 tools/build_index.py /path/to/odoo
```

It keeps top-level classes in `addons/*/models/` and `odoo/addons/*/models/` that define both `_name` and `_description` and are at least 400 characters long.

## Deploy to GitHub Pages

Push this folder to a repository, then go to **Settings → Pages**, choose **Deploy from a branch**, and pick the branch and `/ (root)`.
