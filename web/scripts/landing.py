#!/usr/bin/env python3
"""Gera web/index.html (EN) e web/pt/index.html (PT) a partir do mesmo modelo."""
import json, sys, html, os

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")

ICON = {
    'seats': '<path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    'compass': '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    'link': '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    'wallet': '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><path d="M16 14h.01"/>',
    'check': '<path d="M20 6L9 17l-5-5"/>',
    'shield': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'arrow': '<path d="M5 12h14M12 5l7 7-7 7"/>',
    'usercheck': '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M17 11l2 2 4-4"/>',
}
svg = lambda k: f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICON[k]}</svg>'

LOGO = ('<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0" stop-color="#14b8a6"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs>'
        '<rect width="32" height="32" rx="9" fill="url(#g)"/><path d="M7 20a9 9 0 0 1 18 0" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>'
        '<path d="M16 20l5-6" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="16" cy="20" r="2.5" fill="#fff"/></svg>')

L = {
  'en': dict(
    lang='en', home='/', other='/pt/', other_lang='pt-BR', other_label='Português', og_locale='en_US', og_alt='pt_BR',
    title='QuotaVisor — split AI subscriptions in groups with clear seat control',
    desc='Organize shared AI plans in groups with seats, showcase and transparent cost splitting. Exclude the organizer from the split or split across everyone.',
    og_title='QuotaVisor — shared AI plans, organized by seats',
    og_desc='Create groups with seats, publish to the showcase, approve requests and split the monthly cost cleanly.',
    nav=['How it works', 'Features', 'Transparency', 'Pricing', 'FAQ'], signin='Sign in', cta='Create free group', cta_explore='Explore groups',
    eyebrow_b='New', eyebrow='Shared AI groups & seats',
    h1='Split AI subscriptions. <em>Control every seat cleanly.</em>',
    lead='QuotaVisor organizes shared AI plans into groups with seats. Set additional spots, choose whether the admin pays or is exempt, and manage join requests in one place.',
    notes=['1 group free forever', 'No card needed', '100% in the browser'],
    mock=dict(
      name='Antigravity Family', role='Owner', seats='3 of 6 seats · 3 available',
      split_label='Split: 5 paying seats (admin exempt)', plan_total='Plan: $200/mo',
      status='Active · open seats', price='$40/seat',
      pool='Members in this group',
      members=[('AL', '#0d9488', 'Alex (Admin)', 'Exempt'), ('AN', '#4f46e5', 'Ana Lima', '$40/mo'), ('BR', '#db2777', 'Bruno Reis', '$40/mo')],
      toast='2 join requests', toast_s='People from the showcase waiting for approval',
    ),
    strip='Built for sharing plans like', chips=['Google AI Ultra', 'Claude Max', 'ChatGPT Pro · Cursor · Midjourney'],
    how_k='How it works', how_h='From messy spreadsheets to an organized group in 2 minutes',
    how_sub='No more confusion over how many spots are left or how much each person owes.',
    steps=[('Create the group', 'Pick the AI plan, set the monthly cost and choose the additional seats (besides yours as admin).'),
           ('Invite or list in showcase', 'Share a private invite link or publish the group in the QuotaVisor showcase to fill open seats.'),
           ('Approve and manage seats', 'Review join requests, track occupied vs. free seats and keep group rules visible to everyone.')],
    feat_k='Features', feat_h='Everything a shared subscription group needs', feat_sub='Made for organizers who manage seats and for members looking for a fair split.',
    feats=[('seats', 'Additional seats, crystal clear', 'The admin automatically holds 1 seat, and you choose how many extra seats to open — no off-by-one confusion.'),
           ('wallet', 'Flexible cost splitting', 'Divide the monthly plan across everyone or turn on "Admin exempt" so your share is split among members.'),
           ('compass', 'Group showcase', 'List your group so logged-in QuotaVisor users can find it by category and ask to join.'),
           ('usercheck', 'Approval before joining', 'See the requester name, email, contact and intro message before accepting them into a seat.'),
           ('link', 'Instant invite links', 'Send a direct link for friends or teammates to join right away. Reset the link anytime.'),
           ('shield', 'Billing alerts via WhatsApp & email (soon)', 'Track who paid each month and automate payment reminders via WhatsApp and email on paid plans.')],
    trans_k='Transparency', trans_h='Clear math for organizers and members.',
    trans_sub='Every group shows the exact seat count and split rule upfront, before anyone asks to join.',
    trans_ok=[('Admin seat accounted for:', 'when you open 5 additional seats, the group has 6 total seats (1 yours + 5 for members).'),
              ('Admin-exempt option:', 'keep 1 seat to manage the plan and split the bill across the 5 paying spots.'),
              ('Full control:', 'remove members, change roles or rotate your invite link whenever you need.')],
    trans_no=[('No hidden platform fee:', 'QuotaVisor does not mark up seats or process payments between members.')],
    ex_title='Example: Antigravity Family', ex_sub='Google AI Ultra · $200/mo · 6 seats total',
    ex_rows=[('Your seat (Admin)', 'Exempt from split'), ('5 additional seats', '$40/mo each'), ('Total collected', '$200/mo (100% covered)')],
    price_k='Pricing', price_h='Start free with 1 group. Scale when you run more.',
    price_sub='Create 1 group for free forever. Upgrade to Organizer (up to 3) or Pro when you manage more groups.',
    plans=[
      dict(name='Free', amount='$0', per='forever · 1 group as owner',
           items=['1 active group as organizer', 'Join unlimited groups', 'Up to 20 seats per group', 'Admin-exempt split option', 'Monthly payment tracking & Pix'],
           btn='Create free group', href='/app/', primary=False, badge=None),
      dict(name='Organizer', amount='$5', per='per month · up to 3 groups',
           items=['Up to 3 active groups', 'Everything in Free', 'Payment tracking & email reminders (soon)', 'WhatsApp billing integration (soon)', 'Priority showcase visibility'],
           btn='Get started', href='/app/', primary=True, badge='Popular'),
      dict(name='Pro', amount='$12', per='per month · unlimited groups',
           items=['More than 3 active groups', 'Everything in Organizer', 'Automated WhatsApp & email billing', 'Monthly payment status & history', 'Priority support'],
           btn='Talk to us', href='/app/', primary=False, badge='Coming soon'),
    ],
    faq_h='Questions',
    faq=[('Do members need to install anything?', 'No. Everything runs in the browser at QuotaVisor — no app or extra setup needed.'),
         ('How does the admin-exempt split work?', 'You set the additional seats for members and toggle "Exclude admin from split". You keep 1 seat to manage the subscription while the price is divided only among the additional seats.'),
         ('Does QuotaVisor process payments?', 'No. QuotaVisor calculates the per-seat split, stores your Pix/payment instructions privately for members, and tracks who paid each month.'),
         ('How many groups can I create for free?', 'You can organize 1 active group for free (and join as many groups as you want). Organizer unlocks up to 3 groups and Pro removes the limit.'),
         ('What happens when I remove someone or reset the invite link?', 'Their seat opens up immediately and old invite links stop working right away.')],
    final_h='Ready to organize your shared AI seats?', final_sub='Create your first group in under two minutes and invite your members.',
    foot='© 2026 QuotaVisor. Not affiliated with Google, Anthropic, OpenAI or Cursor.',
  ),
  'pt': dict(
    lang='pt-BR', home='/pt/', other='/', other_lang='en', other_label='English', og_locale='pt_BR', og_alt='en_US',
    title='QuotaVisor — controle de cotas e rateio para assinaturas de IA',
    desc='Organize assinaturas compartilhadas de IA em grupos com vagas, vitrine e rateio transparente. Escolha se o admin entra no rateio ou dilui o custo entre os membros.',
    og_title='QuotaVisor — controle de cotas para planos de IA em grupo',
    og_desc='Crie grupos com vagas adicionais, divulgue na vitrine, aprove pedidos e divida o valor mensal sem dor de cabeça.',
    nav=['Como funciona', 'Recursos', 'Transparência', 'Preços', 'Dúvidas'], signin='Entrar', cta='Criar grupo grátis', cta_explore='Explorar grupos',
    eyebrow_b='Novo', eyebrow='Controle de cotas em grupo',
    h1='Divida planos de IA em grupo. <em>Controle cada cota sem dor de cabeça.</em>',
    lead='O QuotaVisor organiza assinaturas compartilhadas de IA em grupos com vagas. Defina vagas adicionais, escolha se o admin paga ou fica isento e aprove pedidos num só lugar.',
    notes=['1 grupo grátis para sempre', 'Sem cartão de crédito', '100% no navegador'],
    mock=dict(
      name='Antigravity Family', role='Dono', seats='3 de 6 vagas · 3 disponíveis',
      split_label='Rateio: 5 vagas pagantes (admin isento)', plan_total='Plano: R$ 1.000/mês',
      status='Ativo · com vagas', price='R$ 200/vaga',
      pool='Cotas do grupo',
      members=[('AX', '#0d9488', 'Alex (Admin)', 'Isento'), ('AN', '#4f46e5', 'Ana Lima', 'R$ 200/mês'), ('BR', '#db2777', 'Bruno Reis', 'R$ 200/mês')],
      toast='2 pedidos para entrar', toast_s='Pessoas da vitrine aguardando sua aprovação',
    ),
    strip='Feito para dividir planos como', chips=['Google AI Ultra', 'Claude Max', 'ChatGPT Pro · Cursor · Midjourney'],
    how_k='Como funciona', how_h='Da bagunça no WhatsApp a um grupo organizado em 2 minutos',
    how_sub='Sem planilha, sem confusão sobre quantas vagas existem ou quanto cada membro deve pagar.',
    steps=[('Crie o grupo', 'Escolha a assinatura, informe o valor mensal, defina as vagas adicionais e marque se você entra no rateio.'),
           ('Divulgue ou convide', 'Mande o link de convite para conhecidos ou publique na vitrine do QuotaVisor para preencher as vagas.'),
           ('Aprove e gerencie cotas', 'Analise pedidos para entrar, acompanhe vagas ocupadas e mantenha as regras visíveis para todos.')],
    feat_k='Recursos', feat_h='Tudo que um grupo de cotas precisa', feat_sub='Feito para quem administra a assinatura e para quem busca uma vaga com segurança.',
    feats=[('seats', 'Vagas adicionais sem confusão', 'Você (admin) já ocupa 1 vaga automaticamente e escolhe quantas vagas adicionais quer abrir para membros.'),
           ('wallet', 'Rateio com admin isento', 'Divida entre todas as vagas ou ative "Admin não entra no rateio" para diluir o custo só entre os pagantes.'),
           ('compass', 'Vitrine de grupos', 'Mostre seu grupo na vitrine para quem está logado encontrar por categoria e pedir para entrar.'),
           ('usercheck', 'Aprovação em 1 clique', 'Veja nome, e-mail, contato e mensagem de apresentação antes de aprovar qualquer pessoa no grupo.'),
           ('link', 'Link de convite direto', 'Compartilhe um link único para amigos ocuparem uma vaga livre. Gere um novo link a qualquer momento.'),
           ('shield', 'Cobranças por WhatsApp e e-mail (em breve)', 'Controle quem pagou no mês e automatize lembretes de cobrança via WhatsApp e e-mail nos planos pagos.')],
    trans_k='Transparência', trans_h='Conta fechada e clara para dono e membros.',
    trans_sub='Cada grupo mostra exatamente quantas vagas existem e como o rateio é calculado antes de qualquer pedido.',
    trans_ok=[('Vaga do admin considerada:', 'ao abrir 5 vagas adicionais, o grupo tem 6 vagas no total (1 sua + 5 para membros).'),
              ('Opção de admin isento:', 'fique com 1 vaga para gerenciar a conta e divida o valor só entre as 5 vagas pagantes.'),
              ('Controle total:', 'remova membros, promova admins ou troque o link de convite quando quiser.')],
    trans_no=[('Sem taxa escondida:', 'o QuotaVisor não cobra comissão por vaga nem retém dinheiro entre participantes.')],
    ex_title='Exemplo: Antigravity Family', ex_sub='Google AI Ultra · R$ 1.000/mês · 6 vagas no total',
    ex_rows=[('Sua vaga (Admin)', 'Isenta do rateio'), ('5 vagas adicionais', 'R$ 200/mês cada'), ('Total rateado', 'R$ 1.000/mês (100% coberto)')],
    price_k='Preços', price_h='Comece grátis com 1 grupo. Escale quando precisar de mais.',
    price_sub='1 grupo grátis para sempre. Passe para Organizador (até 3) ou Pro quando administrar mais grupos.',
    plans=[
      dict(name='Grátis', amount='R$ 0', per='para sempre · 1 grupo como dono',
           items=['1 grupo ativo como organizador', 'Participe de quantos grupos quiser', 'Até 20 vagas no grupo', 'Rateio com admin isento', 'Controle de pagamentos e Pix'],
           btn='Criar grupo grátis', href='/app/', primary=False, badge=None),
      dict(name='Organizador', amount='R$ 19', per='por mês · até 3 grupos',
           items=['Até 3 grupos ativos como dono', 'Tudo do plano Grátis', 'Gestão de cobranças por e-mail (em breve)', 'Integração com WhatsApp para avisos (em breve)', 'Destaque na vitrine'],
           btn='Começar agora', href='/app/', primary=True, badge='Mais popular'),
      dict(name='Pro', amount='R$ 49', per='por mês · mais de 3 grupos',
           items=['Grupos ilimitados como dono', 'Tudo do plano Organizador', 'Cobrança automática via WhatsApp e e-mail', 'Controle de pagamentos e inadimplência', 'Suporte prioritário'],
           btn='Falar com a gente', href='/app/', primary=False, badge='Em breve'),
    ],
    faq_h='Dúvidas',
    faq=[('Os membros precisam instalar alguma coisa?', 'Não. Tudo funciona direto no navegador pelo QuotaVisor — ninguém precisa instalar nada no computador.'),
         ('Como funciona o rateio sem o admin pagar?', 'Você define quantas vagas adicionais quer abrir e ativa "Admin não entra no rateio". Você continua ocupando 1 vaga para administrar o plano, e o valor é dividido só entre os pagantes.'),
         ('O QuotaVisor processa pagamentos?', 'Não. O QuotaVisor calcula o valor por vaga, exibe sua chave Pix com segurança só para os membros e controla quem já pagou no mês.'),
         ('Quantos grupos posso criar de graça?', 'Você pode criar 1 grupo ativo grátis (e participar de quantos grupos quiser). O plano Organizador libera até 3 grupos e o Pro libera grupos ilimitados.'),
         ('O que acontece quando removo alguém ou troco o link?', 'A vaga volta a ficar disponível na hora e links antigos param de funcionar imediatamente.')],
    final_h='Pronto para organizar as cotas do seu grupo?', final_sub='Crie seu grupo em menos de dois minutos e preencha as vagas sem dor de cabeça.',
    foot='© 2026 QuotaVisor. Sem vínculo com Google, Anthropic, OpenAI ou Cursor.',
  ),
}

