# QuotaGuard

Plugin para o **Antigravity** que mostra para onde estão indo seus tokens e avisa antes de a cota acabar.

- **Painel** com tokens por período, modelo, tipo de tarefa, projeto e conversa (com filtros e paginação).
- **Modelo pesado em tarefa leve**, conversas inchadas, retrabalho no mesmo arquivo, cache baixo.
- **Cota da conta** (semanal e 5h, por grupo de modelos) e quanto **esta máquina** usou em cada ciclo.
- **Avisos** dentro da conversa (não gastam tokens) e **notificação do sistema** quando a cota cai para 25% e 10%.
- **Plano** da conta (ex.: Google AI Ultra).

Tudo roda na sua máquina. O plugin lê só números do histórico (tokens, modelo, horário, tipo de ferramenta);
nada do texto das conversas é guardado ou enviado para fora.

## Instalar

Requisitos: Antigravity e [Node.js](https://nodejs.org) 22.13 ou mais novo.

```bash
git clone https://github.com/alexrocha161010/quotaguard.git ~/quotaguard
node ~/quotaguard/install.mjs
```

Depois, no Antigravity: **Plugins → QuotaGuard** (ative se estiver desligado) e abra o painel **QuotaGuard** na barra lateral.

Windows (PowerShell):

```powershell
git clone https://github.com/alexrocha161010/quotaguard.git $HOME\quotaguard
node $HOME\quotaguard\install.mjs
```

## Atualizar

```bash
cd ~/quotaguard && git pull
```

O código novo é recarregado sozinho; não precisa reiniciar o Antigravity.

## Remover

```bash
node ~/quotaguard/install.mjs --remove
```

Não use o botão **Remove** do Antigravity: o plugin é um atalho para a pasta clonada.
Seus dados ficam em `~/.gemini/antigravity/plugin_data/quotaguard` (apague a pasta se quiser zerar).

## Limitações

- A cota e o plano são lidos de uma API local não documentada do Antigravity; pode mudar sem aviso.
- A cota é da **conta inteira**. Se várias pessoas usam a mesma conta, o painel mostra só a parte desta máquina.
- Abrir uma conversa a partir do painel não é permitido pelo Antigravity; o painel mostra os detalhes no lugar.

## Desenvolvimento

```bash
npm install
npm run build   # gera dist/painel.html
```
