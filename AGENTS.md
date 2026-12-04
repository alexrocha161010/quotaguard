# QuotaGuard — instruções para assistentes de IA

Se o usuário colou o link deste repositório e pediu para instalar, siga estes passos.
Fale com ele em linguagem simples e no idioma dele.

## O que é

Plugin para o **Antigravity** (IDE do Google). Mostra para onde vão os tokens e avisa quando a cota está acabando.
Roda só na máquina do usuário; não envia nada para fora; guarda só números (tokens, modelo, horário).

## Instalar

1. **Confira o Node:** rode `node -v`.
   - Precisa ser **22.13 ou mais novo**.
   - Se não tiver ou for antigo, peça para o usuário instalar a versão LTS em https://nodejs.org
     (no macOS com Homebrew: `brew install node`). Não instale nada sem ele concordar.
2. **Instale:** rode `npx -y github:alexrocha161010/quotaguard`.
   - Deve terminar com `QuotaGuard · versão X instalada em …` ou `já instalado; atualizado…`.
3. **Confira** se existe o atalho `~/.gemini/config/plugins/quotaguard`
   (Windows: `%USERPROFILE%\.gemini\config\plugins\quotaguard`).
4. **Oriente o usuário** a terminar no Antigravity:
   - abrir **Plugins** na barra lateral;
   - ativar **QuotaGuard** se estiver desligado;
   - clicar em **QuotaGuard** na barra lateral para abrir o painel.
   - A primeira leitura da cota aparece em até 2 minutos.

## Atualizar

Rode o mesmo comando do passo 2. Não precisa reiniciar o Antigravity.

## Remover

Rode `npx -y github:alexrocha161010/quotaguard --remove`.
Não mande usar o botão **Remove** do Antigravity.

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| `precisa do Node 22.13` | Atualizar o Node (passo 1) e rodar de novo. |
| `já existe uma pasta em …/plugins/quotaguard` | Perguntar ao usuário antes de apagar essa pasta; depois rodar de novo. |
| Plugin não aparece em Plugins | Fechar e abrir o Antigravity. |
| Painel sem "Cota da conta" | Esperar 2 min; se continuar, desativar e ativar o plugin em Plugins. |
| Notificação do sistema não aparece (macOS) | Ajustes do Sistema → Notificações → permitir "Editor de Scripts". |

## Não faça

- Não edite arquivos em `~/.gemini/antigravity` (dados do Antigravity).
- Não apague `~/.gemini/antigravity/plugin_data/quotaguard` sem o usuário pedir (é o histórico dele).
- Não peça nem use senhas, tokens ou chaves: a instalação não precisa de nenhum.

## Depois de instalado

O plugin oferece a ferramenta `resumo` (servidor `quotaguard_guard`).
Quando o usuário perguntar sobre gasto de tokens, cota ou desperdício, use essa ferramenta em vez de estimar.
