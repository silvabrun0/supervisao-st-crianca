# Plano de Implementação: Correção de SVGs, PNGs e Virtudes na Visão da Coordenadora de EI

> **0. Diretriz de Execução (Obrigatório para a Etapa 2 — O Operário)**
> Antes de iniciar qualquer alteração no código, o assistente executor **DEVE obrigatoriamente ler e seguir integralmente as diretrizes do arquivo `WORKFLOW.md` na raiz do projeto e da skill `execucao-operario`**.
> Aplique estritamente os blocos de código especificados abaixo, valide a sintaxe com `python3 audit_platform.py --check-syntax`, sincronize os arquivos espelhados (incluindo `firebase_deploy/public/` e `assets/`), salve o backup em `intermediárias/`, atualize o `CHANGELOG.md` + `#modalChangelog` e execute `python3 audit_platform.py --silent-on-success` após o push.

---

## 1. Diagnóstico e Contexto

Na visão da **Coordenadora do Núcleo de EI** (`isNucleoEI(user)`, ex.: perfil `helena`, tela inicial `#nucleoEiHomeDashboard`), foram identificados três conjuntos de falhas estruturais e visuais:

### 1.1. Virtudes e Dificuldades Sistêmicas (`#nucleoEiHomeSystemicCard`)
- **Cenário atual (`js/features/history_notes.js`, linhas 922–958):**
  1. A função `renderNucleoEiHomeDashboard()` consome `analyzeSystemicHighlights(...)` de `js/features/indicators.js`, porém lê `sys.problems` em vez de `sys.difficulties`. Como `analyzeSystemicHighlights()` retorna `{ difficulties, virtues, dimStatusMap, subStatusMap }` (não existe `sys.problems`), a coluna **Dificuldades sistêmicas** fica sempre vazia (`[]`).
  2. Ao renderizar os itens das colunas de dificuldades e virtudes, o código acessa `p.label`, `p.pct`, `v.label` e `v.pct`, propriedades que **não existem** nos objetos retornados por `analyzeSystemicHighlights()` (cujos campos reais são `title` e `score`, conforme `js/features/indicators.js:1545-1560`). Como consequência, os cards de **Virtudes sistêmicas** exibem literalmente **`undefined`** e **`undefined%`**.
  3. O HTML gerado usa classes CSS inexistentes em `css/04_screens.css` (`.ind-systemic-col-title.is-problem`, `.ind-systemic-item.is-problem`, `.ind-systemic-name`, `.ind-systemic-pct`), resultando em perda de estilização, contraste e alinhamento em relação ao padrão Hallmark já utilizado em `renderFormadoraHomeDashboard()` (`js/features/history_notes.js:743-783`).
- **Resultado esperado:**
  - `renderNucleoEiHomeDashboard()` deve ler `sys.difficulties` e `sys.virtues`, renderizando `it.title` e `it.score` com escape HTML, utilizando exatamente a mesma estrutura semântica e classes Hallmark de `renderFormadoraHomeDashboard()` (`.ind-surface-card`, `.ind-card-head`, `.ind-systemic-grid`, `.ind-systemic-col.is-difficulty`, `.ind-systemic-col.is-virtue`, `.ind-systemic-col-head`, `.ind-systemic-col-title`, `.ind-systemic-col-count`, `.ind-systemic-list`, `.formadora-home-sys-item`, `.formadora-home-sys-name`, `.formadora-home-sys-score`, `.ind-empty-subtle`).

### 1.2. SVGs dos Cards de Acesso Rápido (`#nucleoEiHomeHub`)
- **Cenário atual (`js/features/history_notes.js`, linhas 980–1022 e `css/02_layout.css`, linhas 458–477):**
  1. Os 4 cartões `.coord-hub-card` dentro de `#nucleoEiHomeHub` contêm `<svg viewBox="0 0 24 24" ...>` **sem atributos `width="24"` e `height="24"`**.
  2. No arquivo `css/02_layout.css`, a classe `.coord-hub-icon` define `width: 48px; height: 48px; display: inline-flex;`, porém **não há regra `.coord-hub-icon svg`** limitando largura e altura do SVG filho. Sem `width`/`height` explícitos, os `<svg>` assumem o tamanho intrínseco padrão do navegador (`300px × 150px`) ou sofrem distorção/estouro dentro do contêiner flex de `48px × 48px`.
  3. Além disso, os cards de `#nucleoEiHomeHub` usam `<div>` dentro de `<button>` e não possuem o indicador direcional `.coord-hub-chevron`, diferindo do padrão de `#coordinatorHomeHub` (`index.html:195-245`).
