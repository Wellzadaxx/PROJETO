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

- **Limite 1-3-5 por dia:** 1 missão grande (A), 3 médias (B) e 5 pequenas (C)
- Ao passar do limite, o app oferece **planejar para amanhã**
- **Missões de Emergência** entram por fora do limite; uma emergência grande sugere adiar uma pequena
- **Matriz de Eisenhower:** cada missão é marcada como importante e/ou urgente (Fazer agora, Agendar, Delegar, Eliminar)
- **Arrastar para reordenar** (mouse, toque ou teclado) e botão **Sugerir ordem**

## Fase 3: rotina

- **Acampamento:** planejar o dia seguinte com o limite 1-3-5 de amanhã, levar pendentes para amanhã ou trazer de volta para hoje
- **Missões Diárias:** rotinas que aparecem sozinhas nos dias escolhidos, com horário limite opcional (ex.: até 09:00)
- **Virada do dia:** o que não terminou passa sozinho para o dia seguinte, com a marca "ADIADA Nx"
- **Contextos:** Faculdade, Trabalho, Freelance e Pessoal, com filtro na tela Hoje
- O app se atualiza sozinho quando sai uma versão nova

## Próximas fases

4. Sistema RPG: XP, níveis, atributos, títulos e sequência
5. Assistente flutuante no PC
6. Uso offline
7. Notificações

## Tecnologias

- [React](https://react.dev) + [Vite](https://vite.dev)
- [Supabase](https://supabase.com) (autenticação, Postgres e regras de segurança por usuário)
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app)
- GitHub Actions + GitHub Pages

## Rodar no seu computador

```bash
npm install
npm run dev
```

Abra o endereço que aparecer no terminal (algo como `http://localhost:5173/PROJETO/`).

## Publicação

Todo `push` na branch `main` publica o app automaticamente no GitHub Pages
(veja `.github/workflows/deploy.yml`).
