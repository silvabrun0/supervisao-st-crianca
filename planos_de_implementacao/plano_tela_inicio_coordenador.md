# Plano de Implementação: Tela de Início Simplificada e Guiada para a Visão do Coordenador

> **Status:** Planejado (Etapa 1 — O Arquiteto)  
> **Versão Alvo:** 1.85 (`v8.2.51`)  
> **Público-alvo principal:** Coordenação Pedagógica (`user.roleKey === 'coordenador'`), com foco em usuários com pouca familiaridade tecnológica  
> **Padrão Visual Obrigatório:** Hallmark Design Standard (tokens `:root`, alto contraste, sentenças em sentence case, sem `transition: all`, sem emojis, `:focus-visible` instantâneo e `prefers-reduced-motion`)

---

## 0. Diretriz de Execução (Leitura Obrigatória na Etapa 2)

Antes de aplicar qualquer alteração em código, o agente executor (**Etapa 2 — Operário**) **DEVE obrigatoriamente** ler integralmente:
1. `AGENTS.md`
2. `WORKFLOW_MACOS.md` (e `WORKFLOW.md`)
3. `.agents/skills/execucao-operario/SKILL.md`

### Travas Críticas da Etapa 2
- **Fidelidade ao Plano:** Executar exatamente os passos da Seção 3, sem refatorações fora de escopo e sem alterar a experiência de outros perfis (`formador`, `nucleo_ei`, `professora`, `gestor`, `suprimentos`).
- **Proibição de Chrome Interativo:** Nunca abrir o Google Chrome gráfico ou `/browser`; utilizar exclusivamente `python3 audit_platform.py --silent-on-success` após o push.
- **Dupla Checagem:** Reler todas as porções alteradas após salvar para confirmar integridade.
- **Blindagem Sintática Pré-Voo Obrigatória:** Executar `python3 audit_platform.py --check-syntax` (e `node --check` nos arquivos JS editados) antes de qualquer commit/deploy.
- **Backup Intermediário:** Salvar snapshot em `intermediárias/aplicativo_v1.85_tela_inicio_coordenador.html`.
- **Changelog Duplo:** Atualizar sequencialmente para a **Versão 1.85 (`v8.2.51`)** em `CHANGELOG.md` e no modal `#modalChangelog` em `index.html`.
- **Espelhamento Firebase:** Sincronizar simultaneamente todos os arquivos alterados para `firebase_deploy/public/` (`index.html`, `css/02_layout.css`, `js/core/rbac.js`, `js/features/history_notes.js`, `js/services/export_backup.js`, `js/audit/audit_engine.js`).
- **Concorrência Pré-Push:** Executar `git fetch origin main` e `git log HEAD..origin/main --oneline` (aplicar `git pull --rebase origin main` se houver commits remotos), depois commit semântico e `git push origin main`.
- **Auditoria Pós-Deploy:** Executar `python3 audit_platform.py --silent-on-success` imediatamente após o push e reportar apenas em caso de falha.

---

## 1. Diagnóstico e Contexto

### Cenário Atual (`#screenHome` na visão `coordenador`)
Atualmente, ao entrar na plataforma como Coordenadora Pedagógica (`user.roleKey === 'coordenador'`), a Tela de Início (`#screenHome` → `#homeStandardView`) apresenta:
1. Uma faixa estreita de boas-vindas (`.home-welcome-strip`) com o botão `#btnNewObsHero` (`Nova observação`) posicionado à direita.
2. A seção `#homeDraftsSection` (*"Meus rascunhos (0)"*), que permanece visível mesmo quando não há rascunhos, exibindo uma caixa vazia (*"Nenhum rascunho em andamento."*).
3. A seção `#homeScheduledSection` (*"Próximas observações"*), que permanece visível mesmo quando não há agendamentos pendentes, exibindo *"Nenhuma observação agendada pendente."* com botões compactos (`Calendário` e `+ Agendar`).
4. As áreas principais da barra superior no desktop (`.desktop-nav`) — **Dados**, **Histórico**, **Feedback e Apoio** e **Escola** — aparecem apenas em abas pequenas no cabeçalho superior (e, no celular, `Feedback e Apoio` sequer aparece na barra inferior de 4 ícones).

Para usuárias com pouca habilidade tecnológica, essa organização gera três dificuldades práticas:
- Abas pequenas no topo passam despercebidas ou exigem saber "onde procurar" cada função;
- Caixas vazias (*"Nenhum rascunho"*, *"Nenhuma observação agendada"*) poluem a tela inicial e competem com o que realmente importa;
- O botão de agendar observação fica pequeno e secundário dentro da seção de cronograma.

### Resultado Esperado (Tela Inicial Guiada do Coordenador)
Transformar a Tela de Início (`#screenHome`) **exclusivamente para o perfil `coordenador`** em um **painel inicial simples, direto e de fácil visualização**, composto por:
1. **Bloco Principal — Botões de Nova Observação (Destaque Máximo):**
   - **Nova observação** (`#btnNewObsHero`): botão-cartão grande em azul institucional (`--brand-primary`), altura mínima confortável (`>= 68px`), ícone `+` destacado, título grande (`17px–18px`) e subtítulo em linguagem cotidiana (*"Iniciar observação de uma turma agora"*). Preserva integralmente `id="btnNewObsHero"`, `id="btnNewObsText"` (`"Nova observação"`) e `handleNewObsButtonClick()` (que abre a escolha prévia de agendadas se houver, ou vai direto ao setup).
   - **Agendar observação** (`#btnCoordScheduleObs`): botão-cartão secundário nítido ao lado (abaixo no celular), ícone de calendário, título claro (`"Agendar observação"`) e subtítulo (*"Marcar data e horário na agenda"*), acionando `openAddScheduleModal()` com a mesma trava de ano letivo histórico.
