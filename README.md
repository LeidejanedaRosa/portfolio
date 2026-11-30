# Portfolio

Site pessoal de portfólio — single-page, minimalista/Swiss style, com dark mode, navegação por
scroll-spy e diagrama animado de skills.

## Stack

- **React 19** + **TypeScript** + **Vite 6**
- **Tailwind CSS 4** (config CSS-first via `@theme`, plugin oficial `@tailwindcss/vite`) —
  tokens de tema (dark mode) em `src/theme`
- **Framer Motion** para animação (respeitando `prefers-reduced-motion`)
- **Vitest** + **Testing Library** + **vitest-axe** para testes unitários/componente e a11y
- **ESLint** + **Prettier** + **Husky/lint-staged**

## Arquitetura

Atomic Design para blocos de UI reutilizáveis, e uma pasta `sections` para o conteúdo de cada
seção da página (não existe camada `templates`/`pages` separada — ver `docs/BACKLOG.md`):

```
src/
  components/
    atoms/        # blueprint-frame, code-snippet, dimension-line, reveal, skill-node,
                  # tech-icon
    molecules/general/ # cookie-consent, course-list, dark-mode, duotone-background-image,
                  # education-list, experience-timeline, glow-portrait, privacy-dialog,
                  # skills-flow, story-cards, tech-carousel, themed-background-image
    organisms/general/ # layout, navigation
  sections/       # home, about-me, projects, faq, contact
  theme/          # ThemeProvider/useTheme (dark mode)
  consent/        # ConsentProvider/useConsent (LGPD — ver seção de Qualidade)
  lib/            # utilitários (ex: brand-hover-color, use-resize-observer)
  entry-server.tsx # pré-renderização em build (ver seção Build abaixo)
  test/           # setup global de testes
```

Cada componente/seção tem seu teste colocado ao lado (`index.test.tsx`).

## Requisitos locais

- Node (versão em `.nvmrc`)
- pnpm (`corepack enable`: a versão vem do campo `packageManager` do `package.json`)
- [`gitleaks`](https://github.com/gitleaks/gitleaks#installing) 8.20 ou mais novo, instalado e no
  `PATH` — o pre-commit do Husky bloqueia o commit se não encontrar o binário (até a 8.19, o
  `--staged` é ignorado e um segredo recém-adicionado passaria).
- Browsers do Playwright: `pnpm exec playwright install chromium firefox webkit` (primeira vez, ou
  de novo se a versão do `@playwright/test` em `package.json` mudar).

## Como rodar

```bash
cp .env.example .env   # hoje não tem nenhuma variável de verdade — ver comentário no arquivo
pnpm install
pnpm run dev       # http://localhost:5173
```

## Como testar

```bash
pnpm test              # testes unitários/componente (vitest)
pnpm run test:watch    # modo watch
pnpm run test:coverage # com cobertura
pnpm run type-check    # checagem de tipos do app e dos testes
pnpm run test:e2e      # e2e (Playwright: chromium, firefox, webkit) — builda e serve sozinho,
                       # requer os browsers instalados (ver Requisitos locais)
pnpm run lighthouse    # Lighthouse CI contra o build (requer `pnpm run build` antes)
pnpm run lint          # ESLint
pnpm run format        # Prettier --write
pnpm run format:check  # Prettier --check (o que o CI vai rodar)
```

## Build

```bash
pnpm run build   # tsc -b && vite build (cliente) && vite build --ssr (entry-server.tsx) &&
                 # scripts/prerender.mjs injeta o HTML já renderizado em dist/index.html
pnpm run preview # serve o build de /dist localmente
```

`pnpm run build` pré-renderiza a página em build-time (`react-dom/server`, ver
`src/entry-server.tsx` e `scripts/prerender.mjs`): o `<div id="root">` de `dist/index.html`
já chega com o HTML real, e o cliente hidrata (`hydrateRoot`) em vez de montar do zero — sem
isso, a página fica em branco sem JavaScript e o LCP espera o React montar tudo (achado da
auditoria de 2026-10). `src/index.tsx` decide `hydrateRoot` vs `createRoot` sozinho (olha se
`#root` já tem conteúdo) — funciona em dev (`vite dev`) sem esse passo também.

## Qualidade

- Pre-commit (Husky): scan de segredos (`gitleaks git --staged`), lint + testes afetados via
  `lint-staged` e checagem de tipos.
- Commit-msg (Husky): `commitlint` barra mensagem fora do padrão Conventional Commits
  (`tipo(escopo): assunto`, até 72 caracteres).
- Pre-push (Husky): suíte de testes unitários, pulada quando o push só apaga branches. O e2e e o
  Lighthouse ficam no CI, para o push não demorar.
- Título do PR: o workflow `pr-title.yml` (check **Título do PR (Conventional Commits)**) valida o
  título com o commitlint, já com o ` (#N)`, porque ele vira a mensagem do merge commit na `main`.
- Todo PR usa o template em [`.github/pull_request_template.md`](.github/pull_request_template.md)
  automaticamente — preencher, ou marcar `N/A` na seção que não se aplicar.
- CI (GitHub Actions, `.github/workflows/ci.yml`), em todo PR e push na `main`, com 4 jobs em
  paralelo, os mesmos do `react-vite-template`:
  - **Lint, tipos, testes e build**: formatação, lint, type-check, testes com cobertura,
    SonarCloud (pulado sem o segredo `SONAR_TOKEN`) e build;
  - **Dependências e segredos**: `gitleaks` no histórico inteiro e `pnpm audit` (falha em
    vulnerabilidade alta);
  - **E2E (chromium, firefox, webkit)**: Playwright; o relatório HTML fica como artefato do job;
  - **Lighthouse (perf, a11y, boas práticas, SEO)**: o relatório fica como artefato do job.

  Thresholds do Lighthouse (`lighthouserc.json`): a11y/SEO/best-practices ≥ 90 e
  performance ≥ 80 — as 4 categorias travam o build (`error`). Performance passou a travar
  depois da pré-renderização + lazy-loading das imagens de fundo abaixo da dobra (achado da
  auditoria de 2026-10: nota real foi de ~60 pra ~85).
- Padrão de engenharia completo (arquitetura por tier, Definition of Done, PR template,
  auditoria) segue o padrão pessoal da autora. Especificidades deste projeto (tier, stack,
  design system, pendências) estão versionadas em [`CLAUDE.md`](CLAUDE.md), na raiz.
- `vercel.json` declara Content-Security-Policy e outros headers de segurança (defesa em
  profundidade pro GTM pós-consentimento). `script-src` trava num allowlist de hashes sha256 dos
  2 `<script>` inline de `index.html` — editou um deles? Rode `pnpm run build && pnpm run csp:hashes`
  e atualize os hashes em `vercel.json`, senão o CSP bloqueia o script em silêncio.

## Backlog e decisões

- [`docs/BACKLOG.md`](docs/BACKLOG.md): histórico de decisões de produto/design e pendências
  conhecidas.
- [`docs/DECISIONS.md`](docs/DECISIONS.md): decisões de tooling e configuração, com contexto e
  alternativas rejeitadas (a partir de 2026-11-30).
- [`docs/TROUBLESHOOTING.md`](docs/TROUBLESHOOTING.md): erros já encontrados, com causa raiz e
  solução — consultar antes de depurar.
