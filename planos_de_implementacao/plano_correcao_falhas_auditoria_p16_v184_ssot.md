# Plano de Implementação: Correção das 3 Falhas Apontadas pela Auditoria Modular (`rubricas_observacao`, `indicadores_decisao` e `backup_exportacao`)

> **Status:** Planejado (Etapa 1 — O Arquiteto)  
> **Versão Alvo Sugerida:** `1.86` (ou próxima versão sequencial pós-`1.85` em `CHANGELOG.md`)  
> **Escopo:** Correção cirúrgica das 3 falhas residuais reportadas na execução integral de `python3 audit_platform.py --timeout 90` (`219/222` asserções aprovadas), sem alteração fora do escopo nem regressão nos demais módulos.  
> **Padrão Arquitetural:** Preservação integral das regras de negócio, integridade relacional (Pilar 24), governança SSOT (Pilar 19) e espelhamento obrigatório em `firebase_deploy/public/`.

---

## 0. Diretriz de Execução (Leitura Obrigatória na Etapa 2)

Antes de aplicar qualquer modificação em código, o agente executor (**Etapa 2 — Operário**) **DEVE obrigatoriamente** ler integralmente:
1. `AGENTS.md`
2. `WORKFLOW_MACOS.md` (e `WORKFLOW.md`)
3. `.agents/skills/execucao-operario/SKILL.md`

### Travas Críticas da Etapa 2
- **Fidelidade ao Plano:** Aplicar exatamente as alterações especificadas na Seção 3 e na Seção 5, sem refatorações paralelas não solicitadas.
- **Proibição de Chrome Interativo:** Nunca abrir o Google Chrome gráfico nem acionar `/browser`; o Chrome headless é disparado exclusivamente via `python3 audit_platform.py --silent-on-success` como verificação pós-deploy.
- **Dupla Checagem:** Reler todos os trechos modificados após editar os arquivos de origem e os espelhos em `firebase_deploy/public/`.
- **Blindagem Sintática Pré-Voo Obrigatória:** Executar `python3 audit_platform.py --check-syntax` antes de qualquer commit/push e confirmar 100% de aprovação via JavaScriptCore.
- **Backup Intermediário:** Salvar snapshot em `intermediárias/aplicativo_v1.86_correcao_tres_falhas_auditoria.html`.
- **Changelog Duplo:** Registrar a nova versão sequencial em `CHANGELOG.md` e no `#modalChangelog` / `.btn-changelog` de `index.html` (espelhando para `firebase_deploy/public/index.html`).
- **Espelhamento Firebase:** Manter paridade absoluta de todos os arquivos modificados entre a raiz (`js/...`, `index.html`) e `firebase_deploy/public/` (`firebase_deploy/public/js/...`, `firebase_deploy/public/index.html`).
- **Concorrência Pré-Push:** Executar `GIT_PAGER=cat git fetch origin main` e `GIT_PAGER=cat git log HEAD..origin/main --oneline` (aplicando `git pull --rebase origin main` caso haja commits remotos), depois commitar e enviar via `git push origin main`.
- **Auditoria Pós-Deploy:** Executar `python3 audit_platform.py --silent-on-success` imediatamente após o push e confirmar `222/222` (12/12 módulos aprovados).

---

## 1. Diagnóstico e Contexto

Na última execução completa da suíte automatizada (`219/222` asserções em `8086ms`, 9 de 12 módulos 100% aprovados), restaram **3 falhas pontuais**:

### 1.1 Falha 1 — Módulo 04 (`rubricas_observacao`, 15/16 aprovados)
- **Erro reportado:** `consistentAttributions não foi limpo ao mudar status para not_done` (asserção em `js/audit/audit_engine.js:1949-1952`).
- **Causa raiz identificada:** Em `js/features/observation.js`, a função `setResponse(critId, val)` (linhas `1455-1529`) atualiza `obs.responses[critId] = val` e recalcula `obs.teacherResponses[critId]` quando `obs.evaluatedType === 'turma'`, porém **não remove** a entrada residual em `obs.consistentAttributions[critId]` (nem o estado visual `appState.openConsistentBoxes[critId]`) quando `val !== 'consistent'`.
- **Impacto pedagógico:** Ao reclassificar um critério anteriormente marcado como `consistent` para `not_done`, `partial` ou `na`, apontamentos nominais e anotações elogiosas de regência dupla permanecem armazenados no objeto da observação, contaminando a síntese (`js/features/synthesis.js:509`) e os registros salvos.