def page(c):
    e = html.escape
    m = c['mock']
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in c['faq']]}
    app_ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": "QuotaVisor",
              "applicationCategory": "BusinessApplication", "operatingSystem": "Web",
              "description": c['desc'], "url": "https://quotavisor.com" + c['home'],
              "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}}
    anchors = ['how', 'features', 'transparency', 'pricing', 'faq']
    nav = '\n        '.join(f'<a href="#{a}">{e(n)}</a>' for a, n in zip(anchors, c['nav']))
    notes = ''.join(f'<span>{svg("check")}{e(n)}</span>' for n in c['notes'])
    chips_c = ['#7c3aed', '#0d9488', '#4f46e5']
    chips = ''.join(f'<span class="chip"><i style="background:{col}"></i>{e(x)}</span>' for x, col in zip(c['chips'], chips_c))
    steps = '\n'.join(f'          <div class="step"><span class="n">{i}</span><h3>{e(h)}</h3><p>{e(p)}</p></div>' for i, (h, p) in enumerate(c['steps'], 1))
    feats = '\n'.join(f'          <article class="card"><div class="ico c{i}">{svg(k)}</div><h3>{e(h)}</h3><p>{e(p)}</p></article>' for i, (k, h, p) in enumerate(c['feats'], 1))
    ok = ''.join(f'<li><b>{e(a)}</b> {e(b)}</li>' for a, b in c['trans_ok'])
    no = ''.join(f'<li><b>{e(a)}</b> {e(b)}</li>' for a, b in c['trans_no'])
    ex_rows = ''.join(f'<div class="q-top"><span>{e(k)}</span><b>{e(v)}</b></div>' for k, v in c['ex_rows'])
    members_html = ''.join(
        f'<div class="prow"><i style="background:{col}">{e(ini)}</i><span>{e(name)}</span><small>{e(val)}</small></div>'
        for ini, col, name, val in m['members']
    )
    plans = ''
    for p in c['plans']:
        items = ''.join(f'<li>{e(x)}</li>' for x in p['items'])
        badge = f' <span class="badge">{e(p["badge"])}</span>' if p['badge'] else ''
        plans += f'''
          <article class="card plan{' featured' if p['primary'] else ''}">
            <h3>{e(p['name'])}{badge}</h3>
            <div class="amount">{e(p['amount'])}</div>
            <div class="per">{e(p['per'])}</div>
            <ul class="checks">{items}</ul>
            <a class="btn {'btn-primary' if p['primary'] else 'btn-ghost'}" href="{p['href']}">{e(p['btn'])}</a>
          </article>'''
    faq = '\n'.join(f'          <details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in c['faq'])
    return f'''<!doctype html>
<html lang="{c['lang']}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{e(c['title'])}</title>
  <meta name="description" content="{e(c['desc'])}" />
  <link rel="canonical" href="https://quotavisor.com{c['home']}" />
  <link rel="alternate" hreflang="en" href="https://quotavisor.com/" />
  <link rel="alternate" hreflang="pt-BR" href="https://quotavisor.com/pt/" />
  <link rel="alternate" hreflang="x-default" href="https://quotavisor.com/" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <meta name="theme-color" content="#ffffff" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="QuotaVisor" />
  <meta property="og:title" content="{e(c['og_title'])}" />
  <meta property="og:description" content="{e(c['og_desc'])}" />
  <meta property="og:url" content="https://quotavisor.com{c['home']}" />
  <meta property="og:locale" content="{c['og_locale']}" />
  <meta property="og:locale:alternate" content="{c['og_alt']}" />
  <meta name="twitter:card" content="summary" />
  <link rel="stylesheet" href="/src/site.css" />
  <script type="application/ld+json">{json.dumps(app_ld, ensure_ascii=False)}</script>
  <script type="application/ld+json">{json.dumps(faq_ld, ensure_ascii=False)}</script>
</head>
<body>
  <header class="nav">
    <div class="wrap">
      <a class="brand" href="{c['home']}" aria-label="QuotaVisor">{LOGO} QuotaVisor</a>
      <nav aria-label="Main">
        {nav}
      </nav>
      <div class="nav-right">
        <a class="lang" href="{c['other']}" hreflang="{c['other_lang']}" lang="{c['other_lang']}">{c['other_label']}</a>
        <a class="signin" href="/app/">{e(c['signin'])}</a>
        <a class="btn btn-primary btn-sm" href="/app/">{e(c['cta'])}</a>
      </div>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="wrap">
        <div>
          <span class="eyebrow"><b>{e(c['eyebrow_b'])}</b>{e(c['eyebrow'])}</span>
          <h1>{c['h1']}</h1>
          <p class="lead">{e(c['lead'])}</p>
          <div class="ctas">
            <a class="btn btn-primary" href="/app/">{svg('plus')}{e(c['cta'])}</a>
            <a class="btn btn-ghost" href="/app/#/explorar">{svg('compass')}{e(c['cta_explore'])}</a>
          </div>
          <p class="note">{notes}</p>
        </div>
        <div class="stage" aria-hidden="true">
          <div class="gcard">
            <div class="gc-head">
              <span class="gc-ico">AF</span>
              <div><b>{e(m['name'])}</b><span class="tags"><span class="tag v">Google AI Ultra</span><span class="tag">{e(m['role'])}</span></span></div>
            </div>
            <div class="seats"><span class="av"><i style="background:#0d9488">AX</i><i style="background:#4f46e5">AN</i><i style="background:#db2777">BR</i><i class="free">+</i><i class="free">+</i></span>{e(m['seats'])}</div>
            <div class="quotas">
              <div class="q-top"><span>{e(m['plan_total'])}</span></div>
              <div class="q-top"><span>{e(m['split_label'])}</span></div>
            </div>
            <div class="gc-foot"><span class="pill">{e(m['status'])}</span><span class="price">{e(m['price'])}</span></div>
          </div>
          <div class="float pool">
            <h4>{e(m['pool'])}</h4>
            {members_html}
          </div>
          <div class="float toast"><span>{svg('usercheck')}</span><div><b>{e(m['toast'])}</b><small>{e(m['toast_s'])}</small></div></div>
        </div>
      </div>
    </section>

    <div class="strip"><div class="wrap"><span>{e(c['strip'])}</span>{chips}</div></div>

    <section id="how">
      <div class="wrap">
        <div class="center"><span class="kicker">{e(c['how_k'])}</span><h2>{e(c['how_h'])}</h2><p class="sub">{e(c['how_sub'])}</p></div>
        <div class="steps">
{steps}
        </div>
      </div>
    </section>

    <section id="features" class="alt">
      <div class="wrap">
        <div class="center"><span class="kicker">{e(c['feat_k'])}</span><h2>{e(c['feat_h'])}</h2><p class="sub">{e(c['feat_sub'])}</p></div>
        <div class="grid3">
{feats}
        </div>
      </div>
    </section>

    <section id="transparency">
      <div class="wrap split">
        <div>
          <span class="kicker">{e(c['trans_k'])}</span>
          <h2>{e(c['trans_h'])}</h2>
          <p class="sub">{e(c['trans_sub'])}</p>
          <ul class="checks">{ok}</ul>
          <ul class="checks never" style="margin-top:16px">{no}</ul>
        </div>
        <div class="privacy-box">
          <div class="gc-head">
            <span class="gc-ico">AF</span>
            <div><b>{e(c['ex_title'])}</b><span class="tags"><span class="tag v">{e(c['ex_sub'])}</span></span></div>
          </div>
          <div class="quotas">
            {ex_rows}
          </div>
        </div>
      </div>
    </section>

    <section id="pricing" class="alt">
      <div class="wrap">
        <div class="center"><span class="kicker">{e(c['price_k'])}</span><h2>{e(c['price_h'])}</h2><p class="sub">{e(c['price_sub'])}</p></div>
        <div class="plans">{plans}
        </div>
      </div>
    </section>

    <section id="faq">
      <div class="wrap">
        <div class="center"><h2>{e(c['faq_h'])}</h2></div>
        <div class="faq">
{faq}
        </div>
      </div>
    </section>

    <section class="cta-final">
      <div class="wrap">
        <div class="cta-box">
          <h2>{e(c['final_h'])}</h2>
          <p class="sub">{e(c['final_sub'])}</p>
          <div class="ctas">
            <a class="btn btn-primary" href="/app/">{svg('plus')}{e(c['cta'])}</a>
            <a class="btn btn-ghost" href="/app/#/explorar">{svg('compass')}{e(c['cta_explore'])}</a>
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="wrap">
      <span>{e(c['foot'])}</span>
      <nav aria-label="Footer">
        <a href="/app/#/explorar">{e(c['cta_explore'])}</a>
        <a href="{c['other']}" hreflang="{c['other_lang']}">{c['other_label']}</a>
        <a href="/app/">{e(c['signin'])}</a>
      </nav>
    </div>
  </footer>
</body>
</html>
'''

open(f'{OUT}/index.html', 'w').write(page(L['en']))
open(f'{OUT}/pt/index.html', 'w').write(page(L['pt']))
print('ok')
