# PLANO DE IMPLEMENTAÇÃO — ANTI-GENERIC UI NAS TELAS DE INÍCIO E PREENCHIMENTO DO INSTRUMENTO

> **Status:** Proposto / Em Análise (Etapa 1 - O Arquiteto)  
> **Data:** 25 de Novembro de 2026  
> **Versão Alvo:** 1.83  
> **Alvo:** Tela Inicial (`#screenHome`), Interface de Preenchimento do Instrumento (`#screenActiveObs`), arquivos `css/01_variables.css`, `css/02_layout.css`, `css/05_modals.css`, `index.html`, `js/features/observation.js` e respectivos espelhos em `firebase_deploy/public/`  
> **Padrão de Qualidade:** Anti-Generic UI (3 etapas adaptadas para HTML5/CSS3/Vanilla JS) + Hallmark Design Standard  
> **Objetivo Primário:** Elevar o acabamento visual, a ergonomia tátil e a fluidez de estado nas duas telas de maior uso diário — Início (`#screenHome`) e Preenchimento do Instrumento (`#screenActiveObs`) — eliminando resíduos visuais genéricos (gradientes inline, aberturas secas, feedbacks bruscos via estilo inline), preservando 100% da sobriedade institucional, regras de negócio e seletores de auditoria.

---

## 0. Diretriz de Execução Obrigatória

> [!IMPORTANT]
> **Aviso ao Agente Executor (Etapa 2 - Operário):**  
> Antes de aplicar qualquer alteração de código resultante deste plano, você **DEVE OBRIGATORIAMENTE** ler o manual [`WORKFLOW_MACOS.md`](../WORKFLOW_MACOS.md) e a skill [`.agents/skills/execucao-operario/SKILL.md`](../.agents/skills/execucao-operario/SKILL.md).
>
> - **Trava Crítica da Etapa 1:** Durante a elaboração deste plano, nenhum arquivo de código de produção foi modificado ou comitado.
> - **Execução Mecânica da Etapa 2:**
>   1. Aplicar fielmente os passos da Seção 3 sem improvisações ou refatorações fora de escopo.
>   2. Executar a **blindagem sintática pré-voo obrigatória**: `python3 audit_platform.py --check-syntax`.
>   3. Criar o backup intermediário em `intermediárias/aplicativo_v1.83_anti_generic_ui_home_instrumento.html`.
>   4. Atualizar o **Changelog duplo**: `CHANGELOG.md` e `#modalChangelog` / botão `.btn-changelog` em `index.html` para a versão **1.83**.
>   5. Sincronizar simultaneamente todas as cópias espelhadas em `firebase_deploy/public/` (`index.html`, `css/01_variables.css`, `css/02_layout.css`, `css/05_modals.css`, `js/features/observation.js`).
>   6. Executar a checagem de concorrência pré-push (`git fetch origin main` + `git log HEAD..origin/main --oneline`, aplicando `git pull --rebase origin main` se necessário), realizar commit semântico e `git push origin main`.
>   7. Executar a **auditoria pós-deploy headless obrigatória**: `python3 audit_platform.py --silent-on-success`.

---

## 1. Diagnóstico e Contexto

### 1.1. Adaptação da Skill `anti-generic-ui` à Stack e ao Nicho Pedagógico
A plataforma **Gestor Supervisão Patos (`SerTão Criança`)** utiliza arquitetura **HTML5 + CSS3 modular (`css/01_variables.css` a `06_print.css`) + Vanilla JavaScript**, sem React, bundler ou Tailwind. Dessa forma, os três pilares da skill `anti-generic-ui` são traduzidos para **CSS nativo e hooks mínimos de JS**, sem adição de bibliotecas externas:

1. **Direção de Arte (Etapa 1 — TasteSkill):** Tipografia limpa de alta densidade (`Inter` + `tabular-nums`), superfícies calmas (*Paper Layer*), redução de gradientes artificiais de template e destaque hierárquico intencional.
2. **Microtransições e Estados (Etapa 2 — estilo Transitions.dev):** Substituição de trocas secas (`display: none/flex` ou `box-shadow` inline) por entradas suaves (`uiFadeSlideUp`), expansão fluida de acordeões e metadados, e resposta tátil imediata em botões e escalas de avaliação.
3. **Componentes Seletivos (Etapa 3 — estilo React Bits, filtrados pelo nicho):** Por ser uma ferramenta de trabalho pedagógico em campo (smartphone e desktop), **não** se aplicam efeitos distrativos (*Particle Text*, cursores customizados ou fundos animados). Aplicam-se apenas recursos que melhoram leitura e orientação espacial: *Glass Surface* discreto na barra fixa de contexto do instrumento e *Staggered Reveal* sutil nos cards da Home.

