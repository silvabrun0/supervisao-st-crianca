# PLANO DE IMPLEMENTAÇÃO: ONDA 2 — BENCHMARK SELETIVO "TURMA CONTRA TURMA" (PILAR 20) E ENFRENTAMENTO AO MECANICISMO PEDAGÓGICO (PILAR 23)

> **DIRETRIZ OBRIGATÓRIA DE EXECUÇÃO (ETAPA 2):**
> O assistente executor (Etapa 2) deve **obrigatoriamente ler e seguir as diretrizes dos arquivos `AGENTS.md`, `WORKFLOW_MACOS.md` e a skill `.agents/skills/execucao-operario/SKILL.md`** antes de aplicar qualquer modificação no código. Nenhuma modificação deve ser realizada sem conformidade estrita com o protocolo do projeto:
> 1. Preservação integral das regras de negócio existentes, blindagens RBAC, série histórica, embargo de relatórios (Pilar 22) e asserções de soberania curricular (`audit_engine.js`).
> 2. Conformidade estrita ao **Hallmark UI Standard**: uso exclusivo de CSS variables/tokens (`css/01_variables.css`), tipografia em sentence case sem `text-transform: uppercase` forçado, alvos de toque ergonômicos `>= 44px`, contenção em camada única sem cards aninhados, zero `transition: all` e zero emojis soltos como ícones (somente pictogramas SVG inline).
> 3. Validação pós-edição com dupla leitura, checagem sintática via `node --check` em 100% dos arquivos JS e `python audit_platform.py --check-syntax`.
> 4. Salvamento obrigatório do backup intermediário em `intermediárias/aplicativo_v1.79_onda2_benchmark_turma_antimecanicismo.html`.
> 5. Gestão dupla de Changelog (`CHANGELOG.md` + `#modalChangelog` e `.btn-changelog` no `index.html`), registrando a **Versão 1.79 (v8.2.45)**.
> 6. Espelhamento fiel do `index.html`, folhas `css/` alteradas e todos os módulos `js/` modificados para `firebase_deploy/public/` com verificação SHA256.
> 7. Commit semântico limpo e seletivo: `feat: onda 2 - benchmark turma contra turma (pilar 20) e enfrentamento ao mecanicismo (pilar 23) (v1.79)`.

---

## 1. Diagnóstico, Fundamentação Pedagógica e Contexto

Com a Onda 1 (`v1.78`) concluída e estabilizada (CSV 22 colunas / 4 docentes, RBAC nas Matrizes, polimento Pilar 16, embargo Pilar 22 e sandbox `@patos.pb` Pilar 25), a **Onda 2 (`v1.79`)** endereça os dois próximos pilares estratégico-pedagógicos definidos no documento oficial `documento_insights_supervisao_pedagogica_20261103`:

### 1.1 Pilar 20 — Benchmark Seletivo "Turma contra Turma"
- **Fundamentação (Julia Elena Cordoba Vieira, 01:24:43):** Além da régua comparativa `Unidade/Polo vs. Rede Municipal` (Pilar 3), a coordenação da UE, a formadora regional e o Núcleo de EI precisam comparar **turmas específicas lado a lado** dentro do mesmo escopo (ex.: *Infantil I - Turma A vs. Infantil II - Turma B* ou duas turmas da mesma faixa etária) para diferenciar desafios próprios da faixa etária de assimetrias na mediação docente.
- **Preservação de Invariantes:**
  - O modo padrão ao abrir `#screenIndicators` permanece `'standard'` (**Minha UE / Escopo vs. Referencial**), garantindo 100% de retrocompatibilidade com a UI atual e com os testes existentes em `indicadores_decisao`.
  - O embargo de relatórios (Pilar 22 — `isReportEmbargoedForUser()`) continua atuando **antes** da escolha de modo, bloqueando tanto `'standard'` quanto `'class_vs_class'` e a exportação em PDF para perfis fora do Núcleo de EI quando ativo.
  - Em análise de Coordenadoras (`targetType === 'coordenador'`), o seletor "Turma contra Turma" é ocultado automaticamente e o painel retorna ao modo padrão.

