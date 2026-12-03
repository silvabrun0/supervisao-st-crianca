# Plano de Implementação: Remoção da Barra Inferior na Tela Inicial da Coordenadora e Renomeação para "Minha Escola"

> **Status:** Planejado (Etapa 1 — O Arquiteto)  
> **Versão Alvo:** 1.87 (`v8.2.53`)  
> **Público-alvo principal:** Coordenação Pedagógica (`user.roleKey === 'coordenador'`)  
> **Padrão Visual Obrigatório:** Hallmark Design Standard (tokens `:root`, alto contraste, sentence case, sem `transition: all`, sem emojis, `:focus-visible` instantâneo e `prefers-reduced-motion: reduce`)

---

## 0. Diretriz de Execução (Leitura Obrigatória na Etapa 2)

Antes de aplicar qualquer alteração em código, o agente executor (**Etapa 2 — Operário**) **DEVE obrigatoriamente** ler integralmente:
1. `AGENTS.md` (ou `GEMINI.md`)
2. `WORKFLOW_MACOS.md` (e `WORKFLOW.md`)
3. `.agents/skills/execucao-operario/SKILL.md`

### Travas Críticas da Etapa 2
- **Sincronização Inicial:** Executar `git pull origin main` (respeitando eventuais alterações locais pendentes sem descartar trabalho alheio).
- **Fidelidade ao Plano:** Executar exatamente os passos da Seção 3, sem refatorações fora de escopo e preservando intacta a barra inferior nos demais perfis (`formador`, `nucleo_ei`, `professora`, `gestor`, `suprimentos`) e nas demais telas da Coordenadora (`Dados`, `Histórico`, `Feedback e Apoio`, `Minha Escola`, `Agenda`, `Matrizes de Referência`).
- **Proibição de Chrome Interativo:** Nunca abrir o Google Chrome gráfico ou `/browser`; utilizar exclusivamente `python3 audit_platform.py --silent-on-success` após o push.
- **Dupla Checagem:** Reler todas as porções alteradas após salvar para confirmar integridade.
- **Blindagem Sintática Pré-Voo Obrigatória:** Executar `node --check` nos arquivos JS editados e `python3 audit_platform.py --check-syntax` antes de qualquer commit/deploy.
- **Backup Intermediário:** Salvar snapshot em `intermediárias/aplicativo_v1.87_home_coordenadora_sem_barra_minha_escola.html`.
- **Changelog Duplo:** Atualizar sequencialmente para a **Versão 1.87 (`v8.2.53`)** em `CHANGELOG.md` e no modal `#modalChangelog` em `index.html`.
- **Espelhamento Firebase:** Sincronizar simultaneamente todos os arquivos alterados para `firebase_deploy/public/` (`index.html`, `css/02_layout.css`, `css/04_screens.css`, `js/core/navigation.js`, `js/core/rbac.js`, `js/features/history_notes.js`, `js/audit/audit_engine.js`).
- **Concorrência Pré-Push:** Executar `git fetch origin main` e `git log HEAD..origin/main --oneline` (aplicar `git pull --rebase origin main` se houver commits remotos), depois commit semântico e `git push origin main`.
- **Auditoria Pós-Deploy:** Executar `python3 audit_platform.py --silent-on-success` imediatamente após o push e reportar apenas em caso de falha.

---

## 1. Diagnóstico e Contexto

### Cenário Atual
1. **Barra Inferior de Navegação na Tela Inicial da Coordenadora (`#mainMobileTabbar`):**
   - A partir da `Versão 1.85`, a Tela Inicial da Coordenadora (`#screenHome` → `#homeStandardView.is-coordinator-home`) passou a exibir o hub de cartões grandes `#coordinatorHomeHub` com as 4 áreas da plataforma (*Dados*, *Histórico*, *Feedback e Apoio* e *Escola*), além dos dois botões principais fixos no topo (`#btnNewObsHero` e `#btnCoordScheduleObs`).
   - Entretanto, na visão mobile (`<= 859px`), a barra inferior fixa (`#mainMobileTabbar`) continua visível na Tela Inicial, gerando redundância com os cartões de `#coordinatorHomeHub` e consumindo `62px` de altura + `80px` de `padding-bottom` na `.main-wrapper`.
   - Em `js/core/navigation.js` (`navigateToTab`, linha 320), ao final de toda navegação é executado `if (mainTabbar) mainTabbar.style.display = '';`, restaurando a barra mesmo quando a Coordenadora está na Tela Inicial (`home`).
   - Nas subtelas da Coordenadora (`indicators`, `history`, `supportFeedback`, `opManagement`, `schedule`, `refDocs`, `notes`), a barra inferior `#mainMobileTabbar` **precisa continuar visível** no mobile para permitir o retorno rápido para `Início` e a troca entre abas.
   - Atenção arquitetural crítica: a aba `opManagement` (*Minha Escola*) compartilha a mesma `<section id="screenHome">`, diferenciando-se da Tela Inicial por ocultar `#homeStandardView` (`display: none`) e exibir `#homeGestaoView` (`display: block`). Portanto, a detecção de "Tela Inicial da Coordenadora" deve verificar **simultaneamente** `user.roleKey === 'coordenador'`, `#screenHome.classList.contains('active')` e `#homeGestaoView.style.display !== 'block'`.