2. **Bloco Principal — Opções da Barra Superior (`#coordinatorHomeHub`):**
   - Grade 2×2 no computador/tablet (`minmax(0, 1fr)` em 1 coluna no celular `< 640px`), exibindo em formato de **botões-cartões grandes (`>= 88px` de altura)** exatamente as **4 áreas de destino da barra superior** do coordenador, usando os mesmos rótulos e ícones vetoriais SVG da `.desktop-nav` para criar reconhecimento imediato:
     1. **Dados** (`navigateToTab('indicators')`) — *"Ver gráficos, médias e resultados da escola"*
     2. **Histórico** (`navigateToTab('history')`) — *"Consultar observações feitas e ocorrências"*
     3. **Feedback e Apoio** (`navigateToTab('supportFeedback')`) — *"Preparar devolutivas e plano de apoio às docentes"*
     4. **Escola** (`navigateToTab('opManagement')`) — *"Gerenciar turmas, professoras e dados da unidade"*
3. **Limpeza Condicional de Ruído Visual:**
   - Para `coordenador`, `#homeDraftsSection` **só é exibido quando `drafts.length > 0`** (para que nenhuma observação iniciada fique inacessível), ficando oculto (`display: none`) quando vazio.
   - Para `coordenador`, `#homeScheduledSection` **só é exibido quando `pendingSchedules.length > 0`** (abaixo da grade principal), ficando oculto (`display: none`) quando vazio.
   - A barra superior (`.desktop-nav`) é **100% preservada** em todas as telas e para todos os perfis, mantendo intactas todas as regras de RBAC e navegação rápida para quem já domina o cabeçalho.
4. **Visibilidade imediata sem rolagem (`1280×800`):**
   - Saudação, botões de Nova Observação e os 4 cartões das opções da barra superior cabem integralmente na primeira dobra (`1280×800`) sem rolagem vertical.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo Principal | Espelho Firebase (`firebase_deploy/public/`) | Natureza da Alteração |
| :--- | :--- | :--- |
| `index.html` | `firebase_deploy/public/index.html` | Atualização de `#homeWelcomeStrip` (inclusão de `#homeCoordWelcomeHint`, subtítulo `#btnNewObsSubtext` e botão `#btnCoordScheduleObs`), adição da seção `#coordinatorHomeHub` com os 4 botões grandes correspondentes à barra superior, bump de query string (`?v=2.04` / `?v=2.16` / `?v=2.17`) e registro da **Versão 1.85 (`v8.2.51`)** em `#modalChangelog`. |
| `css/02_layout.css` | `firebase_deploy/public/css/02_layout.css` | Novos estilos escopados em `.is-coordinator-home` e `.coord-home-hub` / `.coord-hub-grid` / `.coord-hub-card` 100% baseados nos tokens de `css/01_variables.css`, sem `transition: all`, sem `all-caps`, sem emojis, com `:focus-visible` e `prefers-reduced-motion: reduce`. |
| `js/core/rbac.js` | `firebase_deploy/public/js/core/rbac.js` | Em `executeLogout()` e `applyUserRoleUI()`, reset e controle de visibilidade de `#coordinatorHomeHub`, `#homeCoordWelcomeHint`, `#btnCoordScheduleObs` e da classe `.is-coordinator-home` em `#homeStandardView`. |
| `js/features/history_notes.js` | `firebase_deploy/public/js/features/history_notes.js` | Nova função `handleCoordHomeScheduleClick()` e atualização de `renderHomeScreen()` para ativar o hub do coordenador, ocultar `#homeDraftsSection` e `#homeScheduledSection` quando vazios para `coordenador`, e sincronizar estado de ano histórico em `#btnCoordScheduleObs`. |
| `js/services/export_backup.js` | `firebase_deploy/public/js/services/export_backup.js` | Em `renderGlobalAcademicYearSelector()`, espelhar o estado `aria-disabled` / visual de ano histórico também em `#btnCoordScheduleObs`. |
| `js/audit/audit_engine.js` | `firebase_deploy/public/js/audit/audit_engine.js` | Atualização do Módulo 12 (`navegacao_layout`) com asserções E2E da nova Home do Coordenador, isolamento dos demais perfis, verificação anti-emoji e atualização da checagem de versão no `#modalChangelog` (`Versão 1.85`). |
| `CHANGELOG.md` | — | Adição da linha da **Versão 1.85** na tabela executiva e seção detalhada correspondente. |

> **Observação Arquitetural:** Os arquivos `js/core/navigation.js` e `js/core/state.js` **não** precisam de alteração, pois todas as rotas acionadas (`handleNewObsButtonClick()`, `openAddScheduleModal()`, `navigateToTab('indicators'|'history'|'supportFeedback'|'opManagement')`) já existem e possuem guarda RBAC completa.

