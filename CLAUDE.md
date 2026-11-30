# Portfolio — padrão específico deste projeto

Este projeto segue o padrão de engenharia global da autora (`~/.claude/CLAUDE.md`):
arquitetura por tier, Definition of Done, template de PR, audit em duas
velocidades, commits, branches. Este arquivo documenta só o que é **específico**
deste repositório — pra quem abrir o projeto sem o contexto da sessão que definiu
isso, sem depender de memória entre conversas.

## Tier: 1 (estático/simples)

Portfólio pessoal, sem backend, sem lógica de negócio real. Por isso este projeto
**não** usa DDD/FDD nem Sentry (reservados pra Tier 2/3) — usa Atomic Design no
front, e a auditoria de qualidade completa mesmo assim (Lighthouse, Playwright,
gitleaks, SonarCloud), porque a11y/SEO/segurança valem pra qualquer tier. O
SonarCloud entra por ser repositório público, onde ele é grátis: o passo do CI é
pulado enquanto o segredo `SONAR_TOKEN` não existir.

## Stack confirmada

- React 19 + TypeScript + Vite 6
- pnpm (versão fixada em `packageManager` no `package.json`)
- Tailwind CSS 4 (config CSS-first via `@theme` em `src/index.css`, plugin
  oficial `@tailwindcss/vite` — ver Design abaixo)
- Framer Motion — motion ~200ms, sempre respeitando `prefers-reduced-motion`
- Vitest + Testing Library + vitest-axe (unitário/componente + a11y)
- Playwright — chromium, firefox, webkit (`e2e/`)
- Lighthouse CI (`lighthouserc.json`) — a11y/SEO/best-practices ≥ 90 e performance
  ≥ 80, as 4 categorias falham o build (ver "Pré-renderização" abaixo — performance
  passou a travar depois da auditoria de 2026-10-19)
- Husky + lint-staged + gitleaks (**binário real** 8.20+, não pacote npm — precisa
  instalar à parte, ver README) + commitlint (hook `commit-msg` e título do PR)
- ESLint + Prettier

## Arquitetura

Atomic Design (`src/components/{atoms,molecules,organisms}`) pros blocos de UI
reutilizáveis + `src/sections/` pro conteúdo de cada seção da página (Home, Sobre,
Projetos, Contato). Não existe camada `templates`/`pages` separada — é uma
simplificação consciente pro Tier 1, documentada em `docs/BACKLOG.md`, não um
esquecimento.

## Design system confirmado

- Estilo: Minimalismo & Swiss Style — grid rígido, geométrico, whitespace, alto
  contraste. Evoca "arquitetura de software / rigor de engenharia".
- Tipografia: JetBrains Mono (headings) + IBM Plex Sans (body), self-hosted via
  `@fontsource-variable` (sem CDN de terceiro).
- Cor: família slate + sky do Tailwind. `primary #0F172A`, `secondary #334155`,
  `accent/CTA #0369A1`, `background #F8FAFC`, `border #64748B` (slate-500 — não
  slate-200: o tom mais claro tinha só 1.18:1 de contraste contra o fundo,
  abaixo do mínimo de 3:1 do WCAG 1.4.11 pra bordas/UI), `error #DC2626`. Dark
  mode inverte (tokens custom properties em `src/index.css`, `@layer base`).
- Navegação: single-page com scroll suave + `IntersectionObserver` pra marcar a
  aba ativa (`use-active-section`).

## Consentimento de cookies (LGPD)

O GTM só carrega depois do aceite explícito (`src/consent`) — nunca no
carregamento da página. Google Consent Mode v2 (`gtag('consent', 'default'/
'update', ...)`) declarado em `index.html`, atualizado em aceitar/recusar/
redefinir — inclusive revoga rastreamento no meio da sessão, não só depois de um
reload.

## Deploy

Hospedado no Vercel: [leidejanedarosa.dev.br](https://leidejanedarosa.dev.br/)
(domínio próprio, DNS confirmado resolvendo). Deploy automático a cada push em
`main`, preview automático por PR. `leidejanedarosa.vercel.app` continua
funcionando, mas redireciona (307) pro domínio próprio.

## Pré-renderização (build-time, não SSR por requisição)

`pnpm run build` roda `vite build --ssr src/entry-server.tsx` além do build normal
e injeta o HTML já renderizado (`react-dom/server`) em `dist/index.html` via
`scripts/prerender.mjs` — `src/index.tsx` hidrata (`hydrateRoot`) em vez de montar
do zero. Resolve tela em branco sem JS + boa parte do LCP (achado de
2026-10-19, `docs/BACKLOG.md`). Pegadinha pra quem mexer em `ThemeProvider`/
`ConsentProvider`: o PRIMEIRO render do cliente precisa ser idêntico ao do
servidor (sem acesso a `window`/`localStorage` reais) — ler a escolha real do
usuário só depois, em efeito (`useLayoutEffect` se afetar algo visível
imediatamente, tipo o `aria-pressed` do botão de tema; `useEffect` basta pro
resto) — senão vira mismatch de hidratação que o React não corrige sozinho em
produção.

## Pendências conhecidas

- Histórico completo de decisões de produto/design e outras pendências:
  [`docs/BACKLOG.md`](docs/BACKLOG.md).
- Decisões de tooling/configuração a partir de 2026-11-30:
  [`docs/DECISIONS.md`](docs/DECISIONS.md). Erros já resolvidos, com causa e
  solução: [`docs/TROUBLESHOOTING.md`](docs/TROUBLESHOOTING.md) — consultar
  antes de depurar.
