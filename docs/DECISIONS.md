# Decisões de Projeto

Registro de decisões de tooling, configuração e arquitetura com contexto, alternativas rejeitadas e raciocínio. Atualizar sempre que uma decisão relevante for tomada.

As decisões anteriores a 2026-11-30 (stack, design, auditorias) estão no [BACKLOG](BACKLOG.md), no histórico de cada item. Daqui em diante, decisão nova entra aqui.

---

## 2026-12-10 — Dependabot version updates mensal, no formato do template

**Contexto**: o repositório tinha só os alertas e as correções de segurança do Dependabot, como
dizia o padrão antigo ("projeto em construção: só alertas, version updates gera ruído"). Em
2026-12-10 o padrão mudou: todo repositório tem version updates, porque os projetos usam muitas
bibliotecas e elas não param de mudar. Sem isso, a atualização acumula e vira um salto grande e
arriscado de uma vez.

**Decisão**: `.github/dependabot.yml` igual ao do `react-vite-template`:

- mensal, com minor e patch agrupados num PR por ecossistema (`npm` e `github-actions`);
- cada major num PR próprio, porque major pede leitura do changelog;
- labels `chore` e `ci`, mensagem no formato do commitlint;
- `lint-staged` abaixo da 17.6: a 17.6 põe no commit qualquer arquivo rastreado que mude durante
  o hook, não só os da config (decisão do template de 2026-12-04);