### 1.2 Pilar 23 — Enfrentamento ao Mecanicismo Pedagógico (Superação da "Ficha Denise")
- **Diagnóstico de Campo (Carolina Machado e Julia Elena Cordoba Vieira, 00:23:58–00:28:58):** A disseminação de roteiros informais reducionistas (focados em cópia do quadro, treino repetitivo do próprio nome e leitura isolada de palavras soltas) ameaça a proposta pedagógica do programa SerTão Criança.
- **Invariante Crítica de Auditoria (`audit_engine.js:1651-1720`):**
  - O módulo `rubricas_observacao` contém **asserções negativas estritas** que proíbem gatilhos artificiais e modais paralelos:
    - `.btn-rubric-guidance-trigger` **não** pode existir nos cards de critério;
    - `#modalRubricGuidance` **não** pode existir no DOM;
    - o critério curto `1.1.1` **não** pode possuir botão `.btn-crit-detail-trigger`;
    - nenhum texto canônico de critério em `DEFAULT_SECTIONS_TEACHER` pode ser alterado.
- **Solução Arquitetural Limpa:**
  1. Integrar a orientação formativa antimecanicismo (`ANTI_MECHANISM_GUIDANCE` para os critérios `1.1.2`, `1.3.1`, `2.1.4` e `2.3.4`) **exclusivamente dentro do modal oficial canônico `#modalCriterionDetail`** (via novo bloco `#criterionDetailGuidanceBox`) e acionar sua exibição através do gatilho oficial `.btn-crit-detail-trigger` já auditado — tornando-o visível também no desktop quando `hasGuidance` for verdadeiro (`btn-crit-detail-has-guidance`), substituindo o emoji bruto `ℹ️` por pictograma SVG monocromático e **sem tocar no critério curto `1.1.1`**.
  2. Expandir `DEFAULT_SECTIONS_COORDINATOR` em `js/config/rubrics.js` com a **Dimensão 8 (`superacao_mecanicismo`)** — contendo 3 critérios (`8.1`, `8.2`, `8.3`) — para que a Formadora Pedagógica afira formalmente na tutoria se a Coordenadora da UE diagnostica, orienta e combate práticas mecânicas nas turmas, com migração não-destrutiva em `loadState()` para estados legados salvos em `localStorage`.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo | Escopo da Alteração |