### 1.2. Gaps Concretos Mapeados na Investigação

#### A. Tela Inicial (`#screenHome`)
1. **Gradiente azul inline genérico em `#homeOpManagementCard` (`index.html`, linha 191):** Uso de `background: linear-gradient(135deg, #F8FAFC 0%, #EFF6FF 100%)` e `border-left: 4px solid var(--primary)` inline, destoando do padrão sóbrio das superfícies `--bg-surface`.
2. **Entrada estática de listas (`#homeDraftsContainer` e `#homeScheduledCardsList`):** Os cartões de rascunho e a linha do tempo de agendamentos surgem sem ritmo visual de entrada (*stagger*), e `.draft-card` (`css/02_layout.css`, linhas 385–403) possui hover simples apenas de cor de borda, sem elevação sutil nem feedback `:active`.
3. **Estado vazio genérico (`#homeDraftsContainer` / `#homeScheduledCardsList`):** Os estados sem registros usam `.card` inline com aparência próxima a uma caixa cinza simples, sem estilização semântica própria (`.home-empty-state`).
4. **Hierarquia tipográfica da faixa de boas-vindas (`.home-welcome-strip`):** A saudação principal (`.home-welcome-greeting-main`, `css/02_layout.css`, linha 233) usa `letter-spacing: -0.02em` e o CTA principal (`.home-primary-cta`) ainda não possui micro-feedback tátil `:active`.

#### B. Interface de Preenchimento do Instrumento (`#screenActiveObs`)
1. **Barra fixa superior opaca (`.obs-sticky-topbar`, `css/05_modals.css`, linhas 86–97) e barra inferior (`.dim-bottom-bar`, linhas 297–326):** Superfícies sólidas sem translucidez sutil (*Glass Surface*) sobre os cards que passam por baixo durante a rolagem.
2. **Abertura seca de metadados e subdimensões:**
   - `#activeObsMeta` (`js/features/observation.js`, linha 731) alterna `display: flex / none` sem animação de entrada;
   - `.subdim-body.open` (`css/05_modals.css`, linhas 599–607) alterna `display: none / block` de forma instantânea, sem transição de revelação.
3. **Ausência de feedback tátil nas interações mais frequentes:**
   - `.obs-dim-pill` (`css/05_modals.css`, linhas 258–296) não possui estado `:active` nem elevação discreta quando `.active`;
   - `.scale-opt` e `.crit-sec-btn` (`css/02_layout.css`, linhas 1086–1194) não têm feedback de compressão tátil (`scale(0.98)`) ao toque em campo.
4. **Destaque bruto de item pendente (`goToFirstPending`, `js/features/observation.js`, linha 1910):** Aplica `el.style.boxShadow = '0 0 0 3px #EF4444'` diretamente no estilo inline por `2500ms`, criando um contorno estático rígido em vez de um pulso elegante via classe CSS.
5. **Barra de progresso sem estado de conclusão (`#activeObsProgressBar`, `js/features/observation.js`, linhas 843 e 1511; `css/05_modals.css`, linhas 220–225):** A barra mantém sempre a cor `--brand-primary`, sem transição semântica para verde (`var(--green)`) ao atingir `100%` dos critérios respondidos.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo Principal | Espelho Firebase (`firebase_deploy/public/`) | Natureza da Intervenção |
| :--- | :--- | :--- |
| `css/01_variables.css` | `firebase_deploy/public/css/01_variables.css` | Novos tokens de duração/glass (`--dur-enter`, `--dur-progress`, `--glass-bg`, `--glass-bg-elevated`), `@keyframes uiFadeSlideUp`, `@keyframes critTargetPulse` e regra global `@media (prefers-reduced-motion: reduce)`. |
| `css/02_layout.css` | `firebase_deploy/public/css/02_layout.css` | Refino de `.home-welcome-greeting-main`, `.home-primary-cta`, nova `.home-op-card`, elevação e stagger em `.draft-card` e `.timeline-row`, `.home-empty-state`, feedback tátil em `.scale-opt` / `.crit-sec-btn`, entrada suave de `.teacher-ratings-panel` / `.crit-evidence-container` e `.crit-card-pending-focus`. |
| `css/05_modals.css` | `firebase_deploy/public/css/05_modals.css` | *Glass Surface* em `.obs-sticky-topbar` e `.dim-bottom-bar` (desktop), revelação animada de `.obs-topbar-meta` e `.subdim-body.open`, refino de `.obs-dim-pill` e estado `.obs-progress-fill.is-complete`. |
| `index.html` | `firebase_deploy/public/index.html` | Remoção do estilo inline com gradiente em `#homeOpManagementCard` substituindo pela classe `.home-op-card`, bump de query string CSS (`?v=2.03`) e atualização do `#modalChangelog` / `.btn-changelog` para v1.83. |
| `js/features/observation.js` | `firebase_deploy/public/js/features/observation.js` | Substituição do `boxShadow` inline em `goToFirstPending()` pela classe `.crit-card-pending-focus` e toggle da classe `.is-complete` em `#activeObsProgressBar` quando `progressPct >= 100`. |