---

## 3. Especificação de Implementação Passo a Passo

### Passo 3.1 — Estrutura HTML da Tela Inicial e Changelog (`index.html`)

#### 3.1.1. Atualizar cache-busting de CSS no `<head>` (`index.html`, linhas 15–21)
Localizar:
```html
  <link rel="stylesheet" href="css/02_layout.css?v=2.03">
```
Substituir por:
```html
  <link rel="stylesheet" href="css/02_layout.css?v=2.04">
```

#### 3.1.2. Atualizar `#homeStandardView` e inserir `#coordinatorHomeHub` (`index.html`, linhas 153–172)
Localizar exatamente o bloco:
```html
      <div id="homeStandardView">
        
      <div class="hero-banner home-welcome-strip" id="homeWelcomeStrip">
        <div class="home-welcome-identity">
          <div class="home-welcome-top-row">
            <h2 class="home-welcome-greeting-main" id="homeGreeting">Olá, Mariana!</h2>
            <span class="home-welcome-cycle-pill" id="homeCyclePill" style="display:none;"></span>
          </div>
        </div>
        <div class="home-welcome-cta-wrap">
          <button class="btn hero-btn home-primary-cta" id="btnNewObsHero" onclick="handleNewObsButtonClick()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span id="btnNewObsText">Nova observação</span>
          </button>
        </div>
      </div>

      <!-- Dashboard Executivo do Polo (Formadora) -->
      <div id="formadoraHomeDashboard" style="display:none; margin-bottom:24px;"></div>
```

Substituir integralmente por:
```html
      <div id="homeStandardView">
        
      <div class="hero-banner home-welcome-strip" id="homeWelcomeStrip">
        <div class="home-welcome-identity">
          <div class="home-welcome-top-row">
            <h2 class="home-welcome-greeting-main" id="homeGreeting">Olá, Mariana!</h2>
            <span class="home-welcome-cycle-pill" id="homeCyclePill" style="display:none;"></span>
          </div>
          <p class="home-coord-welcome-hint" id="homeCoordWelcomeHint" style="display:none;">Escolha abaixo o que você deseja fazer agora:</p>
        </div>
        <div class="home-welcome-cta-wrap">
          <button type="button" class="btn hero-btn home-primary-cta" id="btnNewObsHero" onclick="handleNewObsButtonClick()">
            <span class="coord-cta-icon-box" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </span>
            <span class="coord-cta-text-group">
              <span id="btnNewObsText">Nova observação</span>
              <span class="coord-cta-subtext" id="btnNewObsSubtext">Iniciar observação de uma turma agora</span>
            </span>
          </button>
          <button type="button" class="btn btn-secondary coord-schedule-cta" id="btnCoordScheduleObs" onclick="handleCoordHomeScheduleClick()" style="display:none;">
            <span class="coord-cta-icon-box is-secondary" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="12" y1="14" x2="12" y2="18"/><line x1="10" y1="16" x2="14" y2="16"/></svg>
            </span>
            <span class="coord-cta-text-group">
              <span class="coord-cta-title">Agendar observação</span>
              <span class="coord-cta-subtext">Marcar data e horário na agenda</span>
            </span>
          </button>
        </div>
      </div>

      <!-- Hub Guiado de Acesso Rápido (Visão Coordenadora — Opções da Barra Superior) -->
      <section id="coordinatorHomeHub" class="coord-home-hub" aria-labelledby="coordHomeHubTitle" style="display:none;">
        <div class="coord-home-hub-header">
          <h3 class="coord-home-hub-title" id="coordHomeHubTitle">Outras áreas da plataforma</h3>
          <p class="coord-home-hub-subtitle">As mesmas opções da barra superior, em botões maiores:</p>
        </div>
        <div class="coord-hub-grid" role="navigation" aria-label="Opções principais da coordenação">
          <button type="button" class="coord-hub-card" id="coordHubBtnIndicators" onclick="navigateToTab('indicators')">
            <span class="coord-hub-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            </span>
            <span class="coord-hub-body">
              <span class="coord-hub-title">Dados</span>
              <span class="coord-hub-desc">Ver gráficos, médias e resultados da escola</span>
            </span>
            <span class="coord-hub-chevron" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </button>

          <button type="button" class="coord-hub-card" id="coordHubBtnHistory" onclick="navigateToTab('history')">
            <span class="coord-hub-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </span>
            <span class="coord-hub-body">
              <span class="coord-hub-title">Histórico</span>
              <span class="coord-hub-desc">Consultar observações feitas e ocorrências</span>
            </span>
            <span class="coord-hub-chevron" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </button>

          <button type="button" class="coord-hub-card" id="coordHubBtnSupportFeedback" onclick="navigateToTab('supportFeedback')">
            <span class="coord-hub-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="9" y1="10" x2="15" y2="10"/><line x1="9" y1="14" x2="13" y2="14"/></svg>
            </span>
            <span class="coord-hub-body">
              <span class="coord-hub-title">Feedback e Apoio</span>
              <span class="coord-hub-desc">Preparar devolutivas e plano de apoio às docentes</span>
            </span>
            <span class="coord-hub-chevron" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </button>

          <button type="button" class="coord-hub-card" id="coordHubBtnSchool" onclick="navigateToTab('opManagement')">
            <span class="coord-hub-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M3 7l9-4 9 4v14M9 21V9h6v12"/></svg>
            </span>
            <span class="coord-hub-body">
              <span class="coord-hub-title">Escola</span>
              <span class="coord-hub-desc">Gerenciar turmas, professoras e dados da unidade</span>
            </span>
            <span class="coord-hub-chevron" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </button>
        </div>
      </section>

      <!-- Dashboard Executivo do Polo (Formadora) -->
      <div id="formadoraHomeDashboard" style="display:none; margin-bottom:24px;"></div>
```