| :--- | :--- |
| `js/core/state.js` | Inclusão de `indicatorsCompareMode`, `indicatorsCompareClassA`, `indicatorsCompareClassB` em `appState`, autocura em `loadState()` e migração automática não-destrutiva da Dimensão 8 (`superacao_mecanicismo`) em `appState.activeSectionsCoordinator`. |
| `js/config/seed.js` | Reset limpo dos campos de comparativo em `seedSampleData()`. |
| `js/config/rubrics.js` | Constante `ANTI_MECHANISM_GUIDANCE` (`1.1.2`, `1.3.1`, `2.1.4`, `2.3.4`) sem alterar textos de `DEFAULT_SECTIONS_TEACHER`, mais adição da **Dimensão 8 (`superacao_mecanicismo`)** em `DEFAULT_SECTIONS_COORDINATOR`. |
| `js/features/observation.js` | Extensão de `formatCriterionMobileDisplay(crit)` com `hasGuidance`, renderização SVG do botão `.btn-crit-detail-trigger` para critérios com orientação formativa (mantendo `1.1.1` sem gatilho) e ícone SVG em `getDimensionIconSvg()` para `'superacao_mecanicismo'`. |
| `js/features/history_notes.js` | Atualização de `openCriterionDetailModal(critId)` para preencher `#criterionDetailGuidanceBox` quando o critério possuir foco antimecanicismo, preservando `#criterionDetailFullText` 100% canônico. |
| `index.html` | Adição de `#indicatorsModeSwitcher` e `#indicatorsClassCompareBar` em `#screenIndicators`, contêiner `#criterionDetailGuidanceBox` em `#modalCriterionDetail`, cache-busting CSS `?v=1.79` e atualização para **Versão 1.79 (v8.2.45)**. |
| `css/02_layout.css` | Regra `.btn-crit-detail-trigger.btn-crit-detail-has-guidance` para visibilidade em desktop com padrão Hallmark. |
| `css/04_screens.css` | Estilos Hallmark para o seletor de modo, barra "Turma contra Turma", cards KPI comparativos, gráfico horizontal duplo das 5 dimensões, tabela de assimetrias e quadros formativos `#criterionDetailGuidanceBox`. |
| `css/05_modals.css` | Ajuste de `.dim-bottom-bar` e `.dim-icon-btn` para suportar 8 dimensões + botão de síntese em viewports estreitas sem esmagamento. |
| `js/features/indicators.js` | Funções `setIndicatorsCompareMode()`, `onIndicatorsCompareClassChange()`, `swapIndicatorsCompareClasses()`, `getComparableClassesForScope()`, `renderClassVsClassComparison()`, integração em `renderIndicatorsScreen()` e impressão PDF do comparativo em `exportCurrentIndicatorsView()`. |
| `js/audit/audit_engine.js` | Asserções determinísticas de Pilar 20 (`indicadores_decisao`), Pilar 23 (`rubricas_observacao` + `formadora_coordenacao`) e Versão 1.79 (`navegacao_layout`). |
| `CHANGELOG.md`, `intermediárias/`, `firebase_deploy/public/` | Registro duplo de versão, backup `aplicativo_v1.79_onda2_benchmark_turma_antimecanicismo.html` e espelhamento integral. |

---

## 3. Especificação de Implementação Passo a Passo (Snippets Exatos)

### Passo 1 — Estado SSOT e Autocura da Dimensão 8 (`js/core/state.js` e `js/config/seed.js`)

#### 1.1 Novos campos em `appState` (`js/core/state.js`, logo após linha 20)
```javascript
      bottlenecksSortMode: 'absolute',
      indicatorsCompareMode: 'standard', // 'standard' | 'class_vs_class' (Pilar 20)
      indicatorsCompareClassA: '',
      indicatorsCompareClassB: '',
      activeTabIndex: 0,
```

#### 1.2 Autocura e migração não-destrutiva em `loadState()` (`js/core/state.js`, junto à linha 154)
```javascript
          if (appState.indicatorsCompareMode !== 'class_vs_class') {
            appState.indicatorsCompareMode = 'standard';
          }
          if (typeof appState.indicatorsCompareClassA !== 'string') appState.indicatorsCompareClassA = '';
          if (typeof appState.indicatorsCompareClassB !== 'string') appState.indicatorsCompareClassB = '';
          if (!appState.activeSectionsCoordinator) {
            appState.activeSectionsCoordinator = appState.customDefaultCoordinator
              ? JSON.parse(JSON.stringify(appState.customDefaultCoordinator))
              : JSON.parse(JSON.stringify(DEFAULT_SECTIONS_COORDINATOR));
          } else if (!appState.customDefaultCoordinator && Array.isArray(appState.activeSectionsCoordinator)) {
            const hasDim8 = appState.activeSectionsCoordinator.some(s => s && s.key === 'superacao_mecanicismo');
            const defaultDim8 = DEFAULT_SECTIONS_COORDINATOR.find(s => s && s.key === 'superacao_mecanicismo');
            if (!hasDim8 && defaultDim8) {
              appState.activeSectionsCoordinator.push(JSON.parse(JSON.stringify(defaultDim8)));
              sanitized = true;
            }
          }
```

#### 1.3 Reset em `seedSampleData()` (`js/config/seed.js`, próximo à linha 12)
```javascript
      appState.statusLiberacaoRelatorios = 'liberado';
      appState.reportReleaseByCycle = {};
      appState.indicatorsCompareMode = 'standard';
      appState.indicatorsCompareClassA = '';
      appState.indicatorsCompareClassB = '';
```

