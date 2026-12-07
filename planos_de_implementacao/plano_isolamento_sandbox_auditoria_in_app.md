# Plano de Implementação: Isolamento em Sandbox Canônico para Auditoria In-App (`audit_engine.js`)

## 0. Diretriz de Execução (Obrigatório)
Ao iniciar a **Etapa 2 (Execução)**, o assistente executor deve **obrigatoriamente ler e seguir integralmente** as diretrizes do documento `WORKFLOW_MACOS.md` e da skill `.agents/skills/execucao-operario/SKILL.md`, aplicando exatamente os snippets abaixo sem refatorações não solicitadas, validando a sintaxe via `python3 audit_platform.py --check-syntax`, sincronizando as cópias espelhadas em `firebase_deploy/public/`, atualizando o Changelog duplo (`CHANGELOG.md` e `#modalChangelog` em `index.html`) e executando `python3 audit_platform.py --silent-on-success` após o `git push origin main`.

---

## 1. Diagnóstico e Contexto

### Cenário Atual
- Quando a suíte é executada localmente via CLI (`python3 audit_platform.py`), o Google Chrome headless sobe com um perfil temporário limpo (`tempfile.mkdtemp`), ou seja, com `localStorage` vazio. Nessas condições, `loadState()` aciona `seedSampleData()`, populando `appState` e `USERS_DB` com a base canônica de homologação (`INITIAL_POLOS`, `INITIAL_UNITS`, `INITIAL_CLASSES`, `INITIAL_TEAM`, `INITIAL_NOTES`, `INITIAL_SCHEDULES`, `getSeedSampleObservations()`), alcançando **226/226 asserções aprovadas (100%)**.
- Quando a mesma engine (`js/audit/audit_engine.js`) é acionada **in-app** pelo botão/modal `#modalAuditReport` (`triggerPlatformAuditUI()` -> `runFullPlatformAuditAsync()`), o navegador já possui dados reais/customizados no `localStorage` (por exemplo: UEs importadas via CSV, `teamManagedByCsv: true`, `removedUserKeys` preenchido, `USERS_DB` mutado por `loadState()`, `currentObs` em rascunho ou `selectedAcademicYear` alterado).
- Atualmente, `runFullPlatformAuditAsync()` faz apenas `const stateBackup = JSON.parse(JSON.stringify(appState));` e executa os 12 módulos **diretamente sobre o `appState` e `USERS_DB` em uso pelo usuário**, o que provoca **7 falhas (86/93)**:
  1. `[auth_rbac]` `Unidade CEI Vovó Zezé não detectada dinamicamente no novo polo de Clarice` — `appState.units` no `localStorage` do usuário não contém a base canônica de unidades/polos.
  2. `[catalogo_dados]` `Nenhuma docente para CEI Maria de Lourdes` — `appState.teamMembers` no `localStorage` foi substituído/gerenciado por CSV (`teamManagedByCsv: true`) ou editado.
  3. `[setup_longitudinal]` `Falha de retenção reativa no select #setupSchool: esperado "CEI Professora Maria de Lourdes", retido ""` — `#setupSchool` é populado com `appState.units` do usuário, onde a escola canônica não existe.
  4. `[sintese_finalizacao]` `Observação finalizada não localizada em appState.observations` — `appState.currentObs` já estava preenchido no estado do usuário (ou residual), fazendo o módulo pular `startNewObservation()` e finalizar um rascunho que não estava em `appState.observations`.
  5. `[travas_seguranca]` `Falha de retenção reativa no select #setupSchool: esperado "CEI Professora Maria de Lourdes", retido ""` — mesma causa do item 3.
  6. `[agenda_cronograma]` `Falha de retenção reativa no select #scheduleSchool: esperado "CEI Professora Maria de Lourdes", retido ""` — `#scheduleSchool` também depende da lista canônica de `appState.units`.
  7. `[indicadores_decisao]` `Falha Pilar 8 / v1.84: Bloco #indicatorsSystemicHighlightsCard ausente no DOM` — ausência de observações finalizadas compatíveis no recorte ativo de `appState` do usuário.