- **Resultado esperado:**
  - Todos os `<svg>` de `#nucleoEiHomeHub` devem possuir `width="24" height="24"` explícitos, estrutura com `<span>` dentro de `<button>` e `.coord-hub-chevron` (`width="20" height="20"`), além de uma regra defensiva `.coord-hub-icon svg` e `.coord-hub-chevron svg` em `css/02_layout.css` para blindar qualquer hub futuro contra estouro de SVG.

### 1.3. PNGs e Sincronização de `assets/` (`logo_sertao_crianca.png`, `logo_prefeitura_patos.png`, `logo_lepes.png`)
- **Cenário atual:**
  1. `index.html` (linhas 28 e 6773) referencia `assets/logo_sertao_crianca.png` (com fallback `../assets/logo_sertao_crianca.png`), e a pasta raiz `assets/` contém `logo_sertao_crianca.png` (629×391), `logo_prefeitura_patos.png` (834×292) e `logo_lepes.png` (1024×299).
  2. Entretanto, o diretório espelhado de deploy **`firebase_deploy/public/assets/` não existe** (`No such file or directory`), fazendo com que qualquer requisição a `assets/logo_sertao_crianca.png` no ambiente Firebase retorne **HTTP 404** (imagem quebrada no cabeçalho de todas as visões, inclusive da Coordenadora de EI, e na tela de login).
  3. As tags `<img>` da marca em `index.html:28` e `index.html:6773` não possuem atributos intrínsecos `width` / `height` (causando CLS antes do carregamento) nem ocultação segura caso falhem ambos os caminhos.
- **Resultado esperado:**
  - Sincronizar integralmente `assets/` para `firebase_deploy/public/assets/` (`logo_sertao_crianca.png`, `logo_prefeitura_patos.png`, `logo_lepes.png`).
  - Garantir na `index.html` (e na cópia `firebase_deploy/public/index.html`) dimensões intrínsecas e fallback limpo nas `<img>` de `assets/logo_sertao_crianca.png`.
  - Validar automaticamente na suíte de auditoria (`audit_engine.js`) que todas as imagens PNG visíveis estão carregadas (`complete === true && naturalWidth > 0`) e que nenhum `<svg>` em `#nucleoEiHomeHub` excede o tamanho do seu contêiner `.coord-hub-icon`.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo | Símbolo / Seletor / Escopo | Tipo de Alteração |
|---|---|---|
| `js/features/history_notes.js` | `renderNucleoEiHomeDashboard(user, container)` (linhas 922–1022) | Correção de `sys.difficulties`, `it.title`/`it.score`, classes CSS Hallmark, `width="24" height="24"` nos SVGs de `#nucleoEiHomeHub`, uso de `<span>` e `.coord-hub-chevron` |
| `css/02_layout.css` | `.coord-hub-icon svg`, `.coord-hub-chevron svg` (após linha 512) | Regra CSS defensiva para dimensionamento de SVGs nos cards do hub |
| `index.html` | Navbar (linha 28) e `#modalLoginScreen` (linha 6773) | Atributos `width`/`height` intrínsecos em `logo_sertao_crianca.png` e fallback consistente |
| `firebase_deploy/public/assets/` | Pasta de imagens PNG | Criação/cópia espelhada dos 3 PNGs de `assets/` |
| `firebase_deploy/public/index.html`, `firebase_deploy/public/css/02_layout.css`, `firebase_deploy/public/js/features/history_notes.js`, `firebase_deploy/public/js/audit/audit_engine.js` | Cópias espelhadas de deploy | Sincronização obrigatória conforme `WORKFLOW.md` |
| `js/audit/audit_engine.js` | Módulo `auth_rbac` (linhas 342–358) e Módulo `navegacao_layout` | Novas asserções automatizadas para `#nucleoEiHomeSystemicCard` (ausência de `undefined`), SVGs de `#nucleoEiHomeHub` e integridade de PNGs (`naturalWidth > 0`) |

---

## 3. Especificação de Implementação Passo a Passo

