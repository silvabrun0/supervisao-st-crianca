# Plano de Implementação: Mimetização da Estrutura de "Dados" da Coordenadora Pedagógica na Visão da Formadora (Hallmark Standard)

> **Status:** Planejado (Etapa 1 — O Arquiteto)  
> **Versão Alvo Sugerida:** 1.86 (`v8.2.52`)  
> **Público-alvo:** Formadora Pedagógica (`user.roleKey === 'formador'`), mantendo paridade com a Coordenação Pedagógica (`coordenador`) e governança do Núcleo de EI (`nucleo_ei`)  
> **Padrão Visual Obrigatório:** Hallmark Design Standard (`css/01_variables.css` tokens `:root`, zero `transition: all`, zero `all-caps` em rótulos/headers, zero emojis como ícones, `:focus-visible` instantâneo, `prefers-reduced-motion: reduce`, `overflow-x: clip`, `minmax(0, 1fr)` e contenção em camada única)

---

## 0. Diretriz de Execução (Leitura Obrigatória na Etapa 2)

Antes de aplicar qualquer modificação em código, o agente executor (**Etapa 2 — Operário**) **DEVE obrigatoriamente** ler integralmente:
1. `AGENTS.md`
2. `WORKFLOW_MACOS.md` (e `WORKFLOW.md`)
3. `.agents/skills/execucao-operario/SKILL.md`

### Travas Críticas da Etapa 2
- **Fidelidade ao Plano:** Executar exatamente os passos da Seção 3, sem refatorações fora de escopo e sem regredir fluxos de `coordenador`, `nucleo_ei`, `professora`, `gestor` ou `suprimentos`.
- **Proibição de Chrome Interativo:** Nunca abrir o Google Chrome gráfico ou `/browser`; utilizar exclusivamente `python3 audit_platform.py --silent-on-success` após o push.
- **Dupla Checagem:** Reler as regiões modificadas em todos os arquivos editados após salvar.
- **Blindagem Sintática Pré-Voo Obrigatória:** Executar `python3 audit_platform.py --check-syntax` (e `node --check` nos `.js` alterados) antes de qualquer commit/deploy.
- **Backup Intermediário:** Salvar snapshot em `intermediárias/aplicativo_v1.86_mimetizacao_dados_formadora.html`.
- **Changelog Duplo:** Atualizar sequencialmente em `CHANGELOG.md` e no `#modalChangelog` de `index.html`.
- **Espelhamento Firebase:** Sincronizar simultaneamente todos os arquivos alterados para `firebase_deploy/public/` (mantendo paridade com `firebase_deploy/public/js/...` e `firebase_deploy/public/css/...`).
- **Concorrência Pré-Push:** Executar `git fetch origin main` e `git log HEAD..origin/main --oneline` (aplicar `git pull --rebase origin main` se houver commits remotos), depois commit semântico e `git push origin main`.
- **Auditoria Pós-Deploy:** Executar `python3 audit_platform.py --silent-on-success` imediatamente após o push.

---

## 1. Diagnóstico, Similaridades e Diferenças Estruturais

### 1.1 O que define a estrutura de "Dados" na visão da Coordenadora Pedagógica (`coordenador`)
Na visão da Coordenadora (`#screenIndicators`, rotulada como **`Dados`** em `#deskTabDiagLabel` e `#mobTabDiag`), a experiência é altamente coesa porque cada tela responde a uma pergunta decisória clara sobre o único território sob sua gestão (**1 Unidade Escolar**):

1. **Identidade e Entrada Direta:** A aba chama-se **`Dados`** tanto no desktop quanto no mobile (e no Hub inicial `#coordinatorHomeHub` introduzido na v1.85).
2. **Filtros Enxutos sem Ruído:** Unidade Escolar (`user.school`) e Referencial (`Rede Municipal`) ficam travados e **ocultos** da barra de filtros (`js/features/indicators.js:3409-3414`), deixando apenas os controles acionáveis: `Turma` ↔ `Professor(a)` (mutuamente exclusivos), `Período`, toggle `Comparar com a rede` e `PDF`.
3. **Quatro Lentes Analíticas Simétricas (`#indicatorsLensNav`):**
   - **`Resumo`:** Hero único (`.ind-hero-summary-card`: consistência geral vs. rede + breakdown C/P/NR | cobertura de turmas no bimestre corrente + gaveta de pendentes + link `Ver cobertura →`) → `Evolução ao longo do ano` (4 bimestres clicáveis) → `Dificuldades e virtudes comuns` (ou `persistentes` no recorte individual).
   - **`Dimensões`:** Barra de busca (`Buscar critério...`), chips de faixa (`< 50%`, `50–74%`, `≥ 75%`), `Expandir · Recolher`, e árvore 3 níveis (Dimensão → Subdimensão → Critério) com referência comparativa e botão `?`.
   - **`Comparar`:** Sub-alternador limpo de 3 modos (`Entre bimestres`, `Entre turmas`, `Entre professores`), todos compartilhando o mesmo motor pareado (`renderEntityPairComparisonContent` / `renderBimesterVsBimesterComparison`): **Placar A vs. B** → **Gráfico SVG de Evolução Anual** (quando `Ano todo`) → **Acordeão `Por dimensão e subdimensão`** (`buildCompareDimensionsAccordionCardHtml`) → **`Maiores diferenças`** (critérios de maior assimetria).
   - **`Cobertura`:** `Quadro de Controle Bimestral` com fita de 4 indicadores (`Não realizadas`, `Pendentes`, `Concluídas`, `Ciclo anual`), 5 chips de filtro rápido e matriz `Turma × 4 Bimestres` com ação direta de agendamento/retomada.

