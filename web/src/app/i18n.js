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
    login_title: 'Welcome back', login_sub: 'Sign in to manage your groups and shared seats.',
    signup_sub: 'Start free with 1 group. No card needed.',
    link_sub: 'We e-mail you a link. No password needed.', reset_sub: 'We e-mail you a link to choose a new password.',
    email: 'E-mail', email_ph: 'you@company.com', send_link: 'Send sign-in link', sending: 'Please wait…',
    sent_title: 'Check your e-mail', sent_body: 'We sent a sign-in link to {email}. Open it on this device.',
    back_site: 'Back to site',
    join_banner: 'You were invited to a group. Sign in or create an account to accept.',
    aside_title: 'Share AI plans with clear seat control',
    aside_1: 'Groups with seats and a showcase to fill open spots',
    aside_2: 'Automatic split per seat, with an option for the admin not to pay',
    aside_3: 'Invite link and join request approvals in one place',
    aside_card_split: '5 paying seats · admin exempt',
    aside_card_price: 'R$ 200/seat',
    aside_quote: 'No hidden fees: everyone in the group sees the same numbers.',

    // shell
    signOut: 'Sign out', admin: 'Super admin', loading: 'Loading…', save: 'Save', cancel: 'Cancel',
    close: 'Close', copy: 'Copy', copied: 'Copied!', remove: 'Remove', revoke: 'Revoke', never: 'never',
    search_ph: 'Search groups…', search_none: 'No group found', create_group: 'Create group',
    account: 'Account & password', language: 'Language', notifications: 'Notifications',
    no_notifications: 'All clear. Nothing needs your attention.',
    notif_invites: '{n} pending invite(s)',
    my_groups: 'My groups',

    // home
    home_title: 'My groups', home_sub: 'Your shared AI plans, seats and monthly split at a glance.',
    empty_title: 'Create your first group',
    empty_body: 'A group is a shared AI plan (like Google AI Ultra or Claude Max). Set the seats, split the monthly price and invite people.',
    empty_cta: 'Create my first group', empty_join: 'Got an invite link? Just open it.',
    seats_line: '{used} of {max} seats · {free} available', seats_line_1: '{used} of {max} seats · 1 available', seats_full: '{used} of {max} seats · full',
    per_seat: '{v}/seat',
    no_match: 'No group matches “{q}”.',
    card_split_all: '{total}/mo · {n} paying seats',
    card_split_exempt: '{total}/mo · {n} paying (admin exempt)',
    card_listed: 'In showcase',
    card_private: 'Private group',

    // create modal
    new_group_title: 'Create a group', new_group_sub: 'One shared AI plan with seats and transparent cost splitting.',
    group_name: 'Group name', group_name_ph: 'e.g. Antigravity Family', your_name: 'Your name (shown to the group)',
    your_account_name: 'Your name', your_name_ph: 'e.g. Alex Rocha',
    profile_name_title: 'Display name',
    profile_name_hint: 'Used automatically when you create or join groups.',
    name_saved: 'Name updated.',
    subscription: 'Shared plan', subscription_ph: 'e.g. Google AI Ultra', monthly_price: 'Monthly price (optional)',
    monthly_hint: 'We split it across the seats to show the price per seat.', color: 'Color', create: 'Create group',
    currency: 'Currency', optional: 'optional',

    // workspace
    tier_free: 'Free', tier_organizer: 'Organizer', tier_pro: 'Pro',
    tier_count: '{used}/{max} groups', tier_unlimited: '{n} groups',
    limit_reached_msg: 'Your {tier} plan allows up to {max} active group(s) as owner ({used} used).',
    limit_tiers_hint: 'Free: 1 group · Organizer: up to 3 groups · Pro: unlimited groups.',
    billing_day: 'Due day', billing_day_val: 'Day {d} of each month', billing_day_short: 'Day {d}',
    payment_info: 'Pix key / payment instructions',
    payment_info_ph: 'e.g. Pix: yourname@email.com (include your name)',
    payment_info_hint: 'Only active group members can see payment instructions (never shown in showcase).',
    payment_info_empty: 'Add your Pix key or payment details so members know where to pay.',
    tab_overview: 'Overview', tab_billing: 'Billing', tab_members: 'Seats & members', tab_settings: 'Settings',
    prev_month: 'Previous month', next_month: 'Next month',
    k_received: 'Received', k_expected: 'Expected', k_paid_seats: 'Paid seats',
    billing_members_title: 'Monthly seat payments', billing_my_title: 'Your monthly share',
    paid_at: 'Paid {d}', seat_exempt_pill: 'Exempt', st_paid: 'Paid', st_pending: 'Pending',
    mark_paid: 'Mark as paid', mark_pending: 'Mark pending',
    billing_future_plug: 'Coming soon: Organizer and Pro plans will automate payment reminders via WhatsApp and email right here.',
    adm_owned: 'Owned',
    err_workspace_limit_free: 'Free plan allows 1 active group as owner. Upgrade to Organizer (up to 3) or Pro.',
    err_workspace_limit_organizer: 'Organizer plan allows up to 3 active groups. Upgrade to Pro for unlimited groups.',
    err_billing_day_range: 'Due day must be between 1 and 31.',
    back_groups: 'My groups', invite_member: 'Invite member', role_owner: 'Owner', role_admin: 'Admin', role_member: 'Member',
    k_seats: 'Taken seats', k_free_seats: 'Available seats', k_monthly_total: 'Monthly total',
    view_showcase: 'View in showcase',
    ov_split_title: 'Group & cost split',
    ov_no_desc: 'No group rules or description yet.',
    ov_add_desc: 'Add in settings',
    manage_seats: 'Manage seats',
    seat_exempt: 'Exempt from split',
    seat_share: 'Share: {v}/mo',

    // members
    seats: '{used} of {max} seats taken', seat_free: 'Available seat', seat_invite: 'Invite someone',
    seat_pending: 'Invite pending', you: 'you', leave: 'Leave group', rename: 'Rename', make_admin: 'Make admin',
    make_member: 'Make member',
    confirm_remove: 'Remove {name} from the group?',
    confirm_leave: 'Leave this group?',
    invite_link: 'Invite link', invite_link_hint: 'Anyone with this link can take a free seat. Share it only with people you trust.',
    reset_link: 'New link', confirm_reset_link: 'Create a new link? The current one stops working.',
    invite_title: 'Invite to {name}', invite_by_email: 'Invite by e-mail', invite_btn: 'Send invite', role: 'Role',
    invite_hint: 'They sign in with this e-mail at QuotaVisor and join automatically.', invite_sent: 'Invite saved for {email}.',
    or: 'or', price_split_v: '{v} per seat · {total}/month',

    // settings & showcase
    nav_explore: 'Explore', explore_cta: 'Explore groups', category: 'Category', use_custom: 'Use “{x}”',
    per_seat_preview: '{v} per seat · split across {n} seats',
    additional_seats: 'Additional seats',
    per_seat_preview_all: '{v} per seat · {total} seats total (yours + {add} additional, everyone pays)',
    per_seat_preview_exempt: '{v} per seat · {total} seats total (yours exempt + {paying} paying)',
    seats_total_hint: 'Group total: {total} seats (1 yours as admin + {add} additional)',
    owner_exempt_toggle: 'Exclude admin from split',
    owner_exempt_hint: 'You still take 1 seat, while the monthly price is split across the {n} additional seats.',
    split_exempt_note: 'split across {n} paying seats (admin exempt)',
    seats_breakdown: '1 admin + {add} additional',
    split_mode: 'Cost split',
    split_exempt_short: '{n} paying seats (admin exempt)',
    split_all_short: 'All {n} seats pay',
    search: 'Search',
    list_toggle: 'Show in the showcase', list_toggle_hint: 'Signed-in QuotaVisor users can find this group and ask to join. You approve each request.',
    description: 'Description', description_ph: 'Rules of the group, how seats work, how to pay your share…',
    err_seats_range: 'Additional seats must be between 1 and 19 (2 to 20 total).', err_seats_below_used: 'There are more people in the group than that.',
    cat_all: 'All', cat_assistants: 'Chat & assistants', cat_coding: 'Coding', cat_image: 'Image', cat_video: 'Video', cat_audio: 'Voice & music',
    cat_writing: 'Writing', cat_research: 'Research & study', cat_productivity: 'Productivity', cat_other: 'Other',
    mk_title: 'What are you looking for?', mk_search_ph: 'Search by group, plan or tool', mk_categories: 'Categories',
    mk_end: 'That’s all for this search. How about creating your own and starting to split?', mk_none: 'No groups here yet. Be the first to create one.',
    mk_seats: '{n} seats', mk_last_seat: 'Last seat', mk_full: 'No seats left', mk_full_pill: 'Full', mk_open: 'Open seats',
    mk_member: 'You’re in', mk_pending: 'Request sent', mk_price_free: 'Free', mk_per_month: '/mo', mk_per_seat: 'Per seat',
    mk_back: 'Back to showcase', mk_gone: 'Group not available', mk_gone_body: 'It may have left the showcase or been removed.',
    mk_owner: 'Owner', mk_listed: 'Listed', mk_no_desc: 'No description yet.',
    mk_total: 'Plan of {v} split into {n} seats',
    mk_total_exempt: 'Plan of {v} split into {n} paying seats (owner exempt)',
    mk_open_group: 'Open group', mk_pending_body: 'Waiting for the owner to approve.', mk_cancel: 'Cancel request',
    mk_request: 'Ask to join', mk_note: 'QuotaVisor doesn’t sell or charge for seats. Payment, if any, is agreed directly with the owner.',
    mk_request_title: 'Ask to join {name}', mk_request_sub: 'The owner gets your request and decides.',
    mk_contact: 'Contact (optional)', mk_contact_ph: 'WhatsApp, Telegram…', mk_message: 'Message (optional)', mk_message_ph: 'Introduce yourself and say how you’ll use it',
    mk_privacy: 'Your account name and email (plus contact, if added) will be shown to the group owner.', mk_send: 'Send request',
    rq_title: 'Join requests', rq_sub: 'People from the showcase who want a seat', rq_approve: 'Approve', rq_decline: 'Decline',
    rq_confirm_decline: 'Decline {name}’s request?',
    notif_requests: '{n} people asked to join', notif_requests_1: '1 person asked to join', notif_approved: 'Your request was approved', notif_declined: 'Your request was declined',
    err_not_listed: 'This group is not in the showcase.', err_already_member: 'You’re already in this group.', err_request_limit: 'You have too many open requests.',
    err_rate_limited: 'Too many requests today. Try tomorrow.', err_request_closed: 'This request was already handled.',
    settings_title: 'Group settings', settings_name: 'Group name', plan: 'Plan', max_members: 'Seats', adm_saved: 'Saved',
    plan_info: 'Plan and number of seats', plan_info_hint: 'Need more seats or more groups? Talk to us.',

    // join
    join_title: 'You were invited', join_sub: 'Join the group to take a seat and see the shared split.',
    join_btn: 'Join group', join_open: 'Open group', join_already: 'You are already in this group.',
    join_invalid: 'This invite link is not valid anymore. Ask the group admin for a new one.', join_full: 'This group has no free seats right now.',

    // account
    account_title: 'Your account', signed_in_as: 'Signed in as',

    // admin
    adm_title: 'Super admin', adm_users: 'Users', adm_users_7d: 'New users (7d)', adm_ws: 'Groups', adm_members: 'Active members',
    adm_owner: 'Owner', adm_status: 'Status', col_created: 'Created',
    adm_audit: 'Audit log', team_name: 'Group', tab_members_short: 'Members',
    st_active: 'Active', st_suspended: 'Suspended',
    plan_pilot: 'Pilot', plan_solo: 'Solo', plan_group: 'Group', plan_company: 'Company',

    // errors
    err_generic: 'Something went wrong. Try again.', err_forbidden: 'You do not have permission for this.',
    err_seat_limit: 'All seats are in use. Remove someone or increase seats.',
    err_already_member: 'This person is already in the group.', err_workspace_limit: 'You can own up to 3 groups.',
    err_name_required: 'Enter a name.',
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
    login_title: 'Bem-vindo de volta', login_sub: 'Entre para gerenciar seus grupos e cotas compartilhadas.',
    signup_sub: 'Comece grátis com 1 grupo. Sem cartão.',
    link_sub: 'Mandamos um link por e-mail. Sem senha.', reset_sub: 'Mandamos um link para você criar uma senha nova.',
    email: 'E-mail', email_ph: 'voce@empresa.com', send_link: 'Enviar link de acesso', sending: 'Aguarde…',
    sent_title: 'Confira seu e-mail', sent_body: 'Enviamos um link de acesso para {email}. Abra neste aparelho.',
    back_site: 'Voltar ao site',
    join_banner: 'Você foi convidado para um grupo. Entre ou crie sua conta para aceitar.',
    aside_title: 'Divida planos de IA com controle de cotas',
    aside_1: 'Grupos com vagas e vitrine para preencher cotas abertas',
    aside_2: 'Rateio automático, com opção de isentar o organizador',
    aside_3: 'Link de convite e aprovação de pedidos num só lugar',
    aside_card_split: '5 pagantes · admin isento',
    aside_card_price: 'R$ 200/vaga',
    aside_quote: 'Sem taxa escondida: todo mundo no grupo vê os mesmos números.',

    signOut: 'Sair', admin: 'Super admin', loading: 'Carregando…', save: 'Salvar', cancel: 'Cancelar',
    close: 'Fechar', copy: 'Copiar', copied: 'Copiado!', remove: 'Remover', revoke: 'Revogar', never: 'nunca',
    search_ph: 'Buscar grupos…', search_none: 'Nenhum grupo encontrado', create_group: 'Criar grupo',
    account: 'Conta e senha', language: 'Idioma', notifications: 'Notificações',
    no_notifications: 'Tudo certo. Nada precisa da sua atenção.',
    notif_invites: '{n} convite(s) pendente(s)',
    my_groups: 'Meus grupos',

    home_title: 'Meus grupos', home_sub: 'Seus planos de IA compartilhados, cotas e rateio num relance.',
    empty_title: 'Crie seu primeiro grupo',
    empty_body: 'Um grupo é uma assinatura de IA compartilhada (como Google AI Ultra ou Claude Max). Defina as vagas, divida o valor mensal e convide as pessoas.',
    empty_cta: 'Criar meu primeiro grupo', empty_join: 'Recebeu um link de convite? É só abrir.',
    seats_line: '{used} de {max} vagas · {free} disponíveis', seats_line_1: '{used} de {max} vagas · 1 disponível', seats_full: '{used} de {max} vagas · lotado',
    per_seat: '{v}/vaga',
    no_match: 'Nenhum grupo com “{q}”.',
    card_split_all: '{total}/mês · {n} pagantes',
    card_split_exempt: '{total}/mês · {n} pagantes (admin isento)',
    card_listed: 'Na vitrine',
    card_private: 'Grupo privado',

    new_group_title: 'Criar grupo', new_group_sub: 'Um plano de IA compartilhado, com vagas e rateio transparente.',
    group_name: 'Nome do grupo', group_name_ph: 'ex.: Antigravity Family', your_name: 'Seu nome (aparece para o grupo)',
    your_account_name: 'Seu nome', your_name_ph: 'ex.: Alex Rocha',
    profile_name_title: 'Nome de exibição',
    profile_name_hint: 'Usado automaticamente quando você cria ou entra em grupos.',
    name_saved: 'Nome atualizado.',
    subscription: 'Plano compartilhado', subscription_ph: 'ex.: Google AI Ultra', monthly_price: 'Valor mensal (opcional)',
    monthly_hint: 'Dividimos pelas vagas para mostrar o valor por vaga.', color: 'Cor', create: 'Criar grupo',
    currency: 'Moeda', optional: 'opcional',

    tier_free: 'Grátis', tier_organizer: 'Organizador', tier_pro: 'Pro',
    tier_count: '{used}/{max} grupos', tier_unlimited: '{n} grupos',
    limit_reached_msg: 'Seu plano {tier} permite até {max} grupo(s) ativo(s) como dono ({used} em uso).',
    limit_tiers_hint: 'Grátis: 1 grupo · Organizador: até 3 grupos · Pro: grupos ilimitados.',
    billing_day: 'Dia de vencimento', billing_day_val: 'Todo dia {d}', billing_day_short: 'Dia {d}',
    payment_info: 'Chave Pix / instruções de pagamento',
    payment_info_ph: 'ex.: Pix seuemail@exemplo.com (enviar comprovante)',
    payment_info_hint: 'Visível apenas para membros ativos do grupo (nunca aparece na vitrine).',
    payment_info_empty: 'Adicione sua chave Pix ou instruções de pagamento nas configurações.',
    tab_overview: 'Visão geral', tab_billing: 'Cobranças', tab_members: 'Vagas & membros', tab_settings: 'Configurações',
    prev_month: 'Mês anterior', next_month: 'Próximo mês',
    k_received: 'Recebido no mês', k_expected: 'Previsto das vagas', k_paid_seats: 'Cotas pagas',
    billing_members_title: 'Pagamentos do mês', billing_my_title: 'Sua cota no mês',
    paid_at: 'Pago em {d}', seat_exempt_pill: 'Isento', st_paid: 'Pago', st_pending: 'Pendente',
    mark_paid: 'Marcar como pago', mark_pending: 'Voltar pendente',
    billing_future_plug: 'Em breve: nos planos Organizador e Pro você poderá automatizar avisos e cobranças por WhatsApp e e-mail direto por aqui.',
    adm_owned: 'Dono',
    err_workspace_limit_free: 'O plano Grátis permite 1 grupo ativo como dono. Para até 3 grupos, use o plano Organizador.',
    err_workspace_limit_organizer: 'O plano Organizador permite até 3 grupos ativos. Para mais grupos, use o plano Pro.',
    err_billing_day_range: 'O dia de vencimento deve ficar entre 1 e 31.',
    back_groups: 'Meus grupos', invite_member: 'Convidar membro', role_owner: 'Dono', role_admin: 'Admin', role_member: 'Membro',
    k_seats: 'Vagas ocupadas', k_free_seats: 'Vagas livres', k_monthly_total: 'Valor mensal',
    view_showcase: 'Ver na vitrine',
    ov_split_title: 'Resumo do rateio e regras',
    ov_no_desc: 'Sem regras ou descrição ainda.',
    ov_add_desc: 'Adicionar nas configurações',
    manage_seats: 'Gerenciar vagas',
    seat_exempt: 'Isento do rateio',
    seat_share: 'Cota: {v}/mês',

    seats: '{used} de {max} vagas ocupadas', seat_free: 'Vaga disponível', seat_invite: 'Convidar pessoa',
    seat_pending: 'Convite pendente', you: 'você', leave: 'Sair do grupo', rename: 'Renomear', make_admin: 'Tornar admin',
    make_member: 'Tornar membro',
    confirm_remove: 'Remover {name} do grupo?',
    confirm_leave: 'Sair deste grupo?',
    invite_link: 'Link de convite', invite_link_hint: 'Quem tiver este link ocupa uma vaga livre. Compartilhe só com quem você confia.',
    reset_link: 'Novo link', confirm_reset_link: 'Gerar um novo link? O atual para de funcionar.',
    invite_title: 'Convidar para {name}', invite_by_email: 'Convidar por e-mail', invite_btn: 'Enviar convite', role: 'Papel',
    invite_hint: 'A pessoa entra no QuotaVisor com esse e-mail e já cai no grupo.', invite_sent: 'Convite salvo para {email}.',
    or: 'ou', price_split_v: '{v} por vaga · {total}/mês',

    nav_explore: 'Explorar', explore_cta: 'Explorar grupos', category: 'Categoria', use_custom: 'Usar “{x}”',
    per_seat_preview: '{v} por vaga · dividido em {n} vagas',
    additional_seats: 'Vagas adicionais',
    per_seat_preview_all: '{v} por vaga · {total} vagas no total (1 sua + {add} adicionais, todos pagam)',
    per_seat_preview_exempt: '{v} por vaga · {total} vagas no total (1 sua isenta + {paying} pagantes)',
    seats_total_hint: 'Total no grupo: {total} vagas (1 sua como admin + {add} adicionais)',
    owner_exempt_toggle: 'Admin não entra no rateio',
    owner_exempt_hint: 'Você continua ocupando 1 vaga, mas o valor mensal é diluído só nas {n} vagas adicionais.',
    split_exempt_note: 'dividido em {n} vagas pagantes (admin isento)',
    seats_breakdown: '1 admin + {add} adicionais',
    split_mode: 'Rateio',
    split_exempt_short: '{n} vagas pagantes (admin isento)',
    split_all_short: 'Todas as {n} vagas pagam',
    search: 'Buscar',
    list_toggle: 'Mostrar na vitrine', list_toggle_hint: 'Quem está logado no QuotaVisor encontra o grupo e pede para entrar. Você aprova cada pedido.',
    description: 'Descrição', description_ph: 'Regras do grupo, como o acesso é entregue, como pagar a sua parte…',
    err_seats_range: 'As vagas adicionais devem ficar entre 1 e 19 (2 a 20 no total).', err_seats_below_used: 'O grupo já tem mais gente que isso.',
    cat_all: 'Todas', cat_assistants: 'Chat e assistentes', cat_coding: 'Programação', cat_image: 'Imagem', cat_video: 'Vídeo', cat_audio: 'Voz e música',
    cat_writing: 'Escrita', cat_research: 'Pesquisa e estudo', cat_productivity: 'Produtividade', cat_other: 'Outros',
    mk_title: 'O que está procurando?', mk_search_ph: 'Busque por grupo, plano ou ferramenta', mk_categories: 'Categorias',
    mk_end: 'Acabaram os grupos para esta pesquisa. Que tal criar o seu e começar a dividir?', mk_none: 'Ainda não há grupos aqui. Seja o primeiro a criar.',
    mk_seats: '{n} vagas', mk_last_seat: '1 última vaga', mk_full: 'Sem vagas', mk_full_pill: 'Lotado', mk_open: 'Com vagas',
    mk_member: 'Você participa', mk_pending: 'Pedido enviado', mk_price_free: 'Grátis', mk_per_month: '/mês', mk_per_seat: 'Por vaga',
    mk_back: 'Voltar para a vitrine', mk_gone: 'Grupo indisponível', mk_gone_body: 'Ele pode ter saído da vitrine ou sido removido.',
    mk_owner: 'Dono', mk_listed: 'Na vitrine', mk_no_desc: 'Sem descrição ainda.',
    mk_total: 'Plano de {v} dividido em {n} vagas',
    mk_total_exempt: 'Plano de {v} dividido em {n} vagas pagantes (organizador isento)',
    mk_open_group: 'Abrir grupo', mk_pending_body: 'Aguardando o dono aprovar.', mk_cancel: 'Cancelar pedido',
    mk_request: 'Pedir para entrar', mk_note: 'O QuotaVisor não vende nem cobra vagas. Se houver valor, ele é combinado direto com o dono.',
    mk_request_title: 'Pedir para entrar em {name}', mk_request_sub: 'O dono recebe seu pedido e decide.',
    mk_contact: 'Contato (opcional)', mk_contact_ph: 'WhatsApp, Telegram…', mk_message: 'Mensagem (opcional)', mk_message_ph: 'Apresente-se e conte como vai usar',
    mk_privacy: 'Seu nome e e-mail da conta (e o contato, se informar) aparecem para o dono do grupo.', mk_send: 'Enviar pedido',
    rq_title: 'Pedidos para entrar', rq_sub: 'Pessoas da vitrine querendo uma vaga', rq_approve: 'Aprovar', rq_decline: 'Recusar',
    rq_confirm_decline: 'Recusar o pedido de {name}?',
    notif_requests: '{n} pessoas pediram para entrar', notif_requests_1: '1 pessoa pediu para entrar', notif_approved: 'Seu pedido foi aprovado', notif_declined: 'Seu pedido foi recusado',
    err_not_listed: 'Este grupo não está na vitrine.', err_already_member: 'Você já está neste grupo.', err_request_limit: 'Você tem pedidos demais em aberto.',
    err_rate_limited: 'Pedidos demais hoje. Tente amanhã.', err_request_closed: 'Este pedido já foi respondido.',
    settings_title: 'Configurações do grupo', settings_name: 'Nome do grupo', plan: 'Plano', max_members: 'Vagas', adm_saved: 'Salvo',
    plan_info: 'Plano e número de vagas', plan_info_hint: 'Precisa de mais vagas ou mais grupos? Fale com a gente.',

    join_title: 'Você foi convidado', join_sub: 'Entre no grupo para ocupar uma vaga e acompanhar o rateio.',
    join_btn: 'Entrar no grupo', join_open: 'Abrir grupo', join_already: 'Você já está neste grupo.',
    join_invalid: 'Este link de convite não vale mais. Peça um novo ao admin do grupo.', join_full: 'Este grupo está sem vagas livres agora.',

    account_title: 'Sua conta', signed_in_as: 'Conectado como',

    adm_title: 'Super admin', adm_users: 'Usuários', adm_users_7d: 'Novos usuários (7d)', adm_ws: 'Grupos', adm_members: 'Membros ativos',
    adm_owner: 'Dono', adm_status: 'Situação', col_created: 'Criado em',
    adm_audit: 'Log de auditoria', team_name: 'Grupo', tab_members_short: 'Membros',
    st_active: 'Ativo', st_suspended: 'Suspenso',
    plan_pilot: 'Piloto', plan_solo: 'Solo', plan_group: 'Grupo', plan_company: 'Empresa',

    err_generic: 'Algo deu errado. Tente de novo.', err_forbidden: 'Você não tem permissão para isso.',
    err_seat_limit: 'Todas as vagas estão ocupadas. Remova alguém ou aumente as vagas.',
    err_already_member: 'Essa pessoa já está no grupo.', err_workspace_limit: 'Você pode ser dono de até 3 grupos.',
    err_name_required: 'Digite um nome.',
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
