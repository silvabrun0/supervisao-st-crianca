# PLANO DE IMPLEMENTAÇÃO: ONDA 4 — MÓDULO DO GESTOR ESCOLAR, INSUMOS DE INFRAESTRUTURA E ESTEIRA SEMED (PILAR 21)

> **DIRETRIZ OBRIGATÓRIA DE EXECUÇÃO (ETAPA 2):**
> O assistente executor (Etapa 2) deve **obrigatoriamente ler e seguir `AGENTS.md`, `WORKFLOW_MACOS.md` e `.agents/skills/execucao-operario/SKILL.md`** antes de aplicar modificações. Cumprir estritamente:
> 1. Isolamento RBAC sem impacto regressivo nas visões pedagógicas de Coordenadoras (`coordenador`) e Docentes (`professora`).
> 2. **Hallmark UI Standard**: zero emojis como ícones, pictogramas SVG inline, alvos de toque `>= 44px`, contenção em camada única, tokens exclusivos de `css/01_variables.css` e zero `transition: all`.
> 3. Vínculo integral por IDs imutáveis (`escolaId`, `poloId`, `id`, `itemId`) mantendo coerência com o Pilar 24.
> 4. Validação sintática via `node --check` em 100% dos 30 arquivos JS + `python audit_platform.py --check-syntax`.
> 5. Backup `intermediárias/aplicativo_v1.81_onda4_modulo_gestor_insumos_semed_p21.html`, Changelog duplo (**Versão 1.81 / v8.2.47**), espelhamento integral para `firebase_deploy/public/` e commit semântico `feat: onda 4 - modulo do gestor escolar, insumos e esteira semed (pilar 21) (v1.81)`.

---

## 1. Diagnóstico e Contexto

### 1.1 Diretriz de Implantação (Julia Elena Cordoba Vieira e Carolina Machado, 00:34:50–00:38:20)
Com vistas à operação integrada dos três instrumentos do programa SerTão Criança (Supervisão Pedagógica, Supervisão de Ensino e Instrumento do Gestor Escolar), a **Onda 4 (`v1.81`)** entrega o **Terceiro Instrumento** completo na plataforma:

1. **Matriz de Conformidade de Infraestrutura por Unidade Escolar (`DEFAULT_INFRA_ITEMS`):**
   - Eixos estruturais cobrindo Segurança Elétrica e Predial (tampas de tomada protegidas, revisão elétrica/hidráulica, segurança predial de portas/grades), Higiene e Acessibilidade Infantil (pias e vasos sanitários na altura da criança, álcool/fraldário/materiais de higiene), Parque e Áreas Externas (areia tratada para parque infantil, área externa sombreada e segura) e Salas, Conforto Ambiental e Insumos (ventilação e iluminação adequadas, mobiliário na altura infantil, brinquedos higienizados e acessíveis).
2. **Bifurcação de Encaminhamentos no Chão da Escola (Gestor Escolar · `roleKey: 'gestor'`):**
   - Itens sinalizados como pendentes abrem imediatamente a bifurcação decisória:
     - **Resolução Interna (PDDE da Escola):** O gestor escolar assume a compra/reparo direto com verba descentralizada da unidade, acompanha a execução e marca como concluído (promovendo automaticamente o item a `Conforme · Resolvido via PDDE`).
     - **Demanda Centralizada (Secretaria de Educação · SEMED):** Itens de grande porte ou padronizados (ex.: lote de 200 tampas de tomada, reforma hidráulica) são submetidos eletronicamente para a fila central da SEMED com quantidade, prioridade e justificativa.
3. **Perfil e Painel do Setor de Suprimentos (`roleKey: 'suprimentos'` — Rafael / SEMED):**
   - Interface operacional dedicada para o setor de suprimentos da SEMED consultar demandas de todas as 32 UEs, filtrar por status/polo/UE e gerenciar a esteira oficial em 4 estados:
     `Recebido` (`recebido`) ➔ `Em Cotação / Compra` (`em_cotacao`) ➔ `Em Distribuição` (`em_distribuicao`) ➔ `Entregue / Concluído` (`entregue`).
   - Ao concluir a entrega (`entregue`), o item correspondente no checklist da escola (`appState.infraChecklists[escolaId]`) é baixado automaticamente para `conforme` com registro histórico de atendimento pela SEMED.
4. **Painel de Conformidade em Tempo Real (Mapa de Calor — Núcleo de EI & Formadora):**
   - A Coordenadora do Núcleo de EI (`isNucleoEI`) visualiza em tempo real todas as unidades municipais, percentual de conformidade estrutural, semáforo Hallmark calmo e detalhamento expansível de cada item pendente (seja em tratamento interno via PDDE ou em tramitação na esteira SEMED). A Formadora Regional (`roleKey === 'formador'`) visualiza em modo escopado apenas as escolas de seu Polo Regional.