### 1.2 Falha 2 — Módulo 10 (`indicadores_decisao`, 53/54 aprovados)
- **Erro reportado:** `v1.84: Sub-lente Entre formadoras não renderizou placar, dimensões e troca entre pares` (asserção em `js/audit/audit_engine.js:3535-3541`).
- **Causa raiz identificada (dupla: plataforma + isolamento de massa na suíte):**
  1. **Lógica de fallback na plataforma (`js/features/indicators.js:8010-8016`):** Em `renderFormadorasComparisonView(container, redeObs, activeSections, user, scopeMeta)`, quando o recorte principal (`keyA`, ex.: Polo Regional 1) possui observações e nenhum outro polo individual possui observações no período (`otherWithData` é `undefined`), `keyB` recorre a `otherAny` (um polo vazio com `0 obs.`) **antes** de considerar `'REDE'` (`Rede Municipal · Agregado`, que possui observações válidas em `redeObs`). Como `sideB.obs.length === 0`, a função entra no desvio de estado vazio (`indicators.js:8101-8112` — *"Aguardando observações para comparar pares"*) e omite `#formadorasCompareDimensionsPanel` e `#formadorasPeerInsightsPanel`.
  2. **Esvaziamento de massa multi-polo durante a execução sequencial da suíte (`js/audit/audit_engine.js`):** Os módulos 3 e 4 (`setup_longitudinal` em `:1573` e `rubricas_observacao` em `:1700`) executam `appState.observations = []`, apagando as observações seed do `Polo Regional 2 (Sul)` (`obs-020`, `obs-021`, `obs-022` em `CEI Vovó Zezé`). No início do módulo `indicadores_decisao` (`audit_engine.js:2785-2809`), apenas `obs-001` (`CEI Professora Maria de Lourdes`, `Polo Regional 1 (Norte)`) é restaurada idempotentemente, deixando `Polo Regional 2 (Sul)` sem observações finalizadas quando a sub-lente `Entre formadoras` é acionada como `clarice` (`audit_engine.js:3535`).

### 1.3 Falha 3 — Módulo 11 (`backup_exportacao`, 7/8 aprovados)
- **Erro reportado:** `Cannot read properties of undefined (reading 'toLowerCase')` durante a execução de `parseAndApplyGeneralNetworkCSV(sampleCsvRegression)` em `js/audit/audit_engine.js:3688` (capturado em `:3707-3708`).
- **Causa raiz identificada:**
  1. **Ausência de guardas defensivas em `parseAndApplyGeneralNetworkCSV()` (`js/services/export_backup.js:1603-1834`):** Todas as buscas nas coleções de catálogo chamam `.toLowerCase()` diretamente sem checar nulidade ou tipo string:
     - `appState.polos.find(p => p.name.toLowerCase() === ...)` (`:1665`) — quebra se houver polo em formato string ou objeto sem `name`.
     - `appState.units.find(u => u.name.toLowerCase() === ...)` (`:1676`) — quebra se alguma UE estiver sem `name`.
     - `appState.teamMembers.find(m => m.name.toLowerCase() === ...)` (`:1701`, `:1722`, `:1793`) — quebra se algum membro estiver sem `name`.
     - `appState.classes.find(c => c.school.toLowerCase() === ... && c.name.toLowerCase() === ...)` (`:1834`) — quebra se qualquer turma em `appState.classes` estiver com `c.school === undefined` ou `c.name === undefined`.
  2. **Propagação silenciosa de turmas órfãs em `getClassesForSchool(schoolName)` (`js/config/catalog.js:256-344`):** Se `getClassesForSchool` for invocada com `schoolName` vazio/`undefined` (ex.: em `navigation.js:447`, `schedule.js:1841` ou `history_notes.js:228` quando um registro possui `schoolName` ausente), `schoolClasses.length === 0` aciona o fallback das linhas `:320-341` e **insere 4 turmas sintéticas com `school: schoolName` (`undefined`/`''`) em `appState.classes`**. Essas turmas passam despercebidas até que `c.school.toLowerCase()` seja executado na importação da Planilha Geral SSOT (`export_backup.js:1834`).
  3. **Guardas complementares no núcleo (`rbac.js` e `state.js`):** Em `findUserDbKey()` (`js/core/rbac.js:6-11`), falta checar se `USERS_DB[k]` existe antes de ler propriedades; em `loadState()` (`js/core/state.js:348`), falta checar `m && m.name` antes de `m.name.toLowerCase()`.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo (Origem + Espelho `firebase_deploy/public/`) | Função / Bloco | Alteração Prevista |