---

### Passo 2 — Roteiro Antimecanicismo e Dimensão 8 da Coordenação (`js/config/rubrics.js`)

#### 2.1 Adicionar Dimensão 8 ao final de `DEFAULT_SECTIONS_COORDINATOR` (logo após a dimensão `relacao`, linhas 245–260)
```javascript
  ,
  {
    key: 'superacao_mecanicismo',
    title: 'Alinhamento Pedagógico e Superação do Mecanicismo',
    subSections: [
      {
        id: '8',
        title: 'Enfrentamento ao Mecanicismo',
        criteria: [
          { id: '8.1', text: 'Diagnostica e desestimula práticas mecanicistas na UE (ex.: cópia mecânica do quadro, treino repetitivo do nome ou folhas descontextualizadas)?' },
          { id: '8.2', text: 'Orienta os docentes a promoverem escrita espontânea, oralidade, perguntas abertas e criação autoral em vez de exercícios de repetição?' },
          { id: '8.3', text: 'Acompanha a organização de cantos diversificados e a redução de tempos ociosos de espera nas rotinas das turmas?' }
        ]
      }
    ]
  }
```

#### 2.2 Adicionar `ANTI_MECHANISM_GUIDANCE` logo após `getActiveSections(obs)`
```javascript
// Orientações formativas contextuais para superação do mecanicismo ("Ficha Denise" - Pilar 23)
// Vinculado apenas aos IDs oficiais existentes, sem alterar o texto canônico da matriz docente.
const ANTI_MECHANISM_GUIDANCE = {
  '1.3.1': {
    badge: 'Escrita espontânea vs. cópia mecânica',
    title: 'Diferencie elaboração infantil de treino repetitivo',
    observePractice: 'Observe se as crianças elaboram hipóteses próprias sobre a escrita (desenhos, garatujas, letras móveis, listas e textos coletivos com sentido social) e expressam suas ideias oralmente.',
    avoidMechanism: 'Sinal de alerta ("Ficha Denise"): cópia mecânica do quadro, treino isolado e repetitivo do próprio nome em folha xerocada ou leitura artificial de palavras soltas sem contexto.'
  },
  '1.1.2': {
    badge: 'Escuta e perguntas abertas',
    title: 'Instigue curiosidade e formulação de hipóteses',
    observePractice: 'Priorize perguntas que abrem múltiplas respostas ("Por que você acha que aconteceu isso?", "Como podemos testar?") e dê tempo para a criança argumentar e ouvir os colegas.',
    avoidMechanism: 'Evite perguntas fechadas em coro ou testes mecânicos de memorização que reduzem a roda a respostas únicas de "sim/não" ou repetição automática.'
  },
  '2.1.4': {
    badge: 'Fluidez da rotina e tempos de espera',
    title: 'Elimine filas e tempos ociosos prolongados',
    observePractice: 'Verifique se há propostas paralelas significativas (cantos de livros, desenho livre, jogos exploratórios) disponíveis enquanto o docente media pequenos grupos ou momentos individuais.',
    avoidMechanism: 'Tempo ocioso passivo (crianças aguardando sentadas em fila ou de braços cruzados nas mesas até a próxima tarefa coletiva padronizada).'
  },
  '2.3.4': {
    badge: 'Cantos diversificados e autoria',
    title: 'Garanta acesso ativo a materiais variados',
    observePractice: 'Confirme se cantos temáticos e riscadores, tintas, blocos lógicos, alfabetos móveis e materiais não estruturados estão na altura das crianças para criação e investigação autônoma.',
    avoidMechanism: 'Substituição sistemática de materiais expressivos e cantos por folhas padronizadas de pontilhado, treino motor ou colorir com modelo único.'
  }
};
```

---

### Passo 3 — Gatilho SVG e Ícone da Dimensão 8 (`js/features/observation.js`)