> **Regra Inviolável de CSS:** É estritamente proibido usar `transition: all` em qualquer seletor novo ou editado. Todas as transições devem declarar propriedades explícitas (`transform`, `opacity`, `background-color`, `border-color`, `box-shadow`, `color`, `width`).

---

## 3. Especificação de Implementação Passo a Passo

### Passo 1 — Tokens de Movimento, Glass Surface e Keyframes (`css/01_variables.css`)

1. No bloco `:root` de `css/01_variables.css` (logo após `--ease-standard` na linha 100), adicionar os tokens de duração e superfícies translúcidas:

```css
      --dur-enter: 0.22s;
      --dur-progress: 0.28s;
      --glass-bg: rgba(255, 255, 255, 0.88);
      --glass-bg-elevated: rgba(255, 255, 255, 0.92);
```

2. Ao final de `css/01_variables.css` (após a linha 505, fechando o bloco existente), adicionar os `@keyframes` reutilizáveis e a proteção de acessibilidade para movimento reduzido:

```css
    /* =========================================================================
       ANTI-GENERIC UI — MICROTRANSIÇÕES & ACESSIBILIDADE DE MOVIMENTO
       ========================================================================= */
    @keyframes uiFadeSlideUp {
      from {
        opacity: 0;
        transform: translateY(6px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes critTargetPulse {
      0% {
        box-shadow: 0 0 0 0 rgba(153, 27, 27, 0.32);
      }
      55% {
        box-shadow: 0 0 0 4px rgba(153, 27, 27, 0.18);
      }
      100% {
        box-shadow: 0 0 0 0 rgba(153, 27, 27, 0);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
    }
```

---

### Passo 2 — Remoção do Gradiente Inline e Bump de CSS (`index.html`)

1. Em `index.html` (linhas 15–20), atualizar o sufixo de cache das folhas de estilo de `?v=2.02` para `?v=2.03`:

```html
  <link rel="stylesheet" href="css/01_variables.css?v=2.03">
  <link rel="stylesheet" href="css/02_layout.css?v=2.03">
  <link rel="stylesheet" href="css/03_components.css?v=2.03">
  <link rel="stylesheet" href="css/04_screens.css?v=2.03">
  <link rel="stylesheet" href="css/05_modals.css?v=2.03">
  <link rel="stylesheet" href="css/06_print.css?v=2.03">
```

2. Em `index.html` (linha 191), substituir o estilo inline com `linear-gradient` do `#homeOpManagementCard` pela classe `.home-op-card`:

```html
      <!-- Card Dinâmico de Gestão Operacional Descentralizada (Pilar 14) -->
      <div id="homeOpManagementCard" class="desktop-only-home-card" style="display:none; margin-bottom:24px;">
        <div class="card home-op-card">
```

---

### Passo 3 — Refino da Tela Inicial `#screenHome` (`css/02_layout.css`)

1. Em `css/02_layout.css` (linhas 233–262), ajustar o *tracking* de `.home-welcome-greeting-main` para `-0.025em` e adicionar transição e feedback `:active` em `.home-primary-cta`:

```css
    .home-welcome-greeting-main {
      font-size: 20px;
      font-weight: 700;
      color: var(--ink-primary);
      letter-spacing: -0.025em;
      line-height: 1.25;
      margin: 0;
    }
```