2. **Nomenclatura `"Escola"` vs `"Minha Escola"` na Visão da Coordenadora:**
   - Atualmente, o termo isolado `"Escola"` ainda aparece nos pontos de navegação e rótulos da Coordenadora:
     - Cartão do Hub na Tela Inicial (`index.html`, linha 239, `#coordHubBtnSchool .coord-hub-title`): `"Escola"`;
     - Aba da barra superior desktop (`js/core/rbac.js`, linha 1046, `#deskTabOpManagementLabel`): `'Escola'`;
     - Aba da barra inferior mobile (`index.html`, linha 1847, e `js/core/navigation.js`, linha 105, `#mobTabSchool`): `'Escola'`;
     - Sub-aba mobile interna da gestão da unidade (`js/core/rbac.js`, linha 1055, `#pedagTabUnitsLabel` `.pedag-tab-mobile-text`): `'Escola'` (enquanto `.pedag-tab-full-text` já exibe `'Minha Escola'`).
   - Ao renomear todos esses rótulos para `"Minha Escola"`, padroniza-se a semântica pessoal da Coordenadora (em simetria direta com `"Meu Polo"` da Formadora) em desktop, mobile, hub inicial e gestão da unidade.

### Resultado Esperado
1. **Tela Inicial da Coordenadora sem Barra Inferior:**
   - Sempre que a usuária ativa for `coordenador` e estiver na Tela Inicial (`#screenHome.active` com `#homeGestaoView` oculto), `#mainMobileTabbar` é ocultado (via classe `body.coord-home-no-tabbar` no CSS e `mainTabbar.style.display = 'none'` no JS) e o `padding-bottom` mobile de `.main-wrapper` é ajustado para `24px`, eliminando o espaço morto inferior.
   - Ao abrir qualquer outra área (*Dados*, *Histórico*, *Feedback e Apoio*, *Minha Escola*, *Cronograma*, etc.) ou trocar de perfil (`formador`, `nucleo_ei`, `professora`, `gestor`, `suprimentos`) ou fazer logout, a classe `coord-home-no-tabbar` é removida e `#mainMobileTabbar` volta ao comportamento padrão (`display: ''`), exceto durante observação ativa (`obs-active-mode`).
2. **Rótulo Unificado `"Minha Escola"`:**
   - Todos os acessos de navegação da Coordenadora exibem `"Minha Escola"`: `#coordHubBtnSchool`, `#deskTabOpManagementLabel`, `#mobTabSchool` e `#pedagTabUnitsLabel` (desktop e mobile).
   - No rodapé mobile (quando exibido nas subtelas), `.tabbar-label` recebe tratamento tipográfico para não quebrar ou vazar em telas estreitas (`<= 375px`).

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo Principal | Espelho Firebase (`firebase_deploy/public/`) | Natureza da Alteração |
| :--- | :--- | :--- |
| `index.html` | `firebase_deploy/public/index.html` | Renomear `#coordHubBtnSchool .coord-hub-title` (linha 239) e `#mobTabSchool .tabbar-label` (linha 1847) de `Escola` para `Minha Escola`; atualizar cache-busting de CSS/JS; registrar **Versão 1.87 (`v8.2.53`)** no `#modalChangelog`. |
| `css/02_layout.css` | `firebase_deploy/public/css/02_layout.css` | Adicionar regras de ocultação de `#mainMobileTabbar` / `.mobile-tabbar` e ajuste de `padding-bottom: 24px` em `.main-wrapper` sob `body.coord-home-no-tabbar` (`<= 859px`). |
| `css/04_screens.css` | `firebase_deploy/public/css/04_screens.css` | Ajustar `.tabbar-item` e `.tabbar-label` para comportar `"Minha Escola"` em uma linha legível em telas estreitas (`<= 375px`) sem quebra ou estouro horizontal. |
| `js/core/navigation.js` | `firebase_deploy/public/js/core/navigation.js` | Criar helpers `isCoordinatorOnHomeScreen(user)` e `syncMainMobileTabbarVisibility(user)`; invocá-los ao final de `navigateToTab()`; atualizar `showSlot('mobTabSchool', 'Minha Escola', '25%')` em `updateMobileTabbarForRole()`. |
| `js/core/rbac.js` | `firebase_deploy/public/js/core/rbac.js` | Alterar `#deskTabOpManagementLabel` para `'Minha Escola'` (linha 1046) e `.pedag-tab-mobile-text` de `#pedagTabUnitsLabel` para `'Minha Escola'` (linha 1055); chamar `syncMainMobileTabbarVisibility(user)` em `applyUserRoleUI()` e limpar `coord-home-no-tabbar` em `executeLogout()`. |
| `js/features/history_notes.js` | `firebase_deploy/public/js/features/history_notes.js` | Chamar `syncMainMobileTabbarVisibility(user)` ao final de `renderHomeScreen()` para garantir sincronização imediata sempre que a Home for re-renderizada. |
| `js/audit/audit_engine.js` | `firebase_deploy/public/js/audit/audit_engine.js` | Atualizar Módulo 12 (`navegacao_layout`) para validar `'Minha Escola'` na barra desktop, mobile e hub da coordenação, validar ausência de `#mainMobileTabbar` na Home da Coordenadora e sua reexibição nas subtelas e demais perfis, e validar `Versão 1.87` no `#modalChangelog`. |
| `CHANGELOG.md` | — | Adicionar entrada da **Versão 1.87** na tabela executiva e seção detalhada correspondente. |

