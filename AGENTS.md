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
2. **Install:** run `npx -y github:alexrocha161010/quotaguard` **in Antigravity's terminal** (your normal command tool).
   - If the user also provided a QuotaVisor key (`qvg_...` or `qg_...`), pass `--key <KEY>` so it connects to the group automatically: `npx -y github:alexrocha161010/quotaguard --key <KEY>`.
   The installer copies the plugin into `~/.gemini/config/plugins/quotaguard`, Antigravity picks it up by itself,
   and the installer then checks with Antigravity and prints one of:
   - `…ENABLED / ATIVO…` → done. Tell the user to open the **QuotaGuard** panel in the sidebar.
   - `…OFF / DESLIGADO…` → tell the user: Plugins → QuotaGuard → turn it on.
   - `…not listed / não listou…` → tell the user to open Plugins; if it is still missing, quit Antigravity completely and reopen.
   Don't edit Antigravity's config files and don't create links yourself: the installer handles everything.
3. The first quota reading shows up in the panel within 2 minutes.

## Update

The dashboard shows an **Update** button when a new version is out. Or run the command from step 2 again.
No Antigravity restart needed.

## Uninstall

Run `npx -y github:alexrocha161010/quotaguard --remove`.
Antigravity's **Remove** button also works.

## Common problems

| Symptom | What to do |
|---|---|
| `needs Node 22.13` | Update Node (step 1) and run again. |
| `…was not created by this installer` | Another plugin uses that folder name: ask the user before touching it. |
| Plugin doesn't show in Plugins | Run the install command again; if still missing, quit and reopen Antigravity. |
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
