# PLANO DE IMPLEMENTAÇÃO: ONDA 3 — BLINDAGEM DE INTEGRIDADE RELACIONAL POR IDs IMUTÁVEIS / ANTI-ORFANDADE (PILAR 24)

> **DIRETRIZ OBRIGATÓRIA DE EXECUÇÃO (ETAPA 2):**
> O assistente executor (Etapa 2) deve **obrigatoriamente ler e seguir `AGENTS.md`, `WORKFLOW_MACOS.md` e `.agents/skills/execucao-operario/SKILL.md`** antes de alterar qualquer código. Cumprir integralmente:
> 1. Preservação de 100% da retrocompatibilidade com dados legados no `localStorage`, mantendo os campos nominais de exibição (`schoolName`, `className`, `teacherName`, `polo`) sincronizados a partir das chaves primárias imutáveis.
> 2. Dupla checagem pós-edição e validação sintática via `node --check` em 100% dos módulos JS e `python audit_platform.py --check-syntax`.
> 3. Backup em `intermediárias/aplicativo_v1.80_onda3_blindagem_ids_imutaveis_p24.html`.
> 4. Changelog duplo (`CHANGELOG.md` + `#modalChangelog` / `.btn-changelog` em `index.html`) registrando a **Versão 1.80 (v8.2.46)**.
> 5. Espelhamento integral para `firebase_deploy/public/` e commit semântico `feat: onda 3 - blindagem de integridade relacional por ids imutaveis anti-orfandade (pilar 24) (v1.80)`.

---

## 1. Diagnóstico e Contexto

### 1.1 Alinhamento Técnico (Diogo Dias Furtado e Bruno Pereira da Silva, 01:24:43–01:25:50)
Na gestão educacional municipal, mudanças de e-mail institucional, substituições de coordenadoras pedagógicas em unidades escolares, trocas de formadoras de polo ou ajustes de nomenclatura de turmas/escolas ocorrem com frequência. Quando vínculos entre usuários, escolas, turmas, agendamentos, notas e observações dependem apenas de strings mutáveis (`schoolName`, `teacherName`, `email`), surgem registros órfãos ou perda de acesso ao histórico longitudinal da escola.

### 1.2 Arquitetura Anti-Orfandade (Pilar 24)
Estabelecer um grafo relacional governado por **IDs primários imutáveis** em toda a plataforma, garantindo coexistência retrocompatível:
- **Entidades Primárias (`id` imutável):**
  - `polo.id` (`polo-*`)
  - `unit.id` (`ue-*`) ➔ vincula `unit.poloId`
  - `cls.id` (`cls-*`) ➔ vincula `cls.escolaId` e `cls.teacherIds[]`
  - `member.id` (`usr-*`) ➔ vincula `member.escolaId` (UE) ou `member.poloId` (Polo) e `member.supervisorId`
  - `obs.id` / `obs.observacaoId` (`obs-*`) ➔ vincula `obs.escolaId`, `obs.poloId`, `obs.turmaId` (`classId`), `obs.docenteIds[]`, `obs.avaliadoId`, `obs.avaliadorId`
  - `schedule.id` (`sch-*`) ➔ vincula `schedule.escolaId`, `schedule.turmaId` (`classId`), `schedule.targetMemberId`
  - `note.id` (`not-*`) ➔ vincula `note.escolaId`, `note.turmaId` (`classId`), `note.reportedById`

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo | Escopo da Alteração |
| :--- | :--- |
| `js/core/state.js` | Utilitários `generateCanonicalId()`, `findPoloByIdOrName()`, `findUnitByIdOrName()`, `findClassByIdOrName()`, `findMemberByIdOrEmailOrName()`, `resolveUnitId()`, `resolvePoloId()`, `resolveClassId()`, motor central `ensureRelationalIdsIntegrity()`, helper `replaceRoleHolderKeepingHistory(memberId, updates)` e chamada automática ao final de `loadState()`. |
| `js/config/seed.js` | Chamada a `ensureRelationalIdsIntegrity()` no final de `seedSampleData()` antes de `saveState()`. |
| `js/core/rbac.js` | Resolução em `getCurrentUser()` por `id` + sincronização de `escolaId`/`poloId`; filtros de escopo em `getScopedAvaliandos()`, `getScopedObservations()`, `getScopedNotes()` e `getScopedSchedules()` priorizando `escolaId`, `poloId`, `docenteIds` com fallback nominal seguro — preservando histórico mesmo quando há substituição de coordenadora ou mudança de e-mail. |
| `js/features/observation.js` | Preenchimento de `observacaoId`, `escolaId`, `poloId`, `turmaId`, `docenteIds`, `avaliadoId` e `avaliadorId` em `startNewObservation()`. |
| `js/features/schedule.js` | Preenchimento de `escolaId`, `poloId`, `turmaId`, `targetMemberId` ao criar/editar agendamentos em `saveSchedule()`. |
| `js/features/history_notes.js` | Preenchimento de `escolaId`, `poloId`, `turmaId`, `reportedById` em `saveQualitativeNote()`. |
| `js/features/management.js` | Atualização de `poloId`/`escolaId` e propagação por ID em `saveNewUnit()`, `saveEditUnit()`, `saveEditPolo()`, `saveClassEditor()`, `saveNewUser()`, `saveEditTeamMember()` e `syncUserToAuthDb()`. |
| `js/services/export_backup.js` | Invocação de `ensureRelationalIdsIntegrity()` ao término de `parseAndApplyGeneralNetworkCSV()`. |
| `js/audit/audit_engine.js` | Bateria determinística Pilar 24 em `catalogo_dados` (chaves relacionais completas + troca de e-mail + substituição de coordenadora preservando histórico via `escolaId`) + `Versão 1.80` em `navegacao_layout`. |
| `index.html`, `CHANGELOG.md`, `intermediárias/`, `firebase_deploy/public/` | Registro **Versão 1.80 (v8.2.46)**, backup `aplicativo_v1.80_onda3_blindagem_ids_imutaveis_p24.html` e espelhamento completo. |