```css
    .home-primary-cta {
      min-height: 44px;
      padding: 10px 18px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      transition: transform var(--dur-fast) var(--ease-standard),
                  background-color var(--dur-fast) var(--ease-standard),
                  box-shadow var(--dur-fast) var(--ease-standard);
    }
    .home-primary-cta:active {
      transform: scale(0.985);
    }
```

2. Logo após `.home-welcome-strip` (ou junto aos estilos da Home em `css/02_layout.css`), adicionar `.home-op-card` e `.home-empty-state` (estilizando também os estados vazios de `#homeDraftsContainer` e `#homeScheduledCardsList` sem depender de alterações em `history_notes.js`):

```css
    .home-op-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-rule);
      border-left: 3px solid var(--brand-primary);
      box-shadow: var(--shadow-hairline);
      transition: border-color var(--dur-fast) var(--ease-standard),
                  box-shadow var(--dur-fast) var(--ease-standard);
    }
    .home-op-card:hover {
      border-color: #CBD5E1;
      border-left-color: var(--brand-primary-hover);
      box-shadow: var(--shadow-panel);
    }

    .home-empty-state,
    #homeDraftsContainer > .card:only-child,
    #homeScheduledCardsList > .card:only-child {
      background: var(--bg-surface);
      border: 1px dashed var(--border-rule);
      border-left: 3px solid var(--border-rule);
      box-shadow: none;
      color: var(--ink-muted);
    }
```

3. Em `css/02_layout.css` (linhas 385–403), evoluir `.draft-card` com elevação sutil, feedback tátil e *staggered reveal* compartilhado com `.timeline-row`:

```css
    .draft-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid var(--primary);
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
      box-sizing: border-box;
      box-shadow: var(--shadow-hairline);
      transition: transform var(--dur-fast) var(--ease-standard),
                  border-color var(--dur-fast) var(--ease-standard),
                  box-shadow var(--dur-fast) var(--ease-standard);
    }

    .draft-card:hover {
      transform: translateY(-1px);
      border-color: #CBD5E1;
      border-left-color: var(--primary-dark);
      box-shadow: var(--shadow-panel);
    }

    .draft-card:active {
      transform: translateY(0);
    }

    #homeDraftsContainer .draft-card,
    #homeScheduledCardsList .timeline-row {
      animation: uiFadeSlideUp var(--dur-enter) var(--ease-standard) both;
    }
    #homeDraftsContainer .draft-card:nth-child(2),
    #homeScheduledCardsList .timeline-row:nth-child(2) { animation-delay: 25ms; }
    #homeDraftsContainer .draft-card:nth-child(3),
    #homeScheduledCardsList .timeline-row:nth-child(3) { animation-delay: 50ms; }
    #homeDraftsContainer .draft-card:nth-child(4),
    #homeScheduledCardsList .timeline-row:nth-child(4) { animation-delay: 75ms; }
    #homeDraftsContainer .draft-card:nth-child(5),
    #homeScheduledCardsList .timeline-row:nth-child(5) { animation-delay: 100ms; }
    #homeDraftsContainer .draft-card:nth-child(n+6),
    #homeScheduledCardsList .timeline-row:nth-child(n+6) { animation-delay: 125ms; }
```

---

### Passo 4 — Glass Surface, Pills e Acordeões do Instrumento (`css/05_modals.css`)

1. Em `css/05_modals.css` (após `.obs-sticky-topbar` na linha 97), adicionar *Glass Surface* progressivo via `@supports`:

```css
    @supports (backdrop-filter: blur(10px)) {
      .obs-sticky-topbar {
        background: var(--glass-bg);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
      }
    }
```

2. Em `.obs-topbar-meta` (linhas 166–173 de `css/05_modals.css`), adicionar animação de entrada ao expandir:

```css
    .obs-topbar-meta {
      margin-top: 6px;
      padding-top: 6px;
      border-top: 1px solid var(--border-subtle);
      display: flex;
      flex-direction: column;
      gap: 4px;
      animation: uiFadeSlideUp var(--dur-fast) var(--ease-standard) both;
    }
```

3. Em `.obs-progress-fill` (linhas 220–225 de `css/05_modals.css`), ampliar a transição para incluir `background-color` e criar o estado `.is-complete`:

```css
    .obs-progress-fill {
      height: 100%;
      background: var(--brand-primary);
      border-radius: var(--radius-full);
      transition: width var(--dur-progress) var(--ease-standard),
                  background-color var(--dur-base) var(--ease-standard);
    }
    .obs-progress-fill.is-complete {
      background: var(--green);
    }
```

