# PLANO DE IMPLEMENTAÇÃO: REESTRUTURAÇÃO DA INTERFACE MOBILE-FIRST, HUB COMPARATIVO E ISOLAMENTO DE MÓDULOS SECUNDÁRIOS (v1.82 / v8.2.48)

> **DIRETRIZ OBRIGATÓRIA DE EXECUÇÃO (ETAPA 2):**
> O assistente executor (Etapa 2) deve **obrigatoriamente ler e seguir `AGENTS.md`, `WORKFLOW_MACOS.md` e `.agents/skills/execucao-operario/SKILL.md`** antes de aplicar modificações. Cumprir estritamente:
> 1. **Hallmark UI Standard & Mobile-First:** Preservação integral dos tokens em `css/01_variables.css`, zero `transition: all`, zero caixa alta forçada em rótulos/labels, alvos de toque `>= 44px` (`>= 46px` nas opções de resposta da observação), zero emojis como ícones (somente pictogramas SVG inline), `overflow-x: clip` e contenção em camada única.
> 2. **Isolamento estrito de módulos secundários (Avaliação de Coordenadoras + Insumos/Gestor/SEMED):** 100% invisíveis em dispositivos móveis; no computador (`desktop`), ocultos por padrão e liberáveis exclusivamente por um interruptor explícito dentro do modal de seleção de usuário (`#modalRole`).
> 3. **Compatibilidade integral de `appState`:** Manter intactas as chaves SSOT (`escolaId`, `poloId`, `observations`, `notes`, `schedules`, `units`, `classes`, `teamMembers`, `bimesterPeriods`, `reportReleaseByCycle`), sem regressão em exportações, backups JSON/CSV ou migração de `localStorage` (`SERTAO_CRIANCA_APP_STATE_V6`).
> 4. **Validação sintática, auditoria e entrega:** Validar sintaxe via `node --check` em todos os arquivos JS + `python audit_platform.py --check-syntax`, atualizar `js/audit/audit_engine.js`, gerar snapshot em `intermediárias/aplicativo_v1.82_reestruturacao_mobile_first.html`, atualizar Changelog duplo (**Versão 1.82 / v8.2.48**), espelhar integralmente para `firebase_deploy/public/` e realizar commit semântico `feat: reestruturacao mobile-first, hub comparativo e isolamento de modulos secundarios (v1.82)`.

---

## 1. Diagnóstico, Princípios Norteadores e Decisões Aprovadas

### 1.1 Diagnóstico da Interface Atual
A interface atual acumulou múltiplas camadas de navegação originalmente desenhadas para computador e adaptadas de forma reativa para telas pequenas:
- **Fragmentação excessiva de rotas e abas:** Até 9 abas na barra superior desktop e 11 `<section class="app-screen">` concorrendo por espaço, com menu mobile "Mais" (`#mobileMenuOverlay`) sobrecarregado de opções secundárias.
- **Sobrecarga na observação ativa (`#screenActiveObs`):** Uso de barra inferior só de ícones sem rótulo textual (`#dimBottomBar`), botão flutuante arrastável (`#fabActiveObs`) sobreposto ao conteúdo, acordeões aninhados e múltiplos blocos expandidos em todo critério (aumentando a rolagem no celular).
- **Excesso de controles abertos no Painel de Indicadores (`#screenIndicators`):** 5 filtros simultâneos no topo, seletor duplo de modo + 3 sub-abas, além de botão flutuante de lupinha (`#btnMobileIndicatorsFilters`) e tabelas largas adaptadas sobrepostas.
- **Competição entre instrumentos:** Avaliação de Professoras/Turmas, Avaliação de Coordenadoras e Insumos/Infraestrutura SEMED disputam atenção visual mesmo quando o fluxo ativo em campo exige foco exclusivo no instrumento da Coordenação Pedagógica para com as Turmas/Professoras.

