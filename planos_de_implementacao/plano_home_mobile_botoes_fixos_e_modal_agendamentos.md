# Plano de Implementação: Botões Fixos na Home Mobile e Modal de Próximos Agendamentos

> **Status:** Planejado (Etapa 1 — O Arquiteto)  
> **Versão Alvo:** 1.86 (`v8.2.52`)  
> **Público-alvo principal:** Coordenação Pedagógica (`user.roleKey === 'coordenador'`) na visão de celular (`<= 859px`)  
> **Padrão Visual Obrigatório:** Hallmark Design Standard (tokens `:root`, alto contraste, sentence case, sem `transition: all`, sem emojis, sem `overflow: hidden` nos ancestrais de `position: sticky`, `:focus-visible` instantâneo e `prefers-reduced-motion: reduce`)

---

## 0. Diretriz de Execução (Leitura Obrigatória na Etapa 2)

Antes de aplicar qualquer alteração em código, o agente executor (**Etapa 2 — Operário**) **DEVE obrigatoriamente** ler integralmente:
1. `AGENTS.md` (ou `GEMINI.md`)
2. `WORKFLOW_MACOS.md` (e `WORKFLOW.md`)
3. `.agents/skills/execucao-operario/SKILL.md`

### Travas Críticas da Etapa 2
- **Sincronização Inicial:** Executar `git pull origin main` (observando eventual concorrência ou alterações prévias locais).
- **Fidelidade ao Plano:** Executar exatamente os passos da Seção 3, sem refatorações fora de escopo e preservando intacta a experiência de desktop (`>= 860px`) e dos demais perfis (`formador`, `nucleo_ei`, `professora`, `gestor`, `suprimentos`).
- **Proibição de Chrome Interativo:** Nunca abrir o Google Chrome gráfico ou `/browser`; utilizar exclusivamente `python3 audit_platform.py --silent-on-success` após o push.
- **Dupla Checagem:** Reler todas as porções alteradas após salvar para confirmar integridade.
- **Blindagem Sintática Pré-Voo Obrigatória:** Executar `node --check` nos arquivos JS editados e `python3 audit_platform.py --check-syntax` antes de qualquer commit/deploy.
- **Backup Intermediário:** Salvar snapshot em `intermediárias/aplicativo_v1.86_home_mobile_fixa_modal_agendamentos.html`.
- **Changelog Duplo:** Atualizar sequencialmente para a **Versão 1.86 (`v8.2.52`)** em `CHANGELOG.md` e no modal `#modalChangelog` em `index.html`.
- **Espelhamento Firebase:** Sincronizar simultaneamente todos os arquivos alterados para `firebase_deploy/public/` (`index.html`, `css/01_variables.css`, `css/02_layout.css`, `css/04_screens.css`, `js/core/rbac.js`, `js/features/history_notes.js`, `js/audit/audit_engine.js`).
- **Concorrência Pré-Push:** Executar `git fetch origin main` e `git log HEAD..origin/main --oneline` (aplicar `git pull --rebase origin main` se houver commits remotos), depois commit semântico e `git push origin main`.
- **Auditoria Pós-Deploy:** Executar `python3 audit_platform.py --silent-on-success` imediatamente após o push e reportar apenas em caso de falha.

---

## 1. Diagnóstico e Contexto

### Cenário Atual (`#screenHome` na visão de celular `<= 859px`)
Na implementação atual (`Versão 1.85`), ao abrir a Tela Inicial (`#screenHome` → `#homeStandardView.is-coordinator-home`) no celular como Coordenadora Pedagógica (`mariana`):
1. O primeiro quadro (`#homeWelcomeStrip`) contém a saudação (`Olá, Mariana!`), a dica textual (`#homeCoordWelcomeHint`) e os dois botões principais (`#btnNewObsHero` **Nova observação** e `#btnCoordScheduleObs` **Agendar observação**). Porém, ao rolar a página para baixo no celular, esse quadro rola junto e os dois botões desaparecem da tela.
2. Abaixo dele fica o quadro de navegação (`#coordinatorHomeHub` com os 4 botões: *Dados*, *Histórico*, *Feedback e Apoio* e *Escola*) e, mais abaixo ainda, a seção inline `#homeScheduledSection` (*Próximas observações*), que alonga a rolagem no celular e afasta os agendamentos do botão de agendamento no topo.
3. Ao tocar em **Agendar observação** (`#btnCoordScheduleObs`), o sistema abre diretamente o formulário `#modalAddSchedule` sem mostrar os próximos agendamentos previstos nem oferecer acesso ao calendário mensal (`#modalHomeCalendar`) quando `#homeScheduledSection` está longe ou oculto.

### Resultado Esperado (Visão Celular `<= 859px`)
1. **Quadro Superior Fixo (`position: sticky`) na Visão Celular:**
   - Na visão mobile (`<= 859px`), `#homeWelcomeStrip` dentro de `.is-coordinator-home` permanece fixo logo abaixo do cabeçalho (`.navbar`, em `top: var(--header-height, 64px)`), mantendo os dois botões (**Nova observação** e **Agendar observação**) sempre acessíveis durante toda a rolagem.
   - Para evitar que `transform` transitório durante a animação de entrada bloqueie o `position: sticky` nos primeiros milissegundos, `#screenHome.app-screen.active` passa a animar apenas `opacity` (`fadeInOpacityOnly`).
   - O quadro é compactado ergonomicamente no celular (mantendo alvos de toque `>= 54px`, acima do mínimo de `44px` do Hallmark, e ocultando o texto redundante `#homeCoordWelcomeHint` abaixo de `860px`) para preservar ampla área de leitura e rolagem abaixo dele.
2. **Divisão Clara Entre o Quadro Fixo e os Botões de Navegação:**
   - `#homeWelcomeStrip` recebe fundo sólido (`var(--bg-surface)`), borda inferior nítida (`1.5px solid var(--border-rule)`), elevação sutil (`var(--shadow-panel)`) e espaçamento inferior (`18px`) expondo o fundo `--bg-ground` antes de `#coordinatorHomeHub` (*Outras áreas da plataforma*), garantindo separação visual inequívoca tanto em repouso quanto durante a rolagem dos cartões de navegação por baixo do bloco fixo.