---

## 3. Especificação de Implementação Passo a Passo

### Passo 3.1 — HTML e Changelog (`index.html`)

#### 3.1.1. Atualizar cache-busting de CSS no `<head>` (`index.html`, linhas 16 e 18)
Localizar:
```html
  <link rel="stylesheet" href="css/02_layout.css?v=2.05">
  <link rel="stylesheet" href="css/03_components.css?v=2.07">
  <link rel="stylesheet" href="css/04_screens.css?v=2.27">
```
Substituir por:
```html
  <link rel="stylesheet" href="css/02_layout.css?v=2.06">
  <link rel="stylesheet" href="css/03_components.css?v=2.07">
  <link rel="stylesheet" href="css/04_screens.css?v=2.28">
```

#### 3.1.2. Renomear cartão `#coordHubBtnSchool` na Tela Inicial (`index.html`, linhas 234–245)
Localizar:
```html
          <button type="button" class="coord-hub-card" id="coordHubBtnSchool" onclick="navigateToTab('opManagement')">
            <span class="coord-hub-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M3 7l9-4 9 4v14M9 21V9h6v12"/></svg>
            </span>
            <span class="coord-hub-body">
              <span class="coord-hub-title">Escola</span>
              <span class="coord-hub-desc">Gerenciar turmas, professoras e dados da unidade</span>
            </span>
```
Substituir por:
```html
          <button type="button" class="coord-hub-card" id="coordHubBtnSchool" onclick="navigateToTab('opManagement')">
            <span class="coord-hub-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M3 7l9-4 9 4v14M9 21V9h6v12"/></svg>
            </span>
            <span class="coord-hub-body">
              <span class="coord-hub-title">Minha Escola</span>
              <span class="coord-hub-desc">Gerenciar turmas, professoras e dados da unidade</span>
            </span>
```

#### 3.1.3. Renomear rótulo inicial de `#mobTabSchool` (`index.html`, linhas 1845–1848)
Localizar:
```html
    <button class="tabbar-item" id="mobTabSchool" onclick="navigateToTab('opManagement')" style="display:none; max-width: 25%;">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M3 7l9-4 9 4v14M9 21V9h6v12"/></svg>
      <span class="tabbar-label">Escola</span>
    </button>
```
Substituir por:
```html
    <button class="tabbar-item" id="mobTabSchool" onclick="navigateToTab('opManagement')" style="display:none; max-width: 25%;">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M3 7l9-4 9 4v14M9 21V9h6v12"/></svg>
      <span class="tabbar-label">Minha Escola</span>
    </button>
```

#### 3.1.4. Atualizar cache-busting de JS no final de `index.html` (linhas 6903–6920)
Localizar:
```html
  <script src="js/core/rbac.js?v=2.05"></script>
  <script src="js/core/navigation.js?v=2.03"></script>

  <!-- 3. Funcionalidades & Telas (Features) -->
  <script src="js/features/observation.js?v=2.03"></script>
  <script src="js/features/synthesis.js?v=2.16"></script>
  <script src="js/features/schedule.js?v=2.03"></script>
  <script src="js/features/history_notes.js?v=2.17"></script>
  <script src="js/features/management.js?v=2.03"></script>
  <script src="js/features/indicators.js?v=2.27"></script>
  <script src="js/features/insumos.js?v=2.03"></script>
  <script src="js/features/support_feedback.js?v=2.16"></script>

  <!-- 4. Serviços de Backup, Exportação & Relatórios -->
  <script src="js/services/export_backup.js?v=2.17"></script>

  <!-- 5. Motor Automatizado de Auditoria Modular (12 Módulos Canônicos) -->
  <script src="js/audit/audit_engine.js?v=2.17"></script>
```
Substituir os scripts alterados por:
```html
  <script src="js/core/rbac.js?v=2.06"></script>
  <script src="js/core/navigation.js?v=2.04"></script>

  <!-- 3. Funcionalidades & Telas (Features) -->
  <script src="js/features/observation.js?v=2.03"></script>
  <script src="js/features/synthesis.js?v=2.16"></script>
  <script src="js/features/schedule.js?v=2.03"></script>
  <script src="js/features/history_notes.js?v=2.18"></script>
  <script src="js/features/management.js?v=2.03"></script>
  <script src="js/features/indicators.js?v=2.27"></script>
  <script src="js/features/insumos.js?v=2.03"></script>
  <script src="js/features/support_feedback.js?v=2.16"></script>

  <!-- 4. Serviços de Backup, Exportação & Relatórios -->
  <script src="js/services/export_backup.js?v=2.17"></script>

  <!-- 5. Motor Automatizado de Auditoria Modular (12 Módulos Canônicos) -->
  <script src="js/audit/audit_engine.js?v=2.18"></script>
```