### Passo 1: Corrigir `#nucleoEiHomeSystemicCard` e `#nucleoEiHomeHub` em `js/features/history_notes.js`

Localizar em `js/features/history_notes.js` o bloco entre as linhas **922 e 1022** dentro de `renderNucleoEiHomeDashboard(user, container)`:

**Bloco Atual (linhas 922–958):**
```javascript
      let systemicHtml = '';
      if (redeFinalized.length > 0 && typeof calculateHierarchyStats === 'function' && typeof analyzeSystemicHighlights === 'function') {
        const redeStats = calculateHierarchyStats(redeFinalized, activeSections);
        const sys = analyzeSystemicHighlights(redeStats, redeStats, redeFinalized, activeSections);
        const problems = (sys.problems || []).slice(0, 2);
        const virtues = (sys.virtues || []).slice(0, 2);
        if (problems.length > 0 || virtues.length > 0) {
          systemicHtml = `
            <div class="card" id="nucleoEiHomeSystemicCard" style="margin-bottom:18px; padding:16px 18px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
                <h3 style="margin:0; font-size:15px; font-weight:700; color:var(--ink-primary);">Destaques Sistêmicos da Rede (${activeYear})</h3>
                <button type="button" class="btn btn-ghost btn-sm" onclick="navigateToTab('indicators')">Ver análise nos Dados</button>
              </div>
              <div class="ind-systemic-grid">
                <div>
                  <div class="ind-systemic-col-title is-problem">Dificuldades sistêmicas</div>
                  ${problems.length ? problems.map(p => `
                    <div class="ind-systemic-item is-problem">
                      <span class="ind-systemic-name">${escHtml(p.label)}</span>
                      <span class="ind-systemic-pct">${p.pct}%</span>
                    </div>
                  `).join('') : '<div style="font-size:12px; color:var(--ink-muted);">Sem gargalos críticos detectados.</div>'}
                </div>
                <div>
                  <div class="ind-systemic-col-title is-virtue">Virtudes sistêmicas</div>
                  ${virtues.length ? virtues.map(v => `
                    <div class="ind-systemic-item is-virtue">
                      <span class="ind-systemic-name">${escHtml(v.label)}</span>
                      <span class="ind-systemic-pct">${v.pct}%</span>
                    </div>
                  `).join('') : '<div style="font-size:12px; color:var(--ink-muted);">Ainda sem virtudes consolidadas.</div>'}
                </div>
              </div>
            </div>
          `;
        }
      }
```

**Substituir por:**
```javascript
      let systemicHtml = '';
      if (redeFinalized.length > 0 && typeof calculateHierarchyStats === 'function' && typeof analyzeSystemicHighlights === 'function') {
        const redeStats = calculateHierarchyStats(redeFinalized, activeSections);
        const sys = analyzeSystemicHighlights(redeStats, redeStats, redeFinalized, activeSections);
        const allDiffs = sys.difficulties || [];
        const allVirtues = sys.virtues || [];
        const topDiffs = allDiffs.slice(0, 2);
        const topVirtues = allVirtues.slice(0, 2);
        if (topDiffs.length > 0 || topVirtues.length > 0) {
          const renderMiniList = (items, isDiff) => items.map(it => `
            <div class="formadora-home-sys-item ${isDiff ? 'is-difficulty' : 'is-virtue'}">
              <div class="formadora-home-sys-name">${escHtml(it.title || 'Critério sem título')}</div>
              <strong class="formadora-home-sys-score ${isDiff ? 'is-difficulty' : 'is-virtue'}">${Number.isFinite(Number(it.score)) ? it.score + '%' : '—'}</strong>
            </div>
          `).join('');

          systemicHtml = `
            <div class="ind-surface-card" id="nucleoEiHomeSystemicCard" style="margin-bottom:18px;">
              <div class="ind-card-head" style="margin-bottom:10px;">
                <div>
                  <h3 class="ind-card-title">Destaques sistêmicos da rede (${activeYear})</h3>
                  <div class="ind-muted-count">Dimensões e subdimensões com maior fragilidade ou solidez</div>
                </div>
                <button type="button" class="ind-inline-link" onclick="navigateToTab('indicators')">Ver análise nos Dados →</button>
              </div>
              <div class="ind-systemic-grid">
                <div class="ind-systemic-col is-difficulty">
                  <div class="ind-systemic-col-head">
                    <span class="ind-systemic-col-title">Dificuldades sistêmicas</span>
                    <span class="ind-systemic-col-count">${allDiffs.length}</span>
                  </div>
                  <div class="ind-systemic-list">
                    ${topDiffs.length > 0 ? renderMiniList(topDiffs, true) : `<div class="ind-empty-subtle">Sem alertas sistêmicos neste recorte.</div>`}
                  </div>
                </div>
                <div class="ind-systemic-col is-virtue">
                  <div class="ind-systemic-col-head">
                    <span class="ind-systemic-col-title">Virtudes sistêmicas</span>
                    <span class="ind-systemic-col-count">${allVirtues.length}</span>
                  </div>
                  <div class="ind-systemic-list">
                    ${topVirtues.length > 0 ? renderMiniList(topVirtues, false) : `<div class="ind-empty-subtle">Ainda sem virtudes acima do limiar neste recorte.</div>`}
                  </div>
                </div>
              </div>
            </div>
          `;
        }
      }
```