3. **Próximos Agendamentos Previstos em Modal do Botão de Agendamentos:**
   - Na visão de celular (`<= 859px`), a seção inline `.is-coordinator-home #homeScheduledSection` deixa de ser exibida na tela inicial (`display: none !important`).
   - O botão `#btnCoordScheduleObs` passa a exibir um contador numérico discreto (`#btnCoordScheduleCountPill`) quando houver agendamentos pendentes e subtítulo contextual mobile (`N previstas · Ver agenda ou marcar nova` / `Ver agenda ou marcar nova`).
   - Ao tocar em **Agendar observação** (`#btnCoordScheduleObs`) no celular (`window.innerWidth <= 859`), `handleCoordHomeScheduleClick()` abre o novo modal bottom-sheet **`#modalHomeSchedules`** (*Próximos agendamentos*), mantendo a trava de ano histórico (`2025`).
   - Dentro de `#modalHomeSchedules`, a coordenadora encontra:
     - Botão primário **Agendar nova observação** (fecha este modal e abre `#modalAddSchedule`);
     - Botão secundário **Calendário** (fecha este modal e abre `#modalHomeCalendar`);
     - A linha do tempo completa dos próximos agendamentos previstos (reaproveitando um helper compartilhado `renderScheduledTimelineList()` sem duplicação de código), com ações diretas **Iniciar observação →**, **Editar** e paginação **Mostrar mais / Mostrar menos**, ou estado vazio limpo quando não houver pendências.
   - No desktop (`>= 860px`), o comportamento da `Versão 1.85` é preservado integralmente.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo Principal | Espelho Firebase (`firebase_deploy/public/`) | Natureza da Alteração |
| :--- | :--- | :--- |
| `index.html` | `firebase_deploy/public/index.html` | Atualização de `#btnCoordScheduleObs` (inclusão de `#btnCoordScheduleCountPill` e `#btnCoordScheduleSubtextMobile`), inserção do modal `#modalHomeSchedules`, bump de cache-busting CSS/JS e registro da **Versão 1.86 (`v8.2.52`)** no `#modalChangelog`. |
| `css/01_variables.css` | `firebase_deploy/public/css/01_variables.css` | Animação apenas por `opacity` (`fadeInOpacityOnly`) em `#screenHome.app-screen.active` para garantir `position: sticky` imediato sem ancestrais com `transform`. |
| `css/02_layout.css` | `firebase_deploy/public/css/02_layout.css` | Regra sticky mobile (`@media (max-width: 859px)`) para `.is-coordinator-home .home-welcome-strip`, divisão nítida entre o quadro fixo e `#coordinatorHomeHub`, ocultação de `.is-coordinator-home #homeScheduledSection` no celular, estilos do contador `#btnCoordScheduleCountPill`, compactação ergonômica (`min-height: 54px`) em `<= 639px` e `prefers-reduced-motion: reduce`. |
| `css/04_screens.css` | `firebase_deploy/public/css/04_screens.css` | Estilos Hallmark do modal `#modalHomeSchedules` (`.home-schedules-modal-panel`, `.home-schedules-modal-actions`, `.home-schedules-modal-list`, `.home-schedules-empty-box`), responsivo em `<= 420px`. |
| `js/core/rbac.js` | `firebase_deploy/public/js/core/rbac.js` | Em `executeLogout()` e `applyUserRoleUI()`, reset de `#btnCoordScheduleCountPill` e fechamento seguro de `#modalHomeSchedules` ao sair ou trocar de perfil. |
| `js/features/history_notes.js` | `firebase_deploy/public/js/features/history_notes.js` | Extração do helper único `renderScheduledTimelineList()`, novas funções `openHomeSchedulesModal()`, `closeHomeSchedulesModal()`, `renderHomeSchedulesModal()`, `addScheduleFromHomeSchedulesModal()`, `openCalendarFromHomeSchedulesModal()`, fechamento via `Escape`, atualização de `handleCoordHomeScheduleClick()` para abrir o modal no celular (`<= 859px`), e atualização de `renderHomeScreen()` para sincronizar `#btnCoordScheduleCountPill`, `#btnCoordScheduleSubtextMobile` e re-renderizar `#modalHomeSchedules` se ativo. |
| `js/audit/audit_engine.js` | `firebase_deploy/public/js/audit/audit_engine.js` | Atualização do Módulo 12 (`navegacao_layout`) com asserções E2E de `#modalHomeSchedules`, fluxo de encadeamento com `#modalAddSchedule` e `#modalHomeCalendar`, conformidade Pilar 6/Hallmark, e validação da **Versão 1.86** no `#modalChangelog`. |
| `CHANGELOG.md` | — | Adição da linha da **Versão 1.86** na tabela executiva e seção detalhada correspondente. |

> **Observação Arquitetural:** Os arquivos `js/features/schedule.js` e `js/core/navigation.js` **não** precisam de alteração porque `saveNewSchedule()` e `confirmDeleteSchedule()` em `schedule.js` já invocam `renderHomeScreen()` após qualquer criação, edição ou exclusão, e `getActionablePendingSchedules()` já é consumido globalmente.

---

## 3. Especificação de Implementação Passo a Passo

### Passo 3.1 — Estrutura HTML e Changelog (`index.html`)

#### 3.1.1. Atualizar cache-busting de CSS no `<head>` (`index.html`, linhas 15–20)
Localizar:
```html
  <link rel="stylesheet" href="css/01_variables.css?v=2.03">
  <link rel="stylesheet" href="css/02_layout.css?v=2.04">
  <link rel="stylesheet" href="css/03_components.css?v=2.07">
  <link rel="stylesheet" href="css/04_screens.css?v=2.26">
```
Substituir por:
```html
  <link rel="stylesheet" href="css/01_variables.css?v=2.04">
  <link rel="stylesheet" href="css/02_layout.css?v=2.05">
  <link rel="stylesheet" href="css/03_components.css?v=2.07">
  <link rel="stylesheet" href="css/04_screens.css?v=2.27">
```

