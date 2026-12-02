# Plano de Implementação: Aba de Feedback e Plano de Apoio Pedagógico (Coordenadora Pedagógica)

---

## 0. Diretriz de Execução (Leitura Obrigatória na Etapa 2)

Antes de executar qualquer alteração em código, o agente executor (**Etapa 2 — Operário**) **DEVE** ler integralmente:
1. `AGENTS.md`
2. `WORKFLOW_MACOS.md`
3. `.agents/skills/execucao-operario/SKILL.md`

### Travas Críticas da Etapa 2
- **Dupla Checagem:** Reler todos os arquivos modificados após as edições para garantir integridade e ausência de regressões.
- **Blindagem Sintática Pré-Voo Obrigatória:** Executar `python3 audit_platform.py --check-syntax` (ou `python audit_platform.py --check-syntax` conforme ambiente) e confirmar 100% de sucesso antes de qualquer commit/deploy.
- **Backup Intermediário:** Salvar snapshot em `intermediárias/aplicativo_v1.83_feedback_e_plano_de_apoio.html`.
- **Changelog Duplo:** Atualizar sequencialmente para a **Versão 1.83** em `CHANGELOG.md` e no modal `#modalChangelog` (incluindo o badge `.btn-changelog` se aplicável) em `index.html`.
- **Espelhamento Firebase:** Sincronizar os arquivos alterados/criados com `firebase_deploy/public/` (mantendo paridade tanto na estrutura raiz `firebase_deploy/public/...` quanto em `firebase_deploy/public/js/...` e `firebase_deploy/public/css/...`, conforme organização observada no repositório).
- **Concorrência Pré-Push:** Executar `git fetch origin main` e `git log HEAD..origin/main --oneline`; aplicar `git pull --rebase origin main` se houver commits remotos.
- **Nota sobre Estado Local Pré-Existente:** Há modificações locais pré-existentes no repositório (ex.: `planos_de_implementacao/plano_anti_generic_ui_home_instrumento.md`, `teste_anti_generic_ui/` e edições em `css/` e `js/`). Antes de efetuar `git commit` e `git push` na Etapa 2, confirmar com o usuário se as alterações desta entrega devem ser commitadas isoladamente ou em conjunto com o estado local existente.
- **Auditoria Pós-Deploy:** Executar `python3 audit_platform.py --silent-on-success` imediatamente após o push.

---

## 1. Diagnóstico e Contexto

### Demanda
Adicionar uma nova aba voltada inicialmente ao **uso em computador (desktop)** para a **Coordenadora Pedagógica**, dedicada à formulação de **Feedback** e **Plano de Apoio** a partir da última observação finalizada de cada professora (utilizando a categorização individual por docente armazenada em `obs.teacherResponses` e resolvida por `resolveTeacherItemRating()` / `formatCriterionResponseMeta()`).

### Decisões de Produto e Negócio Alinhadas
1. **Aba única com chave alternadora:** Uma aba dedicada no menu desktop (`#deskTabSupportFeedback` — rótulo `Feedback e Apoio`) contendo no topo uma chave segmentada para alternar entre **Feedback** e **Plano de Apoio** (telas/modos distintos dentro do mesmo espaço de trabalho).
2. **Todos os itens sempre visíveis à esquerda:** Tanto no modo **Feedback** quanto no modo **Plano de Apoio**, o painel esquerdo exibe **100% dos itens** da matriz docente (`DEFAULT_SECTIONS_TEACHER` / `appState.activeSectionsTeacher`), sem ocultar critérios consistentes por padrão — oferecendo apenas campo de busca textual opcional para localização rápida.
3. **Diferenciação estrutural de público entre Feedback e Plano de Apoio:**
   - **Feedback:** estritamente individual — permite selecionar **apenas 1 professora** (sem opção multi-docente).
   - **Plano de Apoio:** permite selecionar **1 ou mais professoras** da mesma Unidade Escolar (plano individual ou coletivo, útil em duplas de regência ou grupos com fragilidades convergentes). Quando houver 2 ou mais professoras selecionadas, o painel esquerdo exibe todos os critérios com **mini-badges nominais por professora** em cada item.
4. **Dupla seleção preservada e orientada à impressão do lado direito:**
   - **Lado Esquerdo (Retrato da Última Observação):** exibe a performance da(s) professora(s) na última observação finalizada (incluindo comentários de sala já registrados e polaridade correta em critérios binários `4.1` / `4.2`) + botão/checkbox de **1ª seleção** para incluir o critério na pauta.
   - **Bloco Superior Direito (1ª Seleção — Itens de Interesse):** consolida a lista oficial de critérios selecionados que comporão a Seção 1 do documento impresso, com contador operacional (`no-print`) indicando quantos feedbacks/intervenções já estão vinculados a cada item e botão para remover o item.
   - **Bloco Inferior Direito (2ª Seleção — Intervenções ou Feedbacks):** permite criar 1 ou mais cards onde cada card seleciona **1 ou mais itens dentre os Itens de Interesse** do bloco superior direito e registra o texto descritivo (**Feedback** no modo Feedback; **Intervenção** no modo Plano de Apoio).
   - **Impressão/PDF exclusiva do lado direito:** imprime apenas o cabeçalho institucional + quadro de identificação + Seção 1 (`Itens de Interesse`) + Seção 2 (`Feedbacks` ou `Intervenções`). O retrato esquerdo e controles de edição nunca aparecem na impressão.