---

## 3. Especificação de Implementação Passo a Passo (Snippets Exatos)

### Passo 1 — Motor Relacional e Resolvedores Imutáveis (`js/core/state.js` e `js/config/seed.js`)

Adicionar em `js/core/state.js`:
```javascript
    // --- PILAR 24: BLINDAGEM DE INTEGRIDADE RELACIONAL POR IDS IMUTÁVEIS ---
    let _pilar24IdCounter = 0;
    function generateCanonicalId(prefix = 'id') {
      _pilar24IdCounter++;
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
      }
      return `${prefix}-${Date.now().toString(36)}-${_pilar24IdCounter}`;
    }

    function findPoloByIdOrName(idOrName) {
      if (!idOrName || !Array.isArray(appState?.polos)) return null;
      const needle = String(idOrName).trim().toLowerCase();
      return appState.polos.find(p =>
        (p.id && String(p.id).toLowerCase() === needle) ||
        (p.name && String(p.name).trim().toLowerCase() === needle)
      ) || null;
    }

    function resolvePoloId(idOrName) {
      const polo = findPoloByIdOrName(idOrName);
      return polo ? polo.id : null;
    }

    function findUnitByIdOrName(idOrName) {
      if (!idOrName || !Array.isArray(appState?.units)) return null;
      const needle = String(idOrName).trim().toLowerCase();
      return appState.units.find(u =>
        (u.id && String(u.id).toLowerCase() === needle) ||
        (u.name && String(u.name).trim().toLowerCase() === needle)
      ) || null;
    }

    function resolveUnitId(idOrName) {
      const unit = findUnitByIdOrName(idOrName);
      return unit ? unit.id : null;
    }

    function findClassByIdOrName(idOrName, schoolIdOrName = null) {
      if (!idOrName || !Array.isArray(appState?.classes)) return null;
      const needle = String(idOrName).trim().toLowerCase();
      const byId = appState.classes.find(c => c.id && String(c.id).toLowerCase() === needle);
      if (byId) return byId;
      const targetUnit = schoolIdOrName ? findUnitByIdOrName(schoolIdOrName) : null;
      const targetUnitName = targetUnit ? targetUnit.name.toLowerCase() : (schoolIdOrName ? String(schoolIdOrName).trim().toLowerCase() : null);
      return appState.classes.find(c => {
        if (!c.name || c.name.trim().toLowerCase() !== needle) return false;
        if (!targetUnitName) return true;
        return (targetUnit && c.escolaId === targetUnit.id) || (c.school && c.school.trim().toLowerCase() === targetUnitName);
      }) || null;
    }

    function resolveClassId(className, schoolName = null) {
      const cls = findClassByIdOrName(className, schoolName);
      return cls ? cls.id : null;
    }

    function findMemberByIdOrEmailOrName(identifier) {
      if (!identifier || !Array.isArray(appState?.teamMembers)) return null;
      const needle = String(identifier).trim().toLowerCase();
      return appState.teamMembers.find(m =>
        (m.id && String(m.id).toLowerCase() === needle) ||
        (m.email && String(m.email).trim().toLowerCase() === needle) ||
        (m.name && String(m.name).trim().toLowerCase() === needle)
      ) || null;
    }
```