#### 3.1.2. Atualizar `#btnCoordScheduleObs` com contador e subtítulo responsivo (`index.html`, linhas 173–181)
Localizar exatamente:
```html
          <button type="button" class="btn btn-secondary coord-schedule-cta" id="btnCoordScheduleObs" onclick="handleCoordHomeScheduleClick()" style="display:none;">
            <span class="coord-cta-icon-box is-secondary" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="12" y1="14" x2="12" y2="18"/><line x1="10" y1="16" x2="14" y2="16"/></svg>
            </span>
            <span class="coord-cta-text-group">
              <span class="coord-cta-title">Agendar observação</span>
              <span class="coord-cta-subtext">Marcar data e horário na agenda</span>
            </span>
          </button>
```
Substituir por:
```html
          <button type="button" class="btn btn-secondary coord-schedule-cta" id="btnCoordScheduleObs" onclick="handleCoordHomeScheduleClick()" style="display:none;">
            <span class="coord-cta-icon-box is-secondary" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="12" y1="14" x2="12" y2="18"/><line x1="10" y1="16" x2="14" y2="16"/></svg>
            </span>
            <span class="coord-cta-text-group">
              <span class="coord-cta-title">Agendar observação</span>
              <span class="coord-cta-subtext" id="btnCoordScheduleSubtext">
                <span class="coord-sched-subtext-desktop">Marcar data e horário na agenda</span>
                <span class="coord-sched-subtext-mobile" id="btnCoordScheduleSubtextMobile">Ver agenda ou marcar nova</span>
              </span>
            </span>
            <span class="coord-cta-count-pill" id="btnCoordScheduleCountPill" style="display:none;">0</span>
          </button>
```

#### 3.1.3. Inserir `#modalHomeSchedules` logo antes de `#modalHomeCalendar` (`index.html`, linha 5916)
Localizar exatamente:
```html
  <!-- ================= MODAL: CALENDÁRIO MENSAL DE OBSERVAÇÕES (HOME) ================= -->
  <div id="modalHomeCalendar" class="modal-backdrop" onclick="closeHomeCalendarModal()">
```
Inserir imediatamente acima:
```html
  <!-- ================= MODAL: PRÓXIMOS AGENDAMENTOS PREVISTOS (HOME MOBILE) ================= -->
  <div id="modalHomeSchedules" class="modal-backdrop mobile-bottom-sheet-backdrop" onclick="closeHomeSchedulesModal()" role="dialog" aria-modal="true" aria-labelledby="homeSchedulesModalTitle">
    <div class="modal-panel mobile-bottom-sheet-panel home-schedules-modal-panel" onclick="event.stopPropagation()">
      <div class="mobile-bottom-sheet-handle"></div>
      <div class="obs-choice-header">
        <div>
          <h3 class="obs-choice-heading home-section-title-with-pill" id="homeSchedulesModalTitle">
            <span>Próximos agendamentos</span>
            <span id="homeSchedulesModalCountPill" class="home-count-pill">0</span>
          </h3>
          <p class="obs-choice-subtitle" id="homeSchedulesModalSubtitle">
            Acompanhe suas observações previstas ou marque uma nova data.
          </p>
        </div>
        <button type="button" class="btn btn-secondary obs-choice-close" onclick="closeHomeSchedulesModal()" aria-label="Fechar">✕</button>
      </div>

      <div class="home-schedules-modal-actions">
        <button type="button" class="btn btn-primary home-schedules-modal-add-btn" id="btnAddScheduleFromModal" onclick="addScheduleFromHomeSchedulesModal()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <span>Agendar nova observação</span>
        </button>
        <button type="button" class="btn btn-secondary home-schedules-modal-cal-btn" id="btnOpenCalFromSchedulesModal" onclick="openCalendarFromHomeSchedulesModal()" title="Ver observações no calendário mensal" aria-label="Abrir calendário de observações">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <span>Calendário</span>
        </button>
      </div>

      <div id="homeSchedulesModalList" class="home-timeline-container home-schedules-modal-list">
        <!-- Preenchido dinamicamente por renderHomeSchedulesModal() -->
      </div>
    </div>
  </div>

```

#### 3.1.4. Inserir bloco da Versão 1.86 no `#modalChangelog` (`index.html`, linha 2078)
Localizar:
```html
      <!-- VERSÃO 1.85 - TELA DE INÍCIO SIMPLIFICADA E GUIADA PARA COORDENAÇÃO -->
```
Inserir imediatamente acima:
```html
      <!-- VERSÃO 1.86 - BOTÕES FIXOS NA HOME MOBILE E MODAL DE PRÓXIMOS AGENDAMENTOS -->
      <div style="margin-bottom:20px; border-left:3px solid var(--primary); padding-left:14px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:14px; font-weight:800; color:var(--primary-dark);">Versão 1.86 · v8.2.52</span>
          <span style="font-size:11px; background:#EFF6FF; color:var(--primary); padding:2px 8px; border-radius:12px; font-weight:700;">02/12/2026</span>
        </div>
        <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
          Fixação dos Botões Principais e Modal de Próximos Agendamentos na Visão de Celular:
        </div>
        <ul style="font-size:12px; color:var(--text-primary); margin-top:8px; line-height:1.6; padding-left:16px;">
          <li><strong>Quadro Superior Fixo no Celular:</strong> Os botões <em>Nova observação</em> e <em>Agendar observação</em> permanecem fixos logo abaixo do cabeçalho durante toda a rolagem, com divisão nítida separando-os dos cartões de navegação.</li>
          <li><strong>Modal de Próximos Agendamentos:</strong> Na visão de celular, os agendamentos previstos deixam de ocupar a tela inicial e passam a abrir diretamente em um modal dedicado pelo botão <em>Agendar observação</em>, reunindo a linha do tempo, o atalho de calendário mensal e a criação de novo agendamento.</li>
        </ul>
      </div>

```

#### 3.1.5. Atualizar query strings dos scripts JS modificados (`index.html`, linhas 6844–6861)
Atualizar:
- `js/core/rbac.js?v=2.04` → `js/core/rbac.js?v=2.05`
- `js/features/history_notes.js?v=2.16` → `js/features/history_notes.js?v=2.17`
- `js/audit/audit_engine.js?v=2.16` → `js/audit/audit_engine.js?v=2.17`

---

### Passo 3.2 — Garantia de `position: sticky` sem `transform` em `#screenHome` (`css/01_variables.css`)