#### 3.1.3. Atualizar versão nos scripts carregados (`index.html`, linhas 6749–6769)
Atualizar as query strings dos arquivos alterados:
- `js/core/rbac.js?v=2.03` → `js/core/rbac.js?v=2.04`
- `js/features/history_notes.js?v=2.15` → `js/features/history_notes.js?v=2.16`
- `js/services/export_backup.js?v=2.16` → `js/services/export_backup.js?v=2.17`
- `js/audit/audit_engine.js?v=2.15` → `js/audit/audit_engine.js?v=2.16`

#### 3.1.4. Inserir bloco da Versão 1.85 no `#modalChangelog` (`index.html`, logo acima da Versão 1.84, linha 2003)
```html
      <!-- VERSÃO 1.85 - TELA DE INÍCIO SIMPLIFICADA E GUIADA PARA COORDENAÇÃO -->
      <div style="margin-bottom:20px; border-left:3px solid var(--primary); padding-left:14px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:14px; font-weight:800; color:var(--primary-dark);">Versão 1.85 · v8.2.51</span>
          <span style="font-size:11px; background:#EFF6FF; color:var(--primary); padding:2px 8px; border-radius:12px; font-weight:700;">02/12/2026</span>
        </div>
        <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
          Tela de Início Guiada e de Alta Legibilidade para a Coordenação Pedagógica:
        </div>
        <ul style="font-size:12px; color:var(--text-primary); margin-top:8px; line-height:1.6; padding-left:16px;">
          <li><strong>Botões de Observação em Destaque:</strong> Ações <em>Nova observação</em> e <em>Agendar observação</em> ampliadas, com subtítulos objetivos e alvos de clique/toque generosos.</li>
          <li><strong>Espelhamento das Opções da Barra Superior:</strong> Grade 2×2 de cartões grandes para <em>Dados</em>, <em>Histórico</em>, <em>Feedback e Apoio</em> e <em>Escola</em> diretamente na página inicial da coordenação.</li>
          <li><strong>Redução de Ruído Visual:</strong> Seções de rascunhos e próximas observações só são exibidas na visão da coordenação quando houver itens pendentes, evitando quadros vazios.</li>
        </ul>
      </div>
```

---

### Passo 3.2 — Estilos Hallmark da Nova Home do Coordenador (`css/02_layout.css`)

Localizar em `css/02_layout.css` as linhas **253–283** (logo após `.home-primary-cta` e seu `@media (max-width: 859px)`):
```css
    .home-welcome-cta-wrap {
      flex-shrink: 0;
    }
    .home-primary-cta {
      min-height: 44px;
      padding: 10px 18px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
    }
    @media (max-width: 859px) {
      .home-welcome-strip {
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
        margin: -24px -20px 20px -20px;
        padding: 16px 20px 18px 20px;
        border-radius: 0;
        border-left: none;
        border-right: none;
        border-top: none;
      }
      .home-welcome-cta-wrap {
        width: 100%;
      }
      .home-primary-cta {
        width: 100%;
        min-height: 46px;
      }
    }
```

Logo após a linha 282 (mantendo intactas as regras padrão usadas pelos demais perfis), adicionar o seguinte bloco CSS escopado em `.is-coordinator-home` e `.coord-home-hub`:

```css
    /* Subtextos ocultos fora da visão guiada da coordenação */
    .coord-cta-icon-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .coord-cta-text-group {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      text-align: left;
      min-width: 0;
    }
    .coord-cta-subtext {
      display: none;
    }

    /* =========================================================================
       VISÃO COORDENADOR — TELA INICIAL DE ALTA LEGIBILIDADE (HALLMARK)
       ========================================================================= */
    .is-coordinator-home .home-welcome-strip {
      flex-direction: column;
      align-items: stretch;
      gap: 16px;
      padding: 22px 24px;
      margin-bottom: 24px;
    }
    .is-coordinator-home .home-welcome-greeting-main {
      font-size: 23px;
      line-height: 1.25;
      overflow-wrap: break-word;
      min-width: 0;
    }
    .home-coord-welcome-hint {
      margin: 6px 0 0 0;
      font-size: 14.5px;
      line-height: 1.45;
      color: var(--ink-body);
      font-weight: 500;
    }
    .is-coordinator-home .home-welcome-cta-wrap {
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
      gap: 14px;
      width: 100%;
    }
    .is-coordinator-home .home-primary-cta,
    .is-coordinator-home .coord-schedule-cta {
      width: 100%;
      min-height: 72px;
      padding: 14px 18px;
      border-radius: var(--radius-lg);
      justify-content: flex-start;
      gap: 14px;
      white-space: normal;
      box-sizing: border-box;
      transition: background-color var(--dur-fast) var(--ease-standard),
                  border-color var(--dur-fast) var(--ease-standard),
                  box-shadow var(--dur-fast) var(--ease-standard),
                  transform var(--dur-fast) var(--ease-standard);
    }
    .is-coordinator-home .home-primary-cta:active,
    .is-coordinator-home .coord-schedule-cta:active {
      transform: scale(0.99);
    }
    .is-coordinator-home .coord-cta-icon-box {
      width: 44px;
      height: 44px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.18);
      color: var(--brand-primary-ink);
    }
    .is-coordinator-home .coord-cta-icon-box.is-secondary {
      background: var(--brand-accent-tint);
      color: var(--brand-accent-ink);
      border: 1px solid var(--sem-blue-border);
    }
    .is-coordinator-home #btnNewObsText,
    .is-coordinator-home .coord-cta-title {
      font-size: 17px;
      font-weight: 700;
      line-height: 1.25;
      display: block;
    }
    .is-coordinator-home .coord-cta-subtext {
      display: block;
      font-size: 13px;
      font-weight: 500;
      line-height: 1.35;
      margin-top: 2px;
      opacity: 0.92;
    }
    .is-coordinator-home .coord-schedule-cta {
      background: var(--bg-surface);
      border: 1.5px solid var(--border-rule);
      color: var(--ink-primary);
      box-shadow: var(--shadow-hairline);
    }
    .is-coordinator-home .coord-schedule-cta:hover {
      background: var(--brand-accent-tint);
      border-color: var(--brand-primary);
      color: var(--ink-primary);
      box-shadow: var(--shadow-panel);
    }
    .is-coordinator-home .coord-schedule-cta .coord-cta-subtext {
      color: var(--ink-body);
    }
    .is-coordinator-home .coord-schedule-cta:focus-visible {
      outline: 2px solid var(--border-focus);
      outline-offset: 2px;
    }

    /* Hub das Opções da Barra Superior */
    .coord-home-hub {
      margin-bottom: 24px;
    }
    .coord-home-hub-header {
      margin-bottom: 14px;
    }
    .coord-home-hub-title {
      margin: 0;
      font-size: 17px;
      font-weight: 700;
      color: var(--ink-primary);
      line-height: 1.3;
      overflow-wrap: break-word;
      min-width: 0;
    }
    .coord-home-hub-subtitle {
      margin: 3px 0 0 0;
      font-size: 13.5px;
      color: var(--ink-body);
      line-height: 1.4;
    }
    .coord-hub-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    .coord-hub-card {
      width: 100%;
      min-height: 92px;
      padding: 16px 18px;
      background: var(--bg-surface);
      border: 1.5px solid var(--border-rule);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-hairline);
      display: flex;
      align-items: center;
      gap: 14px;
      text-align: left;
      cursor: pointer;
      color: var(--ink-primary);
      font-family: inherit;
      box-sizing: border-box;
      transition: background-color var(--dur-fast) var(--ease-standard),
                  border-color var(--dur-fast) var(--ease-standard),
                  box-shadow var(--dur-fast) var(--ease-standard),
                  transform var(--dur-fast) var(--ease-standard);
    }
    .coord-hub-card:hover {
      background: var(--brand-accent-tint);
      border-color: var(--brand-primary);
      box-shadow: var(--shadow-panel);
      transform: translateY(-1px);
    }
    .coord-hub-card:active {
      transform: scale(0.99);
    }
    .coord-hub-card:focus-visible {
      outline: 2px solid var(--border-focus);
      outline-offset: 2px;
    }
    .coord-hub-icon {
      width: 48px;
      height: 48px;
      border-radius: var(--radius-md);
      background: var(--brand-accent-tint);
      border: 1px solid var(--sem-blue-border);
      color: var(--brand-primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: background-color var(--dur-fast) var(--ease-standard),
                  color var(--dur-fast) var(--ease-standard),
                  border-color var(--dur-fast) var(--ease-standard);
    }
    .coord-hub-card:hover .coord-hub-icon {
      background: var(--brand-primary);
      border-color: var(--brand-primary);
      color: var(--brand-primary-ink);
    }
    .coord-hub-body {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
      flex: 1;
    }
    .coord-hub-title {
      font-size: 16.5px;
      font-weight: 700;
      color: var(--ink-primary);
      line-height: 1.25;
      overflow-wrap: break-word;
      min-width: 0;
    }
    .coord-hub-desc {
      font-size: 13.5px;
      font-weight: 500;
      color: var(--ink-body);
      line-height: 1.4;
      overflow-wrap: break-word;
    }
    .coord-hub-chevron {
      color: var(--ink-muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: color var(--dur-fast) var(--ease-standard),
                  transform var(--dur-fast) var(--ease-standard);
    }
    .coord-hub-card:hover .coord-hub-chevron {
      color: var(--brand-primary);
      transform: translateX(2px);
    }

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

---

### Passo 3.3 — Controle RBAC e Reset de Logout (`js/core/rbac.js`)

#### 3.3.1. Em `executeLogout()` (`js/core/rbac.js`, linhas 500–508)
Localizar:
```javascript
      const heroBtn = document.getElementById('btnNewObsHero');
      if (heroBtn) heroBtn.style.display = 'none';