Em seguida, no mesmo arquivo `js/features/history_notes.js`, localizar `#nucleoEiHomeHub` (linhas **980–1022**):

**Bloco Atual (linhas 980–1022):**
```javascript
        <section id="nucleoEiHomeHub" class="coord-home-hub" aria-label="Acesso rápido da Coordenação de EI" style="margin-bottom:18px;">
          <div class="coord-hub-grid">
            <button type="button" class="coord-hub-card" onclick="navigateToTab('opManagement')">
              <div class="coord-hub-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-4h6v4"/></svg>
              </div>
              <div class="coord-hub-body">
                <div class="coord-hub-title">Gestão da Rede</div>
                <div class="coord-hub-desc">Polos, unidades escolares, servidores e extrações SSOT</div>
              </div>
            </button>

            <button type="button" class="coord-hub-card" onclick="navigateToTab('indicators')">
              <div class="coord-hub-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
              </div>
              <div class="coord-hub-body">
                <div class="coord-hub-title">Painel &amp; Indicadores</div>
                <div class="coord-hub-desc">Gráficos, comparativos entre polos e resultados da rede</div>
              </div>
            </button>

            <button type="button" class="coord-hub-card" onclick="navigateToTab('rubrics')">
              <div class="coord-hub-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              </div>
              <div class="coord-hub-body">
                <div class="coord-hub-title">Matrizes &amp; Rubricas</div>
                <div class="coord-hub-desc">Critérios de observação e instrumentos oficiais</div>
              </div>
            </button>

            <button type="button" class="coord-hub-card" onclick="navigateToTab('notes')">
              <div class="coord-hub-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              </div>
              <div class="coord-hub-body">
                <div class="coord-hub-title">Registros Formativos</div>
                <div class="coord-hub-desc">Acompanhar encaminhamentos e ocorrências da rede</div>
              </div>
            </button>
          </div>
        </section>
```

**Substituir por:**
```javascript
        <section id="nucleoEiHomeHub" class="coord-home-hub" aria-label="Acesso rápido da Coordenação de EI" style="margin-bottom:18px;">
          <div class="coord-hub-grid" role="navigation" aria-label="Acesso rápido da Coordenação de EI">
            <button type="button" class="coord-hub-card" onclick="navigateToTab('opManagement')">
              <span class="coord-hub-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-4h6v4"/></svg>
              </span>
              <span class="coord-hub-body">
                <span class="coord-hub-title">Gestão da Rede</span>
                <span class="coord-hub-desc">Polos, unidades escolares, servidores e extrações SSOT</span>
              </span>
              <span class="coord-hub-chevron" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </span>
            </button>

            <button type="button" class="coord-hub-card" onclick="navigateToTab('indicators')">
              <span class="coord-hub-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
              </span>
              <span class="coord-hub-body">
                <span class="coord-hub-title">Painel &amp; Indicadores</span>
                <span class="coord-hub-desc">Gráficos, comparativos entre polos e resultados da rede</span>
              </span>
              <span class="coord-hub-chevron" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </span>
            </button>

            <button type="button" class="coord-hub-card" onclick="navigateToTab('rubrics')">
              <span class="coord-hub-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              </span>
              <span class="coord-hub-body">
                <span class="coord-hub-title">Matrizes &amp; Rubricas</span>
                <span class="coord-hub-desc">Critérios de observação e instrumentos oficiais</span>
              </span>
              <span class="coord-hub-chevron" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </span>
            </button>

            <button type="button" class="coord-hub-card" onclick="navigateToTab('notes')">
              <span class="coord-hub-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              </span>
              <span class="coord-hub-body">
                <span class="coord-hub-title">Registros Formativos</span>
                <span class="coord-hub-desc">Acompanhar encaminhamentos e ocorrências da rede</span>
              </span>
              <span class="coord-hub-chevron" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </span>
            </button>
          </div>
        </section>
```