Localizar em `css/01_variables.css` linhas **431–437**:
```css
    .app-screen { display: none; }
    .app-screen.active { display: block; animation: fadeIn 0.2s ease-in-out; }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
```
Substituir por:
```css
    .app-screen { display: none; }
    .app-screen.active { display: block; animation: fadeIn 0.2s ease-in-out; }
    #screenHome.app-screen.active { animation: fadeInOpacityOnly 0.2s ease-in-out; }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes fadeInOpacityOnly {
      from { opacity: 0; }
      to { opacity: 1; }
    }
```

---

### Passo 3.3 — Fixação Mobile dos Botões, Divisão Visual e Ocultação da Seção Inline (`css/02_layout.css`)

Localizar em `css/02_layout.css` linhas **514–550**:
```css
    @media (max-width: 859px) {
      .is-coordinator-home .home-welcome-strip {
        margin: -24px -20px 20px -20px;
        padding: 18px 18px 20px 18px;
      }
    }
    @media (max-width: 639px) {
      .is-coordinator-home .home-welcome-cta-wrap {
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
      }
      .coord-hub-grid {
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
      }
      .coord-hub-card {
        min-height: 80px;
        padding: 14px 16px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .is-coordinator-home .home-primary-cta,
      .is-coordinator-home .coord-schedule-cta,
      .coord-hub-card,
      .coord-hub-icon,
      .coord-hub-chevron {
        transition: none;
        transform: none;
      }
      .coord-hub-card:hover,
      .coord-hub-card:active,
      .is-coordinator-home .home-primary-cta:active,
      .is-coordinator-home .coord-schedule-cta:active,
      .coord-hub-card:hover .coord-hub-chevron {
        transform: none;
      }
    }
```

Substituir integralmente por:
```css
    .coord-sched-subtext-desktop {
      display: inline;
    }
    .coord-sched-subtext-mobile {
      display: none;
    }
    .coord-cta-count-pill {
      display: none;
      align-items: center;
      justify-content: center;
      min-width: 24px;
      height: 24px;
      padding: 0 8px;
      margin-left: auto;
      border-radius: var(--radius-full);
      background: var(--brand-accent-tint);
      border: 1px solid var(--sem-blue-border);
      color: var(--brand-accent-ink);
      font-size: 12px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
    }
    @media (min-width: 860px) {
      .coord-cta-count-pill {
        display: none !important;
      }
    }

    @media (max-width: 859px) {
      .coord-sched-subtext-desktop {
        display: none;
      }
      .coord-sched-subtext-mobile {
        display: inline;
      }
      .is-coordinator-home .home-welcome-strip {
        position: sticky;
        top: var(--header-height, 64px);
        z-index: 85;
        background: var(--bg-surface);
        border-bottom: 1.5px solid var(--border-rule);
        box-shadow: var(--shadow-panel);
        margin: -24px -20px 18px -20px;
        padding: 12px 16px 14px 16px;
        gap: 10px;
      }
      .is-coordinator-home .home-welcome-greeting-main {
        font-size: 18px;
        line-height: 1.25;
      }
      .is-coordinator-home .home-coord-welcome-hint {
        display: none !important;
      }
      .is-coordinator-home .coord-home-hub {
        padding-top: 2px;
      }
      .is-coordinator-home #homeScheduledSection {
        display: none !important;
      }
    }
    @media (max-width: 639px) {
      .is-coordinator-home .home-welcome-cta-wrap {
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
      }
      .is-coordinator-home .home-primary-cta,
      .is-coordinator-home .coord-schedule-cta {
        min-height: 54px;
        padding: 10px 14px;
        gap: 12px;
      }
      .is-coordinator-home .coord-cta-icon-box {
        width: 38px;
        height: 38px;
      }
      .is-coordinator-home #btnNewObsText,
      .is-coordinator-home .coord-cta-title {
        font-size: 15.5px;
      }
      .is-coordinator-home .coord-cta-subtext {
        font-size: 12px;
      }
      .coord-hub-grid {
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
      }
      .coord-hub-card {
        min-height: 80px;
        padding: 14px 16px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .is-coordinator-home .home-primary-cta,
      .is-coordinator-home .coord-schedule-cta,
      .coord-hub-card,
      .coord-hub-icon,
      .coord-hub-chevron {
        transition: none;
        transform: none;
      }
      .coord-hub-card:hover,
      .coord-hub-card:active,
      .is-coordinator-home .home-primary-cta:active,
      .is-coordinator-home .coord-schedule-cta:active,
      .coord-hub-card:hover .coord-hub-chevron {
        transform: none;
      }
    }
```

---

### Passo 3.4 — Estilos do Modal `#modalHomeSchedules` (`css/04_screens.css`)

Localizar em `css/04_screens.css` linhas **3964–3970**:
```css
    .obs-choice-blank-text span {
      font-size: 11.5px;
      color: var(--ink-muted);
    }

    /* Síntese Final (#screenSynthesis - Bloco Unificado e Inputs Mobile-First) */
```
Inserir imediatamente antes de `/* Síntese Final (#screenSynthesis...`:
```css
    /* Modal de Próximos Agendamentos Previstos (Home Mobile Coordenadora) */
    .home-schedules-modal-panel {
      max-width: 540px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .home-schedules-modal-actions {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
      margin-bottom: 14px;
      flex-shrink: 0;
    }
    .home-schedules-modal-add-btn,
    .home-schedules-modal-cal-btn {
      min-height: 44px;
      font-size: 13px;
      font-weight: 600;
    }
    .home-schedules-modal-list {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding-right: 2px;
    }
    .home-schedules-empty-box {
      padding: 16px;
      border: 1px solid var(--border-rule);
      border-radius: var(--radius-md);
      background: var(--bg-ground);
      color: var(--ink-body);
      font-size: 13px;
      text-align: center;
    }
    @media (max-width: 420px) {
      .home-schedules-modal-actions {
        grid-template-columns: minmax(0, 1fr);
      }
    }

```

---

### Passo 3.5 — Reset RBAC em Logout e Alternância de Perfil (`js/core/rbac.js`)