#### 3.1.5. Inserir registro da Versão 1.87 no `#modalChangelog` (`index.html`, antes da linha 2088)
Localizar:
```html
      <!-- VERSÃO 1.86 - BOTÕES FIXOS NA HOME MOBILE E MODAL DE PRÓXIMOS AGENDAMENTOS -->
```
Inserir imediatamente acima:
```html
      <!-- VERSÃO 1.87 - TELA INICIAL COORDENAÇÃO SEM BARRA INFERIOR E RÓTULO MINHA ESCOLA -->
      <div style="margin-bottom:20px; border-left:3px solid var(--primary); padding-left:14px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:14px; font-weight:800; color:var(--primary-dark);">Versão 1.87 · v8.2.53</span>
          <span style="font-size:11px; background:#EFF6FF; color:var(--primary); padding:2px 8px; border-radius:12px; font-weight:700;">02/12/2026</span>
        </div>
        <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
          Simplificação da Tela Inicial da Coordenação e Padronização para "Minha Escola":
        </div>
        <ul style="font-size:12px; color:var(--text-primary); margin-top:8px; line-height:1.6; padding-left:16px;">
          <li><strong>Remoção da Barra Inferior na Tela Inicial (Coordenação):</strong> Na visão da Coordenadora Pedagógica, a barra inferior de navegação deixa de ser exibida na Tela Inicial (onde todas as áreas já estão acessíveis pelos cartões centrais), permanecendo ativa nas demais telas para retorno e troca rápida de abas.</li>
          <li><strong>Renomeação para "Minha Escola":</strong> Atualização unificada do rótulo <em>Escola</em> para <em>Minha Escola</em> na aba superior desktop, na barra mobile, no cartão da Tela Inicial e na sub-aba da unidade escolar.</li>
        </ul>
      </div>

```

---

### Passo 3.2 — Estilos CSS (`css/02_layout.css` e `css/04_screens.css`)

#### 3.2.1. Ocultar barra inferior e ajustar espaçamento na Tela Inicial da Coordenadora (`css/02_layout.css`, após a linha 573)
Localizar em `css/02_layout.css` (dentro de `@media (max-width: 859px)`):
```css
      .is-coordinator-home #homeScheduledSection {
        display: none !important;
      }
    }
```
Substituir por:
```css
      .is-coordinator-home #homeScheduledSection {
        display: none !important;
      }
      body.coord-home-no-tabbar .main-wrapper {
        padding-bottom: 24px;
      }
    }
    body.coord-home-no-tabbar #mainMobileTabbar,
    body.coord-home-no-tabbar .mobile-tabbar {
      display: none !important;
    }
```

#### 3.2.2. Garantir ajuste ergonômico do rótulo `"Minha Escola"` na barra mobile (`css/04_screens.css`, linhas 256–273)
Localizar:
```css
    .tabbar-item {
      flex: 1;
      height: 100%;
      background: none;
      border: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      color: var(--text-secondary);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .tabbar-item.active { color: var(--primary); }
    .tabbar-item svg { width: 22px; height: 22px; }
```
Substituir por:
```css
    .tabbar-item {
      flex: 1;
      height: 100%;
      padding: 0 2px;
      min-width: 0;
      background: none;
      border: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      color: var(--text-secondary);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .tabbar-label {
      max-width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.15;
    }
    @media (max-width: 375px) {
      .tabbar-item { font-size: 10px; }
    }
    .tabbar-item.active { color: var(--primary); }
    .tabbar-item svg { width: 22px; height: 22px; }
```

---

### Passo 3.3 — Lógica de Navegação (`js/core/navigation.js`)

#### 3.3.1. Renomear `#mobTabSchool` em `updateMobileTabbarForRole()` (`js/core/navigation.js`, linhas 101–106)
Localizar:
```javascript
      if (curUser.roleKey === 'coordenador') {
        showSlot('mobTabHome', 'Início', '25%');
        showSlot('mobTabDiag', 'Dados', '25%');
        showSlot('mobTabHist', 'Histórico', '25%');
        showSlot('mobTabSchool', 'Escola', '25%');
      } else if (curUser.roleKey === 'formador') {
```
Substituir por:
```javascript
      if (curUser.roleKey === 'coordenador') {
        showSlot('mobTabHome', 'Início', '25%');
        showSlot('mobTabDiag', 'Dados', '25%');
        showSlot('mobTabHist', 'Histórico', '25%');
        showSlot('mobTabSchool', 'Minha Escola', '25%');
      } else if (curUser.roleKey === 'formador') {
```

