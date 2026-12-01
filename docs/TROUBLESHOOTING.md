# Troubleshooting

Log de erros, conflitos e comportamentos inesperados encontrados durante o desenvolvimento, com causa raiz e solução. Consultar antes de depurar um problema — é comum que os mesmos erros se repitam em contextos diferentes.

Formato de cada entrada: título com o sintoma, **Data**, **Sintoma**, **Causa raiz**, **Solução** e **Regra prática** (o que evita o erro da próxima vez). Quando a correção também levou a uma decisão de arquitetura, linkar a entrada do [DECISIONS](DECISIONS.md).

---

## `pnpm audit` reprova `cross-spawn` crítico sem mudança de dependência

**Data**: 2026-12-01

**Sintoma**: o job "Dependências e segredos" reprova em `pnpm audit --audit-level high` com
`cross-spawn >=7.0.0 <7.1.0`, severidade crítica (GHSA-ghv9-86vm-4v8m), num lockfile que passava
no dia anterior.

**Causa raiz**: o alerta foi publicado em 2026-12-01. O `pnpm audit` consulta a base de alertas
do dia, então o mesmo lockfile passa a reprovar, inclusive na `main`. O `cross-spawn` 7.0.6 só
entra pelo `eslint` (desenvolvimento), mas o passo barra pela severidade.

**Solução**: entrada do `cross-spawn` no `pnpm-lock.yaml` trocada à mão para a 7.1.2, com o
`integrity` conferido em `npm view cross-spawn@7.1.2 dist.integrity` (as dependências são as
mesmas da 7.0.6). O `pnpm update cross-spawn --depth Infinity` foi descartado: reescrevia 14
faixas de versão no `package.json`. Validado com `pnpm install --frozen-lockfile`,
`pnpm why cross-spawn`, `pnpm audit` zerado e lint. Mesma correção do `react-vite-template` (#38).

**Regra prática**: antes de culpar o PR, rodar o mesmo `pnpm audit` na `main`. Se ela também
reprova com o mesmo advisory (GHSA), é alerta novo: corrigir numa branch própria, com o diff do tamanho da correção. Se só o
PR reprova, a causa está nele (dependência ou nível do audit).

---

## Teste do commitlint falha por tempo só às vezes, sem mudança de código

**Data**: 2026-11-30

**Sintoma**: `scripts/commitlint-config.test.mjs` > "mantém o limite de 72 caracteres da config base" falhava com `Test timed out in 5000ms` (e, depois, em 10000ms). Isso acontecia numa rodada a cada cinco ou seis. Nas outras rodadas, o mesmo teste levava menos de 1 s.

**Causa raiz**: o teste abre o commitlint duas vezes como processo Node, e cada processo novo precisa carregar o Node inteiro. Com a máquina carregada (load average 11–13 em 4 núcleos, o Chrome com boa parte da CPU), cada chamada passou de 5 s. Não havia defeito: o tempo dependia da carga da máquina.

**Solução**: limite de 30 s só nesse arquivo (`vi.setConfig({ testTimeout: 30_000 })`), como no template. Ver [DECISIONS](DECISIONS.md), "Limites de tempo dos testes unitários".

**Regra prática**:

- Teste instável não se resolve rodando de novo até passar: force a condição. Duas suítes ao mesmo tempo reproduziram a falha na primeira tentativa.
- Para descobrir onde um ajuste de configuração vale, use uma sonda com um valor absurdo. Com `testTimeout: 1`, só o arquivo alvo falhou, o que provou que o `vi.setConfig` vale só para ele.

---

## `npm ci` falha no CI com "Missing: @emnapi/core ... from lock file"

**Data**: 2026-11-30

**Sintoma**: depois de um `npm audit fix`, tudo passava localmente, mas o CI parava em 9 s no passo de instalação, com `npm error code EUSAGE` e `Missing: @emnapi/core@1.11.3 from lock file`.

**Causa raiz**: o `npm audit fix` do npm 11.6 (máquina local) removeu do lockfile pacotes embutidos (`bundleDependencies`) no `@tailwindcss/oxide-wasm32-wasi`, uma variante wasm que o Linux não instala. O npm 11.19 do CI exige essas entradas, e o `npm ci` recusa um lockfile incompleto. Localmente passava porque os testes usaram o `node_modules` que o próprio `audit fix` montou, e não uma instalação limpa.

**Solução**: lockfile regenerado com a mesma versão do CI (`npx npm@11.19.1 install`) e conferido com `npm ci` numa pasta limpa, nas duas versões do npm (#82). Logo depois, o projeto passou para o pnpm, com a versão fixada em `packageManager` (#83).

**Regra prática**:

- Mudança de lockfile se valida do jeito do CI: instalação limpa (`pnpm install --frozen-lockfile` sem `node_modules`) e a mesma versão do gerenciador.
- Com o `packageManager` no `package.json`, a versão é a mesma em todo lugar.

---

## Lighthouse reprova a performance sem nenhuma mudança de código

**Data**: 2026-10-04

**Sintoma**: o CI do PR #60 falhou em `categories.performance` (0.71 < 0.8). O mesmo bundle, rodado de novo, passava.

**Causa raiz**: o TBT (Total Blocking Time) é sensível ao ruído de CPU de cada execução. Com uma execução só, a nota dependia da hora. Duas execuções seguidas no mesmo bundle deram 0.56 e uma aprovação.

**Solução**: 3 execuções (`numberOfRuns: 3`); o `@lhci/cli` aprova pela melhor das 3 notas. Ver [DECISIONS](DECISIONS.md), "Lighthouse com 3 execuções".

**Regra prática**: nota oscilando entre execuções mostra que há ruído, mas não prova que não há regressão: uma regressão também oscila. Compare com o commit anterior nas mesmas condições, como o bisect de 2026-10-04 fez. Se o commit anterior também cai às vezes e às vezes passa, é ruído. Nota local baixa com a máquina ocupada não prova nada sozinha: vale a do CI.