#### 3.5.1. Em `executeLogout()` (`js/core/rbac.js`, linhas 506–510)
Localizar:
```javascript
      const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
      if (coordSchedBtn) coordSchedBtn.style.display = 'none';
      const coordHintEl = document.getElementById('homeCoordWelcomeHint');
      if (coordHintEl) coordHintEl.style.display = 'none';
```
Logo após essas linhas, adicionar:
```javascript
      const coordSchedCountPill = document.getElementById('btnCoordScheduleCountPill');
      if (coordSchedCountPill) {
        coordSchedCountPill.innerText = '0';
        coordSchedCountPill.style.display = 'none';
      }
      if (typeof closeHomeSchedulesModal === 'function') closeHomeSchedulesModal();
```

#### 3.5.2. Em `applyUserRoleUI()` (`js/core/rbac.js`, linhas 790–798)
Localizar:
```javascript
      if (coordSchedBtn) coordSchedBtn.style.display = 'none';
      if (coordHintEl) coordHintEl.style.display = 'none';
```
Logo após essas linhas, adicionar:
```javascript
      const coordSchedCountPill = document.getElementById('btnCoordScheduleCountPill');
      if (coordSchedCountPill) {
        coordSchedCountPill.innerText = '0';
        coordSchedCountPill.style.display = 'none';
      }
      if (typeof closeHomeSchedulesModal === 'function') closeHomeSchedulesModal();
```

---

### Passo 3.6 — Helper Compartilhado, Modal de Próximos Agendamentos e Lógica Mobile (`js/features/history_notes.js`)

#### 3.6.1. Variáveis de paginação, modal `#modalHomeSchedules` e `handleCoordHomeScheduleClick()` (`js/features/history_notes.js`, linhas 1–60)
Localizar linhas **1–14**:
```javascript
    // --- 8. HOME & HISTORY SCREENS ---
    let homeScheduledVisibleLimit = 3;
    let homeDraftsVisibleLimit = 3;
```
Substituir por:
```javascript
    // --- 8. HOME & HISTORY SCREENS ---
    let homeScheduledVisibleLimit = 3;
    let homeScheduledModalVisibleLimit = 5;
    let homeDraftsVisibleLimit = 3;
```