### 1.2 Decisões Aprovadas (Abordagem A — Reestruturação Guiada por Fluxos)
1. **Instrumento único ativo:** Avaliação da Coordenadora Pedagógica para com as Turmas/Professoras (`DEFAULT_SECTIONS_TEACHER`).
2. **Módulos secundários (Avaliação de Coordenadoras e Gestor Escolar/Insumos SEMED):** 100% ocultos no celular; no computador, ocultos por padrão e liberados somente mediante ativação manual do interruptor explícito no seletor de usuário (`#modalRole`).
3. **Módulos auxiliares enxugados e integrados ao fluxo principal:**
   - **Próximas visitas (Agenda):** strip compacto integrado diretamente na tela inicial com atalho `+ Agendar` e ação direta `Iniciar →`.
   - **Ocorrências de campo:** integradas contextualmente dentro da observação (topo e barra de ações do critério) e acessíveis via alternador leve dentro do Histórico.
   - **Matrizes de Referência (PDF):** atalho discreto no menu/perfil/área da escola (e na barra superior do Núcleo de EI).
4. **Experiência da Formadora no celular:** Painel comparativo de dados agregados (turmas/professoras) entre Coordenadoras e Escolas do seu Polo (com referência à média da rede municipal e evolução longitudinal), somado a um bloco leve de **Encaminhamentos Formativos** por escola/coordenadora.
5. **Ergonomia Mobile-First Real (`360px–430px`) vs. Gestão PC:** Coordenadoras e Formadoras operam prioritariamente em smartphones; o Núcleo de EI / Secretaria opera principalmente no computador para governança da rede (cadastros/edições de UEs, turmas, equipe, ciclos letivos, liberação/embargo de relatórios, rubricas e extrações SSOT).

---

## 2. Arquitetura e Mapa de Impacto por Arquivo

| Arquivo | Escopo da Alteração |
| :--- | :--- |
| `js/core/state.js` | Adição de `desktopSecondaryModulesEnabled: false`, `indicatorsActiveLens: 'summary'` (`'summary' \| 'compare' \| 'evolution' \| 'coverage'`), `indicatorsCompareSubMode: 'auto'` (`'coordinators' \| 'classes' \| 'polos'`) e `historySubTab: 'observations'` (`'observations' \| 'occurrences'`); saneamento retrocompatível em `loadState()` e preservação em backup/restore. |
| `js/core/rbac.js` | Novos helpers `isDesktopViewport()`, `areSecondaryModulesActive()` e `toggleDesktopSecondaryModules(enabled)`; atualização de `openRoleModal()`, `selectUserAccount()` e `applyUserRoleUI()` para respeitar módulos secundários; blindagem dos cards/botões de `gestor` e `suprimentos` no `#modalRole` e `#modalLoginScreen` quando `areSecondaryModulesActive()` for `false`. |
| `js/core/navigation.js` | Barra mobile adaptativa de 4 slots por perfil (`updateMobileTabbarForRole()`); bloqueio/redirecionamento seguro de rotas secundárias (`insumos`, avaliação de coordenador) quando `!areSecondaryModulesActive()`; mapeamento enxuto de `#mobileMenuOverlay` e roteamento contextual da Formadora (`home` -> Dashboard do Polo; `notes` -> Encaminhamentos Formativos). |
| `js/features/observation.js` | Redesign de `renderActiveObservation()`: substituição do `#fabActiveObsContainer` por barra superior fixa (`.obs-sticky-topbar`) com progresso em tempo real (`X/Y critérios`), `Salvar e sair` e `+ Ocorrência`; substituição dos botões só-ícone por pills horizontais legíveis (`.obs-dim-pills-strip`) + rodapé guiado fixo (`#dimBottomBar` como `← Anterior \| Dimensão X/N \| Próxima → / Ir para Síntese →`); progressive disclosure nos cards `.crit-card` (grade 2×2 `>= 46px`, botão `?` "O que observar", barra compacta `.crit-secondary-bar` para Comentário/Foto/Ocorrência). Preservação integral dos fluxos Pilar 5, Pilar 16 e Tempo Integral (2 etapas). |
| `js/features/history_notes.js` | `renderHomeScreen()` segmentado: Home ultralimpa para Coordenadora (CTA único `Nova observação`, rascunhos, strip de Próximas Visitas) e nova função `renderFormadoraHomeDashboard()` para Formadora (resumo Polo vs. Rede, cobertura, lista rápida de CPs/UEs e próximas visitas). `renderHistoryScreen()` com alternador `Observações \| Ocorrências` e gaveta mobile de filtros (`#histMobileFiltersSheet`). `renderNotesScreen()` com visão dedicada `renderFormadoraNotesView()` para Encaminhamentos Formativos por escola/coordenadora (`noteType: 'encaminhamento_formadora'`). |
| `js/features/indicators.js` | Substituição da barra aberta mobile + lupinha flutuante pela Pílula de Contexto compacta (`.ind-context-bar`) + Bottom Sheet (`#modalMobileIndicatorsFilters`); unificação da dupla barra (`#indicatorsModeSwitcher` + `#indicatorsSubTabsNav`) no Seletor Unificado de 4 Lentes (`Resumo`, `Comparar`, `Evolução`, `Cobertura`); novas funções `renderCoordinatorComparisonView()` e `renderNetworkUnitsComparisonView()`; travamento de `indicatorsTargetTypeFilter = 'professora'` quando `!areSecondaryModulesActive()`. |
| `index.html` | Atualização de `#mainMobileTabbar` (4 slots dinâmicos), `#mobileMenuOverlay` simplificado, inclusão de `#desktopSecondaryModulesToggleBox` em `#modalRole`, reestruturação HTML de `#screenHome`, `#screenActiveObs`, `#screenIndicators` e `#screenHistory`, atualização de cache-busting `?v=1.82` e título **Versão 1.82 (v8.2.48)**. |
| `css/02_layout.css`, `css/03_components.css`, `css/04_screens.css`, `css/05_modals.css` | Layout mobile-first (`360px–768px`) sem overflow horizontal, sticky topbar e pills horizontais de observação, grade 2×2 tátil (`min-height: 46px`), bottom sheets móveis, barras comparativas com marcador vertical da média da rede (`.coord-compare-ref-line`) e classe `.desktop-only-control` oculta abaixo de `900px`. |
| `js/audit/audit_engine.js` | Atualização e adição de asserções E2E determinísticas nos módulos `auth_rbac`, `rubricas_observacao`, `formadora_coordenacao`, `indicadores_decisao` e `navegacao_layout`. |
| `CHANGELOG.md`, `intermediárias/`, `firebase_deploy/public/` | Registro duplo de changelog (`v1.82` / `v8.2.48`), snapshot `aplicativo_v1.82_reestruturacao_mobile_first.html` e espelhamento completo para produção estática. |