5. **Simplicidade enxuta:** **sem campo de assinatura** na impressão e **sem campos de prazo ou status** nas intervenções/feedbacks.
6. **Histórico de registros:** salvar, listar, filtrar, reabrir/editar, excluir e reimprimir registros anteriores de Feedback e Plano de Apoio da unidade escolar.
7. **Foco desktop e preparação arquitetural para Formadora (Fase 2):**
   - Não priorizar layout mobile nesta entrega (foco no uso em computador).
   - Implementar inicialmente apenas para o perfil **Coordenadora Pedagógica** (`user.roleKey === 'coordenador'`).
   - Modelar estado, persistência e provedor do lado esquerdo de forma agnóstica (`targetType: 'professora' | 'coordenador'`, `authorRole: 'coordenador' | 'formador'`), separando o **Provedor de Retrato (Esquerda)** do **Editor/Impressão (Direita)**. Assim, na Fase 2 (Formadora), bastará plugar o provedor de retrato agregado das coordenadoras/escolas a partir dos instrumentos das professoras.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo | Tipo de Mudança | Descrição Resumida |
| :--- | :--- | :--- |
| `js/features/support_feedback.js` | **Novo arquivo** | Motor completo da aba: resolução de retrato por professora (`resolvePortraitProvider`), dupla seleção, editor de Feedback e Plano de Apoio, histórico salvo e geração de HTML para impressão exclusiva do lado direito. |
| `js/core/state.js` | **Edição** | Adicionar `supportFeedbackRecords: []` e `supportFeedbackUI` em `appState`, saneamento em `loadState()` e blindagem de IDs em `ensureRelationalIdsIntegrity()`. |
| `js/core/rbac.js` | **Edição** | Adicionar `getScopedSupportFeedbackRecords()` e controlar visibilidade de `#deskTabSupportFeedback` em `applyUserRoleUI()`. |
| `js/core/navigation.js` | **Edição** | Mapear `'supportFeedback': 'screenSupportFeedback'` em `screenMap`/`reverseMap`, guarda RBAC e invocação de `renderSupportFeedbackScreen()` em `navigateToTab()`. |
| `index.html` | **Edição** | Adicionar botão `#deskTabSupportFeedback` em `.desktop-nav`, `<section id="screenSupportFeedback">`, `<div id="supportFeedbackPrintSection">`, `<script src="js/features/support_feedback.js?v=2.03">`, bump `?v=2.03` e registro da Versão 1.83 em `#modalChangelog`. |
| `css/04_screens.css` | **Edição** | Layout split-screen 50/50 sob padrões Hallmark (sem `transition: all`, sem `all-caps` forçado, sem emojis, com `:focus-visible`) + bloco `@media print` para `body.printing-support-feedback`. |
| `js/services/export_backup.js` | **Edição** | Garantir inicialização/preservação de `supportFeedbackRecords` em `importFullBaseJSON()`. |
| `js/audit/audit_engine.js` | **Edição** | Atualizar contagem de abas desktop da Coordenadora (`4 -> 5`), versão no changelog (`1.82 -> 1.83`), asserções RBAC de `#deskTabSupportFeedback` e bateria E2E de dupla seleção/histórico/impressão. |
| `CHANGELOG.md` e `firebase_deploy/public/*` | **Edição / Espelhamento** | Registro da Versão 1.83 e sincronização integral dos arquivos alterados/novos. |

---

## 3. Especificação de Implementação Passo a Passo

### Passo 3.1 — Modelo de Dados e Estado (`js/core/state.js`)

1. **No objeto inicial `appState` (após `openCriterionExtras: {}`, linha ~42):**
```js
      supportFeedbackRecords: [],
      supportFeedbackUI: {
        mode: 'feedback', // 'feedback' | 'plano_apoio'
        activeRecordId: null,
        selectedTeacherIds: [],
        selectedObsByTeacher: {},
        searchQuery: '',
        historyFilterMode: 'ALL',
        historySearch: '',
        historyDrawerOpen: false
      }
```