Localizar linhas **51–60**:
```javascript
    function handleCoordHomeScheduleClick() {
      if (typeof isHistoricalAcademicYear === 'function' && isHistoricalAcademicYear()) {
        showToast('Ação bloqueada: Neste ano letivo não é possível agendar observações. Alterne para o ano vigente.');
        return;
      }
      if (typeof openAddScheduleModal === 'function') {
        openAddScheduleModal();
      }
    }
```
Substituir por:
```javascript
    function handleCoordHomeScheduleClick() {
      if (typeof isHistoricalAcademicYear === 'function' && isHistoricalAcademicYear()) {
        showToast('Ação bloqueada: Neste ano letivo não é possível agendar observações. Alterne para o ano vigente.');
        return;
      }
      if (window.innerWidth <= 859) {
        openHomeSchedulesModal();
        return;
      }
      if (typeof openAddScheduleModal === 'function') {
        openAddScheduleModal();
      }
    }

    function openHomeSchedulesModal() {
      if (typeof isHistoricalAcademicYear === 'function' && isHistoricalAcademicYear()) {
        showToast('Ação bloqueada: Neste ano letivo não é possível agendar observações. Alterne para o ano vigente.');
        return;
      }
      homeScheduledModalVisibleLimit = 5;
      const modal = document.getElementById('modalHomeSchedules');
      if (!modal) {
        if (typeof openAddScheduleModal === 'function') openAddScheduleModal();
        return;
      }
      renderHomeSchedulesModal();
      modal.classList.add('active');
    }

    function closeHomeSchedulesModal() {
      const modal = document.getElementById('modalHomeSchedules');
      if (modal) modal.classList.remove('active');
    }

    function addScheduleFromHomeSchedulesModal() {
      closeHomeSchedulesModal();
      if (typeof openAddScheduleModal === 'function') {
        openAddScheduleModal();
      }
    }

    function openCalendarFromHomeSchedulesModal() {
      closeHomeSchedulesModal();
      if (typeof openHomeCalendarModal === 'function') {
        openHomeCalendarModal();
      }
    }

    function showMoreHomeSchedulesModal() {
      homeScheduledModalVisibleLimit += 5;
      renderHomeSchedulesModal();
    }

    function resetHomeSchedulesModalLimit() {
      homeScheduledModalVisibleLimit = 5;
      renderHomeSchedulesModal();
    }

    document.addEventListener('keydown', function(evt) {
      if (evt.key === 'Escape' || evt.key === 'Esc') {
        const modal = document.getElementById('modalHomeSchedules');
        if (modal && modal.classList.contains('active')) {
          closeHomeSchedulesModal();
        }
      }
    });

    function renderScheduledTimelineList(containerEl, pendingSchedules, options = {}) {
      if (!containerEl) return;
      const user = getCurrentUser();
      const escHtmlHome = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const parseIsoDate = (iso) => {
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
        const p = iso.split('-').map(Number);
        return new Date(p[0], p[1] - 1, p[2]);
      };
      const todayIso = getTodayDateString();
      const todayDt = parseIsoDate(todayIso);
      const SHORT_MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
      const visibleLimit = typeof options.visibleLimit === 'number' ? options.visibleLimit : 3;
      const onShowMore = typeof options.onShowMore === 'function' ? options.onShowMore : showMoreHomeScheduled;
      const onResetLimit = typeof options.onResetLimit === 'function' ? options.onResetLimit : resetHomeScheduledLimit;
      const onBeforeAction = typeof options.onBeforeAction === 'function' ? options.onBeforeAction : null;
      const emptyVariant = options.emptyVariant || 'card';

      if (!Array.isArray(pendingSchedules) || pendingSchedules.length === 0) {
        if (emptyVariant === 'modal') {
          containerEl.innerHTML = `<div class="home-schedules-empty-box">Nenhuma observação agendada pendente.</div>`;
        } else {
          const historicalTag = isHistoricalAcademicYear()
            ? `<span class="badge-status-neutral" style="font-size:11px; padding:4px 8px; border-radius:var(--radius-sm); color:var(--text-secondary); background:var(--background-secondary);">Ano Concluído (Consulta)</span>`
            : '';
          containerEl.innerHTML = `
            <div class="card" style="padding:14px 16px; margin-bottom:0; color:var(--text-secondary); font-size:13px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-left:4px solid var(--border);">
              <span>Nenhuma observação agendada pendente.</span>
              ${historicalTag}
            </div>
          `;
        }
        return;
      }

      const sorted = [...pendingSchedules].sort((a, b) => {
        const dtA = (a.plannedDate || '9999-99-99') + ' ' + (a.plannedTime || '00:00');
        const dtB = (b.plannedDate || '9999-99-99') + ' ' + (b.plannedTime || '00:00');
        return dtA.localeCompare(dtB);
      });
      containerEl.innerHTML = '';

      const visibleSlice = sorted.slice(0, visibleLimit);
      const isHistorical = isHistoricalAcademicYear();

      visibleSlice.forEach((s, idx) => {
        const dt = parseIsoDate(s.plannedDate);
        const dayNum = dt ? String(dt.getDate()).padStart(2, '0') : '--';
        const monthAbbr = dt ? SHORT_MONTHS[dt.getMonth()] : '---';
        const diffDays = (dt && todayDt) ? Math.round((dt - todayDt) / (1000 * 60 * 60 * 24)) : null;

        let statusKind = 'planned';
        let statusLabel = formatDateBR(s.plannedDate) || 'Sem data';
        const activeYear = (appState && appState.selectedAcademicYear) || '2026';
        const isBimExpired = typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(s.bimester, todayIso, activeYear);
        if (isBimExpired) {
          statusKind = 'overdue';
          statusLabel = 'Período encerrado';
        } else if (s.plannedDate === todayIso) {
          statusKind = 'today';
          statusLabel = 'Hoje';
        } else if (s.plannedDate && s.plannedDate < todayIso) {
          statusKind = 'overdue';
          statusLabel = `Em atraso (${formatDateBR(s.plannedDate)})`;
        } else if (diffDays === 1) {
          statusKind = 'soon';
          statusLabel = 'Amanhã';
        } else if (diffDays !== null && diffDays > 1 && diffDays <= 7) {
          statusKind = 'soon';
          statusLabel = `Em ${diffDays} dias`;
        }

        const isClassSched = s.targetType === 'turma' || user.roleKey === 'coordenador';
        const mainTitle = isClassSched ? (s.className || s.targetName) : s.targetName;

        let teachersArr = Array.isArray(s.teachers) && s.teachers.length > 0 ? s.teachers : [];
        if (isClassSched && teachersArr.length === 0 && typeof getClassesForSchool === 'function') {
          const clsObj = getClassesForSchool(s.schoolName).find(c => c.name === (s.className || s.targetName));
          if (clsObj && Array.isArray(clsObj.teachers)) teachersArr = clsObj.teachers;
        }
        const regenciaText = isClassSched
          ? (teachersArr.length > 0 ? `Regência: ${teachersArr.join(', ')}` : 'Sem regente vinculada')
          : (s.schoolName || 'Coordenação Pedagógica');

        const timeText = s.plannedTime || '08:00';
        const isLastVisible = idx === visibleSlice.length - 1;

        const row = document.createElement('div');
        row.className = `timeline-row ${idx === 0 ? 'is-next' : 'is-queued'} ${isLastVisible ? 'is-last' : ''}`;

        if (idx === 0) {
          row.innerHTML = `
            <div class="timeline-rail">
              <div class="timeline-date-chip is-${statusKind}">
                <span class="timeline-date-day">${dayNum}</span>
                <span class="timeline-date-mon">${monthAbbr}</span>
              </div>
              <span class="timeline-node is-${statusKind}"></span>
              ${!isLastVisible ? '<span class="timeline-line"></span>' : ''}
            </div>
            <div class="timeline-card is-next is-${statusKind}">
              <div class="timeline-card-top">
                <span class="timeline-status-pill is-${statusKind}">${escHtmlHome(statusLabel)} · ${escHtmlHome(timeText)}</span>
                <span class="timeline-bimester-pill">${escHtmlHome(s.bimester || '')}</span>
              </div>
              <div class="timeline-card-title">${escHtmlHome(mainTitle)}</div>
              <div class="timeline-card-sub">${escHtmlHome(regenciaText)}${user.roleKey !== 'coordenador' && s.schoolName && isClassSched ? ' · ' + escHtmlHome(s.schoolName) : ''}</div>
              <div class="timeline-card-actions">
                ${isHistorical
                  ? `<span class="timeline-readonly-pill">Ano Concluído (Consulta)</span>`
                  : isBimExpired
                    ? `<button type="button" class="btn btn-secondary timeline-start-btn" data-sched-action="edit" data-sched-id="${escHtmlHome(s.id)}">Reagendar período →</button>`
                    : `<button type="button" class="btn btn-primary timeline-start-btn" data-sched-action="start" data-sched-id="${escHtmlHome(s.id)}">Iniciar observação →</button>
                       <button type="button" class="btn btn-secondary timeline-edit-btn" data-sched-action="edit" data-sched-id="${escHtmlHome(s.id)}" aria-label="Editar agendamento" title="Editar agendamento">
                         <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                       </button>`}
              </div>
            </div>
          `;
        } else {
          const compactStatusPrefix = (statusKind === 'overdue' || statusKind === 'today' || statusKind === 'soon')
            ? `<span class="timeline-compact-status is-${statusKind}">${escHtmlHome(statusLabel)}</span> · `
            : '';
          row.innerHTML = `
            <div class="timeline-rail">
              <div class="timeline-date-chip is-compact is-${statusKind}">
                <span class="timeline-date-day">${dayNum}</span>
                <span class="timeline-date-mon">${monthAbbr}</span>
              </div>
              <span class="timeline-node is-${statusKind}"></span>
              ${!isLastVisible ? '<span class="timeline-line"></span>' : ''}
            </div>
            <div class="timeline-card is-compact is-${statusKind}">
              <button type="button" class="timeline-compact-main" data-sched-action="${isHistorical ? 'schedule' : (isBimExpired ? 'edit' : 'start')}" data-sched-id="${escHtmlHome(s.id)}">
                <div class="timeline-compact-title">${escHtmlHome(mainTitle)}</div>
                <div class="timeline-compact-meta">${compactStatusPrefix}${escHtmlHome(timeText)} · ${escHtmlHome(s.bimester || '')}</div>
                <div class="timeline-compact-sub">${escHtmlHome(regenciaText)}</div>
              </button>
              ${!isHistorical ? `
                <button type="button" class="timeline-compact-edit" data-sched-action="edit" data-sched-id="${escHtmlHome(s.id)}" aria-label="Editar agendamento" title="Editar agendamento">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                </button>
              ` : ''}
            </div>
          `;
        }

        row.querySelectorAll('[data-sched-action]').forEach(btn => {
          btn.addEventListener('click', () => {
            const action = btn.getAttribute('data-sched-action');
            const schedId = btn.getAttribute('data-sched-id');
            if (onBeforeAction) onBeforeAction();
            if (action === 'start') openSetupScreenFromSchedule(schedId);
            else if (action === 'edit') openEditScheduleModal(schedId);
            else if (action === 'schedule') navigateToTab('schedule');
          });
        });

        containerEl.appendChild(row);
      });

      const baseDefault = typeof options.defaultLimit === 'number' ? options.defaultLimit : 3;
      if (sorted.length > visibleSlice.length) {
        const remaining = sorted.length - visibleSlice.length;
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'btn btn-secondary timeline-see-all-btn';
        moreBtn.onclick = () => onShowMore();
        moreBtn.innerText = `Mostrar mais (${remaining} restante${remaining > 1 ? 's' : ''})`;
        containerEl.appendChild(moreBtn);
      } else if (visibleLimit > baseDefault && sorted.length > baseDefault) {
        const lessBtn = document.createElement('button');
        lessBtn.type = 'button';
        lessBtn.className = 'btn btn-secondary timeline-see-all-btn';
        lessBtn.onclick = () => onResetLimit();
        lessBtn.innerText = 'Mostrar menos';
        containerEl.appendChild(lessBtn);
      }
    }

    function renderHomeSchedulesModal() {
      const listEl = document.getElementById('homeSchedulesModalList');
      const countPill = document.getElementById('homeSchedulesModalCountPill');
      const subtitleEl = document.getElementById('homeSchedulesModalSubtitle');
      const addBtnEl = document.getElementById('btnAddScheduleFromModal');
      if (!listEl) return;

      const pendingSchedules = typeof getActionablePendingSchedules === 'function' ? getActionablePendingSchedules() : [];
      if (countPill) {
        countPill.innerText = String(pendingSchedules.length);
        countPill.style.display = pendingSchedules.length > 0 ? 'inline-flex' : 'none';
      }
      if (subtitleEl) {
        subtitleEl.innerText = pendingSchedules.length > 0
          ? 'Toque em um agendamento para iniciar ou editar, ou marque uma nova data.'
          : 'Nenhum agendamento previsto no momento. Você pode marcar uma nova observação.';
      }
      if (addBtnEl) {
        addBtnEl.style.display = (typeof isHistoricalAcademicYear === 'function' && isHistoricalAcademicYear()) ? 'none' : 'inline-flex';
      }

      renderScheduledTimelineList(listEl, pendingSchedules, {
        visibleLimit: homeScheduledModalVisibleLimit,
        defaultLimit: 5,
        onShowMore: showMoreHomeSchedulesModal,
        onResetLimit: resetHomeSchedulesModalLimit,
        onBeforeAction: closeHomeSchedulesModal,
        emptyVariant: 'modal'
      });
    }
```

