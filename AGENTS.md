# QuotaGuard — instructions for AI assistants

If the user pasted this repository's link and asked you to install it, follow these steps.
Talk to the user in plain language and **in their language** (the plugin itself supports English and Portuguese).

## What it is

A plugin for **Antigravity** (Google's IDE). It shows where tokens go and warns when quota is running out.
It runs only on the user's machine, sends nothing out, and stores only numbers (tokens, model, time).

## Install

1. **Check Node:** run `node -v`.
   - It must be **22.13 or newer**.
   - If missing or older, ask the user to install the LTS from https://nodejs.org
     (macOS with Homebrew: `brew install node`). Don't install anything without their OK.
2. **Install:** run `npx -y github:alexrocha161010/quotaguard`.
   - It should end with `QuotaGuard · versão X instalada em …` or `já instalado; atualizado…`
     (installer messages are in Portuguese for now).
3. **Check** that the link `~/.gemini/config/plugins/quotaguard` exists
   (Windows: `%USERPROFILE%\.gemini\config\plugins\quotaguard`).
4. **Activation is automatic**: Antigravity loads every plugin in that folder and it starts **enabled**.
   There is no command or setting you can change to enable it; don't edit Antigravity's config files.
   Tell the user, in one short message:
   - open **Plugins** in the sidebar and check that **QuotaGuard** is listed (if it shows a switch that is off, turn it on);
   - if it is **not listed**, fully quit Antigravity (Cmd+Q / close all windows) and open it again;
   - then click **QuotaGuard** in the sidebar to open the dashboard. The first quota reading shows up within 2 minutes.
5. If the installer says it is already installed from a git clone (development mode), stop: nothing to do.

## Update

The dashboard shows an **Update** button when a new version is out. Or run the command from step 2 again.
No Antigravity restart needed.

## Uninstall

Run `npx -y github:alexrocha161010/quotaguard --remove`.
Don't tell the user to use Antigravity's **Remove** button.

## Common problems

| Symptom | What to do |
|---|---|
| `precisa do Node 22.13` | Update Node (step 1) and run again. |
| `já existe uma pasta em …/plugins/quotaguard` | Ask the user before deleting that folder; then run again. |
| Plugin doesn't show in Plugins | Close and reopen Antigravity. |
| Dashboard without "Account quota" | Wait 2 min; if it persists, disable and re-enable the plugin in Plugins. |
| No system notification (macOS) | System Settings → Notifications → allow "Script Editor". |
| Wrong language | Dashboard footer → Language. |

## Don't

- Don't edit files in `~/.gemini/antigravity` (Antigravity's data).
- Don't delete `~/.gemini/antigravity/plugin_data/quotaguard` unless the user asks (it's their history).
- Don't ask for or use passwords, tokens or keys: installing needs none.

## After install

The plugin provides the `resumo` tool (server `quotaguard_guard`).
When the user asks about token usage, quota or waste, call that tool instead of estimating.