2. **Em `loadState()` (após `if (!appState.openCriterionExtras ...)`, linha ~187):**
```js
          if (!Array.isArray(appState.supportFeedbackRecords)) {
            appState.supportFeedbackRecords = [];
          }
          if (!appState.supportFeedbackUI || typeof appState.supportFeedbackUI !== 'object') {
            appState.supportFeedbackUI = {
              mode: 'feedback',
              activeRecordId: null,
              selectedTeacherIds: [],
              selectedObsByTeacher: {},
              searchQuery: '',
              historyFilterMode: 'ALL',
              historySearch: '',
              historyDrawerOpen: false
            };
          }
```

3. **Em `ensureRelationalIdsIntegrity()` (ao final, antes de `return changed;`, linha ~986):**
Garantir `id`, `escolaId` e sincronização de `targets[].memberId` em `appState.supportFeedbackRecords`:
```js
      // 8. Registros de Feedback e Plano de Apoio
      if (!Array.isArray(appState.supportFeedbackRecords)) appState.supportFeedbackRecords = [];
      appState.supportFeedbackRecords.forEach(rec => {
        if (!rec) return;
        if (!rec.id) { rec.id = generateCanonicalId('sf'); changed = true; }
        if (!rec.escolaId && rec.schoolName) {
          const uId = resolveUnitId(rec.schoolName);
          if (uId) { rec.escolaId = uId; changed = true; }
        } else if (rec.escolaId && unitById.has(rec.escolaId)) {
          const uObj = unitById.get(rec.escolaId);
          if (rec.schoolName !== uObj.name) { rec.schoolName = uObj.name; changed = true; }
        }
        if (Array.isArray(rec.targets)) {
          rec.targets.forEach(t => {
            if (!t) return;
            if (!t.memberId && t.name) {
              const tm = findMemberByIdOrEmailOrName(t.name, rec.escolaId || rec.schoolName);
              if (tm) { t.memberId = tm.id; changed = true; }
            } else if (t.memberId) {
              const tm = findMemberByIdOrEmailOrName(t.memberId, rec.escolaId || rec.schoolName);
              if (tm && tm.name && t.name !== tm.name) { t.name = tm.name; changed = true; }
            }
          });
        }
      });
```

#### Schema Canônico de cada Registro em `appState.supportFeedbackRecords`
```js
{
  id: 'sf-1732710000000-abcd',
  type: 'feedback', // 'feedback' | 'plano_apoio'
  targetType: 'professora', // 'professora' | 'coordenador' (preparado para Formadora na Fase 2)
  authorRole: 'coordenador', // 'coordenador' | 'formador'
  academicYear: '2026',
  escolaId: 'ue-1',
  schoolName: 'CEI Professora Maria de Lourdes',
  createdBy: 'Mariana Ferreira',
  createdById: 'mariana',
  createdAt: '2026-11-27T14:00:00.000Z',
  updatedAt: '2026-11-27T14:00:00.000Z',
  targets: [
    {
      memberId: 'prof-1',
      name: 'Ana Paula Silva',
      obsId: 'obs-123',
      obsDate: '2026-11-20',
      className: 'Infantil II - Turma A',
      bimester: '4º Bimestre'
    }
  ],
  interestItems: [
    {
      critId: '1.1.2',
      dimensionKey: 'estrategias',
      dimensionTitle: 'Estratégias Didáticas',
      subId: '1.1',
      subTitle: 'Ampliação de Repertório',
      critText: 'Faz uso de perguntas abertas para instigar a curiosidade...',
      ratingsSnapshot: {
        'Ana Paula Silva': {
          raw: 'partial',
          canonical: 'partial',
          label: 'Parcial',
          badgeClass: 'is-partial',
          comment: 'Anotação registrada durante a observação'
        }
      }
    }
  ],
  entries: [
    {
      id: 'sfe-1',
      linkedCritIds: ['1.1.2', '2.1.4'], // 2ª seleção: subconjunto de interestItems
      text: 'Texto descritivo do feedback ou intervenção.'
    }
  ]
}
```
> **Importante:** O schema **não possui** campos de prazo (`dueDate`), status (`status`) ou assinatura (`signature`).

---

### Passo 3.2 — Governança RBAC (`js/core/rbac.js`)

1. **Adicionar helper `getScopedSupportFeedbackRecords(targetYear = null)`** (logo após `getScopedNotes()`, ~linha 247):
```js
    function getScopedSupportFeedbackRecords(targetYear = null) {
      const user = getCurrentUser();
      const records = Array.isArray(appState?.supportFeedbackRecords) ? appState.supportFeedbackRecords : [];
      const activeYear = targetYear || (appState && appState.selectedAcademicYear) || '2026';

      return records.filter(rec => {
        if (!rec) return false;
        if ((rec.academicYear || '2026') !== activeYear) return false;
        if (user.roleKey === 'coordenador') {
          const sameSchool = (user.escolaId && rec.escolaId)
            ? rec.escolaId === user.escolaId
            : rec.schoolName === user.school;
          return sameSchool && (rec.targetType || 'professora') === 'professora';
        }
        return false;
      });
    }
```