### 1.2 Matriz de Similaridades e Diferenças (Coordenadora vs. Formadora)

| Dimensão Estrutural | Visão da Coordenadora (`coordenador`) | Visão Atual da Formadora (`formador`) | Diagnóstico (Similaridade vs. Lacuna a Mimetizar) |
| :--- | :--- | :--- | :--- |
| **Instrumento-base** | `DEFAULT_SECTIONS_TEACHER` (Turmas/Professoras). | Mesmo instrumento (`professora` / `turma`) por padrão; `coordenador` fica oculto quando `!areSecondaryModulesActive()`. | **Similaridade total:** ambas analisam os mesmos dados pedagógicos de sala quando os módulos secundários estão ocultos. |
| **Nome da Aba** | **`Dados`** (desktop, mobile e Hub Home). | **`Painel & Indicadores`** (desktop) / **`Comparar`** (mobile). | **Diferença artificial:** o nome `Comparar` no mobile e `Painel & Indicadores` no desktop oculta que a aba contém toda a estrutura `Dados` (Resumo, Dimensões, Comparar, Cobertura). |
| **Escala Hierárquica** | **1 UE (fixa)** → Turmas → Professoras → Bimestres. | **1 Polo (principal)** + consulta aberta (Rede / Outros Polos / Outras UEs) → **Escolas (Coordenações)** → Turmas → Professoras. | **Diferença legítima de domínio:** a Formadora possui um **nível hierárquico a mais** acima das turmas (o nível **Escola / Coordenação**), que precisa espelhar os mesmos padrões visuais e operacionais que a Coordenadora tem para suas Turmas. |
| **Barra de Filtros** | Oculta UE e Referencial; exibe `Turma`, `Professor(a)`, `Período`, toggle `Comparar com a rede`, `PDF`. | Exibe 4 `<optgroup>` no seletor de Unidade + `Referencial comparativo` + `Turma` + `Professor(a)` + `Período` + toggle + `PDF`. | **Diferença parcial:** quando a Formadora foca em **1 Escola**, os controles já ficam próximos; quando está em **Meu Polo**, a lista de turmas/docentes agrega muitas escolas e merece agrupamento claro e indicação contextual limpa na Pílula de Contexto. |
| **Lente `Resumo`** | Hero → Evolução → Dificuldades e Virtudes → *(sem tabela de UEs)*. | Hero → Evolução → Dificuldades e Virtudes → Tabela Executiva de UEs (`executiveUETableHtml`). | **Similaridade alta + oportunidade:** falta exibir na tabela executiva a **Coordenadora vinculada** à UE, o **delta vs. referencial**, e ação rápida `Comparar` (além de `Focar UE`), aproximando a leitura territorial da clareza dos cards da Coordenadora. |
| **Lente `Dimensões`** | Árvore 3 níveis com busca, chips de faixa e referência da rede. | Mesma árvore 3 níveis, com referência ajustável (`Rede`, `Meu Polo` ou `Outro Polo`). | **Similaridade total:** comportamento já unificado e sólido. |
| **Lente `Comparar`** | 100% pareada A vs. B (`Entre bimestres`, `Entre turmas`, `Entre professores`) com placar, evolução anual, acordeão e `Maiores diferenças`. | `Entre formadoras` é pareado + ranking; `Escolas do Polo` (`renderCoordinatorComparisonView`) é **apenas ranking vertical de barras**, sem pareamento A vs. B! | **Maior lacuna estrutural:** a Formadora não consegue comparar **Escola A vs. Escola B** do seu polo (ou da rede) com a mesma estrutura analítica pareada (placar + evolução anual SVG + acordeão Dimensão/Subdimensão + `Maiores diferenças`) que a Coordenadora usa para **Turma 1 vs. Turma 2** e a Formadora já usa em **Entre formadoras**. |
| **Lente `Cobertura`** | Quadro de Controle por **Turmas** da UE (8–12 linhas), com botão `Agendar` válido (`quickScheduleForClass`). | Lista **achatada de todas as turmas do Polo** (30–60+ linhas), **sem o nome da escola na linha da tabela desktop** (`indicators.js:5502-5509`), e com botão `Agendar` que abre o modal da Formadora tentando preencher uma turma onde só existem Coordenadoras (`schedule.js:1120-1124`)! | **Diferença crítica + bug latente:** no nível Polo, a Formadora precisa primeiro de uma visão **`Por Escola` (e sua Coordenação)** no Quadro de Controle (espelhando como a Coordenadora vê suas Turmas), com drill para **`Por Turma`** exibindo a escola de cada turma e substituindo `Agendar` (inválido para turma na Formadora) por **`+ Encaminhamento`** / **`Ver escola`** (RBAC-correto!). |
| **Fronteira Adjacente (`Início` e `Feedback e Apoio`)** | Hub `#coordinatorHomeHub` (`v1.85`) e aba `Feedback e Apoio` (`v1.83`, já prevendo Fase 2 em `support_feedback.js:254`). | `renderFormadoraHomeDashboard()` na Home; `Feedback e Apoio` ainda retorna vazio para `formador`. | **Escopo separado:** este plano mantém o foco cirúrgico na **estrutura de `Dados` (`#screenIndicators`)** e seus gatilhos diretos a partir da Home (`openFormadoraUnitSummary` / `openFormadoraCompareView`), registrando `Feedback e Apoio (Fase 2)` como evolução futura desacoplada. |