#### 3.3.2. Adicionar helpers de visibilidade da barra inferior e aplicar em `navigateToTab()` (`js/core/navigation.js`, após linha 123 e linhas 318–321)
Localizar o fechamento de `updateMobileTabbarForRole` (linhas 121–125):
```javascript
        showSlot('mobTabMenu', 'Mais', '33.33%');
      }
    }

    function navigateToTab(tabName, subFilter = null, options = {}) {
```
Substituir por:
```javascript
        showSlot('mobTabMenu', 'Mais', '33.33%');
      }
    }

    function isCoordinatorOnHomeScreen(user) {
      const curUser = user || (typeof getCurrentUser === 'function' ? getCurrentUser() : null);
      if (!curUser || curUser.roleKey !== 'coordenador') return false;
      const homeScreen = document.getElementById('screenHome');
      if (!homeScreen || !homeScreen.classList.contains('active')) return false;
      const homeGestaoView = document.getElementById('homeGestaoView');
      if (homeGestaoView && homeGestaoView.style.display === 'block') return false;
      return true;
    }

    function syncMainMobileTabbarVisibility(user) {
      const hideForCoordHome = isCoordinatorOnHomeScreen(user);
      if (document.body) {
        document.body.classList.toggle('coord-home-no-tabbar', hideForCoordHome);
      }
      const mainTabbar = document.getElementById('mainMobileTabbar') || document.querySelector('.mobile-tabbar');
      if (!mainTabbar) return;
      const isActiveObs = Boolean(
        (document.body && document.body.classList.contains('obs-active-mode')) ||
        document.getElementById('screenActiveObs')?.classList.contains('active')
      );
      mainTabbar.style.display = (isActiveObs || hideForCoordHome) ? 'none' : '';
    }

    function navigateToTab(tabName, subFilter = null, options = {}) {
```

Em seguida, localizar o bloco de restauração da barra inferior ao final de `navigateToTab()` (`js/core/navigation.js`, linhas 318–321):
```javascript
      // Restaura barra inferior principal e oculta barra de dimensões / FAB
      const mainTabbar = document.getElementById('mainMobileTabbar') || document.querySelector('.mobile-tabbar');
      if (mainTabbar) mainTabbar.style.display = '';
```
Substituir por:
```javascript
      // Restaura barra inferior principal (mantendo-a oculta na Tela Inicial da Coordenadora) e oculta barra de dimensões / FAB
      syncMainMobileTabbarVisibility(user);
```

---

### Passo 3.4 — RBAC e Rótulos da Coordenação (`js/core/rbac.js`)

#### 3.4.1. Limpar classe da barra inferior no `executeLogout()` (`js/core/rbac.js`, linhas 519–524)
Localizar:
```javascript
      const homeDraftsContainer = document.getElementById('homeDraftsContainer');
      if (homeDraftsContainer) homeDraftsContainer.innerHTML = '';

      document.getElementById('modalLoginScreen').classList.add('active');
    }
```
Substituir por:
```javascript
      const homeDraftsContainer = document.getElementById('homeDraftsContainer');
      if (homeDraftsContainer) homeDraftsContainer.innerHTML = '';

      if (document.body) document.body.classList.remove('coord-home-no-tabbar');
      const mainTabbarLogout = document.getElementById('mainMobileTabbar') || document.querySelector('.mobile-tabbar');
      if (mainTabbarLogout) mainTabbarLogout.style.display = '';

      document.getElementById('modalLoginScreen').classList.add('active');
    }
```

#### 3.4.2. Atualizar rótulos de `'Escola'` para `'Minha Escola'` em `applyUserRoleUI()` (`js/core/rbac.js`, linhas 1043–1057)
Localizar:
```javascript
      if (user.roleKey === 'coordenador') {
        if (opNavTab) {
          opNavTab.style.display = 'flex';
          if (opNavLabel) opNavLabel.innerText = 'Escola';
        }
        if (homeOpCard) {
          homeOpCard.style.display = 'none';
        }
        if (mobMenuOpBtn) {
          mobMenuOpBtn.style.display = 'flex';
          if (mobMenuOpText) mobMenuOpText.innerText = 'Gestão da Minha Escola';
        }
        if (pedagUnitsLabel) pedagUnitsLabel.innerHTML = '<span class="pedag-tab-full-text">Minha Escola</span><span class="pedag-tab-mobile-text">Escola</span>';
```
Substituir por:
```javascript
      if (user.roleKey === 'coordenador') {
        if (opNavTab) {
          opNavTab.style.display = 'flex';
          if (opNavLabel) opNavLabel.innerText = 'Minha Escola';
        }
        if (homeOpCard) {
          homeOpCard.style.display = 'none';
        }
        if (mobMenuOpBtn) {
          mobMenuOpBtn.style.display = 'flex';
          if (mobMenuOpText) mobMenuOpText.innerText = 'Gestão da Minha Escola';
        }
        if (pedagUnitsLabel) pedagUnitsLabel.innerHTML = '<span class="pedag-tab-full-text">Minha Escola</span><span class="pedag-tab-mobile-text">Minha Escola</span>';
```