2. **Em `applyUserRoleUI()`:**
   - Capturar `const deskTabSupportFeedback = document.getElementById('deskTabSupportFeedback');`.
   - No reset global (~linha 756): `if (deskTabSupportFeedback) deskTabSupportFeedback.style.display = 'none';`.
   - No bloco `if (user.roleKey === 'coordenador')` (~linha 788): `if (deskTabSupportFeedback) deskTabSupportFeedback.style.display = 'flex';`.
   - Em todos os demais perfis (`formador`, `nucleo_ei`, `gestor`, `suprimentos`, `pendente`, `professora`), permanece `'none'` nesta entrega.

---

### Passo 3.3 — Roteamento e Navegação (`js/core/navigation.js`)

1. **Em `getCurrentNavSnapshot()` (`reverseMap`, ~linha 27):**
   Adicionar `'screenSupportFeedback': 'supportFeedback'`.

2. **Em `navigateToTab(tabName, subFilter = null, options = {})`:**
   - **Guarda RBAC (~linha 152):**
     ```js
      if (tabName === 'supportFeedback' && user.roleKey !== 'coordenador') {
        showToast('Acesso disponível para a Coordenação Pedagógica.');
        return;
      }
     ```
   - **Em `screenMap` (~linha 183):**
     Adicionar `'supportFeedback': 'screenSupportFeedback'`.
   - **No bloco `try` (~linha 291):**
     ```js
        } else if (tabName === 'supportFeedback') {
          document.getElementById('deskTabSupportFeedback')?.classList.add('active');
          if (typeof renderSupportFeedbackScreen === 'function') {
            renderSupportFeedbackScreen();
          }
          if (targetScreenEl) targetScreenEl.classList.add('active');
        }
     ```
   - Em `selectUserAccount()` (`js/core/rbac.js` ~linha 431), o fluxo já redireciona para `home`/`insumos`, e ao trocar para outro perfil enquanto estiver em `#screenSupportFeedback`, `navigateToTab` tira `.active` da tela anterior.

---

### Passo 3.4 — Estrutura HTML e Containers (`index.html`)

1. **Na barra desktop `.desktop-nav` (entre `#deskTabHist` na linha 51 e `#deskTabOpManagement` na linha 52):**
```html
        <button class="nav-link" id="deskTabSupportFeedback" onclick="navigateToTab('supportFeedback')" style="display:none;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="9" y1="10" x2="15" y2="10"/><line x1="9" y1="14" x2="13" y2="14"/></svg>
          <span>Feedback e Apoio</span>
        </button>
```
> **Nota:** Sem botão na `mobile-tabbar` nesta entrega (foco desktop conforme alinhado).

2. **Nova `<section>` dentro de `<main class="main-wrapper">` (logo após `#screenInsumos`, linha ~1720):**
```html
    <!-- ================= SCREEN 13: FEEDBACK E PLANO DE APOIO PEDAGÓGICO ================= -->
    <section id="screenSupportFeedback" class="app-screen">
      <div id="supportFeedbackRootContainer"></div>
    </section>
```

3. **Container exclusivo de impressão (logo após `#teacherIndividualDevolutivaPrintSection`, linha ~5570):**
```html
  <!-- Container Oculto em Tela para Impressão Exclusiva do Lado Direito (Feedback / Plano de Apoio) -->
  <div id="supportFeedbackPrintSection" class="print-only-block" style="display:none;"></div>
```

4. **Carregamento do módulo JS (após `js/features/insumos.js`, linha ~6634) e cache-busting `?v=2.03`:**
```html
  <script src="js/features/support_feedback.js?v=2.03"></script>
```
*(Atualizar `?v=2.02` → `?v=2.03` nos links CSS e tags `<script>` de `index.html`.)*

5. **Entrada no `#modalChangelog` (acima da Versão 1.82, linha ~1975):**
Adicionar bloco da **Versão 1.83** descrevendo a nova aba `Feedback e Apoio`.

---

### Passo 3.5 — Novo Módulo `js/features/support_feedback.js`

Estruturar o módulo em 5 blocos claros e coesos (sem duplicação de lógica e preparado para extensão da Formadora na Fase 2):

