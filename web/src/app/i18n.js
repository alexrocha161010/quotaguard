import { useSyncExternalStore } from 'react';

const dict = {
  en: {
    // login
    password: 'Password', sign_in: 'Sign in', signup_title: 'Create your account', create_account: 'Create account',
    link_title: 'Sign in with an e-mail link', reset_title: 'Reset your password', send_reset: 'Send reset link',
    forgot: 'Forgot password?', no_account: 'New here?', no_account_cta: 'Create an account',
    have_account: 'Already have an account?', use_link: 'E-mail me a sign-in link instead', back_login: 'Back to sign in',
    sent_confirm: 'We sent a confirmation link to {email}. Open it to activate your account.',
    sent_reset: 'If {email} has an account, we sent a link to set a new password.',
    set_password: 'Set your password', new_password: 'New password', repeat_password: 'Repeat the password',
    password_rule: 'At least 8 characters.', password_saved: 'Password saved.', continue: 'Continue',
    err_mismatch: 'The passwords do not match.', err_invalid_login: 'Wrong e-mail or password.',
    err_weak: 'Use a stronger password (at least 8 characters).',
    login_title: 'Welcome back', login_sub: 'Sign in to see your groups and shared quotas.',
    signup_sub: 'Free during early access. No card needed.',
    link_sub: 'We e-mail you a link. No password needed.', reset_sub: 'We e-mail you a link to choose a new password.',
    email: 'E-mail', email_ph: 'you@company.com', send_link: 'Send sign-in link', sending: 'Please wait…',
    sent_title: 'Check your e-mail', sent_body: 'We sent a sign-in link to {email}. Open it on this device.',
    back_site: 'Back to site',
    join_banner: 'You were invited to a group. Sign in or create an account to accept.',
    aside_title: 'Share AI plans without the guesswork',
    aside_1: 'Groups with seats, like a shared subscription',
    aside_2: 'Weekly and 5-hour quota for everyone, live',
    aside_3: 'See who is using how much of the pool',
    aside_quote: 'Only numbers leave your machine. Never code or prompts.',

    // shell
    signOut: 'Sign out', admin: 'Super admin', loading: 'Loading…', save: 'Save', cancel: 'Cancel',
    close: 'Close', copy: 'Copy', copied: 'Copied!', remove: 'Remove', revoke: 'Revoke', never: 'never',
    search_ph: 'Search groups…', search_none: 'No group found', create_group: 'Create group',
    account: 'Account & password', language: 'Language', notifications: 'Notifications',
    no_notifications: 'All clear. Nothing needs your attention.',
    notif_low: '{n}% of the quota left', notif_invites: '{n} pending invite(s)',
    my_groups: 'My groups',

    // home
    home_title: 'My groups', home_sub: 'Your shared AI plans, seats and quota at a glance.',
    empty_title: 'Create your first group',
    empty_body: 'A group is a shared AI plan (like Google AI Ultra or Claude Max). Invite people to its seats and everyone sees the quota and who is using it.',
    empty_cta: 'Create my first group', empty_join: 'Got an invite link? Just open it.',
    seats_line: '{used} of {max} seats · {free} available', seats_line_1: '{used} of {max} seats · 1 available', seats_full: '{used} of {max} seats · full',
    tokens_week: '{n} tokens this week', machines_n: '{n} machines connected', machine_1: '1 machine connected',
    no_machines: 'No machine connected yet', per_seat: '{v}/seat', weekly: 'Weekly', five_h: '5h',
    st_ok: 'Active · healthy quota', st_warn: 'Heads up · {n}% left', st_bad: 'Critical · {n}% left',
    st_nodata: 'Waiting for data', your_usage: 'your usage', no_match: 'No group matches “{q}”.',

    // create modal
    new_group_title: 'Create a group', new_group_sub: 'A group is one shared AI plan with seats for people.',
    group_name: 'Group name', group_name_ph: 'e.g. Dev team Ultra', your_name: 'Your name (shown to the group)',
    subscription: 'Shared plan', subscription_ph: 'e.g. Google AI Ultra', monthly_price: 'Monthly price (optional)',
    monthly_hint: 'We split it across the seats to show the price per seat.', color: 'Color', create: 'Create group',
    currency: 'Currency', optional: 'optional',

    // workspace
    back_groups: 'My groups', invite_member: 'Invite member', role_owner: 'Owner', role_admin: 'Admin', role_member: 'Member',
    tab_overview: 'Overview', tab_members: 'Seats & members', tab_keys: 'Collector keys', tab_settings: 'Settings',
    days_7: '7 days', days_30: '30 days', days_90: '90 days',
    k_tokens: 'Total tokens', k_calls: 'Requests', k_seats: 'Active seats', k_low_quota: 'Lowest weekly quota',
    own_only: 'You see your own usage. Owners and admins see the whole group.',
    chart_daily: 'Tokens per day', by_member: 'Who is using the pool', by_model: 'By model',
    of_pool: '{n}% of the pool', top_model: 'Mostly {m}', no_usage_title: 'No usage yet',
    no_usage: 'Connect the QuotaGuard plugin with a collector key and the usage shows up here.', go_keys: 'Set up a key',
    left: '{n}% left', requests_n: '{n} requests',

    // members
    seats: '{used} of {max} seats taken', seat_free: 'Available seat', seat_invite: 'Invite someone',
    seat_pending: 'Invite pending', you: 'you', leave: 'Leave group', rename: 'Rename', make_admin: 'Make admin',
    make_member: 'Make member', active_ago: 'Active {t}', no_machine: 'No machine connected',
    confirm_remove: 'Remove {name} from the group? Their keys stop working right away.',
    confirm_leave: 'Leave this group? Your keys stop working right away.',
    invite_link: 'Invite link', invite_link_hint: 'Anyone with this link can take a free seat. Share it only with people you trust.',
    reset_link: 'New link', confirm_reset_link: 'Create a new link? The current one stops working.',
    invite_title: 'Invite to {name}', invite_by_email: 'Invite by e-mail', invite_btn: 'Send invite', role: 'Role',
    invite_hint: 'They sign in with this e-mail at QuotaVisor and join automatically.', invite_sent: 'Invite saved for {email}.',
    or: 'or', price_split_v: '{v} per seat · {total}/month',

    // keys
    keys_title: 'Connect your machine', keys_intro: 'Each machine gets its own key. The plugin sends only numbers: tokens, model, task type, time and quota %.',
    step1: 'Generate a key for your machine', step2: 'Paste it in the QuotaGuard plugin', step3: 'Usage shows up here in real time',
    new_key: 'New key', key_label: 'Machine name', key_label_ph: 'e.g. MacBook Pro', generate: 'Generate key',
    key_ready: 'Your key is ready', key_once: 'Copy it now. For your safety it will not be shown again.',
    key_how: 'In the plugin dashboard, open “Connect to a group” and paste the key.',
    my_keys: 'My keys', team_keys: 'Group keys', col_member: 'Member', col_label: 'Machine', col_prefix: 'Key', col_last: 'Last used',
    col_created: 'Created', col_status: 'Status', active: 'Active', revoked: 'Revoked', no_keys: 'No keys yet.',
    confirm_revoke: 'Revoke this key? That machine stops sending data.',

    // settings
    settings_title: 'Group settings', settings_name: 'Group name', plan: 'Plan', max_members: 'Seats', adm_saved: 'Saved',
    plan_info: 'Plan and number of seats', plan_info_hint: 'Need more seats? Talk to us.',

    // join
    join_title: 'You were invited', join_sub: 'Join the group to take a seat and see the shared quota.',
    join_btn: 'Join group', join_open: 'Open group', join_already: 'You are already in this group.',
    join_invalid: 'This invite link is not valid anymore. Ask the group admin for a new one.', join_full: 'This group has no free seats right now.',

    // account
    account_title: 'Your account', signed_in_as: 'Signed in as',

    // admin
    adm_title: 'Super admin', adm_users: 'Users', adm_users_7d: 'New users (7d)', adm_ws: 'Groups', adm_members: 'Active members',
    adm_collectors: 'Collectors (24h)', adm_tokens: 'Tokens (7d)', adm_owner: 'Owner', adm_status: 'Status',
    adm_last: 'Last data', adm_audit: 'Audit log', team_name: 'Group', tab_members_short: 'Members', tab_keys_short: 'Keys',
    st_active: 'Active', st_suspended: 'Suspended',
    plan_pilot: 'Pilot', plan_solo: 'Solo', plan_group: 'Group', plan_company: 'Company',

    // errors
    err_generic: 'Something went wrong. Try again.', err_forbidden: 'You do not have permission for this.',
    err_seat_limit: 'All seats are in use. Remove someone or ask for more seats.',
    err_already_member: 'This person is already in the group.', err_workspace_limit: 'You can own up to 3 groups.',
    err_token_limit: 'You can have up to 5 active keys. Revoke one first.', err_name_required: 'Enter a name.',
    err_cannot_remove_owner: 'The owner cannot be removed.', err_rate: 'Too many attempts. Wait a minute and try again.',
    err_code: 'Invalid or expired code.', err_email_not_confirmed: 'Confirm your e-mail first.',
    err_invalid_code: 'This invite link is not valid anymore.',
  },
  pt: {
    password: 'Senha', sign_in: 'Entrar', signup_title: 'Crie sua conta', create_account: 'Criar conta',
    link_title: 'Entrar com link no e-mail', reset_title: 'Redefinir sua senha', send_reset: 'Enviar link',
    forgot: 'Esqueci a senha', no_account: 'Novo por aqui?', no_account_cta: 'Criar conta',
    have_account: 'Já tem conta?', use_link: 'Prefiro receber um link por e-mail', back_login: 'Voltar para o login',
    sent_confirm: 'Enviamos um link de confirmação para {email}. Abra para ativar a conta.',
    sent_reset: 'Se {email} tiver conta, enviamos um link para criar uma senha nova.',
    set_password: 'Definir senha', new_password: 'Nova senha', repeat_password: 'Repita a senha',
    password_rule: 'Pelo menos 8 caracteres.', password_saved: 'Senha salva.', continue: 'Continuar',
    err_mismatch: 'As senhas não são iguais.', err_invalid_login: 'E-mail ou senha incorretos.',
    err_weak: 'Use uma senha mais forte (pelo menos 8 caracteres).',
    login_title: 'Bem-vindo de volta', login_sub: 'Entre para ver seus grupos e cotas compartilhadas.',
    signup_sub: 'Grátis no acesso antecipado. Sem cartão.',
    link_sub: 'Mandamos um link por e-mail. Sem senha.', reset_sub: 'Mandamos um link para você criar uma senha nova.',
    email: 'E-mail', email_ph: 'voce@empresa.com', send_link: 'Enviar link de acesso', sending: 'Aguarde…',
    sent_title: 'Confira seu e-mail', sent_body: 'Enviamos um link de acesso para {email}. Abra neste aparelho.',
    back_site: 'Voltar ao site',
    join_banner: 'Você foi convidado para um grupo. Entre ou crie sua conta para aceitar.',
    aside_title: 'Divida planos de IA sem adivinhação',
    aside_1: 'Grupos com vagas, como uma assinatura compartilhada',
    aside_2: 'Cota semanal e de 5h de todo mundo, ao vivo',
    aside_3: 'Veja quem está usando quanto do pool',
    aside_quote: 'Só números saem da sua máquina. Nunca código ou prompts.',

    signOut: 'Sair', admin: 'Super admin', loading: 'Carregando…', save: 'Salvar', cancel: 'Cancelar',
    close: 'Fechar', copy: 'Copiar', copied: 'Copiado!', remove: 'Remover', revoke: 'Revogar', never: 'nunca',
    search_ph: 'Buscar grupos…', search_none: 'Nenhum grupo encontrado', create_group: 'Criar grupo',
    account: 'Conta e senha', language: 'Idioma', notifications: 'Notificações',
    no_notifications: 'Tudo certo. Nada precisa da sua atenção.',
    notif_low: '{n}% da cota restante', notif_invites: '{n} convite(s) pendente(s)',
    my_groups: 'Meus grupos',

    home_title: 'Meus grupos', home_sub: 'Seus planos de IA compartilhados, vagas e cota num relance.',
    empty_title: 'Crie seu primeiro grupo',
    empty_body: 'Um grupo é um plano de IA compartilhado (como Google AI Ultra ou Claude Max). Convide pessoas para as vagas e todo mundo vê a cota e quem está usando.',
    empty_cta: 'Criar meu primeiro grupo', empty_join: 'Recebeu um link de convite? É só abrir.',
    seats_line: '{used} de {max} vagas · {free} disponíveis', seats_line_1: '{used} de {max} vagas · 1 disponível', seats_full: '{used} de {max} vagas · lotado',
    tokens_week: '{n} tokens na semana', machines_n: '{n} máquinas conectadas', machine_1: '1 máquina conectada',
    no_machines: 'Nenhuma máquina conectada ainda', per_seat: '{v}/vaga', weekly: 'Semanal', five_h: '5h',
    st_ok: 'Ativo · cota saudável', st_warn: 'Atenção · {n}% restante', st_bad: 'Crítico · {n}% restante',
    st_nodata: 'Aguardando dados', your_usage: 'seu uso', no_match: 'Nenhum grupo com “{q}”.',

    new_group_title: 'Criar grupo', new_group_sub: 'Um grupo é um plano de IA compartilhado, com vagas para pessoas.',
    group_name: 'Nome do grupo', group_name_ph: 'ex.: Time Dev Ultra', your_name: 'Seu nome (aparece para o grupo)',
    subscription: 'Plano compartilhado', subscription_ph: 'ex.: Google AI Ultra', monthly_price: 'Valor mensal (opcional)',
    monthly_hint: 'Dividimos pelas vagas para mostrar o valor por vaga.', color: 'Cor', create: 'Criar grupo',
    currency: 'Moeda', optional: 'opcional',

    back_groups: 'Meus grupos', invite_member: 'Convidar membro', role_owner: 'Dono', role_admin: 'Admin', role_member: 'Membro',
    tab_overview: 'Visão geral', tab_members: 'Vagas & membros', tab_keys: 'Chaves de coleta', tab_settings: 'Configurações',
    days_7: '7 dias', days_30: '30 dias', days_90: '90 dias',
    k_tokens: 'Total de tokens', k_calls: 'Requisições', k_seats: 'Vagas ativas', k_low_quota: 'Menor cota semanal',
    own_only: 'Você vê só o seu uso. Dono e admins veem o grupo todo.',
    chart_daily: 'Tokens por dia', by_member: 'Quem está usando o pool', by_model: 'Por modelo',
    of_pool: '{n}% do pool', top_model: 'Mais usa {m}', no_usage_title: 'Ainda sem uso',
    no_usage: 'Conecte o plugin QuotaGuard com uma chave de coleta e o consumo aparece aqui.', go_keys: 'Configurar chave',
    left: '{n}% restante', requests_n: '{n} requisições',

    seats: '{used} de {max} vagas ocupadas', seat_free: 'Vaga disponível', seat_invite: 'Convidar pessoa',
    seat_pending: 'Convite pendente', you: 'você', leave: 'Sair do grupo', rename: 'Renomear', make_admin: 'Tornar admin',
    make_member: 'Tornar membro', active_ago: 'Ativo {t}', no_machine: 'Sem máquina conectada',
    confirm_remove: 'Remover {name} do grupo? As chaves da pessoa param de funcionar na hora.',
    confirm_leave: 'Sair deste grupo? Suas chaves param de funcionar na hora.',
    invite_link: 'Link de convite', invite_link_hint: 'Quem tiver este link ocupa uma vaga livre. Compartilhe só com quem você confia.',
    reset_link: 'Novo link', confirm_reset_link: 'Gerar um novo link? O atual para de funcionar.',
    invite_title: 'Convidar para {name}', invite_by_email: 'Convidar por e-mail', invite_btn: 'Enviar convite', role: 'Papel',
    invite_hint: 'A pessoa entra no QuotaVisor com esse e-mail e já cai no grupo.', invite_sent: 'Convite salvo para {email}.',
    or: 'ou', price_split_v: '{v} por vaga · {total}/mês',

    keys_title: 'Conecte sua máquina', keys_intro: 'Cada máquina tem a própria chave. O plugin envia só números: tokens, modelo, tipo de tarefa, horário e % de cota.',
    step1: 'Gere uma chave para sua máquina', step2: 'Cole no plugin QuotaGuard', step3: 'O consumo aparece aqui em tempo real',
    new_key: 'Nova chave', key_label: 'Nome da máquina', key_label_ph: 'ex.: MacBook Pro', generate: 'Gerar chave',
    key_ready: 'Sua chave está pronta', key_once: 'Copie agora. Por segurança ela não aparece de novo.',
    key_how: 'No painel do plugin, abra “Conectar a um grupo” e cole a chave.',
    my_keys: 'Minhas chaves', team_keys: 'Chaves do grupo', col_member: 'Membro', col_label: 'Máquina', col_prefix: 'Chave', col_last: 'Último uso',
    col_created: 'Criada', col_status: 'Situação', active: 'Ativa', revoked: 'Revogada', no_keys: 'Nenhuma chave ainda.',
    confirm_revoke: 'Revogar esta chave? A máquina para de enviar dados.',

    settings_title: 'Configurações do grupo', settings_name: 'Nome do grupo', plan: 'Plano', max_members: 'Vagas', adm_saved: 'Salvo',
    plan_info: 'Plano e número de vagas', plan_info_hint: 'Precisa de mais vagas? Fale com a gente.',

    join_title: 'Você foi convidado', join_sub: 'Entre no grupo para ocupar uma vaga e ver a cota compartilhada.',
    join_btn: 'Entrar no grupo', join_open: 'Abrir grupo', join_already: 'Você já está neste grupo.',
    join_invalid: 'Este link de convite não vale mais. Peça um novo ao admin do grupo.', join_full: 'Este grupo está sem vagas livres agora.',

    account_title: 'Sua conta', signed_in_as: 'Conectado como',

    adm_title: 'Super admin', adm_users: 'Usuários', adm_users_7d: 'Novos usuários (7d)', adm_ws: 'Grupos', adm_members: 'Membros ativos',
    adm_collectors: 'Coletores (24h)', adm_tokens: 'Tokens (7d)', adm_owner: 'Dono', adm_status: 'Situação',
    adm_last: 'Último dado', adm_audit: 'Log de auditoria', team_name: 'Grupo', tab_members_short: 'Membros', tab_keys_short: 'Chaves',
    st_active: 'Ativo', st_suspended: 'Suspenso',
    plan_pilot: 'Piloto', plan_solo: 'Solo', plan_group: 'Grupo', plan_company: 'Empresa',

    err_generic: 'Algo deu errado. Tente de novo.', err_forbidden: 'Você não tem permissão para isso.',
    err_seat_limit: 'Todas as vagas estão ocupadas. Remova alguém ou peça mais vagas.',
    err_already_member: 'Essa pessoa já está no grupo.', err_workspace_limit: 'Você pode ser dono de até 3 grupos.',
    err_token_limit: 'Você pode ter até 5 chaves ativas. Revogue uma antes.', err_name_required: 'Digite um nome.',
    err_cannot_remove_owner: 'O dono não pode ser removido.', err_rate: 'Muitas tentativas. Espere um minuto e tente de novo.',
    err_code: 'Código inválido ou vencido.', err_email_not_confirmed: 'Confirme seu e-mail antes.',
    err_invalid_code: 'Este link de convite não vale mais.',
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