#### 3.4.3. Sincronizar visibilidade da barra inferior ao fim de `applyUserRoleUI()` (`js/core/rbac.js`, linhas 1221–1225)
Localizar:
```javascript
      syncSecondaryModulesToggleUI();
      if (typeof updateMobileTabbarForRole === 'function') {
        updateMobileTabbarForRole(user);
      }
    }
```
Substituir por:
```javascript
      syncSecondaryModulesToggleUI();
      if (typeof updateMobileTabbarForRole === 'function') {
        updateMobileTabbarForRole(user);
      }
      if (typeof syncMainMobileTabbarVisibility === 'function') {
        syncMainMobileTabbarVisibility(user);
      }
    }
```

---

### Passo 3.5 — Sincronização na Renderização da Home (`js/features/history_notes.js`)

Localizar o fechamento de `renderHomeScreen()` (`js/features/history_notes.js`, linhas 634–640):
```javascript
          coordSchedBtnHist.removeAttribute('title');
          coordSchedBtnHist.removeAttribute('aria-disabled');
          coordSchedBtnHist.style.opacity = '1';
          coordSchedBtnHist.style.cursor = 'pointer';
        }
      }
    }
```
Substituir por:
```javascript
          coordSchedBtnHist.removeAttribute('title');
          coordSchedBtnHist.removeAttribute('aria-disabled');
          coordSchedBtnHist.style.opacity = '1';
          coordSchedBtnHist.style.cursor = 'pointer';
        }
      }

      if (typeof syncMainMobileTabbarVisibility === 'function') {
        syncMainMobileTabbarVisibility(user);
      }
    }
```

---

### Passo 3.6 — Changelog em Texto (`CHANGELOG.md`)

1. Inserir no topo da tabela executiva de `CHANGELOG.md` (acima da linha da versão `1.86`):
   ```markdown
   | **1.87** | 02/12/2026 | `intermediárias/aplicativo_v1.87_home_coordenadora_sem_barra_minha_escola.html` | `planos_de_implementacao/plano_home_coordenadora_sem_barra_inferior_e_minha_escola.md` | Remoção da barra inferior (`#mainMobileTabbar`) na Tela Inicial da Coordenadora (`body.coord-home-no-tabbar` + `syncMainMobileTabbarVisibility`), mantendo-a visível nas subtelas e demais perfis; e renomeação unificada de *Escola* para *Minha Escola* no hub da Home, barra desktop, barra mobile e sub-aba da unidade |
   ```
2. Inserir a seção detalhada correspondente da **Versão 1.87** no histórico detalhado de `CHANGELOG.md`.

---

## 4. Critérios de Aceite e Roteiro de Teste/Validação

1. **Coordenadora na Tela Inicial (`mariana` / `home`) no Celular (`<= 859px`):**
   - A barra inferior `#mainMobileTabbar` **não é exibida** (`display: none` e `body.coord-home-no-tabbar` ativa).
   - O `padding-bottom` de `.main-wrapper` é `24px` (sem espaço em branco residual no rodapé).
   - O cartão 4 de `#coordinatorHomeHub` exibe o título **`Minha Escola`**.
2. **Coordenadora nas Demais Telas (`indicators`, `history`, `supportFeedback`, `opManagement`):**
   - Ao tocar em qualquer dos 4 cartões do hub (ou navegar pelo desktop), `body.coord-home-no-tabbar` é removida e `#mainMobileTabbar` volta a aparecer no celular com as 4 abas: **`Início`**, **`Dados`**, **`Histórico`** e **`Minha Escola`**.
   - Na tela `opManagement`, tanto o título da aba superior desktop (`#deskTabOpManagementLabel`) quanto a sub-aba `#pedagTabUnitsLabel` (desktop e mobile) exibem **`Minha Escola`**.
   - Ao tocar em **`Início`** na barra inferior (ou no logotipo da barra superior), retorna para a Tela Inicial e a barra inferior volta a desaparecer.
3. **Observação Ativa e Retorno (`screenActiveObs` → `home`):**
   - Durante observação ativa, `#mainMobileTabbar` segue oculta (`obs-active-mode`). Ao salvar rascunho ou descartar voltando para `home` como Coordenadora, continua oculta na Tela Inicial.
4. **Isolamento nos Demais Perfis (`formador`, `nucleo_ei`, `professora`, `gestor`, `suprimentos`):**
   - Ao trocar da Coordenadora para Formadora (`clarice`), Núcleo de EI (`helena`) ou Docente na Tela Inicial, `body.coord-home-no-tabbar` é removida imediatamente e `#mainMobileTabbar` permanece disponível no mobile normalmente.
