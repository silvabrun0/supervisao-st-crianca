# PLANO DE IMPLEMENTAÇÃO: ONDA 1 — ESTABILIZAÇÃO CRÍTICA, TRAVA DE RELATÓRIOS (PILAR 22) E SANDBOX DE HOMOLOGAÇÃO (PILAR 25)

> **DIRETRIZ OBRIGATÓRIA DE EXECUÇÃO (ETAPA 2):**
> O assistente executor (Etapa 2) deve **obrigatoriamente ler e seguir as diretrizes dos arquivos `WORKFLOW_MACOS.md`, `AGENTS.md` e a skill `.agents/skills/execucao-operario/SKILL.md`** antes de aplicar qualquer modificação no código. Nenhuma modificação deve ser realizada sem conformidade estrita com o workflow, incluindo:
> 1. Execução prévia de sincronização com o repositório remoto (`git pull origin main`).
> 2. Preservação integral das regras de negócio existentes, dados cadastrais, blindagens RBAC, série histórica e suíte de testes.
> 3. Conformidade estrita ao **Hallmark UI Standard**: uso exclusivo de CSS variables/tokens (`css/01_variables.css`), tipografia em sentence case desprovida de all-caps forçado, alvos de toque ergonômicos de no mínimo 44x44px, contenção em camada única sem cards aninhados, zero `transition: all` e zero emojis soltos como ícones (adoção estrita de pictogramas vetoriais SVG).
> 4. Verificação de integridade pós-edição com dupla checagem de leitura em cada trecho modificado.
> 5. Validação sintática obrigatória com JavaScriptCore via `python3 audit_platform.py --check-syntax`.
> 6. Salvamento obrigatório do backup intermediário na pasta `intermediárias/` sob o nome `aplicativo_v1.78_onda1_estabilizacao_p22_p25.html`.
> 7. Gestão dupla de Changelog no arquivo `CHANGELOG.md` e no modal `#modalChangelog` / botão `.btn-changelog` do `index.html`, registrando a **Versão 1.78**.
> 8. Sincronização idêntica entre o arquivo principal `index.html` da raiz e `firebase_deploy/public/index.html`, bem como espelhamento de todos os módulos `js/` alterados para `firebase_deploy/public/js/`.
> 9. Checagem pré-push (`git fetch origin main`), rebase caso necessário, commit semântico (`feat: onda 1 - estabilizacao critica, embargo de relatorios (pilar 22) e sandbox (pilar 25) (v1.78)`), push para `origin main` e deploy automático no GitHub Pages.
> 10. Execução pós-deploy obrigatória da suíte de auditoria (`python3 audit_platform.py --silent-on-success`) com comunicação estrita a falhas.

---

## 1. Diagnóstico e Contexto

Com a conclusão dos Pilares 16, 17, 18 e 19 entre as versões `v1.72` e `v1.77`, a auditoria completa do código-fonte identificou três frentes imediatas e interligadas que compõem a **Onda 1** antes da liberação da plataforma para validação pelas lideranças pedagógicas (Julia Elena Cordoba Vieira e Carolina Machado):

### 1.1 Bloco A — Bugs Críticos e Dívidas Técnicas Detectadas na Auditoria da v1.77

1. **Bug Crítico no Parser e Layout CSV da Planilha Geral SSOT (Pilar 19):**
   - Em `js/services/export_backup.js` (linha 1300), a expressão:
     ```js
     const isIntegral = rawJornada.toLowerCase().includes('integral') || rawTurno.toLowerCase().includes('integral') || rawTurno.toLowerCase().includes('manh');
     ```
     classifica erroneamente qualquer turma de jornada parcial preenchida com `Turno = "Manhã"` como **Tempo Integral**.
   - Além disso, `GENERAL_NETWORK_CSV_HEADERS` (linhas 853–872) contempla apenas `Docente_1` e `Docente_2`, descartando as docentes 3 e 4 ao exportar ou importar turmas em Tempo Integral (que operam com 2 docentes no turno matutino e 2 no turno vespertino).
2. **Quebra de RBAC na Aba e Modal de Matrizes de Referência (`screenRefDocs` e `#modalRefDocs`):**
   - Em `js/core/rbac.js` (linhas 773–780), `applyUserRoleUI()` tenta ocultar os controles administrativos de upload/restauração de PDF buscando pelos IDs `#adminRefDocsTeacher`, `#adminRefDocsCoordinator`, `#adminRefDocsTeacherModal` e `#adminRefDocsCoordinatorModal`.
   - Contudo, em `index.html` (linhas 1464, 1514, 1796 e 1833), os containers `.ref-doc-admin-actions` não possuem esses IDs, fazendo com que Coordenadoras e Formadoras visualizem os botões de **Atualizar PDF**.
   - Em `js/features/indicators.js` (linhas 4819–4874 e 5034–5045), `triggerPDFUpload`, `triggerPDFUploadTab`, `handlePDFUpload` e `restoreDefaultPDF` não validam `isNucleoEI(getCurrentUser())`.