---

### Passo 2: Blindagem CSS para SVGs do Hub em `css/02_layout.css`

Localizar em `css/02_layout.css` as linhas **509–513** (`.coord-hub-card:hover .coord-hub-chevron`):

**Bloco Atual:**
```css
    .coord-hub-card:hover .coord-hub-chevron {
      color: var(--brand-primary);
      transform: translateX(2px);
    }
```

**Substituir por:**
```css
    .coord-hub-card:hover .coord-hub-chevron {
      color: var(--brand-primary);
      transform: translateX(2px);
    }
    .coord-hub-icon svg {
      width: 24px;
      height: 24px;
      display: block;
      flex-shrink: 0;
    }
    .coord-hub-chevron svg {
      width: 20px;
      height: 20px;
      display: block;
      flex-shrink: 0;
    }
```

---

### Passo 3: Correção e Sincronização dos PNGs (`assets/` e `index.html`)

1. **Sincronizar pasta `assets/` para `firebase_deploy/public/assets/`:**
   Copiar os 3 arquivos PNG (`logo_sertao_crianca.png`, `logo_prefeitura_patos.png`, `logo_lepes.png`) da pasta `assets/` da raiz para `firebase_deploy/public/assets/`:
   ```bash
   mkdir -p firebase_deploy/public/assets
   cp -p assets/*.png firebase_deploy/public/assets/
   ```

2. **Adicionar dimensões intrínsecas nas `<img>` de `logo_sertao_crianca.png` em `index.html`:**
   - **Linha 28 (`index.html`):**
     - Atual:
       ```html
       <img src="assets/logo_sertao_crianca.png" alt="SerTão Criança" class="brand-logo-img" onerror="if(!this.dataset.tried){this.dataset.tried=1;this.src='../assets/logo_sertao_crianca.png';}">
       ```
     - Substituir por:
       ```html
       <img src="assets/logo_sertao_crianca.png" alt="SerTão Criança" width="68" height="42" class="brand-logo-img" onerror="if(!this.dataset.tried){this.dataset.tried=1;this.src='../assets/logo_sertao_crianca.png';}">
       ```
   - **Linha 6773 (`index.html`):**
     - Atual:
       ```html
       <img src="assets/logo_sertao_crianca.png" alt="SerTão Criança" style="height:58px; width:auto; object-fit:contain; margin:0 auto 12px auto; display:block; cursor:pointer; transition:transform 0.2s ease;" onmouseover="this.style.transform='scale(1.04)'" onmouseout="this.style.transform='scale(1)'" onerror="if(!this.dataset.tried){this.dataset.tried=1;this.src='../assets/logo_sertao_crianca.png';}">
       ```
     - Substituir por:
       ```html
       <img src="assets/logo_sertao_crianca.png" alt="SerTão Criança" width="93" height="58" style="height:58px; width:auto; object-fit:contain; margin:0 auto 12px auto; display:block; cursor:pointer; transition:transform 0.2s ease;" onmouseover="this.style.transform='scale(1.04)'" onmouseout="this.style.transform='scale(1)'" onerror="if(!this.dataset.tried){this.dataset.tried=1;this.src='../assets/logo_sertao_crianca.png';}">
       ```

3. **Sincronizar cópias espelhadas em `firebase_deploy/public/`:**
   Copiar `index.html`, `css/02_layout.css`, `js/features/history_notes.js` e `js/audit/audit_engine.js` para seus respectivos caminhos em `firebase_deploy/public/` (tanto na subpasta `css/`/`js/` quanto nos espelhos na raiz de `firebase_deploy/public/` se existentes).

---

## 4. Critérios de Aceite e Roteiro de Teste/Validação

1. **Validação Sintática Pré-Voo:**
   - Executar `python3 audit_platform.py --check-syntax` e confirmar saída sem erros léxicos.