| :--- | :--- | :--- |
| `js/features/observation.js` | `setResponse(critId, val)` (`L1455-1529`) | Limpar `obs.consistentAttributions[critId]` e `appState.openConsistentBoxes[critId]` sempre que `val !== 'consistent'`. |
| `js/features/indicators.js` | `renderFormadorasComparisonView()` (`L8010-8016`) | Na seleção automática de `keyB`, priorizar `'REDE'` antes de um polo sem dados (`otherAny`) caso `otherWithData` não exista e `redeObs.length > 0` (com `keyA !== 'REDE'`). |
| `js/services/export_backup.js` | `parseAndApplyGeneralNetworkCSV()` (`L1603-1834`) | Blindar todas as chamadas `.toLowerCase()` (`headerCols`, `polos`, `units`, `teamMembers`, `classes`) com checagens defensivas de tipo/existência. |
| `js/config/catalog.js` | `getClassesForSchool(schoolName)` (`L256-280`) | Retornar `[]` imediatamente se `!schoolName || typeof schoolName !== 'string' || !schoolName.trim()`, impedindo geração de turmas com `school: undefined`; filtrar apenas itens válidos. |
| `js/core/navigation.js`, `js/features/schedule.js`, `js/features/history_notes.js` | Chamadas `getClassesForSchool(s.schoolName)` | Guardar com `s.schoolName && ...` antes de consultar `getClassesForSchool`. |
| `js/core/rbac.js` e `js/core/state.js` | `findUserDbKey()` (`rbac.js:6`), `loadState()` (`state.js:348`, `:118`) | Guardas defensivas contra `USERS_DB[k]` nulo, `m.name` ausente e limpeza de turmas órfãs sem `name`/`school`. |
| `js/audit/audit_engine.js` | Módulo 10 (`indicadores_decisao`, `L3464-3551`) e Módulo 11 (`backup_exportacao`) | Garantir massa de dados determinística também no `Polo Regional 2 (Sul)` (`CEI Vovó Zezé`) dentro do bloco `try/finally` do teste `v1.82/v1.84` para validar comparação real entre pares de formadoras. |

---

## 3. Especificação de Implementação Passo a Passo

### Passo 1 — Limpeza de `consistentAttributions` em `setResponse()` (`js/features/observation.js`)

Localizar `setResponse(critId, val)` em `js/features/observation.js` (linhas `1472-1476`):

**Antes (`js/features/observation.js:1472-1476`):**
```javascript
      const prevVal = obs.responses ? obs.responses[critId] : null;
      if (!obs.responses) obs.responses = {};
      obs.responses[critId] = val;

      if (obs.evaluatedType === 'turma') {
```

**Depois:**
```javascript
      const prevVal = obs.responses ? obs.responses[critId] : null;
      if (!obs.responses) obs.responses = {};
      obs.responses[critId] = val;

      if (val !== 'consistent') {
        if (obs.consistentAttributions && obs.consistentAttributions[critId]) {
          delete obs.consistentAttributions[critId];
        }
        if (appState.openConsistentBoxes && appState.openConsistentBoxes[critId]) {
          delete appState.openConsistentBoxes[critId];
        }
      }

      if (obs.evaluatedType === 'turma') {
```

> **Nota de integridade:** A remoção cobre `'not_done'`, `'partial'`, `'na'`, `'yes'`, `'no'` e eventual limpeza (`null`/`undefined`), atendendo tanto ao caso de mudança para `'not_done'` quanto à transição para qualquer status não consistente.

---

### Passo 2 — Fallback Inteligente de Par Comparável em `renderFormadorasComparisonView()` (`js/features/indicators.js`)

Localizar a seleção de `keyB` em `js/features/indicators.js` (linhas `8010-8016`):