---

## 3. Especificação Técnica Passo a Passo

### Passo 1 — Isolamento de Módulos Secundários (`state.js`, `rbac.js`, `index.html`)
1. **Estado Global (`js/core/state.js`):**
   - Declarar em `appState`:
     ```javascript
     desktopSecondaryModulesEnabled: false,
     indicatorsActiveLens: 'summary', // 'summary' | 'compare' | 'evolution' | 'coverage'
     indicatorsCompareSubMode: 'auto', // 'auto' | 'coordinators' | 'classes' | 'polos'
     historySubTab: 'observations' // 'observations' | 'occurrences'
     ```
   - Em `loadState()`, normalizar cada chave caso ausente em estados legados de `SERTAO_CRIANCA_APP_STATE_V6` sem descartar registros existentes.
2. **Controle de Viewport e Ativação (`js/core/rbac.js`):**
   - `isDesktopViewport()`: retorna `window.innerWidth >= 900`.
   - `areSecondaryModulesActive()`: retorna `Boolean(isDesktopViewport() && appState.desktopSecondaryModulesEnabled === true)`.
   - `toggleDesktopSecondaryModules(forceState = null)`: alterna `appState.desktopSecondaryModulesEnabled` apenas em desktop (no mobile força `false`), persiste via `saveState()`, re-renderiza `#modalRole` e executa `applyUserRoleUI()`. Se o usuário estiver logado como `gestor` ou `suprimentos` ao desativar ou ir para mobile, redireciona de forma segura para `mariana` (ou exibe aviso e restaura tela válida).