5. **Desktop (`>= 860px`):**
   - `.desktop-nav` da Coordenadora exibe exatamente as 5 abas: `Início | Dados | Histórico | Feedback e Apoio | Minha Escola`.
   - `.mobile-tabbar` permanece oculta (`display: none !important`).
6. **Validação Técnica Obrigatória:**
   - `node --check js/core/navigation.js js/core/rbac.js js/features/history_notes.js js/audit/audit_engine.js` sem erros;
   - `python3 audit_platform.py --check-syntax` 100% aprovado;
   - `python3 audit_platform.py --silent-on-success` 100% aprovado após `git push origin main`.

---

## 5. Seção Obrigatória: Alterações / Adições / Exclusões no Algoritmo de Auditoria

### Arquivo impactado: `js/audit/audit_engine.js` — Módulo 12 (`navegacao_layout`)
*(Nenhuma alteração necessária em `audit_platform.py`.)*

#### 5.1. Alteração de asserção existente (rótulo `"Minha Escola"` na barra desktop e verificação da barra mobile por tela)
Localizar em `js/audit/audit_engine.js` (linhas 4296–4305):
```javascript
              // v1.82: Validação da barra mobile de 4 abas por perfil e alternador no Histórico
              selectUserAccount('mariana');
              const visibleMobTabsCoord = Array.from(document.querySelectorAll('#mainMobileTabbar .tabbar-item')).filter(b => b.style.display !== 'none').length;
              if (visibleMobTabsCoord !== 4) {
                throw new Error(`v1.82: Coordenadora deve possuir exatamente 4 abas na barra mobile (obtido: ${visibleMobTabsCoord})`);
              }
              const visibleDeskTabsCoord = Array.from(document.querySelectorAll('.desktop-nav .nav-link')).filter(b => b.style.display !== 'none').map(b => b.textContent.trim());
              if (visibleDeskTabsCoord.length !== 5 || visibleDeskTabsCoord.join('|') !== 'Início|Dados|Histórico|Feedback e Apoio|Escola') {
                throw new Error(`Coordenadora deve possuir exatamente 5 abas no desktop (Início|Dados|Histórico|Feedback e Apoio|Escola), obtido: ${visibleDeskTabsCoord.join('|')}`);
              }
```
Substituir por:
```javascript
              // v1.82 / v1.87: Validação da barra mobile de 4 abas, ocultação na Home da Coordenadora e rótulo "Minha Escola"
              selectUserAccount('mariana');
              const mainMobTabbarEl = document.getElementById('mainMobileTabbar');
              if (!mainMobTabbarEl || mainMobTabbarEl.style.display !== 'none' || !document.body.classList.contains('coord-home-no-tabbar')) {
                throw new Error('v1.87: #mainMobileTabbar deve permanecer oculto na Tela Inicial da Coordenadora (coord-home-no-tabbar)');
              }
              const visibleMobTabsCoord = Array.from(document.querySelectorAll('#mainMobileTabbar .tabbar-item')).filter(b => b.style.display !== 'none').length;
              if (visibleMobTabsCoord !== 4) {
                throw new Error(`v1.82: Coordenadora deve possuir exatamente 4 abas configuradas na barra mobile (obtido: ${visibleMobTabsCoord})`);
              }
              const mobSchoolLabelText = document.querySelector('#mobTabSchool .tabbar-label')?.innerText?.trim();
              if (mobSchoolLabelText !== 'Minha Escola') {
                throw new Error(`v1.87: Rótulo esperado em #mobTabSchool é "Minha Escola", obtido: "${mobSchoolLabelText}"`);
              }
              const visibleDeskTabsCoord = Array.from(document.querySelectorAll('.desktop-nav .nav-link')).filter(b => b.style.display !== 'none').map(b => b.textContent.trim());
              if (visibleDeskTabsCoord.length !== 5 || visibleDeskTabsCoord.join('|') !== 'Início|Dados|Histórico|Feedback e Apoio|Minha Escola') {
                throw new Error(`Coordenadora deve possuir exatamente 5 abas no desktop (Início|Dados|Histórico|Feedback e Apoio|Minha Escola), obtido: ${visibleDeskTabsCoord.join('|')}`);
              }