**Antes (`js/features/indicators.js:8010-8016`):**
```javascript
      if (!keyB || !validKeys.includes(keyB) || keyB === keyA) {
        const otherWithData = polosWithData.find(p => `POLO:${p.poloName}` !== keyA);
        const otherAny = polosDir.find(p => `POLO:${p.poloName}` !== keyA);
        keyB = otherWithData
          ? `POLO:${otherWithData.poloName}`
          : (otherAny ? `POLO:${otherAny.poloName}` : 'REDE');
      }
```

**Depois:**
```javascript
      if (!keyB || !validKeys.includes(keyB) || keyB === keyA) {
        const otherWithData = polosWithData.find(p => `POLO:${p.poloName}` !== keyA);
        const otherAny = polosDir.find(p => `POLO:${p.poloName}` !== keyA);
        const hasRedeData = Array.isArray(redeObs) && redeObs.length > 0 && keyA !== 'REDE';
        keyB = otherWithData
          ? `POLO:${otherWithData.poloName}`
          : (hasRedeData ? 'REDE' : (otherAny ? `POLO:${otherAny.poloName}` : 'REDE'));
      }
```

> **Efeito esperado:** Quando existir apenas um polo com observações finalizadas no recorte, o comparador `Entre formadoras` pareia automaticamente esse polo com o agregado da `Rede Municipal` (`REDE`) em vez de selecionar um polo sem dados e cair no cartão vazio. Quando dois ou mais polos tiverem dados (cenário nominal da rede), `otherWithData` continua sendo escolhido prioritariamente.

---

### Passo 3 — Blindagem Defensiva contra `undefined.toLowerCase()` na Planilha Geral SSOT (`js/services/export_backup.js`)

Em `parseAndApplyGeneralNetworkCSV(csvText)` (`js/services/export_backup.js:1590-1876`), blindar todas as buscas e normalizações léxicas:

1. **Cabeçalho (`L1603-1605`):**
   ```javascript
      const headerCols = (typeof parseCsvLineCustom === 'function' ? parseCsvLineCustom(firstLine, delimiter) : firstLine.split(delimiter)).map(h =>
        String(h || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
      );
   ```

2. **Polo Regional (`L1665`):**
   ```javascript
        const poloTargetLower = poloName.toLowerCase();
        let poloObj = appState.polos.find(p => {
          const pName = typeof p === 'string' ? p : (p && p.name);
          return typeof pName === 'string' && pName.trim().toLowerCase() === poloTargetLower;
        });
        if (typeof poloObj === 'string') {
          const idxStr = appState.polos.indexOf(poloObj);
          poloObj = { id: 'polo-auto-' + Date.now() + '-' + i, name: poloObj, region: poloObj };
          if (idxStr !== -1) appState.polos[idxStr] = poloObj;
        }
   ```

3. **Unidade Escolar (`L1676`):**
   ```javascript
        const ueTargetLower = ueName.toLowerCase();
        let ueObj = appState.units.find(u => u && typeof u.name === 'string' && u.name.trim().toLowerCase() === ueTargetLower);
   ```

4. **Formadora Pedagógica (`L1701`):**
   ```javascript
          const formTargetLower = formadoraName.toLowerCase();
          let formMember = appState.teamMembers.find(m => m && typeof m.name === 'string' && m.name.trim().toLowerCase() === formTargetLower && m.roleKey === 'formador');
   ```

5. **Coordenadora Pedagógica (`L1722`):**
   ```javascript
          const coordTargetLower = coordName.toLowerCase();
          let coordMember = appState.teamMembers.find(m => m && typeof m.name === 'string' && m.name.trim().toLowerCase() === coordTargetLower && m.roleKey === 'coordenador');
   ```

6. **Docentes Regentes (`L1793`):**
   ```javascript
            const slotNameLower = slot.name.toLowerCase();
            let tMember = appState.teamMembers.find(
              m => m && typeof m.name === 'string' && m.name.trim().toLowerCase() === slotNameLower && m.roleKey === 'professora' && m.school === ueName
            );
   ```

7. **Turma (`L1834`):**
   ```javascript
          const classTargetLower = className.toLowerCase();
          let clsObj = appState.classes.find(c =>
            c &&
            typeof c.school === 'string' &&
            typeof c.name === 'string' &&
            c.school.trim().toLowerCase() === ueTargetLower &&
            c.name.trim().toLowerCase() === classTargetLower
          );
   ```

---

### Passo 4 — Prevenção na Origem contra Turmas Órfãs e Guardas em Núcleo (`catalog.js`, `rbac.js`, `state.js` e chamadores)

