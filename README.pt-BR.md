# QuotaGuard

[English](README.md) · **Português**

Plugin para o **Antigravity** que mostra para onde estão indo seus tokens e avisa antes de a cota acabar.

- **Painel** com tokens por período, modelo, tipo de tarefa, projeto e conversa (com filtros e paginação).
- **Modelo pesado em tarefa leve**, conversas inchadas, retrabalho no mesmo arquivo, cache baixo.
- **Cota da conta** (semanal e 5h, por grupo de modelos) e quanto **esta máquina** usou em cada ciclo.
- **Avisos** dentro da conversa (não gastam tokens) e **notificação do sistema** quando a cota cai para 25% e 10%.
- **Plano** da conta (ex.: Google AI Ultra).
- **Atualização com um clique** pelo painel.
- Inglês e português, seguindo o idioma do sistema (dá para trocar no rodapé do painel).

Tudo roda na sua máquina. O plugin lê só números do histórico (tokens, modelo, horário, tipo de ferramenta);
nada do texto das conversas é guardado ou enviado para fora.

## Instalar

> **Mais fácil:** cole o link deste repositório no seu assistente de IA (Antigravity, Claude, ChatGPT…) e peça
> "instala isso pra mim". O roteiro para a IA está em [AGENTS.md](AGENTS.md).
>
> **Para assistentes de IA:** siga [AGENTS.md](AGENTS.md). Resumo: confira `node -v` (≥ 22.13), rode
> `npx -y https://codeload.github.com/alexrocha161010/quotaguard/tar.gz/refs/heads/main` (Windows: `npx.cmd`) e oriente o usuário a ativar o plugin em **Plugins → QuotaGuard**.


Requisitos: Antigravity e [Node.js](https://nodejs.org) 22.13 ou mais novo. Funciona em macOS, Windows e Linux.

```bash
npx -y https://codeload.github.com/alexrocha161010/quotaguard/tar.gz/refs/heads/main
```

O Antigravity encontra o plugin sozinho, sem reiniciar. Abra o painel **QuotaGuard** na barra lateral.
Quando uma IA roda o comando dentro do Antigravity, o instalador ainda confirma que o plugin carregou e está ativo.

## Atualizar

Quando sai versão nova, o painel mostra o botão **Atualizar**. Também dá para rodar o comando de instalação de novo.
O código novo carrega sozinho; se o painel pedir, feche e abra de novo.

## Remover

```bash
npx -y https://codeload.github.com/alexrocha161010/quotaguard/tar.gz/refs/heads/main --remove
```

O botão **Remove** do Antigravity também funciona.
Seus dados ficam em `~/.gemini/antigravity/plugin_data/quotaguard` (apague a pasta se quiser zerar).

## Internet

O plugin só acessa a internet para procurar atualização: lê a lista pública de versões (tags) deste repositório no máximo a cada 6 horas
e baixa a versão nova só quando você clica em **Atualizar**. Nada da sua máquina é enviado.

## Limitações

- A cota e o plano são lidos de uma API local não documentada do Antigravity; pode mudar sem aviso.
- A cota é da **conta inteira**. Se várias pessoas usam a mesma conta, o painel mostra só a parte desta máquina.
- Abrir uma conversa a partir do painel não é permitido pelo Antigravity; o painel mostra os detalhes no lugar.

## Desenvolvimento

```bash
git clone https://github.com/alexrocha161010/quotaguard.git && cd quotaguard
npm install
npm run build        # gera dist/painel.html
node install.mjs --link   # liga este clone no Antigravity (edições valem na hora)
```

Os textos ficam em [`shared/i18n.mjs`](shared/i18n.mjs). Para um idioma novo, copie o bloco `en`, traduza e adicione em `LANGS`.