---

## 2. Arquitetura da Solução e Pontos de Impacto

```mermaid
flowchart TD
    A["Visão Coordenadora (Dados)"] -->|"Mimetismo Estrutural"| B["Visão Formadora (Dados)"]
    
    subgraph Coordenadora ["Nível Unidade Escolar (1 UE)"]
      C1["Filtros: Turma / Prof / Período"]
      C2["Resumo: Hero + Evolução + Destaques"]
      C3["Dimensões: Árvore 3 Níveis"]
      C4["Comparar: Bimestres | Turmas | Professores (Pareado A vs B)"]
      C5["Cobertura: Quadro de Controle por Turma (4 Bimestres)"]
    end

    subgraph Formadora ["Nível Polo Regional + Consulta Aberta"]
      F1["Aba 'Dados' + Filtros com Recorte Territorial Claro"]
      F2["Resumo: Hero + Evolução + Destaques + Quadro de Escolas/CPs do Polo"]
      F3["Dimensões: Árvore 3 Níveis (UE / Polo / Rede)"]
      F4["Comparar: Entre escolas (Pareado A vs B + Ranking) | Entre formadoras | Bimestres | Turmas | Professores"]
      F5["Cobertura: Alternador 'Por Escola' (padrão no Polo) e 'Por Turma' (com Escola visível e ação RBAC válida)"]
    end

    C1 -.-> F1
    C2 -.-> F2
    C3 -.-> F3
    C4 -.->|"Mesmo motor renderEntityPairComparisonContent()"| F4
    C5 -.->|"Espelhamento hierárquico UE -> Turma"| F5
```

### Mapa de Arquivos Impactados

| Arquivo Principal | Espelho Firebase (`firebase_deploy/public/`) | Natureza da Alteração |
| :--- | :--- | :--- |
| `js/core/rbac.js` | `firebase_deploy/public/js/core/rbac.js` | Padronizar `#deskTabDiagLabel` para `'Dados'` também na visão da Formadora (unificação terminológica semântica), mantendo rótulos contextuais da Home. |
| `js/core/navigation.js` | `firebase_deploy/public/js/core/navigation.js` | Padronizar slot mobile `#mobTabDiag` para `'Dados'` na visão `formador` (`updateMobileTabbarForRole`), alinhando com a nomenclatura da Coordenadora. |
| `js/core/state.js` | `firebase_deploy/public/js/core/state.js` | Adicionar chaves de estado para o comparativo pareado de escolas (`indicatorsCompareSchoolA`, `indicatorsCompareSchoolB`, `indicatorsCompareSchoolBimA`, `indicatorsCompareSchoolBimB`) e modo de cobertura (`indicatorsCoverageGroupMode: 'auto' \| 'schools' \| 'classes'`), com saneamento retrocompatível em `loadState()`. |
| `js/features/indicators.js` | `firebase_deploy/public/js/features/indicators.js` | 1) Enriquecer `executiveUETableHtml` com Coordenadora vinculada e botão `Comparar`; 2) Mimetizar o comparativo pareado A vs. B em **Entre escolas** (`getComparableSchoolsForScope`, `getObservationsForComparableSchool`, `renderSchoolVsSchoolComparison`) integrando placar, evolução anual SVG, acordeão Dimensão/Subdimensão, `Maiores diferenças` e o ranking de escolas do polo abaixo; 3) Implementar visão hierárquica **`Por Escola` \| `Por Turma`** na Lente `Cobertura` da Formadora/Núcleo, exibir nome da escola em cada turma quando multi-UE e corrigir ação RBAC em células/botões da `Cobertura` (impedindo `quickScheduleForClass` para `formador`). |
| `index.html` | `firebase_deploy/public/index.html` | Atualizar `<title>` / rótulos de barra se aplicável, adicionar botão de inversão (`#btnSwapCompareSides`) opcional em `#indicatorsClassCompareBar` para paridade visual com `Entre formadoras`, bump de cache-busting (`?v=...`) e registro da **Versão 1.86** no `#modalChangelog`. |
| `css/04_screens.css` | `firebase_deploy/public/css/04_screens.css` | Estilos Hallmark para alternador `Por Escola | Por Turma` na `Cobertura`, badge/subtítulo de escola na tabela de cobertura multi-UE, botão de inversão no comparativo pareado e ações da tabela executiva, 100% em tokens `:root` sem `transition: all`, sem `all-caps` e sem emojis. |
| `js/audit/audit_engine.js` | `firebase_deploy/public/js/audit/audit_engine.js` | Atualização do Módulo 10 (`indicadores_decisao`) e Módulo 12 (`navegacao_layout`) para validar os novos fluxos da Formadora (`Dados`, `Entre escolas` pareado + ranking, `Cobertura` `Por Escola` / `Por Turma` e guarda RBAC de agendamento). |
| `CHANGELOG.md` | — | Registro executivo e detalhado da Versão 1.86. |

---

## 3. Especificação de Implementação Passo a Passo (Hallmark Standard)

### Passo 3.1 — Unificação Terminológica da Aba `Dados` (`js/core/rbac.js` e `js/core/navigation.js`)