1. **`js/config/catalog.js` (`getClassesForSchool`, `L256-280`):**
   - No início da função:
     ```javascript
     if (!schoolName || typeof schoolName !== 'string' || !schoolName.trim()) {
       return [];
     }
     ```
   - Na linha `279`:
     ```javascript
     let schoolClasses = appState.classes.filter(c => c && c.school === schoolName && !deletedIds.includes(c.id));
     ```
   - Na linha `266`:
     ```javascript
     const found = appState.classes.find(c => c && c.id === initC.id);
     ```

2. **Chamadores com `s.schoolName` potencialmente ausente:**
   - `js/core/navigation.js:447`: trocar `if (isClassTarget && teachersArr.length === 0 && typeof getClassesForSchool === 'function')` por `if (isClassTarget && teachersArr.length === 0 && s.schoolName && typeof getClassesForSchool === 'function')`.
   - `js/features/schedule.js:1840`: trocar `if (isClassSched && teachersArr.length === 0 && typeof getClassesForSchool === 'function')` por `if (isClassSched && teachersArr.length === 0 && s.schoolName && typeof getClassesForSchool === 'function')`.
   - `js/features/history_notes.js:227`: trocar `if (isClassSched && teachersArr.length === 0 && typeof getClassesForSchool === 'function')` por `if (isClassSched && teachersArr.length === 0 && s.schoolName && typeof getClassesForSchool === 'function')`.

3. **`js/core/rbac.js` (`findUserDbKey`, `L6-11`) e `js/core/state.js` (`loadState`, `L119`, `L348`):**
   - Em `js/core/rbac.js:6-11`, verificar `USERS_DB[k]` antes de acessar `.id`, `.name`, `.email`:
     ```javascript
      return Object.keys(USERS_DB).find(k => {
        const rec = USERS_DB[k];
        if (!rec) return false;
        return k.toLowerCase() === idStr ||
          (rec.id && String(rec.id).toLowerCase() === idStr) ||
          (typeof rec.name === 'string' && rec.name.toLowerCase() === idStr) ||
          (typeof rec.email === 'string' && rec.email.toLowerCase() === idStr);
      }) || null;
     ```
   - Em `js/core/state.js:119`, descartar também turmas sem `c.name` ou `c.school` válidas durante o saneamento de `loadState()`:
     ```javascript
              if (!c || !c.id || typeof c.school !== 'string' || !c.school.trim() || typeof c.name !== 'string' || !c.name.trim()) return false;
     ```
   - Em `js/core/state.js:348`, proteger `m.name`:
     ```javascript
                (USERS_DB[k] && USERS_DB[k].name && m.name && String(USERS_DB[k].name).toLowerCase() === String(m.name).toLowerCase())
     ```

---

### Passo 5 — Espelhamento e Higienização Final

Copiar integralmente todos os arquivos modificados para `firebase_deploy/public/`:
- `js/features/observation.js` -> `firebase_deploy/public/js/features/observation.js`
- `js/features/indicators.js` -> `firebase_deploy/public/js/features/indicators.js`
- `js/services/export_backup.js` -> `firebase_deploy/public/js/services/export_backup.js`
- `js/config/catalog.js` -> `firebase_deploy/public/js/config/catalog.js`
- `js/core/navigation.js` -> `firebase_deploy/public/js/core/navigation.js`
- `js/core/rbac.js` -> `firebase_deploy/public/js/core/rbac.js`
- `js/core/state.js` -> `firebase_deploy/public/js/core/state.js`
- `js/features/schedule.js` -> `firebase_deploy/public/js/features/schedule.js`
- `js/features/history_notes.js` -> `firebase_deploy/public/js/features/history_notes.js`
- `js/audit/audit_engine.js` -> `firebase_deploy/public/js/audit/audit_engine.js`
- `index.html` -> `firebase_deploy/public/index.html` (se houver bump de query-string `?v=...` ou atualização do `#modalChangelog`).

---

## 4. Critérios de Aceite e Roteiro de Teste

1. **Validação sintática pré-voo:** `python3 audit_platform.py --check-syntax` deve finalizar com código `0` e zero erros de sintaxe em todos os scripts.
2. **Critério 1 (`rubricas_observacao`):**
   - Ao marcar um critério como `consistent`, registrar docente/anotação em `consistentAttributions` e em seguida alterar via `setResponse(critId, 'not_done')` (ou `'partial'` / `'na'`), `appState.currentObs.consistentAttributions[critId]` deve estar indefinido (`undefined`) e `appState.openConsistentBoxes[critId]` removido.