3. **Polimento Funcional e Visual do Pilar 16 (`js/features/observation.js` e `js/features/synthesis.js`):**
   - `setCriterionConsistentTeacher` (`observation.js` linha 1215) e `setCriterionPartialTeacher` (`observation.js` linha 1187) gravam o estado e salvam, mas não alternam imediatamente a classe `.selected` no `<label>` do chip clicado.
   - Um badge redundante com emoji (`✨ Prática Consistente · Evidência de Boa Prática`) é renderizado no bloco de evidências (`observation.js` linhas 997–1001), duplicando o badge já exibido logo acima (`observation.js` linhas 816–819).
   - A função `formatCriterionMobileDisplay` está declarada em duplicidade (`observation.js` linha 563 no escopo global e linha 735 dentro de `renderActiveObservation`).
   - Os atributos `onchange` das checkboxes de atribuição docente (`observation.js` linhas 880 e 961) e de feedback individual (`synthesis.js` linha 604) interpolam `${tName}` diretamente entre aspas simples sem escape, vulnerável a nomes com apóstrofo (ex.: *Maria D'Ávila*).
   - Jargão interno de arquitetura **`(Pilar 16)`** está exposto diretamente ao usuário final na tela de observação (`observation.js` linha 837) e no PDF de devolutiva individual (`synthesis.js` linha 1702).
4. **Resíduos Pré-Pilar 18 e Pequenos Ajustes Hallmark:**
   - Em `index.html`, `#histFilterClass` (linhas 1287–1295) ainda contém `<option>` estáticas com rótulos legados (`Berçário I`, `Maternal I`, `Infantil I`), e em `js/config/catalog.js` (linhas 274 e 298) os fallbacks de `getClassesForSchool()` ainda atribuem strings não normalizadas.
   - Em `index.html`: título `"Indices para Diagnóstico"` sem acento (linha 1116), numeração duplicada `"4."` em `#screenSynthesis` (linhas 1053 e 1083), e inconsistência de rótulo `"Bloco de Notas"` no menu mobile (`index.html` linha 6316) vs. `"Registros Formativos"` na navbar desktop (`index.html` linha 55).

### 1.2 Bloco B — Pilar 22 (Governança de Liberação / Embargo de Relatórios Diagnósticos)

- **Diretriz Estratégica (`documento_insights_supervisao_pedagogica_20261103`, Reunião 03/11 — Julia Elena Cordoba Vieira):** Nenhum relatório analítico por unidade escolar ou síntese municipal deve ser exibido antes da reunião presencial de devolutiva pedagógica pactuada em Patos/PB.
- **Arquitetura de Controle:**
  - Introduzir no estado SSOT (`js/core/state.js`) a chave canônica `statusLiberacaoRelatorios: 'liberado' | 'bloqueado'` e o mapa granular por ciclo letivo `reportReleaseByCycle` (`{ [year]: 'liberado' | 'bloqueado' | { ... } }`).
  - **Decisão de Compatibilidade:** O valor padrão inicial em `appState` e `seedSampleData()` permanece `'liberado'` para preservar 100% da suíte de testes automatizados existente; o Núcleo de EI pode ativar/desativar o embargo (`'bloqueado'`) a qualquer momento pelo modal de Ciclos Avaliativos (`#modalBimesterPeriods`).
  - Quando embargado para o ciclo/bimestre consultado, perfis não pertencentes ao Núcleo de EI (`!isNucleoEI(user)`) visualizam no Painel & Indicadores o aviso institucional de embargo temporário e têm bloqueadas as exportações de PDF de indicadores, fichas longitudinais e PDF da síntese final. O Núcleo de EI mantém acesso irrestrito para acompanhamento prévio.

### 1.3 Bloco C — Pilar 25 (Subsistema de Homologação e Sandbox com Perfis `@patos.pb`)

- **Diretriz de Homologação (`documento_insights_supervisao_pedagogica_20261103`, Reunião 03/11 — Julia Elena Cordoba Vieira e Bruno Pereira da Silva):** Disponibilizar via web 3 credenciais oficiais de demonstração/homologação (`coordenador.teste@patos.pb`, `formador.teste@patos.pb` e `nucleo.teste@patos.pb`) e um botão discreto **"Restaurar Dados de Teste"** para reset instantâneo após rodadas experimentais de preenchimento.
- **Compatibilidade:** Todas as contas legadas em `USERS_DB` (`mariana@teste.com`, `clarice@teste.com`, `helena@teste.com`, `rodrigo@teste.com`, `bruno.silva@lepes.org`) são mantidas integralmente para não impactar testes existentes nem sessões em andamento.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo | Escopo da Alteração |
| :--- | :--- |
| `js/services/export_backup.js` | Correção do bug `includes('manh')`, suporte a 4 docentes no CSV geral (Pilar 19), leitura/persistência do status de embargo em `#modalBimesterPeriods` (Pilar 22). |
| `js/core/state.js` | Inclusão de `statusLiberacaoRelatorios`, `reportReleaseByCycle`, autocura em `loadState()` e helpers canônicos `getReportReleaseStatus()` e `isReportEmbargoedForUser()`. |
| `js/core/rbac.js` | Inclusão de `fillSandboxLogin(email)` e feedback visual de conta Sandbox no `#modalProfile` / `#headerRoleBadge`. |
| `js/config/rubrics.js` | Registro das 3 contas oficiais de homologação `@patos.pb` (`coord_teste`, `formador_teste`, `nucleo_teste`) com `isSandbox: true` em `USERS_DB`. |
| `js/config/catalog.js` | Aplicação de `normalizeStageName()` nos fallbacks de `getClassesForSchool()`. |
| `js/config/seed.js` | Inclusão de `confirmRestoreSandboxData()` e reinicialização limpa de `statusLiberacaoRelatorios` / `reportReleaseByCycle` em `seedSampleData()`. |
| `js/features/observation.js` | Remoção de `formatCriterionMobileDisplay` duplicado e do badge redundante com `✨`, helper `escapeHtmlAttrJsArg()`, atualização imediata de `.selected` nos chips e remoção do texto `(Pilar 16)`. |
| `js/features/synthesis.js` | Escape seguro de `tName` no feedback, remoção de `(Pilar 16)` no PDF individual e bloqueio de `exportSynthesisToPdf()` sob embargo (Pilar 22). |
| `js/features/indicators.js` | Guarda `isNucleoEI` nas funções de upload/restauração de PDF de referência, bloqueio/aviso de embargo em `renderIndicatorsScreen()`, `exportCurrentIndicatorsView()` e `exportTeacherLongitudinalPDF()`. |
| `index.html` | IDs `#adminRefDocs*` nas 4 caixas admin de matrizes; correção de acentuação, numeração da Síntese, rótulo mobile `"Registros Formativos"` e `#histFilterClass` canônico; controle de embargo em `#modalBimesterPeriods`; contas `@patos.pb` clicáveis em `#modalLoginScreen`; botão discreto `#btnRestoreSandboxData` em `#modalProfile`; atualização de `#modalChangelog` e `.btn-changelog` para **Versão 1.78**. |
| `js/audit/audit_engine.js` | Atualização da asserção de versão e adição de testes determinísticos cobrindo Bloco A (CSV Pilar 19, RBAC Matrizes, Pilar 16 UI), Pilar 22 e Pilar 25. |
| `CHANGELOG.md` | Registro da **Versão 1.78**. |
| `intermediárias/` e `firebase_deploy/public/` | Snapshot `aplicativo_v1.78_onda1_estabilizacao_p22_p25.html` e sincronização integral dos arquivos espelhados. |

---

## 3. Especificação de Implementação Passo a Passo (Snippets Exatos)

### Passo 1 — Correção do Parser e Suporte a 4 Docentes na Planilha Geral SSOT (`js/services/export_backup.js`)

#### 1.1 Expansão do Cabeçalho Oficial (`GENERAL_NETWORK_CSV_HEADERS`, linhas 853–872)
Substituir `GENERAL_NETWORK_CSV_HEADERS` para incluir `Docente_3_Nome`, `Docente_3_Email`, `Docente_4_Nome` e `Docente_4_Email` (mantendo retrocompatibilidade total na importação de planilhas com 18 colunas):

```javascript
    // Cabeçalho Oficial Canônico da Planilha Geral Unificada (22 Colunas - Suporte Integral a 4 Docentes)
    const GENERAL_NETWORK_CSV_HEADERS = [
      "Polo_Regional",
      "Unidade_Escolar",
      "Endereco_Unidade",
      "Formadora_Responsavel",
      "Email_Formadora",
      "Coordenadora_Pedagogica",
      "Email_Coordenadora",
      "Nome_Turma",
      "Etapa_Faixa_Etaria",
      "Faixas_Multietapa",
      "Jornada_Escolar",
      "Turno",
      "Total_Alunos",
      "Alunos_AEE_Inclusao",
      "Docente_1_Nome",
      "Docente_1_Email",
      "Docente_2_Nome",
      "Docente_2_Email",
      "Docente_3_Nome",
      "Docente_3_Email",
      "Docente_4_Nome",
      "Docente_4_Email"
    ];
```

#### 1.2 Atualização de `downloadGeneralNetworkTemplateCSV()` (linhas 882–983)
Garantir que todas as linhas de `sampleRows` possuam 22 colunas (preenchendo `Patricia Souza` / `Camila Vasconcelos` na linha da turma `Maternal II - Turma Integral` e `""` nas demais linhas parciais):

```javascript
        // Na linha de Maternal II - Turma Integral:
        [
          "Polo Regional 1 (Norte)",
          "CEI Professora Maria de Lourdes",
          "Bairro Alto das Flores, Rua das Acácias, 120",
          "Clarice Barbosa",
          "clarice.barbosa@patos.pb.gov.br",
          "Mariana Ferreira",
          "mariana.ferreira@patos.pb.gov.br",
          "Maternal II - Turma Integral",
          "3 anos a 3 anos e 11 meses (Creche IV / Pré-escola Inicial)",
          "",
          "Tempo Integral",
          "Manhã + Tarde",
          "25",
          "2",
          "Mariana Santos",
          "mariana.santos@patos.pb.gov.br",
          "Roberta Dias",
          "roberta.dias@patos.pb.gov.br",
          "Patricia Souza",
          "patricia.souza@patos.pb.gov.br",
          "Camila Vasconcelos",
          "camila.vasconcelos@patos.pb.gov.br"
        ]
        // Demais linhas de exemplo parciais terminam com 4 strings vazias "", "", "", ""
```

#### 1.3 Atualização de `exportGeneralNetworkCSV()` (linhas 1024–1077)
Na linha sentinela (UE sem turma) e nas linhas de turmas existentes, exportar até 4 docentes respeitando a ordem `[...teachersMorning, ...teachersAfternoon]` quando a turma for integral:

```javascript
        if (uClasses.length === 0) {
          // Linha sentinela da UE sem turma ainda (22 colunas)
          rows.push([
            poloName,
            u.name,
            u.address || '',
            formadoraName,
            formadoraEmail,
            coordName,
            coordEmail,
            "", "", "", "Tempo Parcial", "Matutino", "0", "0",
            "", "", "", "", "", "", "", ""
          ]);
        } else {
          uClasses.forEach(c => {
            const isIntegral = (c.shift || '').toLowerCase().includes('integral');
            const jornada = isIntegral ? 'Tempo Integral' : 'Tempo Parcial';
            const turno = c.shift || (isIntegral ? 'Manhã + Tarde' : 'Matutino');
            const totAlunos = typeof c.totalStudents === 'number' ? c.totalStudents : 20;
            const aeeAlunos = typeof c.inclusiveStudents === 'number' ? c.inclusiveStudents : 0;

            let orderedTeachers = Array.isArray(c.teachers) ? [...c.teachers] : [];
            if (isIntegral) {
              const morning = Array.isArray(c.teachersMorning) ? c.teachersMorning : [];
              const afternoon = Array.isArray(c.teachersAfternoon) ? c.teachersAfternoon : [];
              const combined = [...morning, ...afternoon];
              if (combined.length > 0) {
                orderedTeachers = Array.from(new Set([...combined, ...orderedTeachers]));
              }
            }

            const getTeacherEmail = (tName) => {
              if (!tName) return '';
              const m = members.find(x => x.name === tName && x.school === u.name) || members.find(x => x.name === tName);
              return m ? (m.email || '') : '';
            };

            const doc1Name = orderedTeachers[0] || '';
            const doc2Name = orderedTeachers[1] || '';
            const doc3Name = orderedTeachers[2] || '';
            const doc4Name = orderedTeachers[3] || '';
            const multiStagesStr = Array.isArray(c.multiStages) ? c.multiStages.join(' | ') : '';

            rows.push([
              poloName,
              u.name,
              u.address || '',
              formadoraName,
              formadoraEmail,
              coordName,
              coordEmail,
              c.name,
              c.stage || 'Infantil I',
              multiStagesStr,
              jornada,
              turno,
              String(totAlunos),
              String(aeeAlunos),
              doc1Name,
              getTeacherEmail(doc1Name),
              doc2Name,
              getTeacherEmail(doc2Name),
              doc3Name,
              getTeacherEmail(doc3Name),
              doc4Name,
              getTeacherEmail(doc4Name)
            ]);
          });
        }
```

#### 1.4 Correção do Bug `includes('manh')` e Suporte a 4 Docentes em `parseAndApplyGeneralNetworkCSV()` (linhas 1179–1183 e 1298–1394)
Mapear `idxDoc3Nome`, `idxDoc3Email`, `idxDoc4Nome`, `idxDoc4Email` no cabeçalho e corrigir a detecção de Tempo Integral:

```javascript
      const idxDoc1Nome = findIdx(['docente1nome', 'docente1', 'professora1', 'professor1', 'docente']);
      const idxDoc1Email = findIdx(['docente1email']);
      const idxDoc2Nome = findIdx(['docente2nome', 'docente2', 'professora2', 'professor2']);
      const idxDoc2Email = findIdx(['docente2email']);
      const idxDoc3Nome = findIdx(['docente3nome', 'docente3', 'professora3', 'professor3']);
      const idxDoc3Email = findIdx(['docente3email']);
      const idxDoc4Nome = findIdx(['docente4nome', 'docente4', 'professora4', 'professor4']);
      const idxDoc4Email = findIdx(['docente4email']);
```

Substituir o bloco das linhas 1298–1394 de `js/services/export_backup.js`:

```javascript
          const rawJornada = (idxJornada !== -1 && parts[idxJornada]) ? parts[idxJornada].trim() : '';
          const rawTurno = (idxTurno !== -1 && parts[idxTurno]) ? parts[idxTurno].trim() : '';
          const lowerJornada = rawJornada.toLowerCase();
          const lowerTurno = rawTurno.toLowerCase();
          const isIntegral = lowerJornada.includes('integral') ||
            lowerTurno.includes('integral') ||
            (lowerTurno.includes('manh') && lowerTurno.includes('tarde'));

          let shift = 'Tempo Parcial (Matutino)';
          if (isIntegral) {
            shift = 'Tempo Integral (Manhã + Tarde)';
          } else if (lowerTurno.includes('vesp') || lowerTurno.includes('tarde')) {
            shift = 'Tempo Parcial (Vespertino)';
          }

          const totAlunos = parseInt(idxTotAlunos !== -1 ? parts[idxTotAlunos] : '20', 10) || 20;
          const aeeAlunos = parseInt(idxAeeAlunos !== -1 ? parts[idxAeeAlunos] : '0', 10) || 0;

          const docSlots = [
            {
              name: (idxDoc1Nome !== -1 && parts[idxDoc1Nome]) ? parts[idxDoc1Nome].trim() : '',
              email: (idxDoc1Email !== -1 && parts[idxDoc1Email]) ? parts[idxDoc1Email].trim() : ''
            },
            {
              name: (idxDoc2Nome !== -1 && parts[idxDoc2Nome]) ? parts[idxDoc2Nome].trim() : '',
              email: (idxDoc2Email !== -1 && parts[idxDoc2Email]) ? parts[idxDoc2Email].trim() : ''
            },
            {
              name: (idxDoc3Nome !== -1 && parts[idxDoc3Nome]) ? parts[idxDoc3Nome].trim() : '',
              email: (idxDoc3Email !== -1 && parts[idxDoc3Email]) ? parts[idxDoc3Email].trim() : ''
            },
            {
              name: (idxDoc4Nome !== -1 && parts[idxDoc4Nome]) ? parts[idxDoc4Nome].trim() : '',
              email: (idxDoc4Email !== -1 && parts[idxDoc4Email]) ? parts[idxDoc4Email].trim() : ''
            }
          ];

          const teachers = Array.from(new Set(docSlots.map(d => d.name).filter(Boolean)));

          docSlots.forEach((slot, slotIdx) => {
            if (!slot.name) return;
            let tMember = appState.teamMembers.find(
              m => m.name.toLowerCase() === slot.name.toLowerCase() && m.roleKey === 'professora' && m.school === ueName
            );
            if (!tMember) {
              tMember = {
                id: 'usr-prof-' + Date.now() + '-' + i + '-' + (slotIdx + 1),
                name: slot.name,
                roleKey: 'professora',
                roleTitle: 'Professora',
                school: ueName,
                supervisor: coordName || 'Mariana Ferreira',
                classAssigned: className,
                email: slot.email || `${slot.name.toLowerCase().replace(/\s+/g, '.')}@patos.pb.gov.br`
              };
              appState.teamMembers.push(tMember);
              teachersCount++;
            } else {
              tMember.classAssigned = className;
              if (slot.email) tMember.email = slot.email;
            }
          });

          const doc1Name = docSlots[0].name;
          const doc2Name = docSlots[1].name;
          const doc3Name = docSlots[2].name;
          const doc4Name = docSlots[3].name;
          let resolvedMorning = [];
          let resolvedAfternoon = [];
          if (isIntegral) {
            if (doc3Name || doc4Name) {
              resolvedMorning = [doc1Name, doc2Name].filter(Boolean);
              resolvedAfternoon = [doc3Name, doc4Name].filter(Boolean);
            } else {
              resolvedMorning = doc1Name ? [doc1Name] : [];
              resolvedAfternoon = doc2Name ? [doc2Name] : (doc1Name ? [doc1Name] : []);
            }
          } else {
            resolvedMorning = teachers;
            resolvedAfternoon = [];
          }

          let clsObj = appState.classes.find(c => c.school.toLowerCase() === ueName.toLowerCase() && c.name.toLowerCase() === className.toLowerCase());
          if (!clsObj) {
            clsObj = {
              id: 'cls-auto-' + Date.now() + '-' + i,
              name: className,
              school: ueName,
              stage: normalizedStage,
              multiStages: multiStages,
              shift: shift,
              totalStudents: totAlunos,
              inclusiveStudents: aeeAlunos,
              teachers: teachers,
              teachersMorning: resolvedMorning,
              teachersAfternoon: resolvedAfternoon
            };
            appState.classes.push(clsObj);
            classesCount++;
          } else {
            clsObj.stage = normalizedStage;
            if (multiStages.length > 0) clsObj.multiStages = multiStages;
            clsObj.shift = shift;
            clsObj.totalStudents = totAlunos;
            clsObj.inclusiveStudents = aeeAlunos;
            clsObj.teachers = teachers;
            if (isIntegral) {
              clsObj.teachersMorning = resolvedMorning;
              clsObj.teachersAfternoon = resolvedAfternoon;
            }
          }
```

---

### Passo 2 — Blindagem RBAC das Matrizes de Referência (`index.html` + `js/features/indicators.js`)

#### 2.1 Adicionar IDs Canônicos no HTML (`index.html`)
- Linha 1464 (`#screenRefDocs`, Card Professores):
  ```html
  <div id="adminRefDocsTeacher" class="ref-doc-admin-actions">
  ```
- Linha 1514 (`#screenRefDocs`, Card Coordenadores):
  ```html
  <div id="adminRefDocsCoordinator" class="ref-doc-admin-actions">
  ```
- Linha 1796 (`#modalRefDocs`, Card Professores):
  ```html
  <div id="adminRefDocsTeacherModal" class="ref-doc-admin-actions">
  ```
- Linha 1833 (`#modalRefDocs`, Card Coordenadores):
  ```html
  <div id="adminRefDocsCoordinatorModal" class="ref-doc-admin-actions">
  ```

*(Observação: `js/core/rbac.js` linhas 773–780 já controla exatamente esses 4 IDs via `isNucleoEI(user)`.)*

#### 2.2 Defesa em Profundidade nas Funções de Upload e Restauração (`js/features/indicators.js`)
Adicionar guarda estrita no início de `triggerPDFUpload` (linha 4819), `handlePDFUpload` (linha 4832), `restoreDefaultPDF` (linha 4862) e `triggerPDFUploadTab` (linha 5034):

```javascript
      if (!isNucleoEI(getCurrentUser())) {
        showToast('Acesso restrito: apenas a Coordenação do Núcleo de EI pode alterar as matrizes oficiais.');
        if (typeof inputEl === 'object' && inputEl && 'value' in inputEl) inputEl.value = '';
        return;
      }
```

---

### Passo 3 — Polimento Pilar 16, Resíduos Pilar 18 e Correções Hallmark (`observation.js`, `synthesis.js`, `catalog.js`, `index.html`)

#### 3.1 `js/features/observation.js`
1. **Remover a função duplicada** `formatCriterionMobileDisplay` (linhas 562–573) e mover a implementação completa (linhas 734–765) para o escopo de módulo logo acima de `renderActiveObservation`.
2. **Adicionar helper de escape seguro** antes de `renderActiveObservation`:
   ```javascript
   function escapeHtmlAttrJsArg(str) {
     return String(str || '')
       .replace(/\\/g, '\\\\')
       .replace(/'/g, "\\'")
       .replace(/"/g, '&quot;');
   }
   ```
3. **Remover texto interno `(Pilar 16)`** na linha 837:
   - De: `<span>Apontamento nominal da regência compartilhada (Pilar 16)</span>`
   - Para: `<span>Apontamento nominal da regência compartilhada</span>`
4. **Atualizar imediatamente o chip `.selected` e aplicar escape no `onchange`:**
   - Linha 880 (`consistentAttributions`):
     ```html
     onchange="setCriterionConsistentTeacher('${crit.id}', '${escapeHtmlAttrJsArg(tName)}', this.checked, this)"
     ```
   - Linha 961 (`partialAttributions`):
     ```html
     onchange="setCriterionPartialTeacher('${crit.id}', '${escapeHtmlAttrJsArg(tName)}', this.checked, this)"
     ```
   - Nas funções `setCriterionPartialTeacher(critId, teacherName, isChecked, inputEl = null)` (linha 1187) e `setCriterionConsistentTeacher(critId, teacherName, isChecked, inputEl = null)` (linha 1215):
     ```javascript
     if (inputEl && typeof inputEl.closest === 'function') {
       const lbl = inputEl.closest('label');
       if (lbl) lbl.classList.toggle('selected', Boolean(isChecked));
     }
     ```
5. **Remover o badge redundante com emoji `✨`** nas linhas 997–1001:
   - Excluir o bloco `${(resp === 'consistent' && obsInstance.evaluatedType === 'turma') ? ... ✨ Prática Consistente · Evidência de Boa Prática ... : ''}` dentro de `.crit-evidence-container`.

#### 3.2 `js/features/synthesis.js`
1. Na linha 604 (`setTeacherSynthesisFeedback`), utilizar `escapeHtmlAttrJsArg` (ou fallback inline seguro):
   ```javascript
   const safeTeacherArg = typeof escapeHtmlAttrJsArg === 'function' ? escapeHtmlAttrJsArg(tName) : String(tName).replace(/'/g, "\\'");
   ```
   e usar `onchange="setTeacherSynthesisFeedback('${safeTeacherArg}', this.value)"`.
2. Na linha 1702 (`printIndividualTeacherDevolutiva`), remover o jargão interno `(Pilar 16)`:
   - De: `Apontamentos Nominais da Regência Compartilhada em Práticas Consistentes (Pilar 16):`
   - Para: `Apontamentos Nominais da Regência Compartilhada em Práticas Consistentes:`

#### 3.3 `js/config/catalog.js`
Nos fallbacks automáticos de `getClassesForSchool` (linhas 274 e 298), normalizar as etapas usando `normalizeStageName()`:
- Linha 274: `stage: normalizeStageName(grpName),`
- Linhas 288–292 / 298:
  ```javascript
  const defaultStages = [
    { name: 'Pré-escola 1 - Turma A', stage: normalizeStageName('Pré-escola 1') },
    { name: 'Pré-escola 2 - Turma A', stage: normalizeStageName('Pré-escola 2') },
    { name: 'Creche III - Turma A', stage: normalizeStageName('Creche III') },
    { name: 'Creche II - Turma Única', stage: normalizeStageName('Creche II') }
  ];
  ```

#### 3.4 `index.html` (Ajustes Editoriais e Padronização)
1. **Linha 1116 (`#screenIndicators`):** Corrigir `Indices para Diagnóstico` ➔ `Índices para Diagnóstico`.
2. **Linhas 1053, 1083 e 1092 (`#screenSynthesis`):** Eliminar numeração duplicada `"4."`:
   - Linha 1053: `4. Ocorrências e Registros de Campo Vinculados` (mantido)
   - Linha 1083: `5. Avaliação Nominal e Devolutiva por Professor(a) Regente`
   - Linha 1092: `6. Parecer Pedagógico e Devolutiva Formativa`
3. **Linha 6316 (`#mobileMenuOverlay`):** Unificar rótulo `"Bloco de Notas"` ➔ `"Registros Formativos"` (igual à navbar desktop).
4. **Linhas 1287–1295 (`#histFilterClass`):** Substituir as `<option>` estáticas legadas pelos rótulos oficiais de `CANONICAL_STAGES`:
   ```html
   <select id="histFilterClass" class="form-select" onchange="renderHistoryScreen()">
     <option value="ALL">Todas as Turmas</option>
     <option value="Berçário / Creche I">0 a 1 ano e 11 meses (Berçário / Creche I)</option>
     <option value="Creche II">1 ano a 1 ano e 11 meses (Creche II)</option>
     <option value="Creche III">2 anos a 2 anos e 11 meses (Creche III)</option>
     <option value="Creche IV / Pré-escola Inicial">3 anos a 3 anos e 11 meses (Creche IV / Pré-escola Inicial)</option>
     <option value="Pré-escola 1">4 anos a 4 anos e 11 meses (Pré-escola 1)</option>
     <option value="Pré-escola 2">5 anos a 5 anos e 11 meses (Pré-escola 2)</option>
     <option value="Turma Multietapa (Multiada)">Turma Multietapa (Multiada)</option>
   </select>
   ```

---

### Passo 4 — Pilar 22: Governança de Liberação / Embargo de Relatórios Diagnósticos

#### 4.1 Estado e Helpers Canônicos (`js/core/state.js`)
1. No objeto inicial `appState` (após `selectedAcademicYear`), adicionar:
   ```javascript
   statusLiberacaoRelatorios: 'liberado', // 'bloqueado' | 'liberado' (Pilar 22)
   reportReleaseByCycle: {}, // Mapa por ano letivo / bimestre
   ```
2. Em `loadState()` (logo após sanitização de `selectedAcademicYear`), garantir autocura:
   ```javascript
   if (appState.statusLiberacaoRelatorios !== 'bloqueado' && appState.statusLiberacaoRelatorios !== 'liberado') {
     appState.statusLiberacaoRelatorios = 'liberado';
   }
   if (!appState.reportReleaseByCycle || typeof appState.reportReleaseByCycle !== 'object') {
     appState.reportReleaseByCycle = {};
   }
   ```
3. Adicionar helpers canônicos ao final de `js/core/state.js`:
   ```javascript
   // --- PILAR 22: GOVERNANÇA DE LIBERAÇÃO DE RELATÓRIOS DIAGNÓSTICOS ---
   function getReportReleaseStatus(year = null, bimester = null) {
     const targetYear = year || (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
     const byCycle = (appState && appState.reportReleaseByCycle) ? appState.reportReleaseByCycle : {};
     const cycleEntry = byCycle[targetYear];

     if (cycleEntry && typeof cycleEntry === 'object' && bimester && bimester !== 'ALL' && cycleEntry[bimester]) {
       return cycleEntry[bimester] === 'bloqueado' ? 'bloqueado' : 'liberado';
     }

     if (targetYear === getLatestAcademicYear() && appState && appState.statusLiberacaoRelatorios === 'bloqueado') {
       return 'bloqueado';
     }

     if (typeof cycleEntry === 'string') {
       return cycleEntry === 'bloqueado' ? 'bloqueado' : 'liberado';
     }
     if (cycleEntry && typeof cycleEntry === 'object' && cycleEntry.status) {
       return cycleEntry.status === 'bloqueado' ? 'bloqueado' : 'liberado';
     }

     if (!cycleEntry) {
       return (appState && appState.statusLiberacaoRelatorios === 'bloqueado') ? 'bloqueado' : 'liberado';
     }
     return 'liberado';
   }

   function isReportEmbargoedForUser(user = null, year = null, bimester = null) {
     const activeUser = user || (typeof getCurrentUser === 'function' ? getCurrentUser() : {});
     if (typeof isNucleoEI === 'function' && isNucleoEI(activeUser)) {
       return false; // Coordenação do Núcleo de EI sempre tem acesso para gestão prévia
     }
     return getReportReleaseStatus(year, bimester) === 'bloqueado';
   }
   ```

#### 4.2 Interface de Controle pelo Núcleo de EI (`index.html`, `#modalBimesterPeriods`)
Logo acima dos botões de rodapé do `#modalBimesterPeriods` (antes da linha 6122), inserir bloco Hallmark de controle da liberação:

```html
      <!-- Pilar 22: Governança de Liberação / Embargo de Relatórios Diagnósticos -->
      <div class="card" style="padding:12px 14px; margin-bottom:16px; background:#F8FAFC; border:1px solid #CBD5E1; border-left:4px solid var(--primary);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div style="flex:1; min-width:220px;">
            <div style="font-size:13px; font-weight:700; color:var(--primary-dark);">
              Liberação de Relatórios Analíticos e Exportações (PDF)
            </div>
            <div style="font-size:11px; color:var(--text-secondary); margin-top:2px; line-height:1.4;">
              Controle institucional para reter painéis diagnósticos até a sessão presencial de devolutiva pedagógica em Patos.
            </div>
          </div>
          <select id="modalReportReleaseStatus" class="form-select" style="width:auto; min-width:210px; font-weight:700; font-size:12px;">
            <option value="liberado">Liberado para a Rede</option>
            <option value="bloqueado">Bloqueado (Aguardando Devolutiva)</option>
          </select>
        </div>
      </div>
```

#### 4.3 Persistência no Modal de Ciclos (`js/services/export_backup.js`)
- Em `loadBimesterPeriodsForModalYear(year)` (linha 499): preencher `#modalReportReleaseStatus`:
  ```javascript
      const releaseSelect = document.getElementById('modalReportReleaseStatus');
      if (releaseSelect && typeof getReportReleaseStatus === 'function') {
        releaseSelect.value = getReportReleaseStatus(year, 'ALL');
      }
  ```
- Em `saveBimesterPeriodsSettings()` (linha 573): persistir o valor selecionado:
  ```javascript
      const releaseSelect = document.getElementById('modalReportReleaseStatus');
      const releaseStatus = (releaseSelect && releaseSelect.value === 'bloqueado') ? 'bloqueado' : 'liberado';
      if (!appState.reportReleaseByCycle) appState.reportReleaseByCycle = {};
      appState.reportReleaseByCycle[activeModalBimesterConfigYear] = releaseStatus;
      if (activeModalBimesterConfigYear === getLatestAcademicYear()) {
        appState.statusLiberacaoRelatorios = releaseStatus;
      }
  ```
- Em `restoreDefaultBimesterPeriodsPrompt()` (linha 590): resetar `appState.reportReleaseByCycle[activeModalBimesterConfigYear] = 'liberado'` (e `appState.statusLiberacaoRelatorios = 'liberado'` se ano vigente).

#### 4.4 Aplicação do Embargo em `js/features/indicators.js` e `js/features/synthesis.js`
1. Em `js/features/indicators.js`, no início de `renderIndicatorsScreen()` (logo após resolver `user` e `activeBimesterFilter`, e sempre restaurando `#btnExportIndicatorsView` e `#indicatorsSubTabsNav` no fluxo liberado):
   ```javascript
      const activeYear = (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      const bimesterEl = document.getElementById('indicatorsBimesterFilter');
      const selectedBim = (bimesterEl && bimesterEl.value) ? bimesterEl.value : 'ALL';
      const btnExportView = document.getElementById('btnExportIndicatorsView');
      const subTabsNav = document.getElementById('indicatorsSubTabsNav');

      if (typeof isReportEmbargoedForUser === 'function' && isReportEmbargoedForUser(user, activeYear, selectedBim)) {
        if (btnExportView) btnExportView.style.display = 'none';
        if (subTabsNav) subTabsNav.style.display = 'none';
        container.innerHTML = `
          <div class="card" id="indicatorsEmbargoNoticeCard" style="border-left:4px solid var(--sem-amber-ink); background:var(--bg-surface); padding:24px; margin-top:8px;">
            <div style="display:flex; align-items:flex-start; gap:14px;">
              <div style="width:42px; height:42px; border-radius:10px; background:var(--sem-amber-bg); color:var(--sem-amber-ink); display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              </div>
              <div>
                <h3 style="font-size:16px; font-weight:700; color:var(--ink-primary); margin:0 0 6px 0;">
                  Relatórios Analíticos Temporariamente Reservados
                </h3>
                <p style="font-size:13px; color:var(--ink-body); line-height:1.55; margin:0;">
                  Os relatórios analíticos deste ciclo avaliativo serão disponibilizados após a sessão presencial de devolutiva pedagógica pactuada pelo Núcleo de EI.
                </p>
                <div style="margin-top:10px; font-size:12px; color:var(--ink-muted);">
                  Ciclo em referência: <strong>Ano Letivo ${activeYear}${selectedBim !== 'ALL' ? ' · ' + selectedBim : ''}</strong>
                </div>
              </div>
            </div>
          </div>
        `;
        return;
      }

      if (btnExportView) btnExportView.style.display = 'inline-flex';
      if (subTabsNav) subTabsNav.style.display = 'flex';
   ```
2. Em `exportCurrentIndicatorsView()` (linha 4409) e `exportTeacherLongitudinalPDF()` (linha 4420) de `js/features/indicators.js`:
   ```javascript
      const activeYearEmb = (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      const bimesterEmb = document.getElementById('indicatorsBimesterFilter')?.value || 'ALL';
      if (typeof isReportEmbargoedForUser === 'function' && isReportEmbargoedForUser(getCurrentUser(), activeYearEmb, bimesterEmb)) {
        showToast('Os relatórios analíticos deste ciclo serão disponibilizados após a sessão presencial de devolutiva pedagógica pactuada pelo Núcleo de EI.');
        return;
      }
   ```
3. Em `exportSynthesisToPdf()` (`js/features/synthesis.js` linha 1463):
   ```javascript
      if (typeof isReportEmbargoedForUser === 'function' && isReportEmbargoedForUser(getCurrentUser(), obs.academicYear, obs.bimester)) {
        showToast('Exportação em PDF reservada até a devolutiva presencial pactuada pelo Núcleo de EI.');
        return;
      }
   ```

---

### Passo 5 — Pilar 25: Subsistema de Homologação e Sandbox com Contas `@patos.pb`

#### 5.1 Contas Oficiais de Homologação em `USERS_DB` (`js/config/rubrics.js`, após linha 344)
Adicionar sem alterar nenhuma das contas existentes (`bruno`, `mariana`, `clarice`, `helena`, `rodrigo`):

```javascript
      coord_teste: {
        id: 'coord_teste',
        email: 'coordenador.teste@patos.pb',
        password: '123456',
        name: 'Coordenação Teste (Homologação)',
        roleKey: 'coordenador',
        roleTitle: 'Coordenação Pedagógica (Homologação)',
        avatarText: 'CH',
        school: 'CEI Professora Maria de Lourdes',
        supervisor: 'Clarice Barbosa',
        isSandbox: true
      },
      formador_teste: {
        id: 'formador_teste',
        email: 'formador.teste@patos.pb',
        password: '123456',
        name: 'Formadora Teste (Homologação)',
        roleKey: 'formador',
        roleTitle: 'Formadora Pedagógica (Homologação)',
        avatarText: 'FH',
        school: 'Polo Regional 1 (Norte)',
        supervisor: 'Helena Martins',
        isSandbox: true
      },
      nucleo_teste: {
        id: 'nucleo_teste',
        email: 'nucleo.teste@patos.pb',
        password: '123456',
        name: 'Núcleo EI Teste (Homologação)',
        roleKey: 'nucleo_ei',
        roleTitle: 'Coordenação do Núcleo de EI (Homologação)',
        avatarText: 'NH',
        school: 'Secretaria Municipal de Educação',
        supervisor: 'Secretário de Educação',
        isSandbox: true
      }
```

#### 5.2 Helper de Preenchimento Rápido e Indicador Sandbox (`js/core/rbac.js`)
Adicionar função auxiliar `fillSandboxLogin(email)` e atualizar `applyUserRoleUI()` para indicar discretamente no `#headerRoleText` quando o usuário estiver em conta sandbox:

```javascript
    function fillSandboxLogin(email) {
      const emailEl = document.getElementById('loginEmail');
      const passEl = document.getElementById('loginPassword');
      if (emailEl) emailEl.value = email;
      if (passEl) passEl.value = '123456';
    }
```
E em `applyUserRoleUI()` (linha 500):
```javascript
      document.getElementById('headerRoleText').innerText = user.isSandbox ? `${user.roleTitle} · Sandbox` : user.roleTitle;
```

#### 5.3 Reset Instantâneo de Dados de Homologação (`js/config/seed.js`)
Em `seedSampleData()`, reiniciar também os campos do Pilar 22:
```javascript
      appState.statusLiberacaoRelatorios = 'liberado';
      appState.reportReleaseByCycle = {};
```
E adicionar função `confirmRestoreSandboxData()` ao final de `js/config/seed.js`:
```javascript
    function confirmRestoreSandboxData() {
      if (!confirm('Deseja restaurar os dados iniciais de demonstração e homologação? Todas as alterações locais da rodada de testes serão reiniciadas para o padrão de fábrica.')) {
        return false;
      }
      const activeUserKey = appState.currentUserKey;
      seedSampleData();
      if (activeUserKey) {
        appState.currentUserKey = activeUserKey;
        saveState();
      }
      if (typeof applyUserRoleUI === 'function') applyUserRoleUI();
      if (typeof closeProfileModal === 'function') closeProfileModal();
      if (typeof navigateToTab === 'function') navigateToTab('home');
      showToast('Dados de teste e homologação restaurados ao estado inicial!');
      return true;
    }
```

#### 5.4 Atualização Visual em `#modalLoginScreen` e `#modalProfile` (`index.html`)
1. Em `#modalLoginScreen` (substituindo o bloco das linhas 6216–6222):
   ```html
      <div style="margin-top:24px; font-size:12px; color:var(--text-secondary); border-top:1px solid var(--border); padding-top:16px; text-align:left; background:#F8FAFC; padding:12px; border-radius:8px;">
        <strong style="color:var(--text-primary);">Contas de Homologação (Ambiente Sandbox):</strong>
        <div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">
          <button type="button" class="btn btn-secondary" style="justify-content:flex-start; font-size:12px; min-height:36px; padding:6px 10px;" onclick="fillSandboxLogin('coordenador.teste@patos.pb')">
            coordenador.teste@patos.pb (Coordenação UE)
          </button>
          <button type="button" class="btn btn-secondary" style="justify-content:flex-start; font-size:12px; min-height:36px; padding:6px 10px;" onclick="fillSandboxLogin('formador.teste@patos.pb')">
            formador.teste@patos.pb (Formadora Polo)
          </button>
          <button type="button" class="btn btn-secondary" style="justify-content:flex-start; font-size:12px; min-height:36px; padding:6px 10px;" onclick="fillSandboxLogin('nucleo.teste@patos.pb')">
            nucleo.teste@patos.pb (Núcleo de EI)
          </button>
        </div>
        <em style="display:inline-block; margin-top:8px; color:var(--primary-dark);">Senha padrão: 123456 (Toque em um perfil acima para preencher)</em>
      </div>
   ```
2. Em `#modalProfile` (logo após `#btnProfileChangeAcademicYear` / botão de Diagnóstico da Plataforma, linha 5110), inserir o botão discreto sem emojis:
   ```html
      <button type="button" class="btn btn-secondary btn-full" id="btnRestoreSandboxData" onclick="confirmRestoreSandboxData()" style="margin-bottom:10px; font-size:12px; color:var(--ink-body);">
        <svg class="btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        <span>Restaurar Dados de Teste</span>
      </button>
   ```

---

## 4. Critérios de Aceite e Roteiro de Teste

1. **Planilha Geral SSOT (Pilar 19):**
   - Baixar o modelo CSV e exportar a rede atual: verificar presença das 22 colunas incluindo `Docente_3_Nome/Email` e `Docente_4_Nome/Email`.
   - Importar uma linha com `Jornada_Escolar = "Tempo Parcial"` e `Turno = "Manhã"`: confirmar criação como `Tempo Parcial (Matutino)` (e nunca como Tempo Integral).
   - Importar uma turma `Tempo Integral` com 4 docentes: confirmar alocação de 2 em `teachersMorning` e 2 em `teachersAfternoon`.
2. **RBAC em Matrizes de Referência:**
   - Logar como `coordenador` e `formador`: na aba e modal de Matrizes de Referência, os botões `Atualizar PDF` e `Restaurar Original` devem estar ocultos e bloqueados.
   - Logar como `nucleo_ei`: controles administrativos devem estar visíveis e operacionais.
3. **Polimento Pilar 16 & Hallmark:**
   - Durante a observação de uma turma, marcar um item como `Consistente`: verificar apenas um badge de prática consistente (sem `✨`), botão de apontamento nominal sem `(Pilar 16)` e toggle imediato da classe `.selected` ao marcar docentes (mesmo com apóstrofo no nome).
   - No PDF individual de devolutiva, confirmar ausência do texto `(Pilar 16)`.
   - Confirmar título `Índices para Diagnóstico`, numeração sequencial `1..6` na Síntese, rótulo `Registros Formativos` no menu mobile e opções canônicas no `#histFilterClass`.
4. **Embargo de Relatórios (Pilar 22):**
   - No perfil `nucleo_ei`, abrir **Ciclos Avaliativos & Calendário** (`#modalBimesterPeriods`), alterar liberação para `Bloqueado (Aguardando Devolutiva)` e salvar.
   - Alternar para `coordenador` ou `formador`: ao acessar **Painel & Indicadores**, deve aparecer `#indicatorsEmbargoNoticeCard` com a mensagem institucional oficial e sem dados/botão PDF; tentativas de `exportCurrentIndicatorsView()` ou `exportSynthesisToPdf()` devem ser bloqueadas com toast.
   - Retornar para `nucleo_ei`: painel e exportações devem permanecer liberados; ao reverter para `Liberado para a Rede`, Coordenadoras e Formadoras voltam a visualizar normalmente.
5. **Sandbox de Homologação (Pilar 25):**
   - Na tela de login, clicar nos 3 botões `@patos.pb` (`coordenador.teste@patos.pb`, `formador.teste@patos.pb`, `nucleo.teste@patos.pb`) e validar autenticação com senha `123456` e escopo correspondente.
   - No modal de Perfil (`#modalProfile`), acionar **Restaurar Dados de Teste** e confirmar restauração limpa do estado inicial sem deslogar o usuário atual.

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

### 5.1 `audit_platform.py`
- **Nenhuma alteração estrutural necessária.** O script já executa `--check-syntax` via JavaScriptCore/Node sobre todos os scripts referenciados em `index.html`.

### 5.2 `js/audit/audit_engine.js`
1. **Atualização no Módulo `navegacao_layout` (linha 4030):**
   - Atualizar a verificação do texto de `.btn-changelog` para aceitar `'Versão 1.78'` (além das versões anteriores) e validar presença do card `Versão 1.78` em `#modalChangelog`.
2. **Adição no Módulo `backup_exportacao` (após linha 3471):**
   - **Regressão CSV Pilar 19:** Executar `parseAndApplyGeneralNetworkCSV()` em memória (sobre backup temporário de `appState`) com:
     1. Uma linha `Tempo Parcial` + `Turno = "Manhã"`: validar que `shift === 'Tempo Parcial (Matutino)'` (não Integral).
     2. Uma linha `Tempo Integral` com 4 docentes (`Docente_1..4`): validar que `teachersMorning.length === 2` e `teachersAfternoon.length === 2`.
     3. Validar presença das 22 colunas em `GENERAL_NETWORK_CSV_HEADERS`.
3. **Adição no Módulo `auth_rbac` (após linha 455):**
   - **RBAC Matrizes de Referência:** Confirmar que, como `mariana` (`coordenador`) e `clarice` (`formador`), `#adminRefDocsTeacher`, `#adminRefDocsCoordinator`, `#adminRefDocsTeacherModal` e `#adminRefDocsCoordinatorModal` possuem `style.display === 'none'`, e que como `helena` (`nucleo_ei`) possuem `style.display === 'flex'`.
   - **Sandbox Pilar 25:** Verificar existência em `USERS_DB` das 3 contas `coordenador.teste@patos.pb`, `formador.teste@patos.pb` e `nucleo.teste@patos.pb` com seus respectivos `roleKey`, além da função `confirmRestoreSandboxData` e do botão `#btnRestoreSandboxData` no DOM.
4. **Adição no Módulo `rubricas_observacao` (após linha 1713):**
   - **Polimento Pilar 16:** Confirmar que a caixa `#consistent-attribution-box-1.1.1` renderizada não contém o texto literal `(Pilar 16)`, que não existe duplicidade do emoji `✨` no card, e que `setCriterionConsistentTeacher` atualiza a classe `.selected` do chip imediatamente quando o elemento é passado.
5. **Adição no Módulo `indicadores_decisao` (após linha 3355, dentro do bloco protegido `try/finally`):**
   - **Governança de Embargo Pilar 22:** Setar `appState.statusLiberacaoRelatorios = 'bloqueado'`, alternar para `mariana` (`coordenador`), chamar `renderIndicatorsScreen()` e verificar que `#indicatorsEmbargoNoticeCard` é exibido em `#indicatorsBodyContainer`; alternar para `helena` (`nucleo_ei`), chamar `renderIndicatorsScreen()` e verificar que `#indicatorsEmbargoNoticeCard` **não** é exibido (Núcleo mantém acesso); no `finally`, restaurar `appState.statusLiberacaoRelatorios = 'liberado'` e `appState.reportReleaseByCycle = {}`.
6. **Exclusões:**
   - Nenhuma exclusão de asserções pré-existentes.