#### A) Estado de Rascunho em Memória & Reset Seguro
Manter um objeto de rascunho em edição `supportFeedbackDraft`:
```js
let supportFeedbackDraft = {
  id: null,
  type: 'feedback', // 'feedback' | 'plano_apoio'
  selectedTeacherIds: [],
  selectedObsByTeacher: {}, // { [teacherId]: obsId }
  interestItems: [], // [{ critId, dimensionKey, dimensionTitle, subId, subTitle, critText, ratingsSnapshot }]
  entries: [], // [{ id, linkedCritIds: [], text: '' }]
  searchQuery: ''
};
```
- Sempre que `resetSupportFeedbackDraft(mode = 'feedback', keepTeachers = false)` for chamado, cria um estado limpo com 1 entrada inicial vazia (`entries: [{ id: generateSfEntryId(), linkedCritIds: [], text: '' }]`) quando houver professora selecionada ou sob demanda ao clicar em `+ Adicionar feedback` / `+ Adicionar intervenção`.
- Guardião de troca de escola/usuário: se o usuário ativo mudar (`escolaId` / `createdById` divergir), reinicia automaticamente `supportFeedbackDraft`.

#### B) Provedor de Retrato do Lado Esquerdo (Arquitetura Agnóstica Fase 1 vs. Fase 2)
Implementar uma camada desacoplada:
```js
function resolvePortraitProvider(user, mode, selectedTargetIds) {
  if (user && user.roleKey === 'formador') {
    // Ponto de extensão reservado para Fase 2:
    // Retornar retrato agregado por coordenadora/escola a partir dos instrumentos das professoras.
    return { targetType: 'coordenador', targets: [], dimensions: [] };
  }
  return buildTeacherPortraitData(user, mode, selectedTargetIds);
}
```

Dentro de `buildTeacherPortraitData(user, mode, selectedTargetIds)`:
1. Obter as professoras da unidade escolar via `getScopedAvaliandos('professora')`.
2. Para cada professora selecionada:
   - Buscar todas as observações finalizadas dela no ano letivo selecionado (`getFinalizedObservationsForTeacher(teacher)`):
     - Filtrar `getScopedObservations()` com `(obs.status === 'finalized' || obs.status === 'concluida') && obs.evaluatedType === 'turma'`.
     - Casar docente por `Array.isArray(obs.docenteIds) && teacher.id && obs.docenteIds.includes(teacher.id)` OU `(Array.isArray(obs.teachers) && obs.teachers.includes(teacher.name))` OU `obs.teacherName === teacher.name`.
     - Ordenar da mais recente para a mais antiga por `(obs.endDate || obs.date || obs.startDate || '')` + `(obs.endTime || '')` + `(obs.id || '')`.
   - Determinar `activeObs`: se `selectedObsByTeacher[teacher.id]` apontar para uma observação válida dessa professora, usá-la; caso contrário, usar `observations[0]` (última observação).
   - Se a professora tiver 2+ observações finalizadas (ex.: dupla regência/multi-turma ou múltiplos bimestres), exibir no card-resumo do retrato um `<select>` discreto para alternar qual observação está servindo de retrato para aquela professora.
3. Percorrer **100% das dimensões, subdimensões e critérios** de `appState.activeSectionsTeacher || DEFAULT_SECTIONS_TEACHER`:
   - Para critérios `2.3.5` (`material_level`) e `2.3.6` (`material_type`): exibir o valor da turma (`Nível X` / `obs.synthesisPredominant`) como informação contextual da última observação.
   - Para todos os demais critérios: chamar `resolveTeacherItemRating(activeObs, crit.id, teacher.name)` e `formatCriterionResponseMeta(rating.status, crit, false)`.
   - Isso garante tratamento exato da polaridade binária (`4.1.1`/`4.1.2` onde `"Não"` é `Consistente` e `"Sim"` é `Não Realizado` / alerta; `4.2.1`–`4.2.4` onde `"Sim"` é `Consistente`), além de recuperar `rating.comment` (anotação individual) e fallback de `obs.criterionComments[crit.id]` (comentário geral do critério na sala).
4. Calcular o resumo de performance da professora na observação exibida: contagem de `Consistente`, `Parcial`, `Não Realizado` e `N/A`, além de percentual de consistência (usando a fórmula vigente sem 50% para `Parcial`, via `getConsistencyBand()` se disponível).

#### C) Renderização da Tela Dividida ao Meio (Desktop-First)
Estrutura visual dentro de `#supportFeedbackRootContainer`:
1. **Barra Superior da Tela (`.sf-topbar`):**
   - Título da tela (`Feedback e Plano de Apoio`) + subtítulo contextual com a Unidade Escolar (`user.school`) e Ano Letivo.
   - **Chave Alternadora de Modo (`.sf-mode-switch`):**
     - Botão segmentado `[ Feedback ]` | `[ Plano de Apoio ]`.
     - Comportamento ao alternar:
       - `feedback` → `plano_apoio`: preserva a professora selecionada e permite selecionar outras professoras.
       - `plano_apoio` → `feedback`: se houver 2+ professoras selecionadas, reduz para a 1ª professora (notificando via toast) e mantém a tela consistente no modo individual.
       - Se o rascunho atual pertencer a um registro salvo do modo oposto, inicia um novo rascunho limpo no modo escolhido.
   - **Ações no Topo Direito:**
     - Botão `Histórico salvo (N)` → abre o painel/modal de registros salvos da escola (`openSupportFeedbackHistoryModal()`).
     - Botão `+ Novo registro` (`resetSupportFeedbackDraft()`).
     - Botão `Salvar` (primário) + Botão `Imprimir / PDF (Lado Direito)` (`printSupportFeedbackDocument()`).