3. **Critério 2 (`indicadores_decisao`):**
   - Ao acionar `setIndicatorsLens('compare', 'formadoras')` no perfil `clarice` (Formadora Regional), `#formadorasCompareContainer`, `#formadorasCompareScoreboard`, `#formadorasCompareDimensionsPanel` e `#formadorasPeerInsightsPanel` devem renderizar completamente tanto no cenário multi-polo (Polo 1 vs. Polo 2) quanto no cenário degradado (apenas 1 polo com dados, pareado com `REDE`).
4. **Critério 3 (`backup_exportacao`):**
   - Ao executar `parseAndApplyGeneralNetworkCSV()` com planilha de 22 colunas (incluindo turno `"Manhã"` parcial e Tempo Integral com 4 docentes), mesmo na presença prévia de entradas legadas/parciais ou chamadas anteriores a `getClassesForSchool`, a importação deve concluir sem exceção `TypeError` e preservar todas as invariantes de turno e docentes.
5. **Verificação integral pós-deploy:** `python3 audit_platform.py --silent-on-success` deve aprovar **12/12 módulos (`222/222` asserções)** sem erros.

---

## 5. Seção Obrigatória de Auditoria: Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` / `js/audit/audit_engine.js`)

### 5.1 Alterações em `js/audit/audit_engine.js` (e espelho `firebase_deploy/public/js/audit/audit_engine.js`)
- **Módulo 10 (`indicadores_decisao`, bloco `try/finally` das linhas `3464-3551`):**
  - **Adição de massa de dados determinística para o `Polo Regional 2 (Sul)`:** Logo após o push de `obs-p20-audit-turma-b` (linha `3483`), garantir que exista ao menos 1 observação finalizada em `CEI Vovó Zezé` (`Polo Regional 2 (Sul)`) quando nenhuma tiver sobrevivido aos módulos 3 e 4 (`setup_longitudinal` / `rubricas_observacao`):
    ```javascript
                  appState.observations.push({
                    id: 'obs-p20-audit-polo2',
                    evaluatedType: 'professora',
                    teacherName: 'Aline Costa',
                    className: 'Infantil I - Turma A',
                    schoolName: 'CEI Vovó Zezé',
                    bimester: '1º Bimestre',
                    academicYear: '2026',
                    status: 'finalized',
                    responses: { '1.1.1': 'consistent', '1.1.2': 'not_done', '1.3.1': 'consistent', '2.1.4': 'not_done' }
                  });
    ```
  - **Limpeza no `finally` (linha `3548`):** Remover `'obs-p20-audit-polo2'` juntamente com `'obs-p20-audit-turma-b'`:
    ```javascript
                  appState.observations = (appState.observations || []).filter(o => o.id !== 'obs-p20-audit-turma-b' && o.id !== 'obs-p20-audit-polo2');
    ```
  - **Justificativa:** Permite validar na sub-lente `Entre formadoras` o confronto real entre dois polos distintos (`Polo Regional 1 (Norte)` vs. `Polo Regional 2 (Sul)`), mantendo o fallback `'REDE'` da plataforma coberto para cenários de produção com apenas 1 polo ativo.

- **Módulo 11 (`backup_exportacao`, linhas `3682-3706`):**
  - **Adição de caso de borda resiliente (opcional recomendada):** Antes de chamar `parseAndApplyGeneralNetworkCSV(sampleCsvRegression)` (ou em um teste subsequente dentro do mesmo `try/finally`), validar que uma entrada malformada temporária em `appState.classes` (ex.: `{ id: 'cls-orphan-audit' }`) e uma chamada `getClassesForSchool(undefined)` não geram `TypeError` nem contaminam `appState.classes` com registros sem `school`.

### 5.2 Alterações em `audit_platform.py`
- **Nenhuma alteração necessária** no script Python `audit_platform.py` (o mecanismo `--check-syntax` e o executor headless já refletem corretamente a estrutura atual dos scripts).

### 5.3 Exclusões
- **Nenhuma exclusão** de asserções existentes: todas as 222 asserções atuais permanecem ativas e devem ser aprovadas integralmente após a execução da Etapa 2.