- o `pr-title.yml` não roda nos PRs do Dependabot: o título do PR agrupado ("chore(deps-dev): bump
  the minor-and-patch group across 1 directory with N updates (#N)") passa sozinho dos 72
  caracteres, e o texto vem do Dependabot. Job pulado conta como verde no check obrigatório
  (decisão do template de 2026-12-10, achada pelo CodeRabbit no PR #89 do portfolio);
- o `ignore` do `lint-staged` vale também para os PRs de segurança: uma falha corrigida só na 17.6
  ou depois não ganha PR automático. O alerta do Dependabot aparece em qualquer gravidade; o
  `pnpm audit --audit-level high` do CI barra o merge só quando ela é alta ou crítica.

**Alternativas rejeitadas**:

- Semanal: quatro vezes mais PRs para o mesmo resultado. Correção de segurança não espera o mês:
  chega pelos security updates, ligados à parte.
- Continuar sem version updates: era o padrão antigo, substituído.

---

## 2026-11-30 — Padronização com o react-vite-template

**Contexto**: o portfolio nasceu antes do `react-vite-template` virar a referência dos projetos e tinha divergido dele:

- usava npm;
- o CI era um job só ("Lint · types · tests · build"), sem audit de dependências nem SonarCloud;
- não tinha commitlint nem validação do título do PR;
- a `main` tinha duas proteções ao mesmo tempo: o ruleset e a proteção clássica de branch;
- o merge commit saía como "Merge pull request #N from ...".

**Decisão**: alinhar ao template, um PR por parte:

- #82: as 13 vulnerabilidades do `npm audit` corrigidas antes da migração;
- #83: npm → pnpm com `pnpm import`, mesmas versões, pnpm fixado em `packageManager`;
- #84: CI com os 4 jobs do template e os mesmos nomes;
- #85: commitlint, hooks e `pr-title.yml`.

No GitHub, o `setup-github.mjs` do template aplicou:

- o ruleset com 6 checks obrigatórios (os 4 jobs, **Título do PR (Conventional Commits)** e Vercel);
- o merge só por merge commit, com o título do PR como mensagem.

A proteção clássica da `main` foi removida.

**Alternativas rejeitadas**:

- Manter o npm: cada projeto com um gerenciador diferente. O #82 mostrou o custo disso. O `npm audit fix` do npm 11.6 local gerou um lockfile que o npm 11.19 do CI recusava. Com o `packageManager`, máquina local, CI e Vercel usam a mesma versão.
- Manter o job único: os nomes de job são o contrato com o ruleset, e um nome diferente do template obrigaria a configurar cada repositório à mão.
- Manter a proteção clássica junto com o ruleset: duas fontes de verdade, e a clássica exigia o nome do job antigo.

**Raciocínio**: o template é a referência viva. Melhoria descoberta aqui volta para ele, como os limites de tempo dos testes do commitlint (react-vite-template#36).

O que é do projeto muda o conteúdo dos jobs, nunca o nome. Neste projeto, isso é:

- a performance do Lighthouse travando como erro;
- os thresholds de cobertura por seção;
- a pré-renderização no build.

---

## 2026-11-30 — Limites de tempo dos testes unitários

**Contexto**: no alinhamento dos hooks (#85), o teste de 72/73 caracteres do commitlint, que abre o commitlint duas vezes como processo Node, falhou por tempo com a máquina carregada (load average 11–13 em 4 núcleos):

- 6,3 s com o padrão de 5 s do Vitest;
- 11,7 s depois de subir para 10 s, numa rodada em que as quatro anteriores tinham ficado abaixo de 1 s.

O portfolio também não tinha os limites que o template já usava.

**Decisão**: os valores do template:

- `testTimeout` 10 s e `slowTestThreshold` 1 s (`vitest.config.ts`);
- `asyncUtilTimeout` 3 s (`src/test/setup.ts`);
- 30 s só para `scripts/commitlint-config.test.mjs`, com `vi.setConfig`.

**Alternativas rejeitadas**: as mesmas das entradas de 2026-11-26 e 2026-11-30 no `docs/DECISIONS.md` do react-vite-template, onde a decisão nasceu:

- subir o limite geral;
- testar pela API do commitlint;
- aumentar teste a teste.

**Raciocínio**: o limite diz quando desistir, não quanto o teste deve demorar. Desempenho do site é medido pelo Lighthouse. Com os limites, a suíte passou 3 vezes seguidas sob a mesma carga que antes a derrubava.

---

## 2026-10-04 — Lighthouse com 3 execuções, avaliado pela melhor nota

**Contexto**: o CI do PR #60 falhou no Lighthouse (performance 0.71 < 0.8). Um bisect em 5 pontos do histórico não achou regressão. Rodando o Lighthouse duas vezes no mesmo bundle (hash idêntico), uma execução deu 0.56 e a outra passou. Aconteceu localmente e num runner limpo do GitHub Actions.

**Decisão**: `numberOfRuns: 3` no `lighthouserc.json`, sem `aggregationMethod`. O padrão do `@lhci/cli` é `optimistic`: com `minScore`, ele compara a **melhor** das 3 notas com o mínimo.

**Errata (2026-11-30)**: o registro original (BACKLOG e o comentário do antigo `lighthouserc.cjs`) dizia que o `@lhci/cli` usava a mediana. O código do `@lhci/utils` 0.16.1 mostra o contrário: `aggregationMethod = 'optimistic'` e, para `minScore`, `Math.max` das notas. Achado pela revisão do CodeRabbit no PR #86. O comportamento do CI não mudou; só a explicação estava errada.

**Alternativas rejeitadas**:

- Uma execução só: o resultado dependia do ruído de CPU da hora, sobretudo o TBT (Total Blocking Time).
- Baixar o mínimo de performance: esconderia uma regressão real junto com o ruído.

**Raciocínio**: o ruído de CPU só piora a nota, nunca a melhora. Então a melhor de 3 é a estimativa mais próxima da nota real, e uma regressão de verdade derruba as 3 execuções, inclusive a melhor. A mediana seria mais rígida e mais sujeita a falha falsa, e o template e a landing também usam o padrão. Custa cerca de 3× o tempo do passo, troca aceitável por não barrar PR sem motivo. Desde 2026-11-30 o Lighthouse tem job próprio, então esse tempo não atrasa os outros checks.

---

## 2026-10-02 — Performance do Lighthouse como erro, com mínimo 0.8

**Contexto**: a performance só avisava (`warn`), porque a nota real era ~60. O preload da imagem do hero e o `LazyMotion` do framer-motion levaram a nota para 90 (BACKLOG, item 2.5).

**Decisão**: `categories:performance` como `error` com `minScore` 0.8, igual às outras 3 categorias, que travam em 0.9. O template usa `warn` com 0.9. Aqui a regra é mais rígida e o mínimo é menor.

**Alternativas rejeitadas**:

- `warn`, como no template: a nota poderia cair em silêncio.
- `error` com 0.9: sem margem para a variação normal entre execuções; a máquina do CI pode ser mais lenta que a local.

**Raciocínio**: o portfolio é vitrine, e perder performance sem ninguém notar é o risco que importa. Os 10 pontos de margem absorvem o ruído que sobra mesmo com a melhor de 3 execuções.