```
Logo após essas linhas, adicionar o reset dos novos elementos da visão coordenador:
```javascript
      const homeStandardView = document.getElementById('homeStandardView');
      if (homeStandardView) homeStandardView.classList.remove('is-coordinator-home');
      const coordHomeHub = document.getElementById('coordinatorHomeHub');
      if (coordHomeHub) coordHomeHub.style.display = 'none';
      const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
      if (coordSchedBtn) coordSchedBtn.style.display = 'none';
      const coordHintEl = document.getElementById('homeCoordWelcomeHint');
      if (coordHintEl) coordHintEl.style.display = 'none';
```

#### 3.3.2. Em `applyUserRoleUI()` — Reset Global (`js/core/rbac.js`, linhas 781–796)
Localizar:
```javascript
      if (heroBtn) heroBtn.style.display = 'none';
```
Logo após essa linha (antes dos `if (user.roleKey === ...)`), adicionar:
```javascript
      const homeStandardView = document.getElementById('homeStandardView');
      const coordHomeHub = document.getElementById('coordinatorHomeHub');
      const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
      const coordHintEl = document.getElementById('homeCoordWelcomeHint');
      if (homeStandardView) homeStandardView.classList.remove('is-coordinator-home');
      if (coordHomeHub) coordHomeHub.style.display = 'none';
      if (coordSchedBtn) coordSchedBtn.style.display = 'none';
      if (coordHintEl) coordHintEl.style.display = 'none';
```

#### 3.3.3. Em `applyUserRoleUI()` — Bloco `coordenador` (`js/core/rbac.js`, linhas 822–825)
Localizar:
```javascript
        if (deskTabHomeLabel) deskTabHomeLabel.innerText = "Início";
        heroBtn.style.display = 'inline-flex';
        heroBtnText.innerText = 'Nova observação';
```
Substituir por:
```javascript
        if (deskTabHomeLabel) deskTabHomeLabel.innerText = "Início";
        heroBtn.style.display = 'inline-flex';
        heroBtnText.innerText = 'Nova observação';
        if (homeStandardView) homeStandardView.classList.add('is-coordinator-home');
        if (coordHomeHub) coordHomeHub.style.display = 'block';
        if (coordSchedBtn) coordSchedBtn.style.display = 'inline-flex';
        if (coordHintEl) coordHintEl.style.display = 'block';
```

---

### Passo 3.4 — Lógica de Renderização da Home e Ação de Agendamento (`js/features/history_notes.js`)

#### 3.4.1. Criar `handleCoordHomeScheduleClick()` (logo antes de `renderHomeScreen()`, linha 50 de `js/features/history_notes.js`)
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

#### 3.4.2. Atualizar `renderHomeScreen()` (`js/features/history_notes.js`, linhas 71–156)
Localizar o bloco que controla `homeStandardView`, `draftsSection` e `scheduledSection`:
1. Logo após `const isGestao = isNucleoEI(user);` (linhas 71–80), adicionar o controle dos elementos do Hub do Coordenador:
```javascript
      const isCoord = user.roleKey === 'coordenador';
      const coordHomeHub = document.getElementById('coordinatorHomeHub');
      const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
      const coordHintEl = document.getElementById('homeCoordWelcomeHint');

      if (homeStandardView) {
        homeStandardView.style.display = isGestao ? 'none' : 'block';
        homeStandardView.classList.toggle('is-coordinator-home', isCoord);
      }
      if (coordHomeHub) coordHomeHub.style.display = isCoord ? 'block' : 'none';
      if (coordSchedBtn) coordSchedBtn.style.display = isCoord ? 'inline-flex' : 'none';
      if (coordHintEl) coordHintEl.style.display = isCoord ? 'block' : 'none';
```
*(Substituindo a linha única anterior `if (homeStandardView) homeStandardView.style.display = isGestao ? 'none' : 'block';`.)*

2. Atualizar a visibilidade de `draftsSection` (linhas 108–115):
Localizar:
```javascript
      // Visibilidade de Rascunhos e Card de Gestão Operacional
      if (draftsSection) {
        if (isGestao || (user.roleKey === 'formador' && !secondaryOn) || user.roleKey === 'pendente' || user.roleKey === 'professora') {
          draftsSection.style.display = 'none';
        } else {
          draftsSection.style.display = 'block';
        }
      }
```
Substituir por:
```javascript
      // Visibilidade de Rascunhos e Card de Gestão Operacional
      // Na visão do coordenador, rascunhos só ocupam tela quando houver rascunho ativo (zero caixas vazias)
      if (draftsSection) {
        if (isGestao || (user.roleKey === 'formador' && !secondaryOn) || user.roleKey === 'pendente' || user.roleKey === 'professora' || (isCoord && drafts.length === 0)) {
          draftsSection.style.display = 'none';
        } else {
          draftsSection.style.display = 'block';
        }
      }