3. **Seletor de Usuário (`#modalRole`) e Login (`#modalLoginScreen`):**
   - Inserir `#desktopSecondaryModulesToggleBox.desktop-only-control` no rodapé de `#modalRole` com interruptor claro: *"Liberar módulos secundários no computador (Avaliação de CPs e Insumos SEMED)"*.
   - Quando `areSecondaryModulesActive()` for `false`:
     - `#roleBoxGestor` e `#roleBoxSuprimentos` ficam ocultos (`display: none`).
     - Botões de acesso rápido sandbox de `gestor.teste@patos.pb` e `suprimentos.teste@patos.pb` no `#modalLoginScreen` ficam ocultos (ou exibidos somente se `areSecondaryModulesActive()`).
     - Para `formador`, o botão `#btnNewObsHero` (*"Avaliar coordenação"*) permanece oculto e `#indicatorsTargetTypeWrapper` trava em `'professora'`.
     - `#deskTabInsumos`, `#mobTabInsumos` e `#mobMenuInsumosBtn` permanecem estritamente ocultos.

### Passo 2 — Arquitetura de Navegação Mobile-First e Topbar Limpa no PC (`navigation.js`, `rbac.js`, `index.html`)
1. **Barra Inferior Mobile (`#mainMobileTabbar`) — Máximo 4 itens por perfil:**
   - Implementar `updateMobileTabbarForRole(user)` chamada dentro de `applyUserRoleUI()` e `navigateToTab()`:
     - **Coordenadora (`coordenador`):**
       1. `Início` (`navigateToTab('home')`)
       2. `Dados` (`navigateToTab('indicators')`)
       3. `Histórico` (`navigateToTab('history')`)
       4. `Escola` (`navigateToTab('opManagement')` — turmas, professoras, Matrizes PDF e perfil)
     - **Formadora (`formador`):**
       1. `Polo` (`navigateToTab('home')`)
       2. `Comparar` (`navigateToTab('indicators')`)
       3. `Notas` (`navigateToTab('notes')` — Encaminhamentos Formativos)
       4. `Menu` (`openMobileMenu()` — unidades do polo, visitas/agenda, Matrizes PDF, perfil)
     - **Núcleo de EI / Secretaria (`nucleo_ei`):**
       - Prioridade desktop na topbar; caso acessado em tela estreita: `Gestão` (`opManagement`), `Dados` (`indicators`), `Rubricas` (`rubrics`), `Menu` (`openMobileMenu()`).
2. **Menu Mobile Enxuto (`#mobileMenuOverlay`):**
   - Remover itens redundantes já presentes na tabbar do perfil ativo; manter apenas atalhos complementares (`Cronograma completo`, `Matrizes PDF`, `Alternar Perfil`, `Versão`).
3. **Preservação de IDs Canônicos:**
   - Manter IDs existentes referenciados pelo sistema (`#deskTabHome`, `#deskTabHomeLabel`, `#deskTabHist`, `#mobMenuHistBtn`, `#deskTabInsumos`, `#mobTabHome`, `#mobTabDiag`, `#mobTabMenu`, `#cardGeneralNetworkSSOT`, `#pedagTabExports`, `#pedagViewExports`) garantindo simetria completa ao trocar entre `coordenador`, `formador` e `nucleo_ei`.

### Passo 3 — Redesign do Fluxo de Observação Ativa (`js/features/observation.js`, `index.html`, `css/04_screens.css`)
1. **Topo Fixo da Observação (`.obs-sticky-topbar`):**
   - Exibe nome da Turma + Bimestre, barra linear de progresso (`#activeObsProgressBar`) com contagem `X/Y critérios` e dois botões compactos: `Salvar e sair` e `+ Ocorrência`.
   - Ocultar `#fabActiveObsContainer` / `#fabActiveObs` (aposentando o FAB flutuante arrastável para eliminar oclusão de respostas em telas pequenas).
2. **Pills Horizontais de Dimensão (`.obs-dim-pills-strip`):**
   - Lista horizontal rolável (`scroll-snap-type: x proximity`) com número e nome curto de cada dimensão (`1. Ambiente`, `2. Interações`, etc.), exibindo estado visual `✓` (completa) ou indicador numérico de pendências.
   - Mantém o gesto de deslizar lateral (`initSwipeGesture()`) sincronizado com os pills e com o banner de alerta de pendências.