1. **Em `js/core/rbac.js` (dentro de `applyUserRoleUI()`, bloco `else if (user.roleKey === 'formador')`, linha ~845):**
   Garantir que `#deskTabDiagLabel` use **`Dados`** (mesma identidade da Coordenadora) em vez de manter o legado `'Painel & Indicadores'`:
   ```javascript
   if (deskTabDiagLabel) deskTabDiagLabel.innerText = 'Dados';
   ```
2. **Em `js/core/navigation.js` (dentro de `updateMobileTabbarForRole(user)`, linha ~106):**
   Substituir:
   ```javascript
   } else if (curUser.roleKey === 'formador') {
     showSlot('mobTabHome', 'Polo', '25%');
     showSlot('mobTabDiag', 'Comparar', '25%');
     showSlot('mobTabNotes', 'Notas', '25%');
     showSlot('mobTabMenu', 'Menu', '25%');
   ```
   Por:
   ```javascript
   } else if (curUser.roleKey === 'formador') {
     showSlot('mobTabHome', 'Polo', '25%');
     showSlot('mobTabDiag', 'Dados', '25%');
     showSlot('mobTabNotes', 'Notas', '25%');
     showSlot('mobTabMenu', 'Menu', '25%');
   ```
   > **Nota de Compatibilidade:** Todos os IDs (`#deskTabDiag`, `#mobTabDiag`, `#screenIndicators`) permanecem inalterados; apenas o rótulo visível é padronizado para `Dados`, refletindo fielmente as 4 lentes (`Resumo`, `Dimensões`, `Comparar`, `Cobertura`).

---

### Passo 3.2 — Estado Global e Retrocompatibilidade (`js/core/state.js`)

1. **Em `appState` (`js/core/state.js`, após `indicatorsCompareClassBimB: 'ALL'`, linha ~25):**
   ```javascript
   indicatorsCompareSchoolA: '',
   indicatorsCompareSchoolB: '',
   indicatorsCompareSchoolBimA: 'ALL',
   indicatorsCompareSchoolBimB: 'ALL',
   indicatorsCoverageGroupMode: 'auto', // 'auto' | 'schools' | 'classes'
   ```
2. **Em `loadState()` (`js/core/state.js`, junto ao saneamento de `indicatorsActiveLens` / `indicatorsCompareMode`):**
   Garantir fallback seguro se o estado salvo em `localStorage` (`SERTAO_CRIANCA_APP_STATE_V6`) vier de versões anteriores:
   ```javascript
   if (typeof appState.indicatorsCompareSchoolA !== 'string') appState.indicatorsCompareSchoolA = '';
   if (typeof appState.indicatorsCompareSchoolB !== 'string') appState.indicatorsCompareSchoolB = '';
   if (!appState.indicatorsCompareSchoolBimA) appState.indicatorsCompareSchoolBimA = 'ALL';
   if (!appState.indicatorsCompareSchoolBimB) appState.indicatorsCompareSchoolBimB = 'ALL';
   if (!['auto', 'schools', 'classes'].includes(appState.indicatorsCoverageGroupMode)) {
     appState.indicatorsCoverageGroupMode = 'auto';
   }
   ```

---

### Passo 3.3 — Botão de Inversão no Comparativo Pareado e Atualização de Sub-modos (`index.html` e `js/features/indicators.js`)

1. **Em `index.html`, no bloco `#indicatorsClassCompareBar` (linhas 1346–1365):**
   Adicionar o botão `Inverter` entre os dois cards (`is-a` e `is-b`) espelhando exatamente o layout de `renderFormadorasComparisonView` (`class-compare-swap-wrap`):
   ```html
   <div id="indicatorsClassCompareBar" class="indicators-class-compare-bar no-print" style="display:none;">
     <div class="class-compare-controls-grid">
       <div class="class-compare-field class-compare-side-card is-a">
         <label for="indicatorsCompareClassA" class="class-compare-label">
           <span class="class-compare-dot-a"></span>
           <span id="compareSideALabelText">Turma 1</span>
         </label>
         <select id="indicatorsCompareClassA" class="form-select form-control" onchange="onIndicatorsCompareClassChange()"></select>
         <select id="indicatorsCompareClassBimA" class="form-select form-control class-compare-bim-select" aria-label="Bimestre do Lado 1" onchange="onIndicatorsCompareClassChange()"></select>
       </div>
       <div class="class-compare-swap-wrap">
         <button type="button" id="btnSwapIndicatorsCompare" class="btn btn-secondary class-compare-swap-btn" onclick="swapIndicatorsCompareClasses()" title="Inverter seleções comparadas">
           <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
           <span>Inverter</span>
         </button>
       </div>
       <div class="class-compare-field class-compare-side-card is-b">
         <label for="indicatorsCompareClassB" class="class-compare-label">
           <span class="class-compare-dot-b"></span>
           <span id="compareSideBLabelText">Turma 2</span>
         </label>
         <select id="indicatorsCompareClassB" class="form-select form-control" onchange="onIndicatorsCompareClassChange()"></select>
         <select id="indicatorsCompareClassBimB" class="form-select form-control class-compare-bim-select" aria-label="Bimestre do Lado 2" onchange="onIndicatorsCompareClassChange()"></select>
       </div>
     </div>
   </div>
   ```
   *(Verificar em `css/04_screens.css` que `.class-compare-controls-grid` suporte 3 colunas no desktop — `1fr auto 1fr` — quando `.class-compare-swap-wrap` estiver presente, e 1 coluna `minmax(0, 1fr)` no mobile, exatamente como já funciona em `renderFormadorasComparisonView`.)*