4. Em `.obs-dim-pill` (linhas 258–284 de `css/05_modals.css`), adicionar transição de `transform` e `box-shadow`, estado `:hover`, `:active` tátil e sombra sutil em `.active`:

```css
    .obs-dim-pill {
      flex-shrink: 0;
      scroll-snap-align: center;
      min-height: 32px;
      padding: 4px 10px;
      border-radius: var(--radius-full);
      border: 1px solid var(--border-rule);
      background: var(--bg-surface);
      color: var(--ink-body);
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: background-color var(--dur-fast) var(--ease-standard),
                  border-color var(--dur-fast) var(--ease-standard),
                  color var(--dur-fast) var(--ease-standard),
                  box-shadow var(--dur-fast) var(--ease-standard),
                  transform var(--dur-fast) var(--ease-standard);
    }
    .obs-dim-pill:hover:not(.active) {
      background: var(--bg-surface-hover);
      border-color: #CBD5E1;
    }
    .obs-dim-pill:active {
      transform: scale(0.97);
    }
```
E em `.obs-dim-pill.active`:
```css
    .obs-dim-pill.active {
      background: var(--brand-primary);
      border-color: var(--brand-primary);
      color: var(--brand-primary-ink);
      font-weight: 700;
      box-shadow: 0 2px 6px rgba(0, 102, 204, 0.22);
    }
```

5. Na barra inferior `.dim-bottom-bar` em desktop (`@media (min-width: 860px)`, linhas 315–326 de `css/05_modals.css`), aplicar *Glass Surface* elevado com `@supports`:

```css
    @supports (backdrop-filter: blur(10px)) {
      @media (min-width: 860px) {
        .dim-bottom-bar {
          background: var(--glass-bg-elevated);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
        }
      }
    }
```

6. Em `.subdim-chevron` e `.subdim-body.open` (linhas 592–607 de `css/05_modals.css`), alinhar a curva do chevron e animar a revelação do corpo da subdimensão:

```css
    .subdim-chevron {
      color: var(--text-secondary);
      transition: transform var(--dur-base) var(--ease-standard);
    }
    .subdim-chevron.open {
      transform: rotate(180deg);
    }
    .subdim-body {
      display: none;
      padding: 0;
      border-top: 1px solid var(--border);
      background: var(--surface);
    }
    .subdim-body.open {
      display: block;
      animation: uiFadeSlideUp var(--dur-enter) var(--ease-standard) both;
    }
```

---

### Passo 5 — Cards de Critério, Escala Tátil e Foco Pendente (`css/02_layout.css`)

1. Em `css/02_layout.css` (linhas 1086–1194), atualizar `.crit-sec-btn` e `.scale-opt` para incluir resposta tátil `:active` e transição de `box-shadow` / `transform`:

```css
    .crit-sec-btn {
      /* manter propriedades existentes de flex, padding, cores e borda */
      transition: background-color var(--dur-fast) var(--ease-standard),
                  border-color var(--dur-fast) var(--ease-standard),
                  color var(--dur-fast) var(--ease-standard),
                  transform var(--dur-fast) var(--ease-standard);
    }
    .crit-sec-btn:active {
      transform: scale(0.98);
    }
```

```css
    .scale-opt {
      padding: 9px 8px;
      text-align: center;
      font-size: 12px;
      font-weight: 600;
      color: var(--ink-muted);
      background: var(--bg-surface);
      border: none;
      border-right: 1px solid var(--border-rule);
      border-bottom: 1px solid var(--border-rule);
      cursor: pointer;
      transition: background-color var(--dur-fast) var(--ease-standard),
                  color var(--dur-fast) var(--ease-standard),
                  box-shadow var(--dur-fast) var(--ease-standard),
                  transform var(--dur-fast) var(--ease-standard);
    }
    .scale-opt:active:not(:disabled) {
      transform: scale(0.98);
    }
```

2. Logo após `.crit-evidence-container` (linha 1200 de `css/02_layout.css`), adicionar revelação suave para painéis internos e a classe de destaque de item pendente:

```css
    .teacher-ratings-panel,
    .crit-evidence-container {
      animation: uiFadeSlideUp var(--dur-enter) var(--ease-standard) both;
    }

    .crit-card.crit-card-pending-focus {
      border-color: var(--sem-red-ink);
      animation: critTargetPulse 1.1s var(--ease-standard) 2;
    }
```

---

### Passo 6 — Hooks Mínimos em JavaScript (`js/features/observation.js`)