#### 3.1 Em `getDimensionIconSvg(dimKeyOrTitle, index)` (linha 360)
```javascript
      if (normalized.includes('mecanic') || normalized.includes('alinhamento')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`;
      }
```

#### 3.2 Em `formatCriterionMobileDisplay(crit)` (linhas 570–600) e `renderCriterionCard` (linhas 771–784)
- Manter integralmente as regras `isLong` originais e acrescentar `hasGuidance`:
```javascript
    function formatCriterionMobileDisplay(crit) {
      if (!crit || !crit.text) return { isLong: false, hasGuidance: false, mainText: '', fullText: '' };
      const text = crit.text;
      const hasGuidance = Boolean(typeof ANTI_MECHANISM_GUIDANCE !== 'undefined' && ANTI_MECHANISM_GUIDANCE[crit.id]);

      const parenMatch = text.match(/\(([^)]+)\)/);
      if (parenMatch && parenMatch[1].length > 20) {
        let mainText = text.replace(/\s*\([^)]+\)/, '');
        mainText = mainText.replace(/\s+([.,?!;:])/g, '$1').trim();
        return { isLong: true, hasGuidance, mainText, fullText: text };
      }

      if (text.length > 90) {
        if (text.includes(':')) {
          const parts = text.split(':');
          const prefix = parts[0].trim();
          if (prefix.length > 0 && prefix.length <= 55) {
            return { isLong: true, hasGuidance, mainText: prefix, fullText: text };
          }
        } else if (text.includes('—')) {
          const parts = text.split('—');
          const prefix = parts[0].trim();
          if (prefix.length > 0 && prefix.length <= 65) {
            return { isLong: true, hasGuidance, mainText: prefix, fullText: text };
          }
        }
      }

      return { isLong: false, hasGuidance, mainText: text, fullText: text };
    }
```
- Em `renderCriterionCard`: renderizar `.btn-crit-detail-trigger` sempre que `mobileFormat.isLong || mobileFormat.hasGuidance`, adicionando a classe `btn-crit-detail-has-guidance` quando `mobileFormat.hasGuidance`, usando SVG inline (zero emoji `ℹ️`):
```javascript
              ${(mobileFormat.isLong || mobileFormat.hasGuidance) ? `
                <button type="button"
                        class="btn-crit-detail-trigger ${mobileFormat.hasGuidance ? 'btn-crit-detail-has-guidance' : ''}"
                        onclick="openCriterionDetailModal('${crit.id}')"
                        title="${mobileFormat.hasGuidance ? 'Abrir enunciado oficial e foco formativo antimecanicismo' : 'Ver enunciado canônico oficial completo'}">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                  <span>${mobileFormat.hasGuidance && !mobileFormat.isLong ? 'Foco formativo' : 'Detalhes'}</span>
                </button>
              ` : ''}
```

---

### Passo 4 — Foco Formativo no Modal Canônico (`js/features/history_notes.js` + `index.html`)

- Em `index.html` (`#modalCriterionDetail`, após `#criterionDetailFullText`): inserir `<div id="criterionDetailGuidanceBox" class="criterion-guidance-box" style="display:none; margin-top:14px;"></div>`.
- Em `js/features/history_notes.js` dentro de `openCriterionDetailModal(critId)` (após preencher `#criterionDetailFullText`):
```javascript
      const guidanceBox = document.getElementById('criterionDetailGuidanceBox');
      if (guidanceBox) {
        const guidance = (typeof ANTI_MECHANISM_GUIDANCE !== 'undefined' && ANTI_MECHANISM_GUIDANCE[targetCrit.id])
          ? ANTI_MECHANISM_GUIDANCE[targetCrit.id]
          : null;
        if (guidance) {
          guidanceBox.style.display = 'block';
          guidanceBox.innerHTML = `
            <div class="criterion-guidance-header">
              <span class="criterion-guidance-pill">${escapeCriterionHtml(guidance.badge)}</span>
              <span class="criterion-guidance-title">${escapeCriterionHtml(guidance.title)}</span>
            </div>
            <div class="criterion-guidance-observe">
              <div class="criterion-guidance-sub">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                <span>O que observar na prática</span>
              </div>
              <p>${escapeCriterionHtml(guidance.observePractice)}</p>
            </div>
            <div class="criterion-guidance-avoid">
              <div class="criterion-guidance-sub">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                <span>Atenção a práticas mecanicistas</span>
              </div>
              <p>${escapeCriterionHtml(guidance.avoidMechanism)}</p>
            </div>
          `;
        } else {
          guidanceBox.style.display = 'none';
          guidanceBox.innerHTML = '';
        }
      }
```

