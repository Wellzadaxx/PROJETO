# Diário de Missões

Assistente de tarefas pessoal com tema de RPG medieval (estilo souls-like, em pixel art).
Funciona no PC e no celular como app instalável (PWA) e sincroniza as missões pelo Supabase.

**App:** https://wellzadaxx.github.io/PROJETO/

## Fase 1: base

- Login com e-mail e senha
- Tela **Hoje** com as missões do dia
- Criar, editar, concluir, desfazer e excluir missões
- Ranks **A / B / C** (grande, média, pequena) e **Missões de Emergência**
- **Missão em andamento** com cronômetro, pausa e retomada; o tempo de cada missão fica registrado
- Só uma missão em andamento por vez: iniciar outra pausa a atual
- Instalável no celular e no PC (PWA)

## Fase 2: priorização

- **Limite por dia:** 1 missão extrema (S), 3 grandes (A), 6 médias (B) e 10 pequenas (C)
- Ao passar do limite, o app oferece **planejar para amanhã**
- **Missões de Emergência** entram por fora do limite; uma emergência grande sugere adiar uma pequena
- **Matriz de Eisenhower:** cada missão é marcada como importante e/ou urgente (Fazer agora, Agendar, Delegar, Eliminar)
- **Arrastar para reordenar** (mouse, toque ou teclado) e botão **Sugerir ordem**

## Fase 3: rotina

- **Acampamento:** planejar o dia seguinte com o limite do dia de amanhã, levar pendentes para amanhã ou trazer de volta para hoje
- **Missões Diárias:** rotinas que aparecem sozinhas nos dias escolhidos, com horário limite opcional (ex.: até 09:00)
- **Virada do dia:** o que não terminou passa sozinho para o dia seguinte, com a marca "ADIADA Nx"
- **Contextos:** Faculdade, Trabalho, Freelance e Pessoal, com filtro na tela Hoje
- O app se atualiza sozinho quando sai uma versão nova

## Fase 4: sistema RPG

- **XP por missão:** rank S = 100, A = 50, B = 25, C = 10; Emergência +10; Missão Diária feita até o horário limite +5
- O XP não premia velocidade, e desfazer uma conclusão devolve o XP
- **Níveis** (do nível N para o N+1 custa 100 × N XP), **ranks** do personagem (E até S) e **títulos** a cada 5 níveis
- **Atributos:** Inteligência (Faculdade), Disciplina (Trabalho), Ofício (Freelance) e Espírito (Pessoal)
- **Sequência** estilo Duolingo, com 1 escudo por semana que só é usado quando salva a sequência
- Aba **Personagem** com a ficha completa e faixa dourada ao subir de nível

## Fase 5: assistente flutuante

- Botão **Abrir assistente**: no Chrome/Edge do PC abre uma janela pequena que fica **sempre por cima** dos outros programas (Document Picture-in-Picture)
- **Compacto:** missão em andamento com cronômetro e Concluir (ou a próxima da fila, com Iniciar)
- **Expandido:** pausar, emergências, as 3 próximas (subir, descer, iniciar, concluir, adiar, remover), missão rápida e XP
- **Abrir app completo** traz a janela principal para a frente
- Em navegadores sem a janela flutuante, abre como painel dentro da página

## Fase 6: uso sem internet

- O app abre sem internet (service worker) e mostra o último estado salvo no aparelho
- Criar, editar, iniciar, pausar, concluir, desfazer, adiar e reordenar funcionam offline
- As ações ficam numa fila no aparelho e são enviadas na ordem quando a conexão volta
- O banco registra o **horário real** de cada ação (cronômetro e XP corretos mesmo sincronizando depois)
- Aviso **OFFLINE · N alterações guardadas** no topo; o Acampamento pede internet para salvar

## Fase 7: notificações

- Notificações **push** que chegam mesmo com o app fechado (PC e celular; no iPhone, com o app instalado na tela de início)
- **Resumo da manhã**, aviso de **Missão Diária** perto do horário limite, **lembrete com dia e hora** em cada missão, **sequência em risco** e **cronômetro esquecido**
- Cada tipo pode ser ligado/desligado, com horários ajustáveis (aba Personagem)
- Um agendador no banco (pg_cron) chama a função `supabase/functions/enviar-lembretes` a cada 5 minutos
- As chaves VAPID são geradas no servidor e guardadas no Vault; a chave privada nunca sai do Supabase

## Fase 8: programa de Windows (Tauri)