3. **Cards de Critério Limpos com Progressive Disclosure (`.crit-card`):**
   - Enunciado legível + botão discreto `?` (*"O que observar"*) conectado a `openCriterionDetailModal(critId)` para consulta formativa antimecanicismo.
   - Escala de resposta em **grade 2×2** no mobile com botões `min-height: 46px` (`Consistente`, `Parcial`, `Não Realizado`, `Não se Aplica`).
   - Barra compacta de ações secundárias (`.crit-secondary-bar`): botões `Comentário`, `Foto (N)` e `Ocorrência`. O campo `<textarea>` de comentário e o painel de fotos ficam recolhidos por padrão até o usuário tocar para expandir (ou quando já contiverem conteúdo salvo).
   - Preservar integralmente as regras de **Pilar 5** (atribuição docente obrigatória quando `partial` em regência múltipla) e **Pilar 16** (apontamento nominal opcional quando `consistent`), bem como o banner de etapas do **Tempo Integral** (`Manhã` -> `Tarde`).
4. **Rodapé Guiado Fixo (`#dimBottomBar`):**
   - Em vez de ícones soltos, renderizar controles claros: `← Anterior`, indicador `Dimensão X/N`, e `Próxima →` (que na última dimensão muda automaticamente para `Ir para síntese →`).

### Passo 4 — Tela Inicial Enxuta por Perfil (`js/features/history_notes.js`, `index.html`)
1. **Home da Coordenadora (`coordenador`):**
   - Hero focado com saudação + botão primário único `Nova observação`.
   - Bloco prioritário de **Rascunhos em andamento** (com retomada em 1 toque, destacando etapa `Manhã`/`Tarde` quando Tempo Integral).
   - Strip compacto de **Próximas visitas agendadas** com ação rápida `+ Agendar` e `Iniciar →` (dispensando abrir uma aba inteira de Cronograma para iniciar a visita do dia).
   - Ocultar cards administrativos pesados no celular (acesso à escola movido para a 4ª aba `Escola`).
2. **Home Executiva da Formadora (`formador` — `renderFormadoraHomeDashboard()`):**
   - Resumo do **Polo Regional vs. Média da Rede** (média geral agregada das observações finalizadas de turmas/professoras do polo, delta em pontos percentuais e cobertura bimestral).
   - Lista compacta de **Coordenadoras & Escolas do Polo** exibindo índice atual, status de cobertura (`X/Y turmas`) e ações diretas (`Comparar` / `+ Nota formativa`).
   - Strip de próximas visitas de acompanhamento no polo.

### Passo 5 — Hub de Dados e Comparativos Multinível (`js/features/indicators.js`, `index.html`)
1. **Pílula de Contexto + Bottom Sheet de Filtros (Mobile):**
   - Substituir os 5 `<select>` abertos no mobile e o botão flutuante `#btnMobileIndicatorsFilters` por uma pílula fixa no topo (`.ind-context-bar`), por exemplo: `2026 · 2º Bim · Todas as turmas [Filtrar]`.
   - Ao tocar em `Filtrar`, abre `#modalMobileIndicatorsFilters` em formato Bottom Sheet para escolher Ano Letivo, Bimestre, Unidade/Polo, Turma/Docente e Exportação em PDF.
   - No desktop (`>= 900px`), manter a toolbar rápida em grade (`#indicatorsFilterToolbar`) para leitura e filtragem imediata pelo Núcleo de EI.