2. **Seletor de Destinatário(s) (`.sf-target-bar`):**
   - **No modo `Feedback`:** `<select>` simples de **1 professora** da escola (`Selecione uma professora...`). Não há checkboxes nem múltipla seleção.
   - **No modo `Plano de Apoio`:** painel compacto com chips/checkboxes das professoras da escola permitindo marcar **1 ou mais professoras** (`Selecione 1 ou mais professoras para o plano de apoio`), exibindo contador `N selecionada(s)`.
   - Aviso claro se uma professora selecionada ainda não possuir nenhuma observação finalizada no ano letivo vigente (`Sem observação finalizada registrada`).

3. **Grade Dividida ao Meio (`.sf-workspace-grid` — `grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)`):**

   - **COLUNA ESQUERDA — Retrato da Última Observação (`.sf-left-panel`):**
     - Cabeçalho fixo do painel: resumo da(s) professora(s) selecionada(s) (turma, bimestre, data da última observação, faixa de consistência e seletor de observação caso haja multi-turma/múltiplas observações) + input de busca opcional (`Buscar critério por código ou palavra-chave...`) — sem ocultar itens por padrão.
     - Lista completa de todas as Dimensões e Subdimensões da matriz docente.
     - Cada linha de critério (`.sf-portrait-item`) exibe:
       - Código (`1.1.2`) + texto completo do critério.
       - **Se 1 professora:** badge semântico da categorização (`Consistente`, `Parcial`, `Não Realizado`, `Não se Aplica` ou `Nível/Material` em `2.3.5`/`2.3.6`) + comentário registrado em sala (se houver).
       - **Se 2+ professoras (Plano de Apoio):** lista horizontal de **mini-badges nominais** (`Ana: Parcial`, `Bia: Não Realizado`, `Carla: Consistente`) + comentários nominais recolhidos/inline quando existirem.
       - **Botão / Checkbox de 1ª Seleção** à direita do item: `+ Selecionar` / `Selecionado ✓` (chama `toggleSupportFeedbackInterestItem(crit.id)`).

   - **COLUNA DIREITA — Formulação Imprimível (`.sf-right-panel`):**
     - **Bloco Superior Direito — Itens de Interesse (1ª Seleção) (`.sf-interest-box`):**
       - Título dinâmico: `Itens de Interesse para o Feedback` ou `Itens de Interesse do Plano de Apoio` + contador `(N)`.
       - Se vazio: estado orientador `"Selecione à esquerda os itens da observação que deseja abordar."`.
       - Para cada item em `interestItems`:
         - Código (`critId`), título da dimensão/subdimensão, texto do critério e resumo da categorização observada.
         - Selo operacional discreto (`no-print`): `Vinculado a X ação(ões)` (verde calmo) ou `Sem texto vinculado` (neutro/âmbar suave), ajudando a coordenadora a não esquecer nenhum item pendente.
         - Botão `Remover` (`✕`) que remove o item dos interesses e o desvincula de eventuais cards inferiores (com aviso se algum card ficar sem vínculo).

     - **Bloco Inferior Direito — Feedbacks / Intervenções (2ª Seleção) (`.sf-entries-box`):**
       - Título dinâmico: `Feedbacks` (no modo Feedback) ou `Intervenções` (no modo Plano de Apoio) + botão `+ Adicionar feedback` / `+ Adicionar intervenção`.
       - Para cada entrada em `entries`:
         - **Seletor de Itens de Interesse (2ª seleção):** lista de chips clicáveis representando **exclusivamente** os `interestItems` do bloco superior direito. A coordenadora marca 1 ou mais chips para associar àquela intervenção/feedback (com atalho `Selecionar todos`).
         - **Campo de Texto:** `<textarea>` com label contextual (`Descrição do feedback` ou `Descrição da intervenção pedagógica`) e placeholder orientador. **Sem campos de prazo ou status.**
         - Botão `Remover` para excluir o card.

#### D) Histórico de Registros (`openSupportFeedbackHistoryModal()`)
- Modal/gaveta acessível pelo botão `Histórico salvo (N)` no topo da aba.
- Exibe filtros rápidos (`Todos`, `Feedbacks`, `Planos de Apoio`) e campo de busca por nome de professora.
- Cada card do histórico mostra:
  - Tipo (`Feedback` ou `Plano de Apoio`), data de atualização/criação, nome(s) da(s) professora(s), quantidade de itens de interesse e quantidade de feedbacks/intervenções.
  - Botões:
    - `Abrir no editor` → carrega o registro em `supportFeedbackDraft`, ajusta a chave (`feedback` ou `plano_apoio`), seleciona a(s) professora(s) e fecha o modal.
    - `Imprimir / PDF` → chama `printSupportFeedbackDocument(record)` diretamente.
    - `Excluir` → remove de `appState.supportFeedbackRecords` após `confirm()` e atualiza a lista e o contador.