- Instalador em [Releases](https://github.com/Wellzadaxx/PROJETO/releases), gerado pelo workflow `desktop.yml` quando algo em `src-tauri` muda
- O assistente fica numa janela **sem barra**, sempre por cima dos outros programas e arrastável
- Ícone na bandeja, atalho **Ctrl+Shift+M** e opção **Iniciar com o Windows**
- As janelas carregam o site publicado, então as atualizações chegam sem reinstalar
- O que é feito no assistente aparece na hora no app completo, e vice-versa

## Fase 9: Quadro de Missões

- Aba **Quadro**: lista de tudo o que precisa ser feito uma vez, sem dia e sem limite, com contexto, rank e **prazo de entrega** (prazo mais perto primeiro; vencidas em vermelho)
- **Agendar**: escolhe o dia (Hoje, Amanhã ou outra data) e, se quiser, a **hora**, com aviso no horário. O app confere as vagas do limite do dia daquele dia
- Agendadas dos próximos dias agrupadas por dia; dá para mudar o dia ou **voltar ao Quadro**
- Na edição de qualquer missão: dia (vazio = Quadro), hora e prazo
- **Diárias** saem do limite do dia e ganham limite próprio de 3 por dia da semana (conferido também no banco)
- Resumo da manhã avisa prazos vencidos, de hoje e de amanhã

## Mural de Investigação · Fase 1

- Aba **Mural**: vários murais (cada um é um arquivo), agrupados por contexto, com miniatura; criar, renomear, duplicar e apagar
- Tela infinita: arrastar o fundo anda pela tela; roda do mouse rola; Ctrl + roda (ou pinça) dá zoom; "Ver tudo" (Ctrl+0)
- **Notas** em 6 cores e **textos** em 4 tamanhos; mover, redimensionar pelos cantos, editar com duplo clique, colar texto como nota (Ctrl+V)
- Seleção com Shift (clique ou caixa), barra rápida (cor, tamanho, frente/trás, duplicar, apagar), atalhos N, T, V, Delete, Ctrl+Z/Y/D/A
- Salvamento automático 1 s depois de cada mudança; sem internet as mudanças ficam no aparelho e vão quando a conexão volta
- No celular: Mural na barra de baixo (a Matriz abre pelo botão na tela Hoje), + cria nota ou texto, pinça para zoom

## Mural · Fase 2

- **Imagens:** colar print com Ctrl+V, arrastar arquivo para a tela, botão Imagem e "Enviar foto" no celular; legenda; redimensionar mantém a proporção
- As imagens são reduzidas para no máximo 1920 px em WebP e ficam numa pasta privada do Supabase Storage (`mural/<usuário>/<mural>/`), abertas por link assinado e guardadas no aparelho para ver sem internet
- Duplicar um mural copia as imagens; apagar um mural apaga as imagens; imagens sem uso são limpas depois de 10 minutos
- **Formas de fluxograma** (tecla R): etapa, decisão (losango), início/fim (pílula) e círculo, com texto dentro, 6 cores e fundo escuro ou colorido

## Mural · Fase 3

- **Setas:** passe o mouse num elemento e puxe uma das 4 bolinhas até outro (ou use a ferramenta L). A seta sai do lado voltado para o outro elemento e se ajusta sozinha quando eles se movem
- Reta ou em cotovelo, ponta no fim, nos dois lados ou sem ponta, 6 cores, tracejada e rótulo no meio (ex.: "sim", "não")
- Arrastar a ponta de uma seta selecionada solta ou liga em outro elemento; apagar um elemento apaga as setas dele
- **Molduras** (tecla F, ou "Moldura" com vários selecionados): título editável e cor; mover a moldura leva junto o que está dentro; ficam atrás de tudo e o miolo não atrapalha os cliques
- Duplicar um mural mantém as setas ligadas às cópias; a miniatura mostra setas e molduras

## Mural · Fase 4

- **Painel de missões** (tecla M, ou "Ligar missão" no celular): missões abertas de Hoje, Agendadas e do Quadro, com busca; arraste para o mural ou clique para pôr no centro
- A missão entra como **ícone** (rank, título, quando/status) e pode virar **cartão** (status, dia, prazo, contexto, selo de concluída); os dados são sempre os da missão real e atualizam na hora quando ela muda em outra tela ou aba
- Dois cliques abrem a missão para editar (com o limite do dia do dia); apagar a missão deixa o cartão como "Missão apagada"
- **Virar missão:** uma nota, texto ou forma vira missão no Quadro (primeira linha = título, resto = notas) e o elemento vira o cartão, com as setas ainda ligadas

## Mural · Fase 5 (Mural completo)

- **Caneta** (tecla P): desenho livre com 6 cores e 3 espessuras; o traço é suavizado e salvo leve (no máximo 700 pontos); funciona com o dedo no celular
- **Minimapa** no canto (botão Mapa liga e desliga): mostra o mural inteiro e a área visível; clique ou arraste nele para ir até lá
- **Exportar PNG**: baixa o mural inteiro como imagem, com as fontes do app, setas, desenhos e fotos
- **Buscar** (Ctrl+F): acha notas, textos, formas, rótulos de seta, títulos de moldura, legendas e missões; Enter vai para o próximo ("1 de 3")
- **Modelos** ao criar um mural: Em branco, Fluxograma (início, etapas, decisão Sim/Não, fim) e Plano de estudo (colunas A estudar, Estudando, Revisar)
- **Atalhos** (tecla ?): lista de todos os atalhos do teclado

- **Linhas livres:** com a seta selecionada, a bolinha azul do meio curva a seta reta (arraste para qualquer lado) ou, na seta em cotovelo, empurra o trecho do meio para o lado ou faz a linha dar a volta por cima/por baixo. Soltar a ponta perto de uma borda prende a seta naquele lado. "Endireitar" volta ao caminho automático

## Modo foco

- Botão **Focar** nas missões (Hoje, Quadro, cartão de missão no Mural e assistente): começa um bloco de foco com contagem regressiva. Do Quadro e do Mural, a missão vem para hoje se couber no limite do dia
- Ciclo padrão **25 min de foco, 5 de pausa, 15 de pausa longa a cada 4 focos**, ajustável em Personagem → Foco na semana
- **Tela de foco** em tela cheia (Esc minimiza), contagem no título da aba e no topo do app, e **anel no ícone flutuante** do Windows
- Na pausa, o tempo da missão para; no fim do foco e da pausa, aviso na tela, som curto (opcional) e notificação do navegador
- Foco completo de 10 min ou mais dá XP no atributo do contexto (25 min = +5 XP, até 16 focos com XP por dia). Encerrar antes não dá XP
- "Foco na semana" mostra as horas de foco por contexto; cada missão mostra quantos focos teve
- Se o app estiver fechado quando o foco acabar, o banco fecha o foco sozinho (a cada minuto)

## Passos e "pedido por"

- **Passos (subtarefas)** dentro da missão, no Editar: adicionar com Enter, marcar, renomear (✎ ou dois cliques), arrastar para reordenar, apagar. Até 30 por missão, salvam na hora (também sem internet)
- Progresso "PASSOS 4/6" na lista de Hoje, no Quadro e no cartão de missão do Mural; o cartão Em andamento e a tela de foco mostram o próximo passo para marcar
- Passos não contam no limite do dia e não dão XP sozinhos: o XP continua na conclusão da missão
- Todos os passos feitos: aparece "Concluir missão". Concluir com passos abertos pede confirmação
- **Virar missão (↗):** um passo grande vira missão própria no Quadro, com o mesmo contexto e "pedido por", ligada à original
- **Pedido por:** campo no Editar e no formulário do Quadro, com sugestões dos nomes já usados; etiqueta "↳ Nome" nas missões; filtro **Pedidos de** no Quadro
- Ao concluir uma missão pedida por alguém: botão **Copiar aviso** com a mensagem pronta para o WhatsApp

## Caixa de entrada e captura rápida

- **Anotar rápido:** Ctrl+Shift+Espaço abre a barrinha de anotar — de qualquer programa no Windows (programa v1.2.0) ou dentro do app no navegador. Também pelo botão **Caixa** do assistente, pelo **+** do celular e no topo do Quadro
- Atalhos no texto: `@Carlos` preenche "pedido por" (`@Ana_Paula` vira "Ana Paula"); `!hoje` ou `!amanhã` sugere o dia
- Funciona sem internet: o item aparece na caixa e sobe quando a conexão voltar
- **Caixa de entrada** no topo do Quadro, com o número de itens no botão Quadro. Itens da caixa não contam no limite do dia e não aparecem no Quadro nem no Mural até serem organizados
- **Organizar um por vez:** define rank, contexto, prioridade e "pedido por", e escolhe o destino: Hoje (respeitando o limite do dia), Escolher dia, Quadro, Virar passo de outra missão ou Apagar. "Pular" deixa para depois
- Item parado há 2 dias ou mais ganha a etiqueta "HÁ N DIAS"

## Diário de bordo

- Três campos curtos por dia, todos opcionais: **O que fiz**, **Onde travei** e **Amanhã começo por**
- "O que fiz" já vem preenchido com as missões concluídas no dia (com o tempo) e o tempo de foco; você completa ou corrige
- **Lembrete** no horário escolhido (padrão 18h, muda em Personagem → Diário de bordo): aviso no app, notificação (também com o app fechado, se ativadas) e marca azul no ícone flutuante
- "Amanhã começo por" aparece no topo da tela Hoje no dia seguinte (✕ esconde)
- Histórico com busca em Personagem; dá para editar os últimos 7 dias
- **Copiar resumo** do dia e **Copiar semana** em texto simples, para mandar ao chefe ou colar num relatório
- A primeira entrada de cada dia dá +5 XP (sem atributo). A chama continua contando só missões concluídas

## Revisão da semana

- Passo a passo de uns 10 minutos (lateral da tela Hoje, Personagem, assistente ou notificação):
  1. **Números da semana:** concluídas, foco e XP por contexto, comparados com a semana anterior
  2. **Missões empacadas** (adiadas 3 vezes ou mais): dividir em passos, outro dia, Quadro ou apagar
  3. **Pedidos em aberto**, agrupados por quem pediu, o mais antigo primeiro
  4. **Caixa de entrada:** organizar até zerar
  5. **Diário da semana:** os "onde travei" juntos
  6. **Planejar a próxima semana:** arrastar missões do Quadro para os dias (ou escolher o dia), vendo a ocupação limite do dia de cada dia
  7. **Foco da semana:** uma frase que fica no topo da tela Hoje até a próxima revisão
- Lembrete no domingo às 18h (dia e hora mudam em Personagem); na segunda, a revisão olha a semana que passou
- Cada revisão fica salva com histórico; **Copiar resumo** em texto simples; a primeira de cada semana dá +15 XP

## Estimativa de tempo e carga do dia

- Campo **Estimativa** ao criar (Tempo), editar e organizar a caixa: botões 15 min, 30 min, 1h, 2h, 4h ou minutos livres
- Sem estimativa, a missão conta pelo **tempo típico do rank** (mediana do tempo real das suas missões concluídas nos últimos 90 dias; sem histórico: S 4h, A 2h, B 1h, C 20 min)
- Chip **⏳ planejado/disponível** ao lado dos limites no Hoje, no Acampamento, ao agendar, na revisão da semana e no assistente: amarelo acima de 90%, vermelho quando passa. É só aviso, não bloqueia
- Aviso "Dia cheio" quando uma nova missão faz o dia passar das horas
- **Horas de trabalho** por dia da semana no Personagem (padrão: 8h de segunda a sexta, folga no fim de semana)
- No Histórico, o tempo real aparece junto da estimativa (ex.: 45 min de 30 min estimado)

## Planejar o dia

- Passo a passo de uns 3 minutos: **o que ficou de antes** (fica hoje, amanhã ou volta ao Quadro), **prazos chegando**, **escolher do Quadro** (com filtro de grupo e a carga do dia subindo), **ordem do dia** (setas ou "Sugerir ordem": emergências, prazos, Matriz, rank) e **pronto**
- Abre pela faixa "Planejar o dia" no Hoje, pelo assistente, pelo link `?planejar=1` e pela notificação no horário escolhido (só em dia com horas de trabalho)
- +5 XP uma vez por dia (não conta para a chama); "Concluir e começar" já inicia a primeira missão
- O diário de bordo mostra quantas missões do dia foram concluídas e manda o que sobrou para amanhã
- Lembrete e horário no Personagem, em Horas de trabalho

## Hábitos

- Hábitos **bons (+)**, **ruins (−)** ou **os dois**, com meta opcional por dia ou por semana (ex.: água 8 por dia, treino 3 por semana), criados no Acampamento (há sugestões prontas)
- Faixa **Hábitos** no Hoje e no assistente: um toque em + ou −; o aviso tem **Desfazer**
- Cada + dá **2 XP** até bater a meta do período (sem meta: o primeiro do dia). O − só registra, não tira XP
- **Sequência** (🔥) por hábito e **calendário** de quadradinhos das últimas 13 semanas (vermelho = dia com −)
- Funciona sem internet (a marcação entra na fila e sobe depois); arquivar guarda o histórico; apagar remove tudo
- Base para o futuro plano da academia (Treino, Água, Sono)

## Estatísticas

- Aba **Estatísticas** (no celular, pelo Herói): período (esta semana, semana passada, mês, 30 dias, 3 meses ou datas escolhidas) e filtro por grupo
- Totais: missões concluídas, XP, tempo de cronômetro e de foco
- Destaques: melhor dia da semana, horário que mais rende, grupo que mais tomou tempo e quanto as estimativas erram
- Gráficos: missões por dia, horário que mais rende, tempo por grupo e por contexto, missões por dia da semana e por rank, estimado × real por rank e tabela de hábitos
- As contas são feitas no banco (função `estatisticas`), então abre rápido no celular

## Colar ou ditar uma lista

- **Colar lista** na captura rápida, na caixa de entrada do Quadro e na janela Ctrl+Shift+Espaço: cada linha vira uma missão
- Linha terminada em ":" vira o **grupo** das de baixo; linhas **recuadas** viram **passos** da missão de cima; marcadores (-, •, ☐, 1.) são ignorados
- Entende @nome, #grupo, !hoje/!amanhã e, no fim da linha, "amanhã", "hoje", dias da semana ("sexta"), "urgente", "rápida" (vira C) e tempos ("2h", "30 min", que também sugerem o rank)
- Tela de **conferência**: incluir ou não, título, rank, grupo, tempo e dia de cada uma; salva na caixa de entrada ou no Quadro (respeitando o limite do dia)
- **🎤 Ditar** por voz (reconhecimento do navegador, em português; "próxima tarefa" muda de linha) na lista e na captura rápida. Funciona no Chrome, no Edge e no celular; no programa do Windows pode não estar disponível

## Agenda do dia

- No Hoje, **☰ Lista** ou **◷ Agenda**: as missões sem horário à esquerda e a linha do tempo do dia à direita, com o expediente, o almoço e a linha de agora
- Arraste uma missão da lista para um horário (ou use **Encaixar**, que usa o próximo horário livre). Nos blocos: arraste pelo topo para mover e pela borda de baixo para mudar a duração (vira a estimativa); um toque abre a missão
- **Sugerir horários** preenche os horários livres na ordem do dia (emergências, prazos, Matriz, rank), respeitando o almoço e o que já tem horário; mostra a proposta tracejada e só salva ao **Aplicar**
- **Reorganizar o resto do dia** aparece quando algum bloco ficou para trás e empurra os blocos abertos para depois de agora
- O assistente mostra "Agora: X até 15:30" ou o próximo bloco das próximas 2 horas
- No Personagem: começo do expediente, horário e duração do almoço (o fim do dia vem das horas de trabalho)
- Os lembretes que seguiam o horário da missão acompanham quando o bloco muda de lugar

## Rank S, grupos e versão

- **Rank S (esforço extremo):** vale 100 XP e cabe só **1 por dia**. Os limites diários ficaram S 1 · A 3 · B 6 · C 10
- **Grupos de missões:** campo **Grupo** livre (ex.: Atendimento, Gestão, Folha de pedido), com sugestão dos grupos já usados, na criação, na edição e ao organizar a caixa. A nova missão mantém o último grupo usado, para lançar várias tarefas do mesmo grupo em sequência
- Filtro **Grupo** no Hoje e no Quadro (com a opção "Sem grupo"); no Quadro, **Separar por grupo** mostra as missões sem dia em blocos por grupo
- Na captura rápida, **#grupo** define o grupo (use _ no lugar de espaço: `#Folha_de_pedido`). "#123" não vira grupo
- Um passo que vira missão herda o grupo da missão de origem
- **Missão pausada no topo:** a missão pausada sobe para o início da fila e aparece no cartão do topo do Hoje e no assistente/widget com o botão **Retomar** (a última pausada vem primeiro)
- **Histórico:** aba com todas as missões concluídas, separadas por dia, com filtro por período (hoje, ontem, semana, mês, últimos 30 dias ou datas escolhidas), grupo, contexto e busca; mostra XP, tempo, passos e notas, e o botão **Copiar lista** gera um texto pronto para colar. No celular fica no Herói e no atalho "Ver histórico" do Hoje
- **Versão** no fim da tela Personagem: data e hora em que o site foi publicado e o commit; no programa do Windows, também a versão do programa

## Próximas fases (opcionais)

Aba Academia e APK para Android

## Tecnologias

- [React](https://react.dev) + [Vite](https://vite.dev)
- [Supabase](https://supabase.com) (autenticação, Postgres e regras de segurança por usuário)
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app)
- GitHub Actions + GitHub Pages
- [Tauri 2](https://tauri.app) (programa de Windows)

## Rodar no seu computador

```bash
npm install
npm run dev
```

Abra o endereço que aparecer no terminal (algo como `http://localhost:5173/PROJETO/`).

## Publicação

Todo `push` na branch `main` publica o app automaticamente no GitHub Pages
(veja `.github/workflows/deploy.yml`).

- **Tamanho da letra** em notas e formas: selecione e escolha P, M, G ou GG na barra (vale para várias de uma vez)

## Fase 7: ouro, recompensas, conquistas e chefão

- **Ouro**: cada XP ganho também rende ouro (missão S 20 · A 10 · B 5 · C 2; foco, diário, planejamento e hábitos 1; revisão 3; chefão 15). O saldo aparece no topo, ao lado da Chama. Se uma missão for reaberta, o ouro dela some junto com o XP.
- **Loja de recompensas** (Personagem → Tesouro): você cria suas recompensas (nome, ícone, preço) e compra com o ouro. Dá para desfazer a compra em até 10 minutos.
- **Conquistas**: 16 marcos (primeira missão, 50 e 200 missões, rank S, Chama de 7 e 30 dias, horas de foco, hábitos, semana cheia, planejamento, diário, revisões, chefões, 500 de ouro). As que faltam mostram o progresso; ao alcançar uma, aparece um aviso 🏆 e ela dá XP.
- **Chefão da semana** (lateral da tela Hoje): escolha uma missão S ou A. A barra de vida cai a cada passo feito; concluir até domingo vale +30 XP e 15 de ouro.

## Organização das telas

- **Menu com 5 seções + Ajustes**:
  - **Hoje**.
  - **Quadro**, com as abas Lista, Mural e Matriz.
  - **Acampamento**, com as abas Amanhã, Missões diárias e Hábitos.
  - **Progresso**, com as abas Histórico, Estatísticas, Conquistas e Diário e revisões.
  - **Herói**, com as abas Ficha e Tesouro.
  - Cada seção abre na última aba usada.
- **Ajustes** junta as configurações: horas de trabalho e expediente, ciclo de foco, lembretes do diário e da revisão, notificações e conta. No celular, abre pelo ⚙ do topo.
- **Hoje mais limpo**:
  - A coluna da direita só aparece no Hoje, com 2 cartões: "Seu dia" (progresso, XP, chama, diário e revisão) e o Chefão.
  - O foco da semana e o "comece por" do diário ficam num bloco só.
  - Lista/Agenda fica na linha dos filtros.
  - Sem hábitos criados, a faixa de hábitos não aparece.

## Academia – Fase 1: base de dados

- Nova seção **Academia** no menu (no celular, entre Acampar e Progresso), com as abas Treino, Dieta, Alimentos e Exercícios. Treino e Dieta mostram o que chega nas Fases 2 e 4.
- **Alimentos**: 1.064 itens no Supabase (`alimentos`), com 109 medidas caseiras (`alimentos_medidas`):
  - 597 da TACO 4ª edição (NEPA/Unicamp); energia e macros do leite integral e desnatado vêm do IBGE (POF 2008-2009);
  - 35 genéricos da USDA SR28 (whey, pastas de oleaginosas, macarrão cozido, tilápia, quinoa…);
  - 432 produtos com marca vendidos no Brasil, do Open Food Facts (licença ODbL), filtrados por macros completos e coerentes.
  - A busca ignora acentos e a ordem das palavras, põe os alimentos sem marca primeiro e mostra calorias e macros por 100 g, por medida caseira ou pela porção do rótulo. A base fica guardada no aparelho (renova a cada 7 dias), então a busca funciona sem internet.
- **Exercícios**: 137 exercícios (`exercicios`, 33 de polia e 40 de máquina) com músculo principal e secundários, equipamento, tipo (composto ou isolado), salto de peso padrão e uma dica de execução, com busca e filtros por músculo e equipamento.
- As três tabelas são só de leitura para quem está logado.

## Academia – Fase 2: treino (montar e registrar)

- **Rotina:** em Academia → Treino você cria a rotina e os dias (Treino A, B…), escolhe os dias da semana e adiciona exercícios da biblioteca com séries, faixa de repetições, RIR alvo e descanso.
- **Treino do dia como missão:** nos dias marcados, o Hoje ganha a missão "Treino: <dia>" (rank B, contexto Academia) com o botão **Treinar**. Ela não é carregada para o dia seguinte.
- **Registro:** cada exercício mostra a meta e a "Última vez"; as séries já vêm preenchidas com o último treino e são marcadas com um toque. Uma série marcada passa o peso e as reps para as séries seguintes em branco.
- **Descanso:** cronômetro automático depois de cada série (−15s, +15s, Pular), com vibração, bipe e notificação no fim.
- **Recordes:** carga máxima e 1RM estimado (Epley) por exercício, avisados na hora e no resumo.
- **Atributo Vigor:** o XP do treino vai para o atributo Vigor (contexto Academia).
- **Offline:** a sessão fica salva no aparelho e as séries entram na fila de sincronização.
- Banco: `rotinas`, `rotina_dias`, `rotina_exercicios`, `treinos`, `treino_series`, funções `concluir_treino` e `historico_exercicios`.
- Teste: `scripts/e2e_academia_f2.py`.

## Academia – Fase 3: progressão e assistente

- **Progressão dupla (padrão):** dentro da faixa você ganha reps com o mesmo peso; quando todas as séries chegam ao topo, o peso sobe 1 salto e as reps voltam para a base. Se o salto passa de 10% da carga, o app pede até 3 reps acima do topo antes de subir. Abaixo da base em 2 treinos seguidos, o peso cai cerca de 10%. Três treinos sem avanço geram o aviso para trocar a variação ou fazer deload.
- **Outros métodos por exercício:** linear (reps fixas, +1 salto a cada treino completo) e por RIR (ajusta o peso pelo RIR anotado).
- **Pesos da academia:** saltos padrão por equipamento (barra e halteres 2 kg, máquina e polia 5 kg, kettlebell 4 kg), mudáveis por equipamento e por exercício. No treino, "Não tenho esse peso" guarda o peso que existe e a sugestão segue a partir dele.
- **Tela do treino:** "Última vez" e "Hoje" com o motivo da sugestão, séries já preenchidas pela sugestão, aquecimento sugerido (50% × 10 e 75% × 5), trocar exercício por outro do mesmo músculo (só na sessão ou também na rotina), recorde de reps num mesmo peso.
- **Deload:** depois de 5 semanas de ciclo, ou com 3 ou mais exercícios parados, o app propõe uma semana com metade das séries e a mesma carga. Esses treinos ficam fora da progressão.
- **Assistente "Montar meu treino":** 5 perguntas (dias, minutos, objetivo, onde treina, experiência) geram um rascunho com divisão, compostos primeiro, cerca de 10 séries por músculo na semana e o tempo disponível. Dá para trocar e tirar exercícios antes de salvar.
- **Gráficos:** séries por músculo na semana (feitas e planejadas, meta de 10) e evolução de carga máxima e 1RM estimado por exercício.
- Banco: `academia_preferencias`, `exercicio_preferencias`, colunas `metodo`, `inicio_ciclo`, `deload_*`, `treinos.deload`; funções `evolucao_treinos` e `criar_rotina_completa`.
- Testes: `scripts/teste_progressao.mjs` (inclui o exemplo do supino do plano), `scripts/teste_montar.mjs` (750 combinações do assistente) e `scripts/e2e_academia_f3.py`.

## Academia – Fase 4: dieta (metas e registro)

- **Perfil e metas:** sexo, idade, altura, peso, nível de atividade e objetivo. Gasto em repouso pela fórmula de Mifflin–St Jeor × fator de atividade; perder (padrão 0,5% do peso por semana, no máximo 1%), manter ou ganhar (padrão 0,25%), com 7.700 kcal por kg. Proteína 1,8 g/kg (1,4 a 2,2), gordura 27% das calorias, carboidrato com o resto. A meta nunca fica abaixo do gasto em repouso; uma meta manual abaixo dele mostra aviso.
- **Diário do dia:** refeições com nomes livres, totais do dia e de cada refeição contra a meta ("faltam 32 g de proteína"), navegação entre dias e "Copiar o dia anterior".
- **Registrar:** busca na base (TACO, USDA, produtos com marca), nos seus alimentos e nas suas receitas, sem acento e em qualquer ordem; quantidade em gramas ou em medida caseira; recentes e os mais usados primeiro; refeições salvas registradas de uma vez.
- **Alimentos próprios pelo rótulo:** você copia a porção do rótulo e o app guarda por 100 g, com conferência das calorias pelos macros.
- **Código de barras:** lê pela câmera (leitor do navegador ou ZXing, carregado só na hora) ou digitado; procura na base, nos seus alimentos e no Open Food Facts, que preenche o rótulo para você conferir.
- **Receitas:** ingredientes crus, porções e peso pronto (opcional); o app soma e divide por porção.
- Cada registro guarda os nutrientes calculados na hora, então o total do dia não muda se um alimento for editado depois. Funciona sem internet (fila de sincronização).
- Banco: `dieta_perfil`, `dieta_registros`, `alimentos_usuario`, `receitas`, `refeicoes_salvas`, todas com RLS por usuário.
- Testes: `teste_dieta.mjs` (metas, rótulo, receitas, código de barras) e `e2e_academia_f4.py` (um dia inteiro registrado, totais conferidos com a base, câmera simulada lendo um código de barras).

## Academia – Fase 5: plano alimentar e ajuste semanal

- **Plano alimentar:** refeições com os alimentos de costume (base, seus alimentos e receitas). O app soma e mostra a diferença para as metas. Dá para ter um plano para dias de treino e outro para descanso; o diário usa o do dia (dia de treino = dia da semana com treino na rotina ativa).
- **Ajustar quantidades:** mexe só nos itens marcados como ajustáveis até bater calorias e proteína, mudando o mínimo possível em cada um (mínimos quadrados com as duas metas), no máximo 3× a quantidade original, e arredonda para 10 g ou meia medida caseira.
- **Comi como planejado:** registra a refeição do plano inteira no diário; se trocou algo, você edita só aquele item.
- **Pesagens e ajuste semanal (desligado por padrão, precisa de balança):** peso de tendência (média móvel de 10% por dia), dias marcados como "registrei tudo", gasto real = média das calorias dos dias completos − (variação da tendência × 7.700) ÷ 14. Toda semana o app propõe a nova meta, mudando no máximo 150 kcal e nunca abaixo do gasto em repouso; você aceita ou mantém.
- Banco: `planos_alimentares`, `pesagens`, `dieta_dias`, `dieta_ajustes`, colunas `ajuste_semanal` e `meta_kcal_ajustada` em `dieta_perfil`, função `dieta_totais_dias`.
- Testes: `teste_plano.mjs` (Ajustar quantidades com a conta à mão e ajuste semanal conferido com uma conta independente em Python) e `e2e_academia_f5.py`.

## Academia – Fase 6: RPG e extras

- **Recordes dão XP:** ao concluir o treino, o banco compara cada exercício com os treinos anteriores (carga, melhor série pelo 1RM estimado ou mais reps num mesmo peso), grava em `treino_recordes` e dá +2 XP em Vigor por recorde (até 3).
- **Hábitos automáticos** (ligados na aba Dieta): "Registrar a alimentação" (pelo menos 3 alimentos e metade da meta de calorias) e "Bater a proteína" (95% da meta) se marcam sozinhos quando o dia fecha, com XP em Disciplina. Não aceitam marcação à mão e não marcam dias de antes de o hábito existir.
- **Conquistas novas:** primeiro treino; 10, 50 e 100 treinos; 4 semanas seguidas treinando; 10 recordes; 7 dias seguidos batendo a proteína.
- **Estatísticas → Academia:** treinos por semana, séries por músculo, recordes, dias dentro da meta da dieta, peso de tendência (com pesagens) e evolução das cargas, no mesmo período das outras estatísticas.
- **Assistente flutuante e widget do PC:** o treino do dia aparece com o botão Treinar (abre o treino no app); durante o treino, mostram o próximo exercício, a série e o alvo, e a contagem do descanso.
- Banco: `treino_recordes`, `habitos.auto`, funções `metas_dieta`, `fechar_habitos_auto`, `estatisticas_academia`; `concluir_treino` e `catalogo_conquistas` atualizadas.
- Teste: `e2e_academia_f6.py`.

## Contratos – Fase 1: empresas, ramos e histórico

- Nova seção **Contratos** no menu (no celular, entre o + e Academia) para organizar a prospecção de clientes de sites.
- **Ramos:** botão "Adicionar ramo" (nome e cor). As empresas aparecem agrupadas por ramo; cada ramo pode ser renomeado, mudar de cor, subir ou descer na lista e ser apagado (as empresas dele vão para "Sem ramo").
- **Ficha da empresa:** nome, ramo (dá para criar um ramo novo direto daqui), etapa, pessoa de contato, WhatsApp, Instagram, e-mail, site atual, como chegou nela, endereço, próximo retorno e notas. Botões para abrir o WhatsApp, o Instagram e o site.
- **Empresa repetida:** ao digitar um nome ou telefone que já existe, a ficha avisa e oferece abrir a existente.
- **Histórico de contatos:** canal, resultado, quando e o que foi conversado. Registrar um contato avança a etapa sozinho (só para a frente; "sem interesse" não muda nada).
- **Etapas:** A contatar → Contatado → Respondeu → Proposta enviada → Fechado ou Perdido, com filtro e contagem por etapa, busca e arquivadas.
- Funciona sem internet como o resto do app. Tabelas `ramos`, `empresas` e `contatos_registro`, cada uma visível só para o dono.

## Contratos – Fase 2: retornos e funil

- **Próximo retorno vira missão:** marcar a data na ficha cria a missão "Retornar: empresa" (rank C, contexto Freelance, grupo Contratos) no dia certo, no Hoje e no widget. Mudar a data, adiar a missão no Hoje, fechar, perder, arquivar ou excluir a empresa mantém as duas em sincronia (gatilhos no banco).
- **Retorno feito:** concluir a missão no Hoje abre "Como foi o retorno?" para registrar a conversa e marcar o próximo retorno (sem novo, 2 dias, 1 semana, 2 semanas ou outra data).
- **Funil:** nova aba em Contratos com uma coluna por etapa. No PC dá para arrastar; no celular, as setas ‹ › movem a empresa.
- **Sem resposta:** empresas contatadas ou com proposta, sem retorno marcado e sem conversa há 7 dias ou mais ganham destaque e um aviso com filtro.

## Contratos – Fase 3: referências

- **Aba Referências** em Contratos: sites de exemplo e prints, agrupados por ramo, com busca e filtro por ramo.
- **Colar um link** busca sozinho o título, a descrição e a imagem do site (função `ler-link` no Supabase, só para quem está logado; bloqueia endereços internos, no máximo 8 s e 600 KB por página).
- **Prints e imagens:** até 12 por referência, reduzidas antes de enviar e guardadas na pasta privada do usuário. Imagens tiradas ou de uma referência cancelada/apagada saem do armazenamento.
- **Ficha da empresa:** seção "Referências para esta empresa" com o botão "+ Referência" (empresa e ramo já escolhidos).
- **Compartilhar do celular:** com o app instalado, o menu Compartilhar do navegador mostra o Diário de Missões; o link vira uma nova referência já preenchida.

## Contratos – Fase 4: projetos de site

- **Aba Projetos:** cada site que você faz, marcado como **conceito** (exemplo para abordar) ou **cliente** (site fechado). Filtro por tipo; clientes aparecem primeiro.
- **Ficha do projeto:** empresa, ramo, status (rascunho → em construção → enviado → aprovado → no ar), data de entrega, link da demo, repositório e valor proposto. Para cliente: valor fechado, link do site no ar, autorização para o portfólio e depoimento. Os valores só aparecem dentro da ficha do projeto.
- **Mural do projeto:** "Criar mural do projeto" cria um mural (contexto Freelance) ligado ao projeto e abre direto nele; depois o botão vira "Abrir mural do projeto".
- **Contrato fechado:** quando uma empresa vai para "Fechado" (ficha, funil ou registro de contato), o app oferece transformar o conceito dela em projeto de cliente, ou criar o projeto de cliente se ainda não houver.
- **Ficha da empresa:** nova seção "Projetos desta empresa" com "+ Projeto".

## Contratos – Fase 5: portfólio que se atualiza sozinho

- **Publicar no portfólio:** na ficha do projeto. Título, descrição, link (https), tecnologias, capa e até 8 telas, com prévia de como o cartão aparece. Projeto conceito ligado a uma empresa avisa para usar nome fictício (o título sugerido é "Ramo Modelo").
- **Vitrine pública separada:** a tabela `portfolio_itens` guarda só campos públicos; qualquer pessoa lê apenas os itens publicados, e sem login não dá para escrever. O banco força as regras: o tipo vem do projeto, e nome da empresa e depoimento só ficam para cliente que autorizou (tirar a autorização apaga na hora).
- **Imagens públicas** no bucket `portfolio` (pasta do próprio usuário, até 3 MB, webp/jpg/png); trocar, tirar, cancelar ou remover apaga os arquivos que sobram.
- **Tirar do ar / Remover:** tirar do ar esconde do site e mantém salvo; remover apaga o item e as imagens. Apagar o projeto também tira do portfólio.
- **No site do portfólio** (repositório PORTIFOLIO): seção "Sites que já fiz", que aparece sozinha quando há itens publicados, com filtro por ramo, selo cliente/conceito (clientes primeiro), detalhes com galeria e depoimento, e link direto `#site-<id>`.

## Contratos – Fase 6: modelos de site por ramo

- Os modelos e as demos ficam num repositório próprio (`Wellzadaxx/sites`, GitHub Pages): doceria, pet shop, oficina e salão, cada um com cores, letras e um detalhe do ramo, montados a partir de um `dados.js`.
- `node criar-demo.mjs <modelo> <pasta> "<Nome>" [whatsapp]` cria a demo de uma empresa; o link vai no campo **Link da demo** do projeto (a ficha do projeto tem o atalho "Ver modelos e demos").

## Contratos – Fase 7: números e conquistas

- **Estatísticas → Contratos** (aparece quando há empresas): conversas registradas, empresas contatadas, taxa de resposta, contratos fechados e valor fechado no período; conversas por semana; funil das empresas contatadas (responderam, receberam proposta, fecharam) e números por ramo. Função `estatisticas_contratos(p_de, p_ate)`, que respeita a RLS.
- **Data de fechamento:** a coluna `empresas.fechado_em` é marcada pelo banco quando a empresa vai para "Fechado" (e apagada se sair). O valor fechado soma os projetos de cliente pela data em que a empresa fechou; projetos de cliente sem empresa, pela data de criação.
- **7 conquistas novas:** Primeiro contato, Mercador andarilho (25 conversas), Arauto da guilda (100), Pergaminho selado (primeira proposta), Primeiro contrato, Mestre de contratos (5) e Vitrine aberta (primeiro projeto no portfólio). Como Contratos não dá XP direto, registrar conversa, proposta, fechamento, projeto de cliente e publicação conferem as conquistas na hora.