2. **Atualizar `onIndicatorsCompareClassChange()` e `swapIndicatorsCompareClasses()` em `js/features/indicators.js` (linhas ~8590–8623):**
   Tratar os três modos pareados (`schools` / `coordinators`, `teachers`, `classes`) de forma uniforme:
   ```javascript
   function onIndicatorsCompareClassChange() {
     const selA = document.getElementById('indicatorsCompareClassA');
     const selB = document.getElementById('indicatorsCompareClassB');
     const bimSelA = document.getElementById('indicatorsCompareClassBimA');
     const bimSelB = document.getElementById('indicatorsCompareClassBimB');
     const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
     const effective = resolveCompareSubModeForUser(user);
     if (effective === 'teachers') {
       if (selA) appState.indicatorsCompareTeacherA = selA.value || '';
       if (selB) appState.indicatorsCompareTeacherB = selB.value || '';
       if (bimSelA) appState.indicatorsCompareTeacherBimA = bimSelA.value || 'ALL';
       if (bimSelB) appState.indicatorsCompareTeacherBimB = bimSelB.value || 'ALL';
     } else if (effective === 'coordinators' || effective === 'schools') {
       if (selA) appState.indicatorsCompareSchoolA = selA.value || '';
       if (selB) appState.indicatorsCompareSchoolB = selB.value || '';
       if (bimSelA) appState.indicatorsCompareSchoolBimA = bimSelA.value || 'ALL';
       if (bimSelB) appState.indicatorsCompareSchoolBimB = bimSelB.value || 'ALL';
     } else {
       if (selA) appState.indicatorsCompareClassA = selA.value || '';
       if (selB) appState.indicatorsCompareClassB = selB.value || '';
       if (bimSelA) appState.indicatorsCompareClassBimA = bimSelA.value || 'ALL';
       if (bimSelB) appState.indicatorsCompareClassBimB = bimSelB.value || 'ALL';
     }
     saveState();
     renderIndicatorsScreen();
   }

   function swapIndicatorsCompareClasses() {
     const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
     const effective = resolveCompareSubModeForUser(user);
     if (effective === 'teachers') {
       [appState.indicatorsCompareTeacherA, appState.indicatorsCompareTeacherB] = [appState.indicatorsCompareTeacherB || '', appState.indicatorsCompareTeacherA || ''];
       [appState.indicatorsCompareTeacherBimA, appState.indicatorsCompareTeacherBimB] = [appState.indicatorsCompareTeacherBimB || 'ALL', appState.indicatorsCompareTeacherBimA || 'ALL'];
     } else if (effective === 'coordinators' || effective === 'schools') {
       [appState.indicatorsCompareSchoolA, appState.indicatorsCompareSchoolB] = [appState.indicatorsCompareSchoolB || '', appState.indicatorsCompareSchoolA || ''];
       [appState.indicatorsCompareSchoolBimA, appState.indicatorsCompareSchoolBimB] = [appState.indicatorsCompareSchoolBimB || 'ALL', appState.indicatorsCompareSchoolBimA || 'ALL'];
     } else {
       [appState.indicatorsCompareClassA, appState.indicatorsCompareClassB] = [appState.indicatorsCompareClassB || '', appState.indicatorsCompareClassA || ''];
       [appState.indicatorsCompareClassBimA, appState.indicatorsCompareClassBimB] = [appState.indicatorsCompareClassBimB || 'ALL', appState.indicatorsCompareClassBimA || 'ALL'];
     }
     saveState();
     renderIndicatorsScreen();
   }
   ```

---

### Passo 3.4 — Mimetização da Lente `Resumo`: Tabela Executiva Enriquecida (`js/features/indicators.js`)

Em `renderIndicatorsScreen()`, no bloco `executiveUETableHtml` para `targetType !== 'coordenador'` (linhas ~4583–4688):
1. Buscar a Coordenadora vinculada à UE (`(appState.teamMembers || []).find(m => m.roleKey === 'coordenador' && ((uObj && uObj.id && m.escolaId === uObj.id) || m.school === uName))`) e exibir abaixo do nome da escola (`Coord.: ${coordName} · ${uPolo}`).
2. Calcular `deltaRef` da UE em relação a `benchOverallPercent` (quando `showNetworkRef` estiver ativo) e exibir junto ao percentual da escola (`+4%` / `-3%`).
3. Na coluna `Ação`, manter `Focar UE` (sem seta colada ao texto — Hallmark Floor 10!) e adicionar atalho discreto `Comparar` (`compareWithSpecificSchool('${safeUnit}')`) que abre diretamente a Lente `Comparar` em `Entre escolas` com a escola selecionada no Lado 1 (`indicatorsCompareSchoolA`) contra o referencial ou outra escola do polo.
4. Quando a Formadora seleciona **uma escola específica** (`focusedUnitName !== null`), `executiveUETableHtml` naturalmente não é exibida, tornando a Lente `Resumo` **estruturalmente idêntica** à visão da Coordenadora daquela unidade.

---

### Passo 3.5 — Mimetização da Lente `Comparar`: Modo Pareado `Entre escolas` + Ranking (`js/features/indicators.js`)

Esta é a principal evolução arquitetural para mimetizar a estrutura de `Dados` da Coordenadora na Formadora:

1. **Em `resolveCompareSubModeForUser(user)` (linhas ~7190–7201):**
   ```javascript
   function resolveCompareSubModeForUser(user) {
     const sub = appState.indicatorsCompareSubMode || 'auto';
     if (sub === 'bimesters') return 'bimesters';
     if (sub === 'classes') return 'classes';
     if (sub === 'teachers') return 'teachers';
     if (user && (user.roleKey === 'coordenador' || user.roleKey === 'professora')) {
       return 'bimesters';
     }
     if (sub === 'formadoras') return 'formadoras';
     if (sub === 'schools' || sub === 'coordinators') return 'coordinators';
     if (user && user.roleKey === 'formador') return 'coordinators';
     return 'polos';
   }
   ```
   E em `setIndicatorsLens('compare', ...)` (linhas ~7885–7889), manter `appState.indicatorsCompareMode = 'class_vs_class'` também quando `effective === 'coordinators'` para Formadora (para que `exportCurrentIndicatorsView` imprima a tela comparativa corretamente).

2. **Rótulo limpo no Sub-alternador (`buildCompareSubSwitcher`, linha ~3464):**
   Para Formadora, manter a progressão hierárquica natural da rede/polo:
   - **`Entre escolas`** (`coordinators`)
   - **`Entre formadoras`** (`formadoras`)
   - **`Entre bimestres`** (`bimesters`)
   - **`Entre turmas`** (`classes`)
   - **`Entre professores`** (`teachers`)

3. **Novos helpers de resolução de Escolas comparáveis (`js/features/indicators.js`, próximos a `getComparableClassesForScope`):**
   ```javascript
   function getComparableSchoolsForScope(redeObs, user, scopeMode = 'my_polo') {
     const units = Array.isArray(appState.units) ? appState.units : [];
     const ownUnits = (user && user.roleKey === 'formador') ? getPoloUnitsForUser(user) : [];
     const ownSet = new Set(ownUnits);
     const filteredUnits = (scopeMode === 'my_polo' && ownUnits.length > 0)
       ? units.filter(u => ownSet.has(u.name))
       : units;

     return filteredUnits.map(u => {
       const obs = (redeObs || []).filter(o => (u.id && o.escolaId === u.id) || o.schoolName === u.name);
       const coord = (appState.teamMembers || []).find(m =>
         m.roleKey === 'coordenador' && ((u.id && m.escolaId === u.id) || m.school === u.name)
       );
       return {
         key: u.name,
         id: u.id || '',
         name: u.name,
         school: u.name,
         polo: u.polo || 'Sem polo',
         coordinatorName: coord ? coord.name : 'Coordenação não atribuída',
         isOwnPolo: ownSet.has(u.name),
         obsCount: obs.length
       };
     }).sort((a, b) => {
       if (a.isOwnPolo !== b.isOwnPolo) return a.isOwnPolo ? -1 : 1;
       if (b.obsCount !== a.obsCount) return b.obsCount - a.obsCount;
       return a.name.localeCompare(b.name);
     });
   }

   function getObservationsForComparableSchool(obsList, schoolItem) {
     if (!schoolItem) return [];
     return (obsList || []).filter(o =>
       (schoolItem.id && o.escolaId === schoolItem.id) || o.schoolName === schoolItem.name
     );
   }

   function compareWithSpecificSchool(schoolName) {
     if (!schoolName) return;
     appState.indicatorsCompareSchoolA = schoolName;
     setIndicatorsLens('compare', 'coordinators');
   }
   ```

4. **Integrar o Comparativo Pareado A vs. B dentro de `renderCoordinatorComparisonView` (ou delegando para `renderSchoolVsSchoolComparison` + ranking abaixo):**
   No ramo `else if (user.roleKey === 'formador')` de `renderIndicatorsScreen()` (linhas ~3561–3573):
   - Exibir `#indicatorsClassCompareBar` (`classCompareBar.style.display = 'block'`) com:
     - `compareSideALabelText` = `'Escola 1'`
     - `compareSideBLabelText` = `'Escola 2'`
   - Dentro de `#compareContentInner`:
     - **Bloco 1 (Pareado A vs. B — idêntico à Coordenadora):** Executa `renderSchoolVsSchoolComparison(pairEl, redeObs, activeSections, user, scopeMeta)` que popula `#indicatorsCompareClassA/B` + `#indicatorsCompareClassBimA/B` (permitindo inclusive comparar **a mesma Escola em bimestres diferentes**, ex: Escola X · 1º Bim vs. Escola X · 2º Bim, ou **Escola 1 vs. Escola 2** no ano todo!) e chama **`renderEntityPairComparisonContent(...)`** (`scopeKey: 'schools'`, `entityKindLabel: 'escola'`, `entityKindPlural: 'escolas'`).
       - Isso entrega automaticamente: **Placar A vs. B**, **Gráfico SVG de Evolução Anual** (quando `Ano todo` e escolas distintas), **Acordeão `Por dimensão e subdimensão`**, e **`Maiores diferenças`** (critérios com maior assimetria entre as duas escolas)!
     - **Bloco 2 (Panorama / Ranking do Polo ou Rede — preservação e evolução do existente):** Logo abaixo do comparativo pareado, renderizar `#coordinatorCompareContainer` (com alternador `Meu polo | Todas as escolas da rede`, filtro por dimensão, ordenação, linha tracejada de Média da Rede, botão `Ver escola`, `+ Encaminhamento` e novo botão `Comparar aqui` que coloca a escola no seletor A/B acima).
   - **Atenção:** Preservar os seletores e classes `#coordinatorCompareContainer` e `.coord-compare-card` para manter compatibilidade total com os testes existentes no Módulo 10 de `js/audit/audit_engine.js` (linhas 3575–3579)!

