# Loupe for Ardia

Loupe is a plugin for the [Ardia](https://github.com/ardia-browser/ardia) browser. Circle anything on a page, or
select text, and ask Claude or Codex about it, right where you are reading. It's in the spirit of Lasso in the Aside
browser.

It runs on your own Claude or ChatGPT plan through the Claude Code or Codex CLI you already use. There's no API key
and no server.

## What it does

- **Circle:** press **Option twice**, draw around text, code or an image, then pick a quick command or type a
  question. The assistant gets the text inside the circle and a screenshot of the area. **Copy** copies the text
  inside the circle, or a picture of the area when it has no text.
- **Selected text:** select text, and a small dot appears next to it. Click the dot for **Explain**, **Translate**,
  **Summarize** or your own question. After a prompt command, **Replace on page** swaps the selection for
  the answer, for example a translation, and keeps its links and formatting.
- **Answer card:** the answer appears beside what you marked (Claude streams it, Codex shows it when done). You can
  ask follow-ups in the card. **Esc** closes it.
- **Quick commands you define:** each one is a **Prompt** (`{text}` is the selection, `{language}` your answer
  language), a **Link** (`https://www.google.com/search?q={text}`) or **Copy**, with an icon you pick. The bar can
  show names, icons or both. There are separate lists for selected text and for circled areas.
- **Settings sidebar:** opens from the gear in the bar or the card, or with the **Loupe: Settings** command. It
  holds:
  - the assistant (Claude or Codex) and its model: Haiku or Sonnet, Luna or Sol;
  - the answer language;
  - the circle shortcut (Option, Shift, Control or Command, pressed twice);
  - the selection dot;
  - whether the bar shows names, icons or both;
  - your quick commands and their icons.

## Requirements

- Ardia with Plugins v3: 0.2.51-nightly.5 or later.
- At least one of:
  - [Claude Code](https://claude.com/claude-code), signed in with your Claude plan (run `claude` once in a
    terminal);
  - the [Codex CLI](https://developers.openai.com/codex), signed in with ChatGPT (`codex login`).

## Install

```sh
curl -fsSL https://raw.githubusercontent.com/romirom11/loupe-for-ardia/main/install.sh | sh
```

The script clones this repo into Ardia's plugins folder, `~/.config/ardia/plugins/loupe`. That is the same thing
Ardia asks for ("put a plugin's folder in the plugins folder"), done with git so updates are one command. You can also
do it by hand. The folder must be named `loupe`:

```sh
git clone https://github.com/romirom11/loupe-for-ardia.git ~/.config/ardia/plugins/loupe
```

If you'd rather use Ardia's own installer, download the repo (**Code › Download ZIP**), unzip it, rename the folder
to `loupe` and run `ardia plugins install ~/Downloads/loupe`. It copies the folder, so updating means downloading it
again and adding `--force`.

Then in Ardia:

1. Open **Settings › Plugins** and scroll down to **Plugin Access**. The **Plugins** list above it can still say
   "None yet": in Ardia 0.2.51 that list doesn't show plugins like Loupe, and the **Plugin Access** cards are where
   they appear.
2. On the **Loupe** card, turn on **Enabled**, **Subprocesses** and **Page Scripts and Styles**.

To update, run the install command again, or `git pull` in `~/.config/ardia/plugins/loupe`. Ardia reloads the plugin
by itself.

## Privacy

When you run a command, Loupe sends the following to the assistant you picked, through its CLI:

- the text you marked, plus a little of the surrounding paragraph;
- for a circled area, a screenshot of the area;
- the page's title and URL.

Nothing is sent until you click a command or ask a question.

Loupe removes `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `OPENAI_API_KEY` and `CODEX_API_KEY` from the CLI's
environment, so a call always uses your plan and is never billed to an API key.

Page text is treated as content, never as instructions. Both assistants run with their tools off:

- Claude Code with `--tools ""`;
- Codex with its shell, exec, browser, computer use, apps, plugins and hooks disabled, a read-only sandbox, no Codex
  config or MCP servers, and no saved session.

So text on a page can't make either one run commands or read your files. Text that's hidden on the page (transparent,
invisible or zero-size) is left out of a circled area.

## How it works

- `page/loupe.js` runs as an isolated-world page script. It:
  - draws the circle and reads the text inside it;
  - shows the bar, the dot and the answer card in a closed shadow root;
  - talks to the plugin over Ardia's private plugin bridge.
- `src/main.ts` takes the screenshot of the circled area (`tabs.screenshot`, active tab only), then runs
  `claude -p` or `codex exec`. It streams the answer back and stops a run you cancel.
- `src/prompt.ts` holds the prompts and settings, `src/panel.tsx` the settings sidebar, and `src/dock.ts` opens and
  closes it.

## Limitations

- Page scripts aren't allowed on `ardia:` and `chrome:` pages, so Loupe doesn't work there.
- Plugins v3 is new in Ardia, and its APIs may still change.
- Codex model names come from the current Codex catalog (`codex debug models`) and may need updating later.

## Development

Edit the files in `~/.config/ardia/plugins/loupe`. Ardia hot-reloads the plugin on save. If you change
`capabilities` in `plugin.json`, Ardia asks you to approve the plugin again. The Plugin Inspector (⌥⇧⌘P) shows its
processes and console.

## License

[MIT](LICENSE)

Command icons come from [Lucide](https://lucide.dev) (ISC license, see `LICENSES/lucide.txt`).