```

#### 5.2. Adição de asserções do rótulo `"Minha Escola"` no hub e restauração da barra mobile nas subtelas e demais perfis
Localizar em `js/audit/audit_engine.js` (linhas 4354–4379):
```javascript
                btn.click();
                const scr = document.getElementById(hr.screenId);
                if (!scr || !scr.classList.contains('active')) {
                  throw new Error(`v1.85: Clique em #${hr.btnId} não ativou #${hr.screenId}`);
                }
              }
              const schoolHubBtn = document.getElementById('coordHubBtnSchool');
              if (!schoolHubBtn) throw new Error('v1.85: Botão #coordHubBtnSchool não encontrado');
              schoolHubBtn.click();
              const gestaoViewCheck = document.getElementById('homeGestaoView');
              if (!gestaoViewCheck || gestaoViewCheck.style.display !== 'block') {
                throw new Error('v1.85: Clique em #coordHubBtnSchool não exibiu #homeGestaoView');
              }
              navigateToTab('home');

              // Isolamento em outros perfis (Formadora e Núcleo de EI)
              selectUserAccount('clarice');
              if (coordHubEl.style.display !== 'none' || coordSchedBtnEl.style.display !== 'none' || coordHomeViewEl.classList.contains('is-coordinator-home')) {
                throw new Error('v1.85: Elementos exclusivos da Home do Coordenador vazaram para Formadora');
              }
              selectUserAccount('helena');
              if (coordHubEl.style.display !== 'none' || coordSchedBtnEl.style.display !== 'none' || coordHomeViewEl.classList.contains('is-coordinator-home')) {
                throw new Error('v1.85: Elementos exclusivos da Home do Coordenador vazaram para Núcleo de EI');
              }
              selectUserAccount('mariana');
              navigateToTab('home');
```
Substituir por:
```javascript
                btn.click();
                const scr = document.getElementById(hr.screenId);
                if (!scr || !scr.classList.contains('active')) {
                  throw new Error(`v1.85: Clique em #${hr.btnId} não ativou #${hr.screenId}`);
                }
                if (mainMobTabbarEl.style.display === 'none' || document.body.classList.contains('coord-home-no-tabbar')) {
                  throw new Error(`v1.87: #mainMobileTabbar deve ser restaurado ao sair da Tela Inicial para #${hr.screenId}`);
                }
              }
              const schoolHubBtn = document.getElementById('coordHubBtnSchool');
              if (!schoolHubBtn) throw new Error('v1.85: Botão #coordHubBtnSchool não encontrado');
              const schoolHubTitle = schoolHubBtn.querySelector('.coord-hub-title')?.innerText?.trim();
              if (schoolHubTitle !== 'Minha Escola') {
                throw new Error(`v1.87: Cartão #coordHubBtnSchool deve exibir "Minha Escola", obtido: "${schoolHubTitle}"`);
              }
              schoolHubBtn.click();
              const gestaoViewCheck = document.getElementById('homeGestaoView');
              if (!gestaoViewCheck || gestaoViewCheck.style.display !== 'block') {
                throw new Error('v1.85: Clique em #coordHubBtnSchool não exibiu #homeGestaoView');
              }
              if (mainMobTabbarEl.style.display === 'none' || document.body.classList.contains('coord-home-no-tabbar')) {
                throw new Error('v1.87: #mainMobileTabbar deve permanecer habilitado na aba Minha Escola (#homeGestaoView)');
              }
              navigateToTab('home');
              if (mainMobTabbarEl.style.display !== 'none' || !document.body.classList.contains('coord-home-no-tabbar')) {
                throw new Error('v1.87: Retornar à Home da Coordenadora deve ocultar #mainMobileTabbar novamente');
              }

              // Isolamento em outros perfis (Formadora e Núcleo de EI)
              selectUserAccount('clarice');
              if (coordHubEl.style.display !== 'none' || coordSchedBtnEl.style.display !== 'none' || coordHomeViewEl.classList.contains('is-coordinator-home')) {
                throw new Error('v1.85: Elementos exclusivos da Home do Coordenador vazaram para Formadora');
              }
              if (mainMobTabbarEl.style.display === 'none' || document.body.classList.contains('coord-home-no-tabbar')) {
                throw new Error('v1.87: Ocultação da barra inferior vazou para a Home da Formadora');
              }
              selectUserAccount('helena');
              if (coordHubEl.style.display !== 'none' || coordSchedBtnEl.style.display !== 'none' || coordHomeViewEl.classList.contains('is-coordinator-home')) {
                throw new Error('v1.85: Elementos exclusivos da Home do Coordenador vazaram para Núcleo de EI');
              }
              if (mainMobTabbarEl.style.display === 'none' || document.body.classList.contains('coord-home-no-tabbar')) {
                throw new Error('v1.87: Ocultação da barra inferior vazou para a Home do Núcleo de EI');
              }
              selectUserAccount('mariana');
              navigateToTab('home');
```

#### 5.3. Atualização da asserção de Changelog no Módulo 12 (`js/audit/audit_engine.js`, linhas 4505–4509)
Localizar:
```javascript
              // Validação do card da versão atual no modal de changelog
              if (!modalChg.innerHTML.includes('Versão 1.86')) {
                throw new Error('#modalChangelog não contém o card descritivo da Versão 1.86');
              }
              logger.log('Asserção de Integridade do Registro da Versão 1.86 (v8.2.52)', true);
```
Substituir por:
```javascript
              // Validação do card da versão atual no modal de changelog
              if (!modalChg.innerHTML.includes('Versão 1.87')) {
                throw new Error('#modalChangelog não contém o card descritivo da Versão 1.87');
              }
              logger.log('Asserção de Integridade do Registro da Versão 1.87 (v8.2.53)', true);
```