E a função `ensureRelationalIdsIntegrity()` + `replaceRoleHolderKeepingHistory(memberId, updates)`:
- Em cada coleção (`polos`, `units`, `teamMembers`, `classes`, `observations`, `schedules`, `notes`), garante `id`, resolve e sincroniza as chaves estrangeiras (`poloId`, `escolaId`, `turmaId`, `docenteIds`, `observacaoId`, `avaliadoId`, `avaliadorId`) e propaga renomeações de polo/UE a partir dos IDs primários.
- `replaceRoleHolderKeepingHistory(memberId, updates)`: permite substituir o ocupante de um cargo (ou atualizar seu e-mail de acesso) preservando integralmente seu `escolaId` / `poloId` e sincronizando `USERS_DB` e `appState.customUsers` sem perder séries históricas vinculadas à UE ou ao Polo.

---

### Passo 2 — Resolução e Blindagem de Escopo (`js/core/rbac.js`)

1. Em `getCurrentUser()`:
   - Quando o registro em `USERS_DB` / `appState.customUsers` ou `teamMembers` possuir `escolaId` (para `coordenador`, `professora`, `gestor`), resolver o objeto da unidade via `findUnitByIdOrName(authRecord.escolaId)` e manter `authRecord.school` sincronizado com `unit.name` mesmo após troca de e-mail ou renomeação da UE.
   - Quando possuir `poloId` (para `formador`), resolver o objeto do polo via `findPoloByIdOrName(authRecord.poloId)` e sincronizar `authRecord.school` com `polo.name`.
2. Em `getScopedObservations()`, `getScopedAvaliandos()`, `getScopedNotes()` e `getScopedSchedules()`:
   - Para `coordenador`: casar por `(user.escolaId && item.escolaId && item.escolaId === user.escolaId)` com fallback para `schoolName === user.school`.
   - Para `formador`: derivar `poloUnitIds` a partir de `u.poloId === user.poloId` (ou `u.polo === user.school`) e aceitar registros cuja `escolaId` esteja em `poloUnitIds`. Em observações `evaluatedType === 'coordenador'`, aceitar observações históricas da UE do polo via `poloUnitIds.includes(obs.escolaId)` mesmo após substituição de nome da antiga coordenadora.
   - Para `professora`: aceitar correspondência por `obs.docenteIds.includes(user.id)` além de `teachers.includes(user.name)`.

---

### Passo 3 — Propagação nos Fluxos de Criação/Edição (`observation.js`, `schedule.js`, `history_notes.js`, `management.js`, `export_backup.js`)

- Em `startNewObservation()`, `saveSchedule()`, `saveQualitativeNote()`, `saveNewUnit()`, `saveEditUnit()`, `saveEditPolo()`, `saveClassEditor()`, `saveNewUser()`, `saveEditTeamMember()` e `parseAndApplyGeneralNetworkCSV()`: preencher os IDs relacionais no momento da criação/alteração e chamar `ensureRelationalIdsIntegrity()` antes de `saveState()`.

---

## 4. Critérios de Aceite, Riscos e Mitigações

| Risco / Caso de Borda | Mitigação |
| :--- | :--- |
| Observações legadas (ex.: `obs-001` a `obs-005`) sem `escolaId` / `turmaId` | `ensureRelationalIdsIntegrity()` executa backfill automático em `loadState()` e `seedSampleData()`. |
| Troca de e-mail de Coordenadora ou Formadora via gestão/substituição | Chave `id` + `escolaId` / `poloId` preservadas; `getCurrentUser()` resolve pelo `id` e mantém escopo completo da UE/Polo. |
| Renomeação de UE no catálogo | `unit.id` imutável garante que todos os filhos vinculados por `escolaId` atualizem `school` / `schoolName` sem orfandade. |

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

1. **`js/audit/audit_engine.js` — Módulo `catalogo_dados`:**
   - **Adição (Pilar 24):** Verificar após `ensureRelationalIdsIntegrity()` que todas as unidades têm `id` e `poloId`, turmas têm `escolaId`, membros têm `escolaId`/`poloId`, e observações concluídas têm `observacaoId` e `escolaId`.
   - **Adição (Anti-Orfandade):** Simular alteração de e-mail da coordenadora e troca do nome da titular mantendo o mesmo `escolaId` via `replaceRoleHolderKeepingHistory()`, além de verificar manutenção integral da série histórica em `getScopedObservations()` para a nova titular e para a formadora do polo, restaurando o estado original no `finally`.
2. **`js/audit/audit_engine.js` — Módulo `navegacao_layout`:**
   - **Atualização:** Aceitar `Versão 1.80` no cabeçalho (`.btn-changelog`) e no `#modalChangelog`.
3. **`audit_platform.py`:** Execução contínua de `--check-syntax` e `node --check` em todos os módulos JS.