---

## 2. Arquitetura e Pontos de Impacto

| Arquivo | Escopo da Alteração |
| :--- | :--- |
| `js/features/insumos.js` *(Novo)* | Catálogo `DEFAULT_INFRA_ITEMS`, constantes `SEMED_WORKFLOW_STEPS`, motor SSOT (`ensureInsumosState`, `calculateUnitInfraCompliance`, `setInfraItemStatus`, `routeInfraItemToPDDE`, `submitInfraDemandToSEMED`, `advanceSemedDemandStatus`), renderizadores das 3 visões (`renderInsumosScreen`), filtros e expansão de escolas no Mapa de Calor. |
| `js/core/state.js` | Campos `infraChecklists`, `semedDemands`, `activeInsumosSubTab`, `insumosSemedStatusFilter`, `insumosPoloFilter`, `insumosExpandedSchools` em `appState` e saneamento em `loadState()`. |
| `js/config/seed.js` | Inicialização e carga de demonstração realista de infraestrutura e demandas SEMED em `seedSampleData()`. |
| `js/config/rubrics.js` | Adição das contas de homologação `gestor_teste` (`gestor.teste@patos.pb`, `roleKey: 'gestor'`, `escolaId: 'ue-1'`) e `rafael_suprimentos` (`suprimentos.teste@patos.pb`, `roleKey: 'suprimentos'`) em `USERS_DB`. |
| `js/core/rbac.js` | Governança RBAC para `gestor`, `suprimentos`, `nucleo_ei`, `formador` e ocultação estrita para `coordenador`/`professora`; restauração simétrica de abas na troca de perfil; suporte em `openRoleModal()`, `selectUserAccount()` e `authenticateUser()`. |
| `js/core/navigation.js` | Rota `'insumos': 'screenInsumos'` em `navigateToTab()` com proteção RBAC e redirecionamento seguro de `'home'` para `gestor`/`suprimentos`. |
| `index.html` | Carregamento de `<script src="js/features/insumos.js"></script>`, aba `#deskTabInsumos`, aba mobile `#mobTabInsumos`, atalho `#mobMenuInsumosBtn`, seção `#screenInsumos`, cards no `#modalRole`, botões `@patos.pb` no `#modalLoginScreen`, cache-busting `?v=1.81` e **Versão 1.81 (v8.2.47)**. |
| `css/04_screens.css` | Estilos Hallmark para `#screenInsumos` (KPIs, checklist de eixos, cartões de bifurcação PDDE/SEMED, stepper de 4 estados, tabela/mapa de calor de conformidade e layout mobile). |
| `js/audit/audit_engine.js` | Testes determinísticos E2E em `auth_rbac` (`gestor_teste` e `rafael_suprimentos`), `catalogo_dados` (fluxo completo Pilar 21) e `navegacao_layout` (`Versão 1.81`). |
| `CHANGELOG.md`, `intermediárias/`, `firebase_deploy/public/` | Changelog duplo, snapshot `aplicativo_v1.81_onda4_modulo_gestor_insumos_semed_p21.html` e espelhamento dos 15 módulos JS, CSS e HTML. |

---

## 3. Especificação de Implementação Passo a Passo

### Passo 1 — Novo Módulo `js/features/insumos.js`
- Estrutura de dados por item em `appState.infraChecklists[escolaId][itemId]`:
  ```javascript
  {
    status: 'conforme' | 'pendente' | 'nao_aplicavel',
    resolutionChannel: null | 'pdde' | 'semed',
    pddeStatus: null | 'em_execucao' | 'concluido',
    semedDemandId: null | string,
    note: string,
    updatedAt: string,
    updatedBy: string
  }
  ```
- Estrutura de demanda em `appState.semedDemands`:
  ```javascript
  {
    id: 'dem-...',
    escolaId: 'ue-1',
    schoolName: '...',
    poloId: 'polo-1',
    poloName: '...',
    itemId: 'inf-tomadas',
    itemTitle: '...',
    category: '...',
    quantity: '200 tampas',
    priority: 'alta' | 'media' | 'normal',
    description: '...',
    status: 'recebido' | 'em_cotacao' | 'em_distribuicao' | 'entregue',
    requestedBy: '...',
    createdAt: 'YYYY-MM-DD',
    updatedAt: 'YYYY-MM-DD',
    history: [{ status, note, at, by }]
  }
  ```