---

### Passo 3.6 — Mimetização e Correção da Lente `Cobertura` (Quadro de Controle Bimestral Hierárquico) (`js/features/indicators.js`)

1. **Alternador de Nível no Quadro de Controle (`Por Escola` | `Por Turma`):**
   Quando `targetType === 'professora'` e o usuário for `formador` ou `nucleo_ei` e estiver visualizando **múltiplas escolas** (`targetSchoolsInFocus.length > 1`):
   - Disponibilizar função `setIndicatorsCoverageGroupMode(mode)` (`'schools'` | `'classes'`).
   - Quando `appState.indicatorsCoverageGroupMode === 'auto'`, resolver automaticamente para `'schools'` se `(user.roleKey === 'formador' || isNucleoEI(user)) && targetSchoolsInFocus.length > 1`, e para `'classes'` caso contrário (1 escola focada ou perfil `coordenador`).
   - Renderizar no cabeçalho de `#bimesterSemaphoreSection` um controle segmentado limpo (`.compare-submode-switcher`):
     - `Por Escola` (`schools`)
     - `Por Turma` (`classes`)

2. **Visão `Por Escola` (Espelhando o Quadro de Controle da Coordenadora um nível acima):**
   - **Fita compacta de 4 métricas** no nível das escolas do recorte:
     - `Escolas c/ pendência` (escolas com turma atrasada/não realizada)
     - `Em andamento · Xº Bim` (escolas com cobertura parcial no bimestre atual)
     - `Escolas 100% · Xº Bim` (`X/Y escolas` com todas as turmas concluídas no bimestre)
     - `Ciclo anual do polo` (`%` médio de cobertura de turmas nos 4 bimestres)
   - **Tabela Matricial (Desktop) e Cards (Mobile):**
     - Coluna 1: **Unidade Escolar** + `Coord.: Nome da Coordenadora` + total de turmas.
     - Colunas 2–5 (`1º Bim`..`4º Bim`): pílula com status da escola naquele bimestre (`X/Y turmas`, percentual de consistência da escola no bimestre, e status semântico calmo: verde se 100%, âmbar se parcial no prazo, vermelho se pendente após prazo ou 0% encerrado, neutro se futuro). Ao clicar na pílula, foca a escola em `Por Turma` naquele bimestre (`focusCoverageSchoolClasses(unitName)`).
     - Coluna 6 (`Ciclo Anual`): barra de progresso de turmas concluídas / (`totalTurmas × 4`).
     - Coluna 7 (`Ação`): botões `Ver turmas` (`focusCoverageSchoolClasses`) e `+ Nota` (`openFormadoraNoteForSchool` — apenas quando pertencente ao próprio polo).

3. **Ajustes na Visão `Por Turma` para Multi-UE e Correção de RBAC (`indicators.js`, linhas ~5498–5546 e ~2647–2660):**
   - **Identificação da Escola na Tabela Desktop:** Quando `targetSchoolsInFocus.length > 1`, exibir `cls.school` na primeira coluna da tabela (`<span style="font-weight:600; color:var(--ink-body);">${escapeCompareHtml(cls.school)}</span> · `) logo acima/ao lado do turno e docentes, eliminando a ambiguidade entre turmas homônimas de escolas diferentes (ex: *"Infantil IV A"* de duas escolas).
   - **Correção da Ação de Agendamento na Formadora (`canScheduleClass` / `canScheduleMember`):**
     - Atualmente (linha 5498), `canScheduleClass` permite que `formador` chame `quickScheduleForClass(...)` nas escolas do seu polo, o que abre o modal da Formadora tentando selecionar uma turma onde só há Coordenadoras (`schedule.js:1120-1124`).
     - **Regra correta:** Apenas `user.roleKey === 'coordenador'` agenda observação de turma/docente (`const isCoordRole = (user.roleKey === 'coordenador');`). Para `formador` nas UEs do próprio polo, substituir o botão `Agendar` por `+ Nota` (chamando `openFormadoraNoteForSchool(cls.school, coordName)`) tanto na tabela de `Cobertura` quanto na gaveta `pendingListItemsHtml` (linha ~4923)!
     - Em `handleSemaphoreCellClick(className, schoolName, bimesterName, statusObj)` (linha 2647): quando `statusObj.status === 'overdue' || statusObj.status === 'in_progress'`, só invocar `quickScheduleForClass` se `getCurrentUser().roleKey === 'coordenador'`; caso seja `formador`, exibir toast informativo (`Observação de turma sob responsabilidade da coordenação da unidade.`) ou abrir resumo da escola.

---

### Passo 3.7 — Estilização Hallmark (`css/04_screens.css`)

Adicionar/ajustar em `css/04_screens.css` respeitando **100% do Hallmark Floor**:
- Usar exclusivamente variáveis declaradas em `css/01_variables.css` (`--bg-surface`, `--bg-surface-subtle`, `--ink-primary`, `--ink-muted`, `--border-rule`, `--brand-primary`, `--radius-md`, `--radius-lg`, `--shadow-hairline`, `--touch-target-min`).
- Proibido `transition: all`, proibido animação de `width`/`height`/`top`/`left`, proibido `text-transform: uppercase` em labels/cabeçalhos, proibido emojis, proibido aninhamento de cards dentro de cards.
- Garantir `.class-compare-controls-grid` responsiva com `grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)` no desktop (`>= 768px`) e `minmax(0, 1fr)` em telas menores, `.semaphore-header-row` com alinhamento flexível entre título e switcher `Por Escola | Por Turma`, e alvos de toque `min-height: 44px`.

