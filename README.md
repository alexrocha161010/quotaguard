# QuotaGuard

**English** · [Português](README.pt-BR.md)

An **Antigravity** plugin that shows where your tokens go and warns you before your quota runs out.

- **Dashboard**: tokens by period, model, task type, project and conversation, with filters and pagination.
- **Waste detection**: heavy models on light tasks, bloated conversations, rework on the same file, low cache.
- **Account quota**: weekly and 5-hour quota per model group, plus how much **this machine** used in each cycle.
- **Alerts** inside the conversation (they cost no tokens) and a **system notification** when quota drops to 25% and 10%.
- **Plan** of the signed-in account (e.g. Google AI Ultra).
- **One-click updates** from the dashboard.
- English and Portuguese, following your system language (you can change it in the dashboard footer).

Everything runs on your machine. The plugin only reads numbers from your history (tokens, model, time, tool type).
Conversation text is never stored or sent anywhere.

## Install

> **Easiest:** paste this repository's link into your AI assistant (Antigravity, Claude, ChatGPT…) and ask it to
> "install this for me". The guide for the AI is in [AGENTS.md](AGENTS.md).
>
> **For AI assistants:** follow [AGENTS.md](AGENTS.md). Summary: check `node -v` (≥ 22.13), run
> `npx -y https://codeload.github.com/alexrocha161010/quotaguard/tar.gz/refs/heads/main` (Windows: `npx.cmd`), then tell the user to enable the plugin under **Plugins → QuotaGuard**.

Requirements: Antigravity and [Node.js](https://nodejs.org) 22.13 or newer. Works on macOS, Windows and Linux.

```bash
npx -y https://codeload.github.com/alexrocha161010/quotaguard/tar.gz/refs/heads/main
```

Antigravity picks the plugin up by itself, no restart. Open the **QuotaGuard** panel in the sidebar.
When an AI agent runs the command inside Antigravity, the installer also confirms that the plugin is loaded and enabled.

## Update

When a new version is out, the dashboard shows an **Update** button. You can also run the install command again.
New code loads on its own; if the dashboard asks, close and reopen it.

## Uninstall

```bash
npx -y https://codeload.github.com/alexrocha161010/quotaguard/tar.gz/refs/heads/main --remove
```

Antigravity's **Remove** button works too.
Your data stays in `~/.gemini/antigravity/plugin_data/quotaguard` (delete that folder to start over).

## Network

The plugin only goes online to check for updates: it reads this repository's public version list (tags) at most every 6 hours,
and downloads the new version only when you click **Update**. Nothing from your machine is sent.

## Limitations

- Quota and plan come from an undocumented local Antigravity API; it may change without notice.
- Quota belongs to the **whole account**. If several people share the account, the dashboard shows only this machine's share.
- Antigravity doesn't let the dashboard open a conversation; it shows the details in place instead.

## Development

```bash
git clone https://github.com/alexrocha161010/quotaguard.git && cd quotaguard
npm install
npm run build        # builds dist/painel.html
node install.mjs --link   # links this clone into Antigravity (edits apply right away)
```

Translations live in [`shared/i18n.mjs`](shared/i18n.mjs). To add a language, copy the `en` block, translate it and add it to `LANGS`.
