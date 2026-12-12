# Diário de Missões

Assistente de tarefas pessoal com tema de RPG medieval (estilo souls-like, em pixel art).
Funciona no PC e no celular como app instalável (PWA) e sincroniza as missões pelo Supabase.

**App:** https://wellzadaxx.github.io/PROJETO/

## O que já faz (Fase 1)

- Login com e-mail e senha
- Tela **Hoje** com as missões do dia
- Criar, editar, concluir, desfazer e excluir missões
- Ranks **A / B / C** (grande, média, pequena) e **Missões de Emergência**
- **Missão em andamento** com cronômetro, pausa e retomada; o tempo de cada missão fica registrado
- Só uma missão em andamento por vez: iniciar outra pausa a atual
- Instalável no celular e no PC (PWA)

## Próximas fases

2. Priorização: limite 1-3-5, Matriz de Eisenhower, arrastar para reordenar
3. Rotina: missões diárias, Acampamento (planejar o dia seguinte), contextos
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