---

## 4. Critérios de Aceite e Roteiro de Teste

1. **Identidade e Navegação (`Dados`):**
   - Logar como `clarice` (`formador`).
   - Confirmar que a aba na barra superior desktop e na barra inferior mobile exibe **`Dados`** (e não mais `Painel & Indicadores` / `Comparar`).
2. **Paridade na Lente `Resumo`:**
   - Na Lente `Resumo` em `Meu Polo`, confirmar Hero de Consistência + Cobertura, `Evolução ao longo do ano`, `Dificuldades e virtudes comuns`, e Tabela Executiva de UEs exibindo Coordenadora vinculada, cobertura, consistência, delta e ações `Focar UE` e `Comparar`.
   - Ao clicar em `Focar UE` (ex: `CEI Professora Maria de Lourdes`), confirmar que a Lente `Resumo` assume estrutura idêntica à da Coordenadora (sem tabela de UEs, apenas filtros da escola + Hero + Evolução + Destaques).
3. **Mimetismo Pareado na Lente `Comparar` (`Entre escolas`):**
   - Na Lente `Comparar`, selecionar `Entre escolas`.
   - Selecionar duas escolas do polo (ou a mesma escola em bimestres diferentes) e clicar em `Inverter`.
   - Confirmar exibição do **Placar A vs. B**, **Gráfico SVG de Evolução Anual** (em `Ano todo` com escolas distintas), **Acordeão `Por dimensão e subdimensão`**, **`Maiores diferenças`**, e abaixo o **Ranking comparativo das escolas/coordenações** (`#coordinatorCompareContainer`) com alternador `Meu polo | Todas as escolas da rede` e botão `Comparar aqui`.
4. **Cobertura Hierárquica e Guarda RBAC na Lente `Cobertura`:**
   - Na Lente `Cobertura` em `Meu Polo`, confirmar que o alternador `Por Escola | Por Turma` inicia em **`Por Escola`**, listando cada unidade do polo com sua Coordenadora e cobertura nos 4 bimestres.
   - Clicar em `Ver turmas` de uma escola e confirmar que alterna para `Por Turma` focado naquela UE, e ao voltar para `Todas` em `Por Turma`, o nome da escola aparece em cada linha da tabela desktop.
   - Confirmar que nenhum botão `Agendar` de turma chama `quickScheduleForClass` no perfil `formador`, exibindo `+ Nota` (ou consulta em UEs externas).
5. **Isolamento Mobile & Regressão Zero:**
   - Em viewport `375×812`, validar zero overflow horizontal (`scrollWidth <= clientWidth`) em todas as 4 lentes.
   - Alternar para `mariana` (`coordenador`) e confirmar que nenhuma tela, rótulo ou função da Coordenadora sofreu alteração regressiva.

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

### 5.1 `audit_platform.py`
- **Sem alterações estruturais necessárias** na arquitetura dos 12 módulos canônicos nem no servidor/harness Python; manter uso obrigatório de:
  - `python3 audit_platform.py --check-syntax` (pré-voo JSC em todos os `.js` e `index.html`)
  - `python3 audit_platform.py --silent-on-success` (pós-deploy em Chrome headless)

### 5.2 Adições e Atualizações em `js/audit/audit_engine.js`
1. **Módulo 10 (`indicadores_decisao` — bloco pós-v1.84, por volta da linha 3575):**
   - **Manter** todas as asserções existentes de `#coordinatorCompareContainer`, `.coord-compare-card`, `#formadorasCompareContainer` e `#indicatorsSystemicHighlightsCard`.
   - **Adicionar** asserções determinísticas para a nova paridade da Formadora (`clarice`):
     - Verificar que na sub-lente `coordinators` (`Entre escolas`), existem simultaneamente `#classCompareContainer` (comparativo pareado A vs. B com `#classCompareSummaryCards`, `#classCompareDimensionsPanel`, `#classCompareAsymmetryPanel`) e `#coordinatorCompareContainer` (ranking do polo).
     - Testar `swapIndicatorsCompareClasses()` em modo `coordinators` validando inversão entre `indicatorsCompareSchoolA` e `indicatorsCompareSchoolB` e inversão do sinal em `#classCompareOverallDeltaValue`.
     - Testar `setIndicatorsLens('coverage')` para `clarice` em `Meu Polo`: validar renderização do alternador `Por Escola | Por Turma` e modo padrão `schools`, alternância via `setIndicatorsCoverageGroupMode('classes')`, presença do nome da escola nas linhas multi-UE, e ausência de gatilho `quickScheduleForClass` em botões da tabela para `formador`.
2. **Módulo 12 (`navegacao_layout`):**
   - **Atualizar** asserção de rótulo da aba de indicadores para `formador`: validar que `#deskTabDiagLabel.innerText.trim() === 'Dados'` e que `#mobTabDiag .tabbar-label` exibe `'Dados'`.
   - **Atualizar** verificação de versão do `#modalChangelog` para **`Versão 1.86`**.
   - **Validar** ausência de emojis nos novos elementos inseridos (`Entre escolas`, `Por Escola | Por Turma`, tabela executiva e cards).
