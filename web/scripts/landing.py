#!/usr/bin/env python3
"""Gera web/index.html (EN) e web/pt/index.html (PT) a partir do mesmo modelo."""
import json, sys, html

import os
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
GH = 'https://github.com/alexrocha161010/quotaguard'

ICON = {
    'seats': '<path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    'gauge': '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
    'pool': '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    'wallet': '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><path d="M16 14h.01"/>',
    'bell': '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    'lock': '<rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'check': '<path d="M20 6L9 17l-5-5"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'arrow': '<path d="M5 12h14M12 5l7 7-7 7"/>',
    'download': '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    'alert': '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
}
svg = lambda k: f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICON[k]}</svg>'

LOGO = ('<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0" stop-color="#14b8a6"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs>'
        '<rect width="32" height="32" rx="9" fill="url(#g)"/><path d="M7 20a9 9 0 0 1 18 0" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>'
        '<path d="M16 20l5-6" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="16" cy="20" r="2.5" fill="#fff"/></svg>')

L = {
  'en': dict(
    lang='en', home='/', other='/pt/', other_lang='pt-BR', other_label='Português', og_locale='en_US', og_alt='pt_BR', currency='$',
    title='QuotaVisor — share AI plans in groups and see who uses the quota',
    desc='Organize shared AI plans in groups with seats. See the weekly and 5-hour quota live, who is using how much of the pool, and the price per seat. Free local plugin for Antigravity.',
    og_title='QuotaVisor — shared AI plans, without the guesswork',
    og_desc='Groups with seats, live quota for everyone and who is using how much of the pool.',
    nav=['How it works', 'Features', 'Privacy', 'Pricing', 'FAQ'], signin='Sign in', cta='Create a free group', cta_plugin='Install the free plugin',
    eyebrow_b='New', eyebrow='Groups with shared seats',
    h1='Share your AI plan with the team. <em>Know who uses the quota.</em>',
    lead='QuotaVisor turns a shared AI subscription into a group with seats. Everyone sees the weekly and 5-hour quota live, who is using how much of the pool, and the price per seat.',
    notes=['Free in early access', 'No card needed', 'Only numbers leave your machine'],
    mock=dict(name='Dev team Ultra', role='Owner', seats='3 of 5 seats · 2 available', weekly='Weekly', five='5h', left='{n}% left',
              status='Active · healthy quota', price='$50/seat', pool='Who is using the pool', toast='5h quota at 18%', toast_s='Bruno used 33% of the pool today'),
    strip='Made for teams on', chips=['Google AI Ultra', 'Google AI Pro', 'Gemini · Claude · GPT in Antigravity'],
    how_k='How it works', how_h='From shared login chaos to a clear group in 3 minutes',
    how_sub='No spreadsheets, no "who burned the quota?" messages. Everyone sees the same numbers.',
    steps=[('Create the group', 'Name it, pick the shared plan, set the monthly price. Seats show up ready to fill.'),
           ('Invite people', 'Share an invite link or invite by e-mail. Each person takes a seat.'),
           ('Connect the plugin', 'Each member pastes a key into the free QuotaGuard plugin. Usage and quota appear live.')],
    feat_k='Features', feat_h='Everything a shared plan needs', feat_sub='Built for owners who share a subscription and for the people who use a seat.',
    feats=[('seats', 'Groups with seats', 'Like a shared subscription: see who is in, which seats are free and who is pending.'),
           ('gauge', 'Weekly and 5-hour quota, live', 'The account quota is read automatically, so everyone knows how much is left in each window.'),
           ('pool', 'Who is using the pool', 'Each member\'s share of the tokens, with the model they use most. No more guessing.'),
           ('wallet', 'Price per seat', 'Enter the monthly price and QuotaVisor splits it across the seats for you.'),
           ('bell', 'Alerts before it runs out', 'In-chat warnings and notifications when the quota drops, so nobody hits the wall mid-task.'),
           ('lock', 'Private by design', 'Only numbers leave the machine, and only after you connect a key. Never code or prompts.')],
    priv_k='Privacy', priv_h='Numbers only. Never your work.',
    priv_sub='The free plugin never sends anything. In a group it sends a small summary every few minutes, and only after you connect a key.',
    priv_ok=[('What is sent:', 'token counts, model name, task type, time and quota percentage.'),
             ('Keys you control:', 'each machine has its own key, stored hashed and revocable at any time.'),
             ('Locked down:', 'members see only their own usage; owners and admins see the group.')],
    priv_no=[('Never sent:', 'prompts, conversation text, code, file names or paths.')],
    payload_c='// everything one machine sends',
    price_k='Pricing', price_h='Start free. Bring the group when you need it.', price_sub='The plugin is free forever. Groups are free during early access.',
    plans=[dict(name='Plugin', amount='$0', per='forever · open source (MIT)', items=['Usage by model, task and project', 'Weekly and 5-hour quota', 'In-chat and system alerts', '100% local, no account'], btn='Install the plugin', href=GH, primary=False, badge=None),
           dict(name='Groups', amount='Free', per='during early access · up to 6 seats', items=['Everything in Plugin', 'Groups with seats and invite links', 'Live quota for every member', 'Who is using the pool', 'Price per seat'], btn='Create a free group', href='/app/', primary=True, badge='Early access')],
    faq_h='Questions',
    faq=[('Which editors does QuotaVisor support?', 'Antigravity today. Other AI editors are on the roadmap.'),
         ('Does QuotaVisor read my code or prompts?', 'No. The plugin keeps everything on your machine. In a group it sends only numbers: token counts, model, task type, time and quota percentage.'),
         ('How does the price per seat work?', 'You enter the monthly price of the plan and QuotaVisor divides it by the number of seats. It is a reference for the group: QuotaVisor does not handle payments.'),
         ('Who is responsible for how a shared plan is used?', 'The group owner. Follow the terms of your AI provider when sharing access.'),
         ('What happens when I remove a member?', 'Their seat is freed and their collector keys stop working right away.'),
         ('Is the plugin really free?', 'Yes. It is open source under the MIT license and works fully offline.')],
    final_h='See your next quota wall coming', final_sub='Create a group in a minute and invite your team with a link.',
    foot='© 2026 QuotaVisor. Not affiliated with Google, Anthropic, OpenAI or Antigravity.',
  ),
  'pt': dict(
    lang='pt-BR', home='/pt/', other='/', other_lang='en', other_label='English', og_locale='pt_BR', og_alt='en_US', currency='R$',
    title='QuotaVisor — divida planos de IA em grupos e veja quem usa a cota',
    desc='Organize planos de IA compartilhados em grupos com vagas. Veja a cota semanal e de 5 horas ao vivo, quem está usando quanto do pool e o valor por vaga. Plugin local gratuito para Antigravity.',
    og_title='QuotaVisor — planos de IA compartilhados, sem adivinhação',
    og_desc='Grupos com vagas, cota ao vivo para todos e quem está usando quanto do pool.',
    nav=['Como funciona', 'Recursos', 'Privacidade', 'Preços', 'Dúvidas'], signin='Entrar', cta='Criar grupo grátis', cta_plugin='Instalar plugin gratuito',
    eyebrow_b='Novo', eyebrow='Grupos com vagas compartilhadas',
    h1='Divida seu plano de IA com o time. <em>Saiba quem usa a cota.</em>',
    lead='O QuotaVisor transforma uma assinatura de IA compartilhada num grupo com vagas. Todo mundo vê a cota semanal e de 5 horas ao vivo, quem está usando quanto do pool e o valor por vaga.',
    notes=['Grátis no acesso antecipado', 'Sem cartão', 'Só números saem da sua máquina'],
    mock=dict(name='Time Dev Ultra', role='Dono', seats='3 de 5 vagas · 2 disponíveis', weekly='Semanal', five='5h', left='{n}% restante',
              status='Ativo · cota saudável', price='R$ 250/vaga', pool='Quem está usando o pool', toast='Cota 5h em 18%', toast_s='Bruno usou 33% do pool hoje'),
    strip='Feito para times que usam', chips=['Google AI Ultra', 'Google AI Pro', 'Gemini · Claude · GPT no Antigravity'],
    how_k='Como funciona', how_h='Do login compartilhado bagunçado a um grupo claro em 3 minutos',
    how_sub='Sem planilha, sem mensagem de "quem acabou com a cota?". Todo mundo vê os mesmos números.',
    steps=[('Crie o grupo', 'Dê um nome, escolha o plano compartilhado e informe o valor mensal. As vagas aparecem prontas.'),
           ('Convide as pessoas', 'Compartilhe um link de convite ou convide por e-mail. Cada pessoa ocupa uma vaga.'),
           ('Conecte o plugin', 'Cada membro cola uma chave no plugin gratuito QuotaGuard. Consumo e cota aparecem ao vivo.')],
    feat_k='Recursos', feat_h='Tudo que um plano compartilhado precisa', feat_sub='Feito para quem divide uma assinatura e para quem ocupa uma vaga.',
    feats=[('seats', 'Grupos com vagas', 'Como uma assinatura compartilhada: veja quem está dentro, quais vagas estão livres e quem está pendente.'),
           ('gauge', 'Cota semanal e de 5h, ao vivo', 'A cota da conta é lida automaticamente, então todos sabem quanto resta em cada janela.'),
           ('pool', 'Quem está usando o pool', 'A fatia de tokens de cada membro, com o modelo que mais usa. Sem adivinhação.'),
           ('wallet', 'Valor por vaga', 'Informe o valor mensal e o QuotaVisor divide pelas vagas para você.'),
           ('bell', 'Alertas antes de acabar', 'Avisos na conversa e notificações quando a cota cai, para ninguém bater no limite no meio da tarefa.'),
           ('lock', 'Privado por padrão', 'Só números saem da máquina, e só depois que você conecta uma chave. Nunca código ou prompts.')],
    priv_k='Privacidade', priv_h='Só números. Nunca o seu trabalho.',
    priv_sub='O plugin gratuito não envia nada. Num grupo ele manda um resumo pequeno a cada poucos minutos, e só depois que você conecta uma chave.',
    priv_ok=[('O que é enviado:', 'quantidade de tokens, nome do modelo, tipo de tarefa, horário e % de cota.'),
             ('Chaves sob seu controle:', 'cada máquina tem a própria chave, guardada com hash e revogável a qualquer momento.'),
             ('Fechado por padrão:', 'membros veem só o próprio uso; dono e admins veem o grupo.')],
    priv_no=[('Nunca é enviado:', 'prompts, texto das conversas, código, nomes ou caminhos de arquivos.')],
    payload_c='// tudo que uma máquina envia',
    price_k='Preços', price_h='Comece grátis. Traga o grupo quando precisar.', price_sub='O plugin é grátis para sempre. Grupos são grátis no acesso antecipado.',
    plans=[dict(name='Plugin', amount='R$ 0', per='para sempre · código aberto (MIT)', items=['Uso por modelo, tarefa e projeto', 'Cota semanal e de 5 horas', 'Alertas na conversa e no sistema', '100% local, sem conta'], btn='Instalar o plugin', href=GH, primary=False, badge=None),
           dict(name='Grupos', amount='Grátis', per='no acesso antecipado · até 6 vagas', items=['Tudo do Plugin', 'Grupos com vagas e link de convite', 'Cota ao vivo de cada membro', 'Quem está usando o pool', 'Valor por vaga'], btn='Criar grupo grátis', href='/app/', primary=True, badge='Acesso antecipado')],
    faq_h='Dúvidas',
    faq=[('Quais editores o QuotaVisor suporta?', 'O Antigravity hoje. Outros editores de IA estão no plano.'),
         ('O QuotaVisor lê meu código ou meus prompts?', 'Não. O plugin guarda tudo na sua máquina. Num grupo ele envia só números: tokens, modelo, tipo de tarefa, horário e % de cota.'),
         ('Como funciona o valor por vaga?', 'Você informa o valor mensal do plano e o QuotaVisor divide pelo número de vagas. É uma referência para o grupo: o QuotaVisor não processa pagamentos.'),
         ('Quem responde pelo uso de um plano compartilhado?', 'O dono do grupo. Siga os termos do seu provedor de IA ao compartilhar o acesso.'),
         ('O que acontece quando removo um membro?', 'A vaga fica livre e as chaves de coleta da pessoa param de funcionar na hora.'),
         ('O plugin é grátis mesmo?', 'Sim. É código aberto (licença MIT) e funciona 100% offline.')],
    final_h='Veja o limite da cota chegando antes de bater nele', final_sub='Crie um grupo em um minuto e convide o time com um link.',
    foot='© 2026 QuotaVisor. Sem vínculo com Google, Anthropic, OpenAI ou Antigravity.',
  ),
}