- Em ano letivo histórico (`isHistoricalAcademicYear()`): desabilita salvamento/edição de novos registros, mantendo consulta e impressão do histórico intactas.

#### E) Impressão Exclusiva do Lado Direito (`buildSupportFeedbackPrintHtml(record)` & `printSupportFeedbackDocument(recordOrNull)`)
- Ao clicar em `Imprimir / PDF (Lado Direito)` no editor (ou `Imprimir / PDF` no histórico):
  1. Se chamado do editor, valida se há pelo menos 1 professora, 1 item de interesse e 1 entrada válida (ou permite imprimir o rascunho atual após validar preenchimento mínimo para evitar folha em branco).
  2. Monta HTML institucional dentro de `#supportFeedbackPrintSection`:
     - **Cabeçalho Oficial:** Prefeitura Municipal de Patos · Secretaria Municipal de Educação · Programa SerTão Criança · Título do documento (`Feedback Pedagógico` ou `Plano de Apoio Pedagógico`) · Data de emissão.
     - **Quadro de Identificação:** Unidade Escolar, Coordenação Pedagógica, Professora(s) contemplada(s) com referência da última observação (Turma, Bimestre e Data).
     - **Seção 1 — Itens de Interesse Selecionados:** lista cada item selecionado com código, dimensão/subdimensão, enunciado e categorização registrada.
     - **Seção 2 — Feedbacks** (ou **Intervenções do Plano de Apoio**): lista numerada com os códigos/títulos dos itens vinculados em destaque + texto integral da orientação/intervenção.
     - **Sem bloco de assinaturas e sem colunas de prazo/status.**
  3. Adiciona `document.body.classList.add('printing-support-feedback')`, dispara `window.print()`, e remove a classe + limpa `#supportFeedbackPrintSection` em `afterprint` (com fallback `focus` e timeout de segurança, seguindo o mesmo padrão de `synthesis.js`).

---

### Passo 3.6 — Estilos Hallmark e Impressão Isolada (`css/04_screens.css`)

1. **Estilos da tela `#screenSupportFeedback`:**
   - Utilizar exclusivamente tokens existentes de `css/01_variables.css` (`--bg-surface`, `--bg-surface-subtle`, `--border-rule`, `--ink-primary`, `--ink-body`, `--ink-muted`, `--brand-primary`, `--sem-green-*`, `--sem-amber-*`, `--sem-red-*`, `--radius-md`, `--radius-lg`).
   - `.sf-workspace-grid`: `display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 18px; align-items: start;`.
   - Painel esquerdo (`.sf-left-panel`) e painel direito (`.sf-right-panel`) com contenção limpa, rolagem interna independente opcional no desktop (`max-height: calc(100vh - 230px); overflow-y: auto;`) ou fluxo fluido com coluna direita sticky, facilitando consultar itens à esquerda enquanto escreve à direita.
   - Proibido usar `transition: all`, proibido `text-transform: uppercase` forçado em títulos/botões, proibido emojis, respeitando `:focus-visible`.

2. **Regras `@media print` para `body.printing-support-feedback`:**
```css
@media print {
  #supportFeedbackPrintSection {
    display: none !important;
  }
  body.printing-support-feedback .navbar,
  body.printing-support-feedback .mobile-tabbar,
  body.printing-support-feedback .readonly-bar,
  body.printing-support-feedback .print-official-header,
  body.printing-support-feedback #historicalYearWarningBanner,
  body.printing-support-feedback .main-wrapper,
  body.printing-support-feedback .main-wrapper > section,
  body.printing-support-feedback .modal-backdrop,
  body.printing-support-feedback #dimBottomBar,
  body.printing-support-feedback #fabActiveObsContainer,
  body.printing-support-feedback .btn,
  body.printing-support-feedback footer {
    display: none !important;
  }
  body.printing-support-feedback #supportFeedbackPrintSection {
    display: block !important;
  }
}
```

---

### Passo 3.7 — Preservação em Backup (`js/services/export_backup.js`)

Em `importFullBaseJSON(event)` (~linha 200):
- Garantir após `appState = { ...appState, ...data };`:
  ```js
  if (!Array.isArray(appState.supportFeedbackRecords)) {
    appState.supportFeedbackRecords = [];
  }
  ```

---

## 4. Critérios de Aceite e Roteiro de Teste Manual/Automatizado

