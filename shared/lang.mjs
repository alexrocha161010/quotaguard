// QuotaGuard — descobre o idioma do usuário (só Node).
// Ordem: escolha no painel (state.json) → QUOTAGUARD_LANG → LC_ALL/LC_MESSAGES/LANG →
// idioma do sistema (Intl) → inglês. No macOS o idioma do sistema (AppleLanguages) vem antes do LANG.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANGS, normLang } from './i18n.mjs';

function systemLocale(dataDir) {
  // macOS: apps abertos pelo Dock não recebem LANG; perguntamos ao sistema (cache de 1 dia).
  if (process.platform === 'darwin') {
    const cache = dataDir && join(dataDir, 'lang_sys.json');
    try {
      const c = JSON.parse(readFileSync(cache, 'utf-8'));
      if (Date.now() - c.t < 864e5 && c.locale) return c.locale;
    } catch {}
    try {
      const out = execFileSync('defaults', ['read', '-g', 'AppleLanguages'], { encoding: 'utf-8', timeout: 1500 });
      const m = out.match(/"?([a-zA-Z]{2,3}(?:[-_][a-zA-Z0-9]+)*)"?/);
      if (m) {
        try { if (cache) writeFileSync(cache, JSON.stringify({ t: Date.now(), locale: m[1] })); } catch {}
        return m[1];
      }
    } catch {}
  }
  try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch { return 'en'; }
}

// choice: 'auto' | 'en' | 'pt' (o que o usuário escolheu no painel)
export function resolveLang(dataDir, choice) {
  if (choice && choice !== 'auto' && LANGS[choice]) return choice;
  if (!choice && dataDir) {
    try {
      const st = JSON.parse(readFileSync(join(dataDir, 'state.json'), 'utf-8'));
      if (st.lang && st.lang !== 'auto' && LANGS[st.lang]) return st.lang;
    } catch {}
  }
  if (process.env.QUOTAGUARD_LANG) return normLang(process.env.QUOTAGUARD_LANG);
  // macOS: o idioma escolhido no sistema vale mais que o LANG do terminal (costuma ser en_US).
  if (process.platform === 'darwin') return normLang(systemLocale(dataDir));
  for (const v of [process.env.LC_ALL, process.env.LC_MESSAGES, process.env.LANG]) {
    if (v && !/^(C|POSIX)(\.|$)/i.test(v)) return normLang(v);
  }
  return normLang(systemLocale(dataDir));
}