def page(c):
    e = html.escape
    m = c['mock']
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in c['faq']]}
    app_ld = {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "QuotaVisor",
              "applicationCategory": "DeveloperApplication", "operatingSystem": "macOS, Windows, Linux",
              "description": c['desc'], "url": "https://quotavisor.com" + c['home'],
              "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}}
    anchors = ['how', 'features', 'privacy', 'pricing', 'faq']
    nav = '\n        '.join(f'<a href="#{a}">{e(n)}</a>' for a, n in zip(anchors, c['nav']))
    notes = ''.join(f'<span>{svg("check")}{e(n)}</span>' for n in c['notes'])
    chips_c = ['#7c3aed', '#0d9488', '#4f46e5']
    chips = ''.join(f'<span class="chip"><i style="background:{col}"></i>{e(x)}</span>' for x, col in zip(c['chips'], chips_c))
    steps = '\n'.join(f'          <div class="step"><span class="n">{i}</span><h3>{e(h)}</h3><p>{e(p)}</p></div>' for i, (h, p) in enumerate(c['steps'], 1))
    feats = '\n'.join(f'          <article class="card"><div class="ico c{i}">{svg(k)}</div><h3>{e(h)}</h3><p>{e(p)}</p></article>' for i, (k, h, p) in enumerate(c['feats'], 1))
    ok = ''.join(f'<li><b>{e(a)}</b> {e(b)}</li>' for a, b in c['priv_ok'])
    no = ''.join(f'<li><b>{e(a)}</b> {e(b)}</li>' for a, b in c['priv_no'])
    plans = ''
    for p in c['plans']:
        items = ''.join(f'<li>{e(x)}</li>' for x in p['items'])
        badge = f' <span class="badge">{e(p["badge"])}</span>' if p['badge'] else ''
        rel = ' rel="noopener"' if p['href'].startswith('http') else ''
        plans += f'''
          <article class="card plan{' featured' if p['primary'] else ''}">
            <h3>{e(p['name'])}{badge}</h3>
            <div class="amount">{e(p['amount'])}</div>
            <div class="per">{e(p['per'])}</div>
            <ul class="checks">{items}</ul>
            <a class="btn {'btn-primary' if p['primary'] else 'btn-ghost'}" href="{p['href']}"{rel}>{e(p['btn'])}</a>
          </article>'''
    faq = '\n'.join(f'          <details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in c['faq'])
    left = lambda n: e(m['left'].format(n=n))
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
            <a class="btn btn-ghost" href="{GH}" rel="noopener">{svg('download')}{e(c['cta_plugin'])}</a>
          </div>
          <p class="note">{notes}</p>
        </div>
        <div class="stage" aria-hidden="true">
          <div class="gcard">
            <div class="gc-head">
              <span class="gc-ico">TU</span>
              <div><b>{e(m['name'])}</b><span class="tags"><span class="tag v">Google AI Ultra</span><span class="tag">{e(m['role'])}</span></span></div>
            </div>
            <div class="seats"><span class="av"><i style="background:#0d9488">AL</i><i style="background:#4f46e5">BR</i><i style="background:#db2777">CM</i><i class="free">+</i><i class="free">+</i></span>{e(m['seats'])}</div>
            <div class="quotas">
              <div><div class="q-top"><span>{e(m['weekly'])}</span><b class="ok">{left(72)}</b></div><div class="bar"><i style="width:72%"></i></div></div>
              <div><div class="q-top"><span>{e(m['five'])}</span><b class="warn">{left(18)}</b></div><div class="bar warn"><i style="width:18%"></i></div></div>
            </div>
            <div class="gc-foot"><span class="pill">{e(m['status'])}</span><span class="price">{e(m['price'])}</span></div>
          </div>
          <div class="float pool">
            <h4>{e(m['pool'])}</h4>
            <div class="prow"><i style="background:#0d9488">AL</i><span>Ana</span><small>57%</small><div class="bar brand"><i style="width:57%"></i></div></div>
            <div class="prow"><i style="background:#4f46e5">BR</i><span>Bruno</span><small>33%</small><div class="bar brand"><i style="width:33%"></i></div></div>
            <div class="prow"><i style="background:#db2777">CM</i><span>Carla</span><small>10%</small><div class="bar brand"><i style="width:10%"></i></div></div>
          </div>
          <div class="float toast"><span>{svg('alert')}</span><div><b>{e(m['toast'])}</b><small>{e(m['toast_s'])}</small></div></div>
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

    <section id="privacy">
      <div class="wrap split">
        <div>
          <span class="kicker">{e(c['priv_k'])}</span>
          <h2>{e(c['priv_h'])}</h2>
          <p class="sub">{e(c['priv_sub'])}</p>
          <ul class="checks">{ok}</ul>
          <ul class="checks never" style="margin-top:16px">{no}</ul>
        </div>
        <div class="privacy-box">
<pre class="payload"><span class="c">{e(c['payload_c'])}</span>
{{
  <span class="k">"model"</span>: <span class="s">"gemini-3-pro"</span>,
  <span class="k">"category"</span>: <span class="s">"code"</span>,
  <span class="k">"input_tokens"</span>: 1200,
  <span class="k">"output_tokens"</span>: 300,
  <span class="k">"bucket_start"</span>: <span class="s">"2026-12-06T12:00Z"</span>,
  <span class="k">"quota"</span>: {{ <span class="k">"weekly"</span>: 72.5 }}
}}</pre>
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
            <a class="btn btn-ghost" href="{GH}" rel="noopener">{svg('download')}{e(c['cta_plugin'])}</a>
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="wrap">
      <span>{e(c['foot'])}</span>
      <nav aria-label="Footer">
        <a href="{GH}" rel="noopener">GitHub</a>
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