#### 3.6.2. Atualizar `renderHomeScreen()` para usar `renderScheduledTimelineList()`, atualizar o badge do botão `#btnCoordScheduleObs` e re-renderizar `#modalHomeSchedules` se ativo (`js/features/history_notes.js`, linhas 151–319)
Localizar linhas **151–319**:
```javascript
      // Renderização dinâmica de observações agendadas pendentes na Tela Inicial (Linha do Tempo Vertical)
      const scheduledSection = document.getElementById('homeScheduledSection');
      const scheduledCardsList = document.getElementById('homeScheduledCardsList');
      const scheduledCountPill = document.getElementById('homeScheduledCountPill');
      if (scheduledSection && scheduledCardsList) {
        ...
      }
```
Substituir todo esse bloco (linhas **151–319**) por:
```javascript
      // Sincronização do indicador numérico no botão "Agendar observação" do primeiro quadro (Visão Coordenadora Mobile)
      const pendingSchedulesAll = typeof getActionablePendingSchedules === 'function' ? getActionablePendingSchedules() : [];
      const coordSchedCountPill = document.getElementById('btnCoordScheduleCountPill');
      const coordSchedSubtextMobile = document.getElementById('btnCoordScheduleSubtextMobile');
      if (coordSchedCountPill) {
        coordSchedCountPill.innerText = String(pendingSchedulesAll.length);
        coordSchedCountPill.style.display = (isCoord && pendingSchedulesAll.length > 0) ? 'inline-flex' : 'none';
      }
      if (coordSchedSubtextMobile) {
        coordSchedSubtextMobile.innerText = pendingSchedulesAll.length > 0
          ? `${pendingSchedulesAll.length} ${pendingSchedulesAll.length === 1 ? 'prevista' : 'previstas'} · Ver agenda ou marcar nova`
          : 'Ver agenda ou marcar nova';
      }
      if (document.getElementById('modalHomeSchedules')?.classList.contains('active')) {
        renderHomeSchedulesModal();
      }

      // Renderização dinâmica de observações agendadas pendentes na Tela Inicial (Linha do Tempo Vertical - Desktop)
      const scheduledSection = document.getElementById('homeScheduledSection');
      const scheduledCardsList = document.getElementById('homeScheduledCardsList');
      const scheduledCountPill = document.getElementById('homeScheduledCountPill');
      if (scheduledSection && scheduledCardsList) {
        if (isGestao || user.roleKey === 'pendente' || user.roleKey === 'professora' || (user.roleKey === 'formador' && !secondaryOn)) {
          scheduledSection.style.display = 'none';
        } else {
          const pendingSchedules = pendingSchedulesAll;
          if (isCoord && pendingSchedules.length === 0) {
            scheduledSection.style.display = 'none';
            scheduledCardsList.innerHTML = '';
            if (scheduledCountPill) {
              scheduledCountPill.innerText = '0';
              scheduledCountPill.style.display = 'none';
            }
          } else {
            scheduledSection.style.display = 'block';
            if (scheduledCountPill) {
              scheduledCountPill.innerText = String(pendingSchedules.length);
              scheduledCountPill.style.display = pendingSchedules.length > 0 ? 'inline-flex' : 'none';
            }
            renderScheduledTimelineList(scheduledCardsList, pendingSchedules, {
              visibleLimit: homeScheduledVisibleLimit,
              defaultLimit: 3,
              onShowMore: showMoreHomeScheduled,
              onResetLimit: resetHomeScheduledLimit,
              emptyVariant: 'card'
            });
          }
        }
      }
```