2. **Seletor Unificado de 4 Lentes (`indicatorsActiveLens`):**
   - Substituir `#indicatorsModeSwitcher` + `#indicatorsSubTabsNav` por um único segmented control limpo de 4 opções:
     1. **`Resumo` (`summary`):** Índice geral do escopo comparado ao referencial (Rede Municipal ou Polo), delta em p.p., Top 3 prioridades formativas (gargalos) e régua por dimensão.
     2. **`Comparar` (`compare`):**
        - *Coordenadora:* **Turma A vs. Turma B** no mesmo bimestre (barras pareadas por dimensão, delta por critério e maiores assimetrias).
        - *Formadora:* **`renderCoordinatorComparisonView()`** como visão principal — barras horizontais ordenáveis (por média geral ou por dimensão específica) comparando **cada Coordenadora / Escola do Polo** lado a lado com linha vertical pontilhada da **Média da Rede** (`.coord-compare-ref-line`), cobertura de turmas (`X/Y`) e atalho para abrir Encaminhamento Formativo; inclui sub-alternador para **Turma vs. Turma** dentro do polo.
        - *Núcleo de EI:* **`renderNetworkUnitsComparisonView()`** — comparação agregada entre **Polos e Unidades da Rede** lado a lado contra a média municipal + alternador para Turma vs. Turma.
     3. **`Evolução` (`evolution`):** Trajetória longitudinal `1º → 2º → 3º → 4º Bimestre` (por turma, docente, unidade ou polo) em cards responsivos no celular e tabela no PC, com badges de tendência (`Evolução`, `Estável`, `Atenção`) e drill-down por dimensão.
     4. **`Cobertura` (`coverage`):** Quadro de controle bimestral (semáforo de turmas concluídas, em andamento ou atrasadas) em cards verticais no celular, com CTA imediato `Observar agora` para a Coordenadora.

### Passo 6 — Ocorrências Contextuais e Encaminhamentos Formativos (`js/features/history_notes.js`, `index.html`)
1. **Histórico com Alternador Integrado (`#screenHistory`):**
   - Adicionar alternador segmentado no topo (`Observações | Ocorrências`) controlado por `appState.historySubTab`, permitindo que a Coordenadora consulte avaliações concluídas/arquivadas ou ocorrências de campo sem depender de uma tela separada no menu principal.
   - No mobile, recolher os filtros avançados (datas, unidade, status, turno, bimestre) atrás de um botão `Filtros` que abre o painel/gaveta `#histMobileFiltersSheet`.
2. **Encaminhamentos Formativos da Formadora (`renderFormadoraNotesView()` em `#screenNotes`):**
   - Para `formador`, transformar a aba `Notas` em um espaço limpo de **Encaminhamentos Formativos** por Escola/Coordenadora do polo.
   - Campos estruturados com persistência na coleção `appState.notes` (`noteType: 'encaminhamento_formadora'`): Escola/Coordenadora vinculada (`escolaId`, `schoolName`, `coordinatorName`), Dimensão/Foco formativo, Encaminhamento combinado e Status (`Em acompanhamento` | `Concluído`).

### Passo 7 — Estilização Mobile-First, Acessibilidade e Polimento PC (`css/02_layout.css`–`05_modals.css`)
- Garantir zero rolagem horizontal (`overflow-x: clip`) em larguras de `360px` até `430px`.
- Aplicar `font-size >= 14px` em `<select>` e `<input>` no mobile para evitar zoom automático no iOS Safari.
- Padronizar alvos de toque mínimos (`min-height: 44px`, botões da observação `>= 46px`) e estados `:focus-visible`.
- Preservar regras `@media print` intactas para exportação em PDF de devolutivas individuais e relatórios de indicadores.

---

## 4. Critérios de Aceite, Casos de Borda e Mitigações

| Caso de Borda / Critério de Aceite | Mitigação Técnica |
| :--- | :--- |
| **Viewport estreita (`360×640`)** sem overflow horizontal e com textos legíveis | Pills com scroll horizontal isolado, grade 2×2 nas opções da rubrica, remoção do FAB e uso de cards em coluna única abaixo de `768px`. |
| **Troca de perfil ou resize de PC para mobile com módulo secundário ativo** | `applyUserRoleUI()` verifica `areSecondaryModulesActive()`; se `gestor`/`suprimentos` estiver ativo em mobile ou com flag desligada, redireciona para perfil compatível ou tela inicial segura sem tela em branco. |
| **Escola/Coordenadora no polo sem observações finalizadas no período** | `renderCoordinatorComparisonView()` calcula divisão segura, exibe `Sem observações no período`, mostra cobertura `0/N turmas` e nunca renderiza `NaN%`. |
| **Turmas em Tempo Integral (2 etapas) e Regência Dupla (Pilar 5 / Pilar 16)** | A reestruturação de `#screenActiveObs` preserva integralmente os banners de Etapa 1/2 e os blocos condicionais de atribuição docente sem alterar o esquema de `obs.responses`, `obs.partialAttributions` e `obs.consistentAttributions`. |
| **Compatibilidade com funções e testes legados** | Manutenção dos IDs âncora exigidos pelo código e auditoria (`#deskTabHomeLabel`, `#deskTabHist`, `#mobMenuHistBtn`, `#indicatorsUnitFilter`, `#indicatorsBimesterFilter`, `#cardGeneralNetworkSSOT`, `#pedagTabExports`, `#pedagViewExports`). |
| **Dados pré-existentes no `localStorage` (`SERTAO_CRIANCA_APP_STATE_V6`)** | `loadState()` inicializa somente as novas propriedades de UI ausentes mantendo intactos observações, cronogramas, ocorrências, unidades, turmas e equipe salvos. |

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