- *Observação sobre o erro 503 em `insumos.js` no log do console:* trata-se de falha transitória do servidor HTTP local ao servir o arquivo estático `js/features/insumos.js` (o arquivo existe normalmente em `js/features/insumos.js` e `firebase_deploy/public/js/features/insumos.js`), sem relação com as 7 asserções reprovadas.

### Resultado Esperado
- Executar a auditoria **in-app** (`triggerPlatformAuditUI()`) dentro de um **sandbox canônico isolado** idêntico ao boot limpo do `audit_platform.py`, garantindo **100% de aprovação (226/226)** independentemente do que o usuário tenha salvo no `localStorage` (CSVs importados, UEs editadas, rascunhos abertos, etc.).
- Ao final da execução (no bloco `finally`), restaurar integralmente `appState`, `USERS_DB` e as chaves do `localStorage` (`SERTAO_CRIANCA_APP_STATE_V6` e `SERTAO_CRIANCA_APP_STATE_V4`) para que nenhum dado real do usuário seja perdido ou contaminado pela auditoria.

---

## 2. Arquitetura e Pontos de Impacto

1. **`js/config/rubrics.js`** (e espelho `firebase_deploy/public/js/config/rubrics.js`):
   - Criar o snapshot imutável `CANONICAL_USERS_DB` imediatamente após a definição de `let USERS_DB = { ... };`, antes que `loadState()` aplique `customUsers` ou `removedUserKeys` sobre `USERS_DB`.
2. **`js/audit/audit_engine.js`** (e espelho `firebase_deploy/public/js/audit/audit_engine.js`):
   - No início de `window.runFullPlatformAuditAsync`:
     - Fazer backup de `USERS_DB` (`usersDbBackup`) e dos valores brutos de `localStorage` (`rawStorageBackupV6`, `rawStorageBackupV4`), além de `stateBackup`.
     - Resetar `USERS_DB` a partir de `CANONICAL_USERS_DB`.
     - Resetar `appState` para os valores canônicos iniciais e chamar `seedSampleData()`, `ensureRelationalIdsIntegrity()`, `syncUnitCharacterizationFromClasses()` e `checkAndAutoArchive(true)`, replicando exatamente o ambiente limpo de `audit_platform.py`.
   - No bloco `finally` de `window.runFullPlatformAuditAsync`:
     - Restaurar `USERS_DB` a partir de `usersDbBackup`.
     - Restaurar `appState = stateBackup`.
     - Restaurar exatamente as chaves originais de `localStorage` (`SERTAO_CRIANCA_APP_STATE_V6` e `SERTAO_CRIANCA_APP_STATE_V4`) antes de chamar `applyUserRoleUI()` e restaurar a rota do usuário.

---

## 3. Especificação de Implementação Passo a Passo

### Passo 1: Criar snapshot canônico `CANONICAL_USERS_DB` em `js/config/rubrics.js`

**Arquivo:** `js/config/rubrics.js` (linhas 584-589)

**Localizar:**
```javascript
        supervisor: 'Helena Martins',
        isSandbox: true
      }
    };

    // Helper canônico global de resolução de perfil do Núcleo de Educação Infantil (Retrocompatível com 'tecnico')
```

**Substituir por:**
```javascript
        supervisor: 'Helena Martins',
        isSandbox: true
      }
    };

    // Snapshot imutável dos usuários canônicos antes de mutações por loadState() (usado pelo sandbox da auditoria in-app)
    const CANONICAL_USERS_DB = JSON.parse(JSON.stringify(USERS_DB));

    // Helper canônico global de resolução de perfil do Núcleo de Educação Infantil (Retrocompatível com 'tecnico')
```

---

### Passo 2: Inicializar sandbox canônico em `runFullPlatformAuditAsync` (`js/audit/audit_engine.js`)

**Arquivo:** `js/audit/audit_engine.js` (linhas 167-176)

**Localizar:**
```javascript
    window.runFullPlatformAuditAsync = async function(options) {
      options = options || {};
      const targetModule = (options.module || 'all').toLowerCase().trim();
      const startTime = performance.now();
      const stateBackup = JSON.parse(JSON.stringify(appState));
      const modulesOutput = [];
      const allResults = [];
```

