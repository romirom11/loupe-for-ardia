<h1 align="center">Loupe for Ardia</h1>

<p align="center">
  <b>Circle or select anything on a page and ask Claude or Codex about it, right where you're reading.</b><br>
  A plugin for the <a href="https://github.com/ardia-browser/ardia">Ardia</a> browser, in the spirit of Lasso in Aside.
</p>

<p align="center">
  <img src="docs/circle.gif" width="900" alt="Pressing Option twice, circling a block of C code on Wikipedia, asking &quot;What does this code do?&quot; and reading the streamed answer in a card under the code">
</p>

<p align="center">
  Runs on your own Claude or ChatGPT plan, through the Claude Code or Codex CLI you already use.<br>
  No API key, no server, nothing sent until you ask.
</p>

<p align="center">
  <a href="#get-started"><b>Get started</b></a> ·
  <a href="#circle-anything">Circle</a> ·
  <a href="#select-text">Select</a> ·
  <a href="#make-it-yours">Settings</a> ·
  <a href="#privacy">Privacy</a>
</p>

## Circle anything

Press **⌥ Option twice**, then draw around whatever you want to ask about: a paragraph, a block of code, a table, a
chart or a photo. A small bar appears under the circle. Pick a command or type your own question, and the answer
streams into a card next to what you circled.

The assistant gets the text inside the circle and a screenshot of the area, so it can also read pictures, charts and
anything that isn't selectable. **Copy** in the bar copies the circled text, or a picture of the area when it has no
text.

## Select text

<p align="center">
  <img src="docs/translate.gif" width="820" alt="Selecting a Wikipedia paragraph, clicking the dot at its top-left corner, choosing Translate, then Replace on page: the paragraph becomes Ukrainian and keeps its bold text and links">
</p>

Select text, and a small dot appears at the top-left corner of the selection. It stays out of the way until you click
it. Then you get **Explain**, **Translate**, **Summarize** and a field for your own question.

After a command that rewrites the text, **Replace on page** swaps the selection for the answer. Links, bold, italic,
code and the rest of the inline formatting carry over to the new words, as in the translation above (the answer
language here is Ukrainian).

## The answer card

- Claude streams the answer as it writes; Codex shows it when it's done.
- Ask follow-up questions in the card. It remembers the conversation.
- Copy the answer, or press **Esc** to close the card.
- A question you type is answered in the language you typed it in. Commands answer in your answer language.

## Make it yours

<img src="docs/settings.png" width="340" align="right" alt="Loupe Settings sidebar: Assistant, Model, Answer language, Circle shortcut, Show dot on text selection, Command bar, and the lists of text selection and circled area commands">

Open the settings from the gear in the bar or the card, or with the **Loupe: Settings** command. They open in
Ardia's right sidebar:

- **Assistant:** Claude (Haiku or Sonnet) or Codex (Luna or Sol).
- **Answer language** for commands such as Explain and Translate.
- **Circle shortcut:** Option, Shift, Control or Command, pressed twice.
- **Selection dot:** turn it off if you only want the circle.
- **Command bar:** show names, icons or both.
- **Your own commands**, with separate lists for selected text and for circled areas. Each command has a name, an
  icon and one of three actions:
  - **Prompt:** what to ask. `{text}` inserts the selection and `{language}` your answer language.
  - **Link:** a URL to open, such as `https://www.google.com/search?q={text}`.
  - **Copy.**

<br clear="right">

## Get started

You need Ardia 0.2.51-nightly.5 or later (Plugins v3), and at least one of:

- [Claude Code](https://claude.com/claude-code), signed in with your Claude plan (run `claude` once in a terminal);
- the [Codex CLI](https://developers.openai.com/codex), signed in with ChatGPT (`codex login`).

**1. Install**

```sh
curl -fsSL https://raw.githubusercontent.com/romirom11/loupe-for-ardia/main/install.sh | sh
```

The script clones this repo into Ardia's plugins folder, `~/.config/ardia/plugins/loupe`. That's the folder Ardia
asks you to put plugins in; git just makes updating one command.

**2. Turn it on**

In Ardia, open **Settings › Plugins** and scroll down to **Plugin Access**. On the **Loupe** card, turn on
**Enabled**, **Subprocesses** and **Page Scripts and Styles**.

The **Plugins** list above it can still say "None yet". In Ardia 0.2.51 that list doesn't show plugins like Loupe;
they appear in the **Plugin Access** cards.

**3. Try it**

Open any web page (Loupe doesn't run on `ardia:` and `chrome:` pages), press **⌥ Option twice** and circle something,
or select some text and click the dot.

**Updating:** run the install command again, or `git pull` in `~/.config/ardia/plugins/loupe`. Ardia reloads the
plugin by itself.

<details>
<summary>Other ways to install</summary>

Clone it yourself. The folder must be named `loupe`:

```sh
git clone https://github.com/romirom11/loupe-for-ardia.git ~/.config/ardia/plugins/loupe
```

Or use Ardia's own installer: download the repo (**Code › Download ZIP**), unzip it, rename the folder to `loupe` and
run `ardia plugins install ~/Downloads/loupe`. It copies the folder, so updating means downloading it again and adding
`--force`.

</details>

## Privacy

When you run a command, Loupe sends the following to the assistant you picked, through its CLI:

- the text you marked, plus a little of the surrounding paragraph;
- for a circled area, a screenshot of the area (taken only from the tab you're looking at);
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
- **Replace on page** sends the selection with its links and inline formatting as numbered tags (`<t1>words</t1>`).
  The assistant keeps the tags around the matching words, and Loupe turns them back into copies of the original
  elements.
- `src/prompt.ts` holds the prompts and settings, `src/panel.tsx` the settings sidebar, `src/dock.ts` opens and
  closes it, and `src/icons.ts` holds the command icons.

## Limitations

- Page scripts aren't allowed on `ardia:` and `chrome:` pages, so Loupe doesn't work there.
- Haiku sometimes drops a link or a bit of formatting when it rewrites text for **Replace on page**. Those words then
  come back as plain text. Sonnet is more reliable.
- Plugins v3 is new in Ardia, and its APIs may still change.
- Codex model names come from the current Codex catalog (`codex debug models`) and may need updating later.

## Development

Edit the files in `~/.config/ardia/plugins/loupe`. Ardia hot-reloads the plugin on save. If you change
`capabilities` in `plugin.json`, Ardia asks you to approve the plugin again. The Plugin Inspector (⌥⇧⌘P) shows its
processes and console.

## License

[MIT](LICENSE)

Command icons come from [Lucide](https://lucide.dev) (ISC license, see `LICENSES/lucide.txt`).
