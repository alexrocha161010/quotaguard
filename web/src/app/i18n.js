import { useSyncExternalStore } from 'react';

const dict = {
  en: {
    password: 'Password', sign_in: 'Sign in', signup_title: 'Create your account', create_account: 'Create account',
    link_title: 'Sign in with an e-mail link', reset_title: 'Reset your password', send_reset: 'Send reset link',
    forgot: 'Forgot password?', no_account: 'Create an account', use_link: 'Sign in without a password', back_login: '← Back to sign in',
    sent_confirm: 'We sent a confirmation link to {email}. Open it to activate your account.',
    sent_reset: 'If {email} has an account, we sent a link to set a new password.',
    set_password: 'Set your password', new_password: 'New password', repeat_password: 'Repeat the password',
    password_rule: 'At least 8 characters.', password_saved: 'Password saved.', continue: 'Continue',
    err_mismatch: 'The passwords do not match.', err_invalid_login: 'Wrong e-mail or password.',
    err_weak: 'Use a stronger password (at least 8 characters).',
    signOut: 'Sign out', admin: 'Super admin', teams: 'Teams', loading: 'Loading…', save: 'Save', cancel: 'Cancel',
    close: 'Close', copy: 'Copy', copied: 'Copied', remove: 'Remove', revoke: 'Revoke', never: 'never',
    login_title: 'Sign in to QuotaVisor', login_sub: 'We e-mail you a sign-in link. No password needed.',
    email: 'E-mail', send_link: 'Send sign-in link', sending: 'Sending…',
    sent_title: 'Check your e-mail', sent_body: 'We sent a sign-in link to {email}. Open it on this device.',
    other_email: 'Use another e-mail', have_code: 'Got a code in the e-mail?', code: 'Code', verify: 'Sign in',
    back_site: '← Back to site',
    home_title: 'Your teams', home_empty: 'You are not in a team yet. Create one, or ask an admin to invite your e-mail.',
    create_team: 'Create a team', team_name: 'Team name', your_name: 'Your name (shown to the team)', create: 'Create',
    role_owner: 'Owner', role_admin: 'Admin', role_member: 'Member', members_n: '{n} members',
    tab_overview: 'Overview', tab_members: 'Members', tab_keys: 'Collector keys', tab_settings: 'Settings',
    period: 'Period', days_7: '7 days', days_30: '30 days', days_90: '90 days',
    k_tokens: 'Tokens', k_calls: 'Requests', k_active: 'Members with usage', k_low_quota: 'Lowest weekly quota',
    own_only: 'You see your own usage. Owners and admins see the whole team.',
    chart_daily: 'Tokens per day', by_member: 'By member', by_model: 'By model',
    col_member: 'Member', col_tokens: 'Tokens', col_calls: 'Requests', col_top_model: 'Top model',
    col_weekly: 'Weekly quota', col_5h: '5h quota', col_model: 'Model', col_share: 'Share',
    no_usage: 'No usage yet. Connect the plugin with a collector key to start.',
    left: '{n}% left',
    invite_title: 'Invite a member', invite_btn: 'Invite', role: 'Role',
    invite_hint: 'They sign in at this site with this e-mail and join automatically.',
    pending_invites: 'Pending invites', seats: '{used} of {max} seats used',
    you: 'you', leave: 'Leave team', rename: 'Rename', make_admin: 'Make admin', make_member: 'Make member',
    confirm_remove: 'Remove {name} from the team? Their keys stop working right away.',
    confirm_leave: 'Leave this team? Your keys stop working right away.',
    keys_intro: 'Each machine needs its own key. The plugin sends only numbers: tokens, model, task type, time and quota %.',
    new_key: 'New key', key_label: 'Machine name (e.g. MacBook)', generate: 'Generate key',
    key_once: 'Copy this key now. It will not be shown again.',
    key_how: 'In the plugin, open the dashboard → Connect to a team, and paste the key. (Coming in the next plugin version.)',
    my_keys: 'My keys', team_keys: 'Team keys', col_label: 'Machine', col_prefix: 'Key', col_last: 'Last used',
    col_created: 'Created', col_status: 'Status', active: 'Active', revoked: 'Revoked', no_keys: 'No keys yet.',
    confirm_revoke: 'Revoke this key? That machine stops sending data.',
    settings_name: 'Team name', plan: 'Plan', max_members: 'Seats',
    adm_title: 'Super admin', adm_users: 'Users', adm_users_7d: 'New users (7d)', adm_ws: 'Teams', adm_members: 'Active members',
    adm_collectors: 'Collectors (24h)', adm_tokens: 'Tokens (7d)', adm_owner: 'Owner', adm_status: 'Status',
    adm_last: 'Last data', adm_audit: 'Audit log', adm_saved: 'Saved',
    st_active: 'Active', st_suspended: 'Suspended',
    err_generic: 'Something went wrong. Try again.', err_forbidden: 'You do not have permission for this.',
    err_seat_limit: 'All seats are in use. Remove someone or ask for more seats.',
    err_already_member: 'This person is already in the team.', err_workspace_limit: 'You can own up to 3 teams.',
    err_token_limit: 'You can have up to 5 active keys. Revoke one first.', err_name_required: 'Enter a name.',
    err_cannot_remove_owner: 'The owner cannot be removed.', err_rate: 'Too many attempts. Wait a minute and try again.',
    err_code: 'Invalid or expired code.', err_email_not_confirmed: 'Confirm your e-mail first.',
  },
  pt: {
    password: 'Senha', sign_in: 'Entrar', signup_title: 'Criar sua conta', create_account: 'Criar conta',
    link_title: 'Entrar com link no e-mail', reset_title: 'Redefinir sua senha', send_reset: 'Enviar link de redefinição',
    forgot: 'Esqueci a senha', no_account: 'Criar uma conta', use_link: 'Entrar sem senha', back_login: '← Voltar para o login',
    sent_confirm: 'Enviamos um link de confirmação para {email}. Abra para ativar a conta.',
    sent_reset: 'Se {email} tiver conta, enviamos um link para criar uma senha nova.',
    set_password: 'Definir sua senha', new_password: 'Nova senha', repeat_password: 'Repita a senha',
    password_rule: 'Pelo menos 8 caracteres.', password_saved: 'Senha salva.', continue: 'Continuar',
    err_mismatch: 'As senhas não são iguais.', err_invalid_login: 'E-mail ou senha incorretos.',
    err_weak: 'Use uma senha mais forte (pelo menos 8 caracteres).',
    signOut: 'Sair', admin: 'Super admin', teams: 'Equipes', loading: 'Carregando…', save: 'Salvar', cancel: 'Cancelar',
    close: 'Fechar', copy: 'Copiar', copied: 'Copiado', remove: 'Remover', revoke: 'Revogar', never: 'nunca',
    login_title: 'Entrar no QuotaVisor', login_sub: 'Mandamos um link de acesso por e-mail. Sem senha.',
    email: 'E-mail', send_link: 'Enviar link de acesso', sending: 'Enviando…',
    sent_title: 'Confira seu e-mail', sent_body: 'Enviamos um link de acesso para {email}. Abra neste aparelho.',
    other_email: 'Usar outro e-mail', have_code: 'Recebeu um código no e-mail?', code: 'Código', verify: 'Entrar',
    back_site: '← Voltar ao site',
    home_title: 'Suas equipes', home_empty: 'Você ainda não está em nenhuma equipe. Crie uma ou peça para um admin convidar seu e-mail.',
    create_team: 'Criar equipe', team_name: 'Nome da equipe', your_name: 'Seu nome (aparece para a equipe)', create: 'Criar',
    role_owner: 'Dono', role_admin: 'Admin', role_member: 'Membro', members_n: '{n} membros',
    tab_overview: 'Visão geral', tab_members: 'Membros', tab_keys: 'Chaves de coleta', tab_settings: 'Configurações',
    period: 'Período', days_7: '7 dias', days_30: '30 dias', days_90: '90 dias',
    k_tokens: 'Tokens', k_calls: 'Requisições', k_active: 'Membros com uso', k_low_quota: 'Menor cota semanal',
    own_only: 'Você vê só o seu uso. Dono e admins veem a equipe toda.',
    chart_daily: 'Tokens por dia', by_member: 'Por membro', by_model: 'Por modelo',
    col_member: 'Membro', col_tokens: 'Tokens', col_calls: 'Requisições', col_top_model: 'Modelo mais usado',
    col_weekly: 'Cota semanal', col_5h: 'Cota 5h', col_model: 'Modelo', col_share: 'Participação',
    no_usage: 'Ainda sem uso. Conecte o plugin com uma chave de coleta para começar.',
    left: '{n}% restante',
    invite_title: 'Convidar membro', invite_btn: 'Convidar', role: 'Papel',
    invite_hint: 'A pessoa entra neste site com esse e-mail e já cai na equipe.',
    pending_invites: 'Convites pendentes', seats: '{used} de {max} vagas usadas',
    you: 'você', leave: 'Sair da equipe', rename: 'Renomear', make_admin: 'Tornar admin', make_member: 'Tornar membro',
    confirm_remove: 'Remover {name} da equipe? As chaves da pessoa param de funcionar na hora.',
    confirm_leave: 'Sair desta equipe? Suas chaves param de funcionar na hora.',
    keys_intro: 'Cada máquina precisa da própria chave. O plugin envia só números: tokens, modelo, tipo de tarefa, horário e % de cota.',
    new_key: 'Nova chave', key_label: 'Nome da máquina (ex.: MacBook)', generate: 'Gerar chave',
    key_once: 'Copie esta chave agora. Ela não aparece de novo.',
    key_how: 'No plugin, abra o painel → Conectar a uma equipe e cole a chave. (Chega na próxima versão do plugin.)',
    my_keys: 'Minhas chaves', team_keys: 'Chaves da equipe', col_label: 'Máquina', col_prefix: 'Chave', col_last: 'Último uso',
    col_created: 'Criada', col_status: 'Situação', active: 'Ativa', revoked: 'Revogada', no_keys: 'Nenhuma chave ainda.',
    confirm_revoke: 'Revogar esta chave? A máquina para de enviar dados.',
    settings_name: 'Nome da equipe', plan: 'Plano', max_members: 'Vagas',
    adm_title: 'Super admin', adm_users: 'Usuários', adm_users_7d: 'Novos usuários (7d)', adm_ws: 'Equipes', adm_members: 'Membros ativos',
    adm_collectors: 'Coletores (24h)', adm_tokens: 'Tokens (7d)', adm_owner: 'Dono', adm_status: 'Situação',
    adm_last: 'Último dado', adm_audit: 'Log de auditoria', adm_saved: 'Salvo',
    st_active: 'Ativa', st_suspended: 'Suspensa',
    err_generic: 'Algo deu errado. Tente de novo.', err_forbidden: 'Você não tem permissão para isso.',
    err_seat_limit: 'Todas as vagas estão ocupadas. Remova alguém ou peça mais vagas.',
    err_already_member: 'Essa pessoa já está na equipe.', err_workspace_limit: 'Você pode ser dono de até 3 equipes.',
    err_token_limit: 'Você pode ter até 5 chaves ativas. Revogue uma antes.', err_name_required: 'Digite um nome.',
    err_cannot_remove_owner: 'O dono não pode ser removido.', err_rate: 'Muitas tentativas. Espere um minuto e tente de novo.',
    err_code: 'Código inválido ou vencido.', err_email_not_confirmed: 'Confirme seu e-mail antes.',
  },
};

const pick = () => {
  const saved = localStorage.getItem('qv_lang');
  if (saved === 'en' || saved === 'pt') return saved;
  return (navigator.language || 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en';
};

let lang = pick();
const listeners = new Set();
document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';

export function setLang(l) {
  lang = l;
  localStorage.setItem('qv_lang', l);
  document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en';
  listeners.forEach((f) => f());
}

export function useLang() {
  return useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => lang);
}

export function t(key, vars) {
  let s = dict[lang][key] ?? dict.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

// Mensagem amigável para erro do Supabase (RPCs levantam códigos como 'seat_limit').
export function errText(e) {
  const m = (e?.message || '').toLowerCase();
  if (dict.en['err_' + m]) return t('err_' + m);
  if (m.includes('invalid login credentials')) return t('err_invalid_login');
  if (m.includes('password should') || e?.code === 'weak_password') return t('err_weak');
  if (e?.status === 429 || m.includes('rate limit') || m.includes('security purposes')) return t('err_rate');
  if (m.includes('token has expired') || m.includes('otp')) return t('err_code');
  return t('err_generic');
}

export const locale = () => (lang === 'pt' ? 'pt-BR' : 'en-US');