**Substituir por:**
```javascript
    window.runFullPlatformAuditAsync = async function(options) {
      options = options || {};
      const targetModule = (options.module || 'all').toLowerCase().trim();
      const startTime = performance.now();
      const stateBackup = JSON.parse(JSON.stringify(appState));
      const usersDbBackup = (typeof USERS_DB === 'object' && USERS_DB) ? JSON.parse(JSON.stringify(USERS_DB)) : {};
      const rawStorageBackupV6 = localStorage.getItem('SERTAO_CRIANCA_APP_STATE_V6');
      const rawStorageBackupV4 = localStorage.getItem('SERTAO_CRIANCA_APP_STATE_V4');
      const modulesOutput = [];
      const allResults = [];
```

---

### Passo 3: Resetar `USERS_DB` e `appState` para a base canônica antes do loop dos módulos (`js/audit/audit_engine.js`)

**Arquivo:** `js/audit/audit_engine.js` (logo após a declaração de `originalWindowPrint` / `window.print`, por volta da linha 191, antes de `const UI = {`)

**Localizar:**
```javascript
      window.print = function() {
        window.__auditPrintInterceptionCount = (window.__auditPrintInterceptionCount || 0) + 1;
        console.warn('🔇 [Auditoria SerTão Criança] Chamada a window.print() interceptada e suprimida com sucesso para preservar a UX.');
      };

      // Utilitários Canônicos de Simulação de Ações Reais do Usuário no DOM (End-to-End)
```

**Substituir por:**
```javascript
      window.print = function() {
        window.__auditPrintInterceptionCount = (window.__auditPrintInterceptionCount || 0) + 1;
        console.warn('🔇 [Auditoria SerTão Criança] Chamada a window.print() interceptada e suprimida com sucesso para preservar a UX.');
      };

      // 2.1. ISOLAMENTO EM SANDBOX CANÔNICO (Replica fielmente o boot limpo do audit_platform.py)
      if (typeof CANONICAL_USERS_DB === 'object' && CANONICAL_USERS_DB && typeof USERS_DB === 'object' && USERS_DB) {
        Object.keys(USERS_DB).forEach(k => delete USERS_DB[k]);
        Object.assign(USERS_DB, JSON.parse(JSON.stringify(CANONICAL_USERS_DB)));
      }
      appState.currentUserKey = 'mariana';
      appState.customUsers = {};
      appState.removedUserKeys = [];
      appState.teamManagedByCsv = false;
      appState.academicYears = (typeof DEFAULT_ACADEMIC_YEARS !== 'undefined' && Array.isArray(DEFAULT_ACADEMIC_YEARS)) ? [...DEFAULT_ACADEMIC_YEARS] : ['2026', '2025'];
      appState.selectedAcademicYear = (typeof DEFAULT_SELECTED_ACADEMIC_YEAR !== 'undefined') ? DEFAULT_SELECTED_ACADEMIC_YEAR : '2026';
      appState.bimesterPeriods = (typeof DEFAULT_BIMESTER_PERIODS !== 'undefined') ? JSON.parse(JSON.stringify(DEFAULT_BIMESTER_PERIODS)) : {};
      appState.currentObs = null;
      appState.isReadOnly = false;
      appState.activeTabIndex = 0;
      appState.historyFilter = 'drafts';
      appState.historySubTab = 'observations';
      appState.indicatorsActiveLens = 'summary';
      appState.indicatorsCompareSubMode = 'auto';
      appState.indicatorsCompareMode = 'standard';
      appState.indicatorsSystemicLevelFilter = 'all';
      appState.indicatorsSystemicShowAll = false;
      appState.coordCompareScopeMode = 'my_polo';
      appState.formadorasRankMetricKey = 'ALL';
      appState.desktopSecondaryModulesEnabled = false;
      appState.expandedDrilldowns = {};
      appState.openCriterionExtras = {};
      if (typeof seedSampleData === 'function') seedSampleData();
      if (typeof ensureRelationalIdsIntegrity === 'function') ensureRelationalIdsIntegrity();
      if (typeof syncUnitCharacterizationFromClasses === 'function') syncUnitCharacterizationFromClasses();
      if (typeof checkAndAutoArchive === 'function') checkAndAutoArchive(true);

      // Utilitários Canônicos de Simulação de Ações Reais do Usuário no DOM (End-to-End)
```