1. Nos dois pontos de atualização da barra de progresso (`js/features/observation.js`, linha 843 em `renderActiveObservation()` e linha 1511 em `updateActiveObsProgress()`), adicionar a alternância da classe `.is-complete`:

```javascript
      if (progBarEl) {
        progBarEl.style.width = `${progressPct}%`;
        progBarEl.classList.toggle('is-complete', progressPct >= 100);
      }
```

2. Em `goToFirstPending()` (`js/features/observation.js`, linhas 1906–1913), substituir a atribuição direta `el.style.boxShadow = '0 0 0 3px #EF4444'` pelo gatilho limpo da classe CSS `.crit-card-pending-focus`:

```javascript
      setTimeout(() => {
        const el = document.getElementById(`crit-card-${target.criterionId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.remove('crit-card-pending-focus');
          void el.offsetWidth;
          el.classList.add('crit-card-pending-focus');
          setTimeout(() => el.classList.remove('crit-card-pending-focus'), 2200);
        }
      }, 250);
```

---

## 4. Critérios de Aceite e Roteiro de Teste

### 4.1. Checklist Funcional e Visual (`anti-generic-ui` + Hallmark)
- [ ] **Contexto & Nicho:** Estética mantida sóbria e institucional (zero *Particle Text*, cursores customizados ou gradientes decorativos artificiais).
- [ ] **Tela Inicial (`#screenHome`):**
  - `#homeOpManagementCard` exibe superfície `--bg-surface` limpa com borda lateral `--brand-primary`, sem gradiente inline;
  - Cards de rascunho (`.draft-card`) e agendamentos (`.timeline-row`) entram com escalonamento discreto (`25ms` por item) e respondem ao hover/toque sem saltos de layout;
  - Estados vazios exibem borda tracejada sutil e contraste neutro legível.
- [ ] **Preenchimento do Instrumento (`#screenActiveObs`):**
  - `.obs-sticky-topbar` e `.dim-bottom-bar` (desktop) aplicam *Glass Surface* translúcido (`backdrop-filter: blur(10px)`) mantendo contraste integral do texto e fallback sólido quando `backdrop-filter` não é suportado;
  - `#activeObsMeta` e `.subdim-body.open` revelam seu conteúdo suavemente via `uiFadeSlideUp`;
  - Botões `.scale-opt`, `.obs-dim-pill` e `.crit-sec-btn` oferecem resposta tátil `:active` preservando *touch targets* mínimos (`>= 44px`/`46px` no mobile);
  - Ao atingir `100%` de preenchimento, `#activeObsProgressBar` transiciona suavemente para verde (`--green`);
  - Clicar em `goToFirstPending()` rola até o critério pendente e aplica `.crit-card-pending-focus` com pulso limpo, removendo a classe após `2.2s`.
- [ ] **Acessibilidade:** Navegação por teclado mantém anel `:focus-visible` nítido; usuários com `prefers-reduced-motion: reduce` não recebem animações ou transições longas.
- [ ] **Qualidade CSS:** Zero ocorrências de `transition: all` nas regras adicionadas/editadas.

### 4.2. Roteiro de Verificação (Etapa 2)
1. Executar `python3 audit_platform.py --check-syntax` antes do commit.
2. Conferir espelhamento idêntico entre os 5 arquivos principais e `firebase_deploy/public/`.
3. Após `git push origin main`, executar `python3 audit_platform.py --silent-on-success` e confirmar 100% de aprovação na suíte headless.

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py`)

- **Preservação Integral de Seletores Existentes:** Todos os IDs e classes verificados por `js/audit/audit_engine.js` permanecem intactos e funcionais (`#screenHome`, `#homeDraftsContainer`, `#screenActiveObs`, `#obsStickyTopbar`, `#crit-card-1.1.1`, `.crit-secondary-bar`, `.badge-good-practice`).
- **Exclusões:** Nenhuma.
- **Alterações Obrigatórias:** Nenhuma — 100% retrocompatível com todas as asserções atuais de `audit_platform.py` e `js/audit/audit_engine.js`.
- **Adições Recomendadas (Opcional):** Caso deseje blindar o padrão no futuro dentro do módulo `navegacao_layout` de `js/audit/audit_engine.js`, adicionar checagem estática garantindo presença de `@media (prefers-reduced-motion: reduce)` em `css/01_variables.css` e ausência de `transition: all` nos novos seletores de `css/02_layout.css` e `css/05_modals.css`.