- Cálculo de conformidade (`calculateUnitInfraCompliance(escolaId)`):
  - Considera elegíveis todos os itens cujo `status !== 'nao_aplicavel'`.
  - `compliancePct = eligible > 0 ? Math.round((conformeCount / eligible) * 100) : 100`.
  - Lista `pendingItems` ordenados para rastreabilidade imediata no Mapa de Calor.
- Baixa automática integrada:
  - `routeInfraItemToPDDE(escolaId, itemId, 'concluido', note)` atualiza `status = 'conforme'` mantendo histórico `resolutionChannel: 'pdde'`.
  - `advanceSemedDemandStatus(demandId, 'entregue', note)` atualiza automaticamente o item vinculado na unidade (`status = 'conforme'`, `resolutionChannel = 'semed'`).

### Passo 2 — Perfis, RBAC e Navegação (`rubrics.js`, `rbac.js`, `navigation.js`, `index.html`)
- Matriz de acesso estrita ao módulo `Insumos & Infraestrutura`:
  - `gestor`: Visão operacional completa da própria `escolaId` (checklist, bifurcação PDDE/SEMED, suas demandas); abas pedagógicas ocultas.
  - `suprimentos`: Visão exclusiva da fila municipal SEMED (`Recebido` ➔ `Em Cotação / Compra` ➔ `Em Distribuição` ➔ `Entregue / Concluído`); abas pedagógicas ocultas.
  - `nucleo_ei`: Aba `#deskTabInsumos` + `#mobMenuInsumosBtn` ativas; visão padrão no **Mapa de Calor de Conformidade em Tempo Real** com acesso também à Fila SEMED e inspeção por UE.
  - `formador`: Aba `#deskTabInsumos` + `#mobMenuInsumosBtn` ativas em modo consulta escopado ao próprio Polo Regional.
  - `coordenador` e `professora`: Modulo estritamente oculto e bloqueado via `navigateToTab('insumos')`.

### Passo 3 — Renderização Hallmark e Responsividade (`css/04_screens.css`)
- Badges semânticos calmos (`--sem-green-*`, `--sem-amber-*`, `--sem-red-*`, `--brand-accent-*`), zero emojis soltos, botões com `min-height: 44px`, cartões planos sem aninhamento pesado e stepper visual horizontal responsivo para os 4 estágios da SEMED.

---

## 4. Critérios de Aceite, Riscos e Mitigações

| Risco / Caso de Borda | Mitigação |
| :--- | :--- |
| Gestor envia duas vezes o mesmo item à SEMED | `submitInfraDemandToSEMED()` impede duplicidade se já houver demanda não entregue para o mesmo `(escolaId, itemId)`, atualizando a justificativa existente com toast explicativo. |
| Ordem de carregamento dos 15 scripts | `<script src="js/features/insumos.js"></script>` carregado após `indicators.js` (e antes de `export_backup.js` / `audit_engine.js`). |
| Impacto em testes de Mariana/Clarice/Helena | Abas antigas restauradas no topo de `applyUserRoleUI()`; `#deskTabInsumos` posicionada após `#deskTabRefDocs`; oculta para `coordenador` e `professora`. |

---

## 5. Alterações / Adições / Exclusões no Algoritmo de Auditoria (`audit_platform.py` e `js/audit/audit_engine.js`)

1. **`js/audit/audit_engine.js` — Módulo `auth_rbac`:**
   - **Adição (Pilar 21):** Validar existência e configuração de `gestor_teste` (`roleKey === 'gestor'`) e `rafael_suprimentos` (`roleKey === 'suprimentos'`) em `USERS_DB`, verificar visibilidade de `#deskTabInsumos` e bloqueio de abas pedagógicas, restaurando o perfil anterior ao fim.
2. **`js/audit/audit_engine.js` — Módulo `catalogo_dados`:**
   - **Adição (Pilar 21 E2E):** Simular marcação de item pendente pelo Gestor Escolar (`ue-1`), resolução interna PDDE (`concluido`), envio de item crítico (`200 tampas de tomada`) para a SEMED (`submitInfraDemandToSEMED`), avanço completo da esteira por Rafael (`recebido -> em_cotacao -> em_distribuicao -> entregue`) validando promoção automática a `conforme` na escola, e leitura no Mapa de Calor pelo Núcleo de EI (`calculateUnitInfraCompliance`), restaurando o estado no `finally`.
3. **`js/audit/audit_engine.js` — Módulo `navegacao_layout`:**
   - **Atualização:** Aceitar `Versão 1.81` em `.btn-changelog` e `#modalChangelog`.
4. **`audit_platform.py`:** Executar `--check-syntax` e `node --check` em todos os 30 arquivos `.js` (15 raiz + 15 espelho).