---

### Passo 5 — Benchmark Seletivo "Turma contra Turma" (`index.html`, `css/04_screens.css`, `js/features/indicators.js`)

#### 5.1 Controles HTML em `#screenIndicators` (`index.html`, após `#indicatorsFilterToolbar` e antes de `#indicatorsSubTabsNav`)
- `#indicatorsModeSwitcher`: dois botões segmentados (`#btnIndModeStandard`: *Minha UE / Escopo vs. Referencial*; `#btnIndModeClassCompare`: *Comparativo Turma contra Turma*), altura `>= 44px`, SVGs inline.
- `#indicatorsClassCompareBar` (oculto inicialmente):
  - `<select id="indicatorsCompareClassA" onchange="onIndicatorsCompareClassChange()">` (`Turma 1 · Referência`)
  - `<button id="btnSwapCompareClasses" onclick="swapIndicatorsCompareClasses()">` (`Inverter turmas`)
  - `<select id="indicatorsCompareClassB" onchange="onIndicatorsCompareClassChange()">` (`Turma 2 · Comparada`)

#### 5.2 Motor Comparativo em `js/features/indicators.js`
- `getComparableClassesForScope(scopedObs, user, targetSchoolsInFocus)`: agrega todas as turmas ativas do escopo (`getClassesForSchool` em cada UE de `targetSchoolsInFocus`, complementando eventuais nomes de turmas presentes em `scopedObs` que não estejam listados diretamente), contando observações concluídas no filtro ativo e ordenando por quantidade de observações + escola + nome.
- `getObservationsForComparableClass(scopedObs, classValue)` (`value` codificado como `schoolName::className` para evitar colisão entre turmas homônimas de escolas distintas): aceita correspondência exata por `o.className` e `o.schoolName`, ou prefixo canônico de nome em registros legados quando houver correspondência única na mesma escola (ex.: `Infantil I` vs `Infantil I - Turma A` apenas se exato, ou casando exatamente `className`).
- `renderClassVsClassComparison(container, scopedObs, activeSections, user, scopeMeta)`:
  1. Reutiliza `calculateHierarchyStats(obsA, activeSections)` e `calculateHierarchyStats(obsB, activeSections)`.
  2. Renderiza `#classCompareContainer` com:
     - **Faixa de KPIs comparativos (`.class-compare-kpi-grid`):** Card Turma 1 (`#0066CC`, índice %, nº de observações e etapa/docentes), Card Delta Central (`Δ = Turma 1 − Turma 2` em pontos percentuais, badge calmo sem vermelho punitivo), Card Turma 2 (`#0D9488`, índice %, nº de observações e etapa/docentes).
     - **Comparativo nas 5 Grandes Dimensões:** para cada dimensão `sec`, barras paralelas (`Turma 1` vs `Turma 2`), percentuais tabulares e coluna de desvio (`+X p.p.` / `-X p.p.` / `0 p.p.`).
     - **Critérios com Maior Assimetria Pedagógica:** calcula `Math.abs(pctA - pctB)` para todos os critérios válidos em ambas as turmas, exibe os top 8 critérios em `.class-compare-asymmetry-table` (e versão responsiva em cartões no mobile) com link para `openCriterionDetailModal(critId)`.
     - **Estados de Borda:** se alguma turma não tiver observações no bimestre/filtro atual ou se `classA === classB`, exibe card explicativo claro mantendo a barra de seleção operante.