2. **Inspeção na Visão da Coordenadora de EI (`helena` / `nucleo_ei`):**
   - Na aba `Início`, `#nucleoEiHomeDashboard` deve exibir:
     - Card `#nucleoEiHomeSystemicCard` com as colunas **Dificuldades sistêmicas** e **Virtudes sistêmicas** preenchidas com nomes reais dos critérios/dimensões e porcentagens válidas (`NN%`), **zero ocorrências de `undefined`**.
     - Hub `#nucleoEiHomeHub` com os 4 botões `.coord-hub-card`, cada um contendo `.coord-hub-icon svg` com dimensões renderizadas `24×24` (`<= 48px`) e `.coord-hub-chevron svg` com `20×20`.
     - Logo PNG `assets/logo_sertao_crianca.png` no cabeçalho carregada com `complete === true && naturalWidth > 0`.
3. **Verificação de Deploy Espelhado:**
   - Confirmar existência de `firebase_deploy/public/assets/logo_sertao_crianca.png`, `logo_prefeitura_patos.png` e `logo_lepes.png`.
4. **Auditoria Automatizada Pós-Deploy:**
   - Executar `python3 audit_platform.py --silent-on-success` (e especificamente `--module auth_rbac` e `--module navegacao_layout`) sem regressões nos novos testes.

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (Mandatório)

### 5.1. Adições em `js/audit/audit_engine.js` — Módulo `auth_rbac` (bloco de validação de Helena / `#nucleoEiHomeDashboard`, após a linha 352)

**Localização:** `js/audit/audit_engine.js`, imediatamente após o bloco `if (!neiDash || neiDash.style.display === 'none' ...)` (linha 352):

**Adicionar:**
```javascript
              // Validação de SVGs em #nucleoEiHomeHub (dimensões controladas, sem estouro de 300x150)
              const neiHubSvgs = neiDash.querySelectorAll('#nucleoEiHomeHub .coord-hub-icon svg');
              if (neiHubSvgs.length !== 4) {
                throw new Error(`#nucleoEiHomeHub deve conter 4 ícones SVG em .coord-hub-icon (obtido: ${neiHubSvgs.length}).`);
              }
              neiHubSvgs.forEach((svgEl, idx) => {
                const rect = svgEl.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0 || rect.width > 32 || rect.height > 32) {
                  throw new Error(`SVG #${idx + 1} de #nucleoEiHomeHub com dimensão inválida: ${rect.width}x${rect.height}px.`);
                }
              });

              // Validação de Virtudes e Dificuldades Sistêmicas em #nucleoEiHomeSystemicCard (ausência de "undefined")
              const neiSysCard = document.getElementById('nucleoEiHomeSystemicCard');
              if (neiSysCard) {
                const sysText = neiSysCard.textContent || '';
                if (/\bundefined\b/i.test(sysText)) {
                  throw new Error('#nucleoEiHomeSystemicCard contém texto "undefined" em virtudes/dificuldades sistêmicas.');
                }
                const sysItems = neiSysCard.querySelectorAll('.formadora-home-sys-item');
                sysItems.forEach((itemEl, idx) => {
                  const scoreTxt = (itemEl.querySelector('.formadora-home-sys-score')?.textContent || '').trim();
                  if (!/^\d+%$/.test(scoreTxt)) {
                    throw new Error(`Item sistêmico #${idx + 1} em #nucleoEiHomeSystemicCard sem percentual válido: "${scoreTxt}".`);
                  }
                });
              }

              // Validação de carregamento de PNG da marca no cabeçalho
              const brandLogoImg = document.querySelector('.navbar-brand .brand-logo-img');
              if (!brandLogoImg || !brandLogoImg.complete || brandLogoImg.naturalWidth <= 0) {
                throw new Error('Logo PNG (.brand-logo-img) não carregada corretamente na visão da Coordenadora de EI.');
              }
```

### 5.2. Exclusões / Alterações em `audit_platform.py`
- **Nenhuma alteração ou exclusão estrutural necessária em `audit_platform.py`**, pois o motor Python já serve `assets/` a partir de `REPO_DIR` e executa automaticamente o módulo `auth_rbac` tanto no modo isolado (`--module auth_rbac`) quanto na bateria integral (`--silent-on-success`).