1. **`js/audit/audit_engine.js` — Módulo `auth_rbac`:**
   - **Adição:** Validar que por padrão `appState.desktopSecondaryModulesEnabled === false`, mantendo `#roleBoxGestor`, `#roleBoxSuprimentos` e `#deskTabInsumos` ocultos para `formador`/`nucleo_ei`.
   - **Adição/Atualização:** Acionar `toggleDesktopSecondaryModules(true)` em viewport desktop (`1440×900` do Chrome Headless) antes de validar os fluxos legados de `gestor_teste` e `rafael_suprimentos` (Pilar 21), restaurando para `false` ao concluir. Verificar ainda que para `formador` em modo padrão, `#btnNewObsHero` permanece oculto e `#indicatorsTargetTypeFilter` permanece em `'professora'`.
2. **`js/audit/audit_engine.js` — Módulo `rubricas_observacao`:**
   - **Adição:** Verificar renderização da barra superior fixa de progresso (`.obs-sticky-topbar` / `#activeObsProgressBar`), pills horizontais legíveis por dimensão (`.obs-dim-pills-strip`), barra compacta `.crit-secondary-bar` e ocultação do FAB flutuante `#fabActiveObsContainer`.
3. **`js/audit/audit_engine.js` — Módulo `formadora_coordenacao`:**
   - **Atualização:** Testar o fluxo padrão da Formadora (comparativo agregado entre coordenadoras do polo + criação/persistência de encaminhamento formativo com `noteType === 'encaminhamento_formadora'`) e validar os testes de matriz de coordenação sob ativação explícita de `toggleDesktopSecondaryModules(true)` em desktop.
4. **`js/audit/audit_engine.js` — Módulo `indicadores_decisao`:**
   - **Adição:** Validar navegação entre as 4 lentes unificadas (`summary`, `compare`, `evolution`, `coverage`), abertura do modal de filtros (`#modalMobileIndicatorsFilters`) e assertiva matemática de `renderCoordinatorComparisonView()` comparando escolas/coordenadoras do polo contra a média da rede municipal.
5. **`js/audit/audit_engine.js` — Módulo `navegacao_layout`:**
   - **Atualização:** Validar rótulo **Versão 1.82**, composição adaptativa de 4 itens na `#mainMobileTabbar` para `coordenador` e `formador`, e alternador `Observações | Ocorrências` dentro de `#screenHistory`.
6. **`audit_platform.py`:**
   - **Sem alterações:** Mantém os 12 módulos canônicos, `--check-syntax` e `--silent-on-success`.

---

## 6. Checklist de Entrega Pós-Implementação (Etapa 2)
- [ ] Executar `node --check` em 100% dos arquivos JS do projeto e `python audit_platform.py --check-syntax`.
- [ ] Executar suíte completa de auditoria E2E (quando Chrome/ambiente suportado) verificando todos os 12 módulos e inspeção visual em viewports `375×812` e `1440×900`.
- [ ] Gerar backup versionado em `intermediárias/aplicativo_v1.82_reestruturacao_mobile_first.html`.
- [ ] Atualizar `CHANGELOG.md` e o modal de changelog em `index.html` (**Versão 1.82 / v8.2.48**).
- [ ] Espelhar integralmente todos os arquivos modificados (`index.html`, `css/*`, `js/*`) para `firebase_deploy/public/`.
- [ ] Verificar `git status --short` limpo e registrar commit semântico `feat: reestruturacao mobile-first, hub comparativo e isolamento de modulos secundarios (v1.82)`.