1. **Visibilidade e RBAC:**
   - Como Coordenadora (`mariana`), a aba `Feedback e Apoio` aparece no menu desktop.
   - Como Formadora (`clarice`), Núcleo de EI (`helena`), Gestor (`gestor_teste`) ou Suprimentos (`rafael_suprimentos`), a aba fica oculta (`display: none`) e a navegação programática `navigateToTab('supportFeedback')` é bloqueada com toast.
2. **Chave Feedback vs. Plano de Apoio:**
   - Alternar para `Feedback` exibe seletor de apenas **1** professora.
   - Alternar para `Plano de Apoio` habilita seleção de **1 ou mais** professoras da escola.
3. **Retrato Esquerdo (Todos os Itens):**
   - Ao selecionar 1 professora com observação finalizada, todos os critérios da matriz docente são exibidos com suas respectivas categorias individuais (incluindo itens binários `4.1.1`–`4.2.4` com polaridade correta e comentários de observação).
   - Ao selecionar 2+ professoras no Plano de Apoio, cada critério exibe mini-badges nominais por professora.
4. **Dupla Seleção (Superior Direito + Inferior Direito):**
   - Marcar itens à esquerda envia-os ao bloco **Itens de Interesse** (superior direito).
   - Criar feedbacks/intervenções no bloco inferior direito permite marcar 1 ou mais itens dentre os Itens de Interesse e escrever o texto correspondente.
   - Desmarcar um item da 1ª seleção remove o vínculo da 2ª seleção de forma consistente.
   - Nenhum campo de prazo, status ou assinatura é exibido na interface.
5. **Persistência e Histórico:**
   - Salvar um Feedback e um Plano de Apoio grava em `appState.supportFeedbackRecords` e no `localStorage`.
   - O histórico lista os registros, permite filtrar por tipo, reabrir para edição, excluir e reimprimir.
6. **Impressão Exclusiva do Lado Direito:**
   - `buildSupportFeedbackPrintHtml()` contém apenas cabeçalho institucional, identificação, Seção 1 (Itens de Interesse) e Seção 2 (Feedbacks ou Intervenções).
   - Não contém a coluna esquerda, botões de interface, campos de assinatura ou prazo/status.

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

### `audit_platform.py`
- **Sem alterações necessárias:** A função `check_javascript_syntax()` já percorre dinamicamente todas as tags `<script src="...">` de `index.html`, validando automaticamente o novo arquivo `js/features/support_feedback.js`.

### `js/audit/audit_engine.js`
1. **Alterações:**
   - **Módulo `navegacao_layout` (linhas ~4433–4436):** Atualizar a asserção de abas desktop visíveis para a Coordenadora (`mariana`) de 4 para **5 abas**:
     `Início|Dados|Histórico|Feedback e Apoio|Escola` (preservando exatamente 4 abas na barra mobile `visibleMobTabsCoord === 4`).
   - **Módulo `navegacao_layout` (linha ~4455):** Atualizar a validação do card no `#modalChangelog` de `'Versão 1.82'` para `'Versão 1.83'`.

2. **Adições:**
   - **Módulo `auth_rbac`:**
     - Verificar que `#deskTabSupportFeedback` possui `display !== 'none'` quando o perfil ativo é Coordenadora (`mariana`).
     - Verificar que `#deskTabSupportFeedback` possui `display === 'none'` quando o perfil ativo é Núcleo de EI (`helena`) ou Formadora (`clarice`).
     - Verificar que `navigateToTab('supportFeedback')` como `helena` não ativa `#screenSupportFeedback`.
   - **Módulo `navegacao_layout` (Bateria E2E `Feedback e Plano de Apoio` com isolamento hermético):**
     1. Como `mariana`, navegar para `supportFeedback` e confirmar `#screenSupportFeedback.active`.
     2. Confirmar que o retrato esquerdo no modo `feedback` renderiza todos os critérios da matriz docente para uma professora com observação finalizada e impede seleção múltipla.
     3. Alternar para o modo `plano_apoio`, selecionar 2 professoras da mesma escola e confirmar renderização multi-docente no painel esquerdo.
     4. Executar dupla seleção: marcar 2 itens de interesse no bloco superior direito (`1.1.2` e `2.1.4`) → criar uma intervenção no bloco inferior direito vinculando os 2 itens e preenchendo texto → salvar (`saveSupportFeedbackRecord()`).
     5. Verificar persistência em `appState.supportFeedbackRecords`, reabrir o registro pelo histórico, gerar o HTML de impressão (`buildSupportFeedbackPrintHtml`) e validar que:
        - Contém os 2 itens de interesse e o texto da intervenção;
        - **Não** contém campo de assinatura nem campos de prazo/status.
     6. Limpar os registros criados pelo teste ao final do bloco para manter o estado de homologação intacto.

3. **Exclusões:**
   - Nenhuma exclusão de testes existentes.