---

## 4. Critérios de Aceite e Roteiro de Teste / Validação

### Critérios de Aceite
1. **Fixação dos Dois Botões na Visão Mobile (`<= 859px`):**
   - Ao rolar a `#screenHome` no celular (`360×640`, `390×844` ou qualquer largura `<= 859px`), `#homeWelcomeStrip` com os botões **Nova observação** (`#btnNewObsHero`) e **Agendar observação** (`#btnCoordScheduleObs`) permanece fixo (`position: sticky; top: 64px; z-index: 85`) logo abaixo da `.navbar`.
   - Nenhum ancestral de `#homeWelcomeStrip` possui `overflow: hidden` ou `transform` persistente.
2. **Divisão Clara Entre o Quadro Fixo e os Cartões de Navegação:**
   - `#homeWelcomeStrip` mantém fundo branco opaco (`--bg-surface`), borda inferior (`1.5px solid var(--border-rule)`), sombra suave (`var(--shadow-panel)`) e espaçamento inferior de `18px` sobre `--bg-ground` antes de `#coordinatorHomeHub` (*Dados*, *Histórico*, *Feedback e Apoio*, *Escola*), impedindo sobreposição visual durante a rolagem.
   - Alvos de toque confortáveis (`min-height: 54px` em `<= 639px`), sem overflow horizontal.
3. **Modal de Próximos Agendamentos Previstos no Botão de Agendamentos:**
   - Na visão mobile (`<= 859px`), `#homeScheduledSection` fica oculto na Home (`display: none !important`).
   - `#btnCoordScheduleObs` exibe o badge numérico `#btnCoordScheduleCountPill` com a quantidade de agendamentos previstos (quando `> 0`) e subtítulo dinâmico.
   - Clicar em `#btnCoordScheduleObs` no celular abre `#modalHomeSchedules` como bottom sheet com a lista cronológica de próximos agendamentos (`Iniciar observação →`, `Editar`, paginação), botão **Agendar nova observação** (que abre `#modalAddSchedule`) e botão **Calendário** (que abre `#modalHomeCalendar`).
   - Quando em ano histórico (`2025`), `#btnCoordScheduleObs` permanece bloqueado com toast informativo.
4. **Integridade do Desktop e Outros Perfis:**
   - Em desktop (`>= 860px`), `#homeWelcomeStrip` não fica sticky, `#homeScheduledSection` continua operando normalmente quando há pendências e `formador` / `nucleo_ei` permanecem isolados.

### Roteiro de Verificação na Etapa 2
1. `node --check js/core/rbac.js && node --check js/features/history_notes.js && node --check js/audit/audit_engine.js`
2. `python3 audit_platform.py --check-syntax`
3. Espelhar todos os arquivos modificados para `firebase_deploy/public/` e salvar backup em `intermediárias/aplicativo_v1.86_home_mobile_fixa_modal_agendamentos.html`.
4. Atualizar `CHANGELOG.md` e `#modalChangelog` em `index.html`.
5. `git fetch origin main` → `git log HEAD..origin/main --oneline` → commit semântico e `git push origin main`.
6. `python3 audit_platform.py --silent-on-success` (100% dos 12 módulos aprovados em Chrome headless).

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

### `audit_platform.py`
- **Sem alterações nem exclusões necessárias no script Python:** o orquestrador `audit_platform.py` já executa `--check-syntax` e toda a suíte modular em `js/audit/audit_engine.js`.

### `js/audit/audit_engine.js` — Módulo 12 (`navegacao_layout`)
1. **Inclusão — Validação do Modal de Próximos Agendamentos e Regras Mobile da Home (Versão 1.86)** (inserir logo após a linha 4407, antes da checagem de versão no `#modalChangelog`):
   - Verificar existência no DOM de `#modalHomeSchedules`, `#homeSchedulesModalList`, `#btnAddScheduleFromModal`, `#btnOpenCalFromSchedulesModal` e `#btnCoordScheduleCountPill`.
   - Com a usuária `mariana` na tela `home`:
     - Abrir explicitamente `openHomeSchedulesModal()`, confirmar classe `active` em `#modalHomeSchedules`, validar ausência de emojis (`bannedHomeEmojis`) e ausência do termo `"visita"` (conformidade Pilar 6) no título e corpo de `#modalHomeSchedules`.
     - Testar encadeamento `openCalendarFromHomeSchedulesModal()`: confirmar que `#modalHomeSchedules` fechou e `#modalHomeCalendar` abriu (`active`), fechando `#modalHomeCalendar` em seguida.
     - Testar encadeamento `addScheduleFromHomeSchedulesModal()`: confirmar que `#modalHomeSchedules` fechou e `#modalAddSchedule` abriu (`active`), fechando `#modalAddSchedule` em seguida.
     - Simular cenário com agendamento pendente temporário (ou usar existente no estado de teste, limpando se criado) e confirmar que `#btnCoordScheduleCountPill.innerText` reflete exatamente `getActionablePendingSchedules().length` e que `#homeSchedulesModalList .timeline-row` é renderizado sem emojis.
     - Verificar que a regra CSS de `css/02_layout.css` e `css/01_variables.css` mantém `overflow-x: clip` no `html`/`body` (sem regressão para `overflow: hidden` que quebraria `position: sticky`) e que `#screenHome` não possui `transform` persistente após renderização.
2. **Alteração — Validação da Versão Atual no `#modalChangelog` (`js/audit/audit_engine.js`, linhas 4409–4413):**
   - Atualizar a verificação de `'Versão 1.85'` para `'Versão 1.86'` e o log para `'Asserção de Integridade do Registro da Versão 1.86 (v8.2.52)'`.
3. **Exclusões:**
   - Nenhuma asserção existente deve ser removida (as asserções da `v1.77` em `handleCoordHomeScheduleClick()` no ano histórico `2025` e da `v1.85` em `#homeScheduledSection` quando `0` continuam 100% compatíveis e ativas).