- Integração em `renderIndicatorsScreen()`:
  - Executa **após** o guarda de embargo do Pilar 22.
  - Se `targetType === 'coordenador'`: oculta `#indicatorsModeSwitcher` e `#indicatorsClassCompareBar`.
  - Se `targetType === 'professora'`: exibe `#indicatorsModeSwitcher` e atualiza `.active` nos botões. Se `appState.indicatorsCompareMode === 'class_vs_class'`, oculta `#indicatorsSubTabsNav`, exibe `#indicatorsClassCompareBar`, garante seleção padrão de 2 turmas distintas quando disponíveis e executa `renderClassVsClassComparison(...)` com `return`.

---

## 4. Critérios de Aceite, Riscos e Mitigações

| Risco / Caso de Borda | Mitigação Arquitetural |
| :--- | :--- |
| Turma sem observações concluídas no bimestre | Exibir mensagem informativa de ausência de observação para a turma selecionada sem divisão por zero ou `NaN%`. |
| Usuário seleciona a mesma turma em Turma 1 e Turma 2 | Exibir alerta orientativo neutro solicitando seleção de turmas distintas para comparação. |
| Usuários com `localStorage` anterior à v1.79 sem a Dimensão 8 | `loadState()` anexa a seção `superacao_mecanicismo` automaticamente quando `!appState.customDefaultCoordinator`. |
| Barra `#dimBottomBar` com 8 dimensões + síntese no mobile | Permitir rolagem horizontal suave (`overflow-x: auto`) mantendo os botões de `44x44px` (`flex-shrink: 0`) sem comprimí-los. |
| Interferência nas asserções de `rubricas_observacao` | Critério `1.1.1` não entra em `ANTI_MECHANISM_GUIDANCE`; `.btn-rubric-guidance-trigger` e `#modalRubricGuidance` jamais são criados; texto canônico de `DEFAULT_SECTIONS_TEACHER` permanece intocado. |

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

1. **`js/audit/audit_engine.js` — Módulo `indicadores_decisao`:**
   - **Adição (Pilar 20):** Verificar que `#indicatorsModeSwitcher` está visível em `targetType = 'professora'` e oculto em `'coordenador'`; chamar `setIndicatorsCompareMode('class_vs_class')` com turmas de teste, validar `#classCompareContainer`, barras nas dimensões, tabela de assimetrias e inversão do sinal do delta ao chamar `swapIndicatorsCompareClasses()`, restaurando `setIndicatorsCompareMode('standard')` ao final.
2. **`js/audit/audit_engine.js` — Módulo `rubricas_observacao`:**
   - **Preservação Integral:** Manter todas as asserções negativas existentes (ausência de `.btn-rubric-guidance-trigger`, `#modalRubricGuidance` e `.btn-crit-detail-trigger` em `1.1.1`).
   - **Adição (Pilar 23):** Abrir `openCriterionDetailModal('1.3.1')` e `openCriterionDetailModal('2.1.4')`, confirmando `#criterionDetailGuidanceBox` visível e contendo texto formativo de escrita espontânea / superação do mecanicismo e tempos de espera; abrir `openCriterionDetailModal('1.2.1')` confirmando `#criterionDetailGuidanceBox` oculto (`display: none`).
3. **`js/audit/audit_engine.js` — Módulo `formadora_coordenacao`:**
   - **Adição (Pilar 23):** Confirmar presença da seção `superacao_mecanicismo` (critérios `8.1`, `8.2`, `8.3`) na matriz da coordenação (`getActiveSections({ evaluatedType: 'coordenador' })`).
4. **`js/audit/audit_engine.js` — Módulo `navegacao_layout`:**
   - **Atualização:** Aceitar `Versão 1.79` no botão `.btn-changelog` e no card descritivo dentro de `#modalChangelog`.
5. **`audit_platform.py`:** Nenhuma alteração estrutural necessária; executar `--check-syntax` e `node --check` em todos os arquivos JS.