---

### Passo 4: Restaurar `USERS_DB`, `appState` e `localStorage` fielmente no bloco `finally` (`js/audit/audit_engine.js`)

**Arquivo:** `js/audit/audit_engine.js` (linhas 4797-4803 — ajustar conforme deslocamento de linhas do Passo 2/3)

**Localizar:**
```javascript
      } finally {
        // Restauração do Estado Canônico dos Dados
        appState = stateBackup;
        saveState();
        applyUserRoleUI();
```

**Substituir por:**
```javascript
      } finally {
        // Restauração Integral do Estado Original do Usuário (USERS_DB, appState e localStorage)
        if (typeof USERS_DB === 'object' && USERS_DB) {
          Object.keys(USERS_DB).forEach(k => delete USERS_DB[k]);
          Object.assign(USERS_DB, usersDbBackup);
        }
        appState = stateBackup;
        if (rawStorageBackupV6 !== null) localStorage.setItem('SERTAO_CRIANCA_APP_STATE_V6', rawStorageBackupV6);
        else localStorage.removeItem('SERTAO_CRIANCA_APP_STATE_V6');
        if (rawStorageBackupV4 !== null) localStorage.setItem('SERTAO_CRIANCA_APP_STATE_V4', rawStorageBackupV4);
        else localStorage.removeItem('SERTAO_CRIANCA_APP_STATE_V4');
        applyUserRoleUI();
```

---

### Passo 5: Sincronização das Cópias Espelhadas
Copiar os arquivos modificados para o espelho do Firebase Hosting:
- `cp js/config/rubrics.js firebase_deploy/public/js/config/rubrics.js`
- `cp js/audit/audit_engine.js firebase_deploy/public/js/audit/audit_engine.js`

---

## 4. Critérios de Aceite e Roteiro de Teste/Validação

1. **Validação Sintática Pré-Voo (JSC):**
   - Rodar `python3 audit_platform.py --check-syntax` e confirmar retorno `✅ Sintaxe do JavaScript em 'index.html' validada com sucesso via JavaScriptCore (macOS).`
2. **Validação Headless Pós-Deploy (`audit_platform.py`):**
   - Rodar `python3 audit_platform.py` e confirmar **226/226 asserções aprovadas (100%)** nos 12 módulos.
3. **Validação In-App com Estado Real/Customizado (Simulação no Navegador do Usuário):**
   - Abrir a plataforma com dados reais/importados via CSV no `localStorage` (ou após alterações em UEs/equipe), acionar a auditoria pelo modal `#modalAuditReport` (`triggerPlatformAuditUI()`) e confirmar:
     - **226/226 asserções aprovadas (100%)** sem nenhuma das 7 falhas anteriores (`auth_rbac`, `catalogo_dados`, `setup_longitudinal`, `sintese_finalizacao`, `travas_seguranca`, `agenda_cronograma`, `indicadores_decisao`).
     - Após fechar o modal, os dados originais do usuário (`appState.units`, `appState.teamMembers`, `USERS_DB`, `localStorage`) permanecem intactos.

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

- **Alterações em `js/audit/audit_engine.js`:**
  - `runFullPlatformAuditAsync()` passa a inicializar um sandbox canônico isolado (`CANONICAL_USERS_DB` + `seedSampleData()` + `ensureRelationalIdsIntegrity()`) antes de executar `AUDIT_MODULES`, e a restaurar `USERS_DB`, `appState` e `localStorage` no bloco `finally`.
- **Inclusões em `js/config/rubrics.js`:**
  - Definição de `CANONICAL_USERS_DB` para viabilizar o reset determinístico de contas na auditoria in-app.
- **Exclusões:**
  - Nenhuma asserção existente é removida; todas as 226 asserções passam a operar de forma idêntica tanto via CLI (`audit_platform.py`) quanto in-app (`#modalAuditReport`).
- **Alterações em `audit_platform.py`:**
  - Nenhuma alteração necessária no runner Python (`audit_platform.py`), pois ele já executa em perfil temporário limpo.