```

3. Atualizar a visibilidade de `scheduledSection` (linhas 131–156):
Localizar:
```javascript
      if (scheduledSection && scheduledCardsList) {
        if (isGestao || user.roleKey === 'pendente' || user.roleKey === 'professora' || (user.roleKey === 'formador' && !secondaryOn)) {
          scheduledSection.style.display = 'none';
        } else {
          scheduledSection.style.display = 'block';
          const pendingSchedules = getActionablePendingSchedules();
```
Substituir por:
```javascript
      if (scheduledSection && scheduledCardsList) {
        if (isGestao || user.roleKey === 'pendente' || user.roleKey === 'professora' || (user.roleKey === 'formador' && !secondaryOn)) {
          scheduledSection.style.display = 'none';
        } else {
          const pendingSchedules = getActionablePendingSchedules();
          if (isCoord && pendingSchedules.length === 0) {
            scheduledSection.style.display = 'none';
            scheduledCardsList.innerHTML = '';
            if (scheduledCountPill) {
              scheduledCountPill.innerText = '0';
              scheduledCountPill.style.display = 'none';
            }
            // Mantém fluxo limpo sem exibir quadro vazio para o coordenador
          } else {
            scheduledSection.style.display = 'block';
```
*(Atenção na indentação e fechamento do `else`: o restante do bloco interno — `if (scheduledCountPill) ...` até o fim do `if (pendingSchedules.length === 0) { ... } else { ... }` — permanece dentro desse novo `else`, fechando com mais uma chave `}` imediatamente antes do bloco `const container = document.getElementById('homeDraftsContainer');` na linha 290.)*

4. Sincronizar estado de ano histórico em `#btnCoordScheduleObs` (linhas 430–445 de `js/features/history_notes.js`):
Logo após o bloco `if (heroBtn) { ... }`, adicionar:
```javascript
      const coordSchedBtnHist = document.getElementById('btnCoordScheduleObs');
      if (coordSchedBtnHist) {
        if (isHistoricalAcademicYear()) {
          coordSchedBtnHist.setAttribute('title', 'Neste ano letivo não é possível agendar observações. Alterne para o ano vigente.');
          coordSchedBtnHist.setAttribute('aria-disabled', 'true');
          coordSchedBtnHist.style.opacity = '0.65';
          coordSchedBtnHist.style.cursor = 'not-allowed';
        } else {
          coordSchedBtnHist.removeAttribute('title');
          coordSchedBtnHist.removeAttribute('aria-disabled');
          coordSchedBtnHist.style.opacity = '1';
          coordSchedBtnHist.style.cursor = 'pointer';
        }
      }
```

---

### Passo 3.5 — Bloqueio Visual de Ano Histórico no Seletor Global (`js/services/export_backup.js`)

Localizar em `js/services/export_backup.js` linhas **744–758** dentro de `renderGlobalAcademicYearSelector()`:
```javascript
        // Hallmark Standard: Atualização do botão Hero #btnNewObsHero quando em ano histórico
        const heroBtn = document.getElementById('btnNewObsHero');
        if (heroBtn) {
          if (isHistoricalAcademicYear()) {
            heroBtn.setAttribute('title', 'Neste ano letivo não é possível realizar observações. Alterne para o ano vigente.');
            heroBtn.setAttribute('aria-disabled', 'true');
            heroBtn.style.opacity = '0.65';
            heroBtn.style.cursor = 'not-allowed';
          } else {
            heroBtn.removeAttribute('title');
            heroBtn.removeAttribute('aria-disabled');
            heroBtn.style.opacity = '1';
            heroBtn.style.cursor = 'pointer';
          }
        }
```
Logo abaixo desse `if (heroBtn) { ... }`, adicionar:
```javascript
        const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
        if (coordSchedBtn) {
          if (isHistoricalAcademicYear()) {
            coordSchedBtn.setAttribute('title', 'Neste ano letivo não é possível agendar observações. Alterne para o ano vigente.');
            coordSchedBtn.setAttribute('aria-disabled', 'true');
            coordSchedBtn.style.opacity = '0.65';
            coordSchedBtn.style.cursor = 'not-allowed';
          } else {
            coordSchedBtn.removeAttribute('title');
            coordSchedBtn.removeAttribute('aria-disabled');
            coordSchedBtn.style.opacity = '1';
            coordSchedBtn.style.cursor = 'pointer';
          }
        }
```

---

## 4. Critérios de Aceite e Roteiro de Teste / Validação

### Critérios de Aceite
1. **Visão Exclusiva do Coordenador (`roleKey === 'coordenador'`):**
   - A Home exibe com clareza imediata a saudação + botões grandes **Nova observação** e **Agendar observação** + a grade de 4 cartões grandes com as mesmas opções da barra superior (**Dados**, **Histórico**, **Feedback e Apoio**, **Escola**).
   - Sem rascunhos em andamento (`drafts.length === 0`), `#homeDraftsSection` permanece oculto (zero caixas vazias).
   - Sem observações agendadas pendentes (`pendingSchedules.length === 0`), `#homeScheduledSection` permanece oculto (zero caixas vazias).
   - Havendo rascunho ou agendamento pendente, as respectivas seções aparecem normalmente abaixo do Hub para não haver perda de trabalho.
2. **Isolamento dos Demais Perfis:**
   - Para `formador` (`Clarice`) e `nucleo_ei` (`Helena`), `#coordinatorHomeHub`, `#btnCoordScheduleObs` e `#homeCoordWelcomeHint` ficam estritamente ocultos e `#homeStandardView` não recebe `.is-coordinator-home`.
3. **Facilidade de Visualização e Acessibilidade (Usuários com baixa familiaridade tecnológica):**
   - Em `1280×800`, saudação + botões de observação + os 4 cartões da barra superior são integralmente visíveis sem rolagem vertical.
   - Em `360px` (mobile), os botões empilham em 1 coluna (`minmax(0, 1fr)`) com alvos de toque `>= 72px` e sem overflow horizontal.
   - Títulos em sentence case, linguagem cotidiana nos subtítulos, zero emojis, contraste alto e `:focus-visible` visível na navegação por teclado (`Tab`).
4. **Integridade da Barra Superior e Ano Histórico:**
   - As 5 abas da `.desktop-nav` (`Início|Dados|Histórico|Feedback e Apoio|Escola`) continuam visíveis e funcionais no topo.
   - Em ano letivo histórico (`2025`), clicar em **Nova observação** ou **Agendar observação** bloqueia com toast educativo e não abre setup nem modal de agendamento.

### Roteiro de Verificação na Etapa 2
1. `node --check js/core/rbac.js && node --check js/features/history_notes.js && node --check js/services/export_backup.js && node --check js/audit/audit_engine.js`
2. `python3 audit_platform.py --check-syntax`
3. Espelhar todos os arquivos alterados em `firebase_deploy/public/` e salvar backup em `intermediárias/aplicativo_v1.85_tela_inicio_coordenador.html`.
4. Atualizar `CHANGELOG.md` e `#modalChangelog` em `index.html`.
5. `git fetch origin main` → `git log HEAD..origin/main --oneline` → commit e `git push origin main`.
6. `python3 audit_platform.py --silent-on-success` (100% dos 12 módulos aprovados em Chrome headless).

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

### `audit_platform.py`
- **Sem alterações nem exclusões necessárias no script Python:** o orquestrador `audit_platform.py` já executa a suíte modular completa (12 módulos em `js/audit/audit_engine.js`), incluindo `--check-syntax` e `--silent-on-success`.

### `js/audit/audit_engine.js` — Módulo 12 (`navegacao_layout`)
1. **Inclusão — Validação da Tela de Início Guiada da Coordenação (Versão 1.85)** (inserir logo após a linha 4499, mantendo `selectUserAccount('mariana')` e `navigateToTab('home')`):
   - Verificar que `#homeStandardView.classList.contains('is-coordinator-home')` é `true` para `mariana`.
   - Verificar que `#coordinatorHomeHub` está visível (`style.display !== 'none'`) e contém exatamente 4 botões `.coord-hub-card` (`#coordHubBtnIndicators`, `#coordHubBtnHistory`, `#coordHubBtnSupportFeedback`, `#coordHubBtnSchool`).
   - Verificar que `#btnNewObsHero` e `#btnCoordScheduleObs` estão visíveis para `mariana`.
   - Verificar ausência de emojis em `#homeWelcomeStrip` e `#coordinatorHomeHub` usando `bannedHomeEmojis`.
   - Simular clique em cada um dos 4 cards de `#coordinatorHomeHub`:
     - `#coordHubBtnIndicators` → ativa `#screenIndicators`
     - `#coordHubBtnHistory` → ativa `#screenHistory`
     - `#coordHubBtnSupportFeedback` → ativa `#screenSupportFeedback`
     - `#coordHubBtnSchool` → ativa `#screenHome` com `#homeGestaoView` visível (`display === 'block'`)
     - Retornar a `navigateToTab('home')` ao final.
   - Validar ocultação de seções vazias para `coordenador` (quando `drafts === 0`, `#homeDraftsSection.style.display === 'none'`; quando `pendingSchedules === 0`, `#homeScheduledSection.style.display === 'none'`).
   - Validar isolamento em outros perfis (`clarice` e `helena`): garantir que `#coordinatorHomeHub.style.display === 'none'`, `#btnCoordScheduleObs.style.display === 'none'` e `!homeStandardView.classList.contains('is-coordinator-home')`.
   - Validar bloqueio em ano histórico no `#btnCoordScheduleObs` (junto ao teste de ano histórico 2025 nas linhas 4241–4248: chamar `handleCoordHomeScheduleClick()` e garantir que `#modalAddSchedule` não abriu).
2. **Alteração — Asserção de Versão no Changelog (`js/audit/audit_engine.js`, linhas 4552–4555):**
   - Localizar:
     ```javascript
              if (!modalChg.innerHTML.includes('Versão 1.84')) {
                throw new Error('#modalChangelog não contém o card descritivo da Versão 1.84');
              }
              logger.log('Asserção de Integridade do Registro da Versão 1.84 (v8.2.50)', true);
     ```
   - Substituir por:
     ```javascript
              if (!modalChg.innerHTML.includes('Versão 1.85')) {
                throw new Error('#modalChangelog não contém o card descritivo da Versão 1.85');
              }
              logger.log('Asserção de Integridade do Registro da Versão 1.85 (v8.2.51)', true);
     ```
3. **Exclusões:** Nenhuma asserção existente será removida; as validações de `#deskTabHome`, `#btnNewObsHero`, 5 abas desktop da Coordenadora e 4 abas mobile permanecem 100% ativas.
