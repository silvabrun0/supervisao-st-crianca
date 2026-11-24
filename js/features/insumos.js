    // =========================================================================
    // PILAR 21: MÓDULO DO GESTOR ESCOLAR · INFRAESTRUTURA, INSUMOS E ESTEIRA SEMED
    // =========================================================================

    const DEFAULT_INFRA_ITEMS = [
      { id: 'inf-tomadas', axis: 'Segurança Elétrica e Predial', title: 'Tampas de tomada protegidas nas salas e áreas de circulação infantil', unitHint: 'unidades (tampas)' },
      { id: 'inf-seguranca', axis: 'Segurança Elétrica e Predial', title: 'Segurança predial (portões, grades, fiação protegida e pisos antiderrapantes)', unitHint: 'pontos de vistoria' },
      { id: 'inf-eletrica-agua', axis: 'Segurança Elétrica e Predial', title: 'Instalações hidráulicas e elétricas sem vazamentos ou riscos expostos', unitHint: 'ambientes/pontos' },
      { id: 'inf-pias-vasos', axis: 'Higiene e Acessibilidade Infantil', title: 'Pias e vasos sanitários na altura da criança em pleno funcionamento', unitHint: 'conjuntos/reparos' },
      { id: 'inf-fraldario', axis: 'Higiene e Acessibilidade Infantil', title: 'Fraldário higiênico, colchonetes impermeáveis e insumos de troca/banho', unitHint: 'kits/unidades' },
      { id: 'inf-potavel', axis: 'Higiene e Acessibilidade Infantil', title: 'Bebedouros higienizados na altura acessível e água potável disponível', unitHint: 'bebedouros/filtros' },
      { id: 'inf-areia-parque', axis: 'Parque e Áreas Externas', title: 'Areia tratada para parque infantil e manutenção de brinquedos externos', unitHint: 'm³ / cargas' },
      { id: 'inf-sombra-externa', axis: 'Parque e Áreas Externas', title: 'Área externa segura, sombreada e cercada para vivências ao ar livre (>= 30 min)', unitHint: 'cobertura/cerca' },
      { id: 'inf-ventilacao-luz', axis: 'Salas, Conforto e Insumos', title: 'Ventilação e iluminação adequadas nas salas de referência (ventiladores/luminárias)', unitHint: 'aparelhos/salas' },
      { id: 'inf-brinquedos', axis: 'Salas, Conforto e Insumos', title: 'Brinquedos higienizados, seguros e em quantidade proporcional às crianças', unitHint: 'lotes/conjuntos' },
      { id: 'inf-mobiliario', axis: 'Salas, Conforto e Insumos', title: 'Estantes, mesas e cadeiras na altura infantil permitindo acesso autônomo aos materiais', unitHint: 'conjuntos' },
      { id: 'inf-consumo', axis: 'Salas, Conforto e Insumos', title: 'Reposição de insumos pedagógicos de largo alcance (papel pardo, tintas, massinha, argila)', unitHint: 'kits semestrais' }
    ];

    const SEMED_WORKFLOW_STEPS = [
      { key: 'recebido', label: 'Recebido', shortLabel: 'Recebido', badgeBg: '#EFF6FF', badgeInk: '#1D4ED8', badgeBorder: '#BFDBFE' },
      { key: 'em_cotacao', label: 'Em Cotação / Compra', shortLabel: 'Em Cotação', badgeBg: '#FEF9C3', badgeInk: '#854D0E', badgeBorder: '#FEF08A' },
      { key: 'em_distribuicao', label: 'Em Distribuição', shortLabel: 'Em Distribuição', badgeBg: '#EDE9FE', badgeInk: '#6D28D9', badgeBorder: '#DDD6FE' },
      { key: 'entregue', label: 'Entregue / Concluído', shortLabel: 'Entregue', badgeBg: '#F0FDF4', badgeInk: '#166534', badgeBorder: '#DCFCE7' }
    ];

    function escapeInsumosHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function escapeInsumosJsArg(str) {
      return String(str || '')
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '&quot;');
    }

    function getSemedStepMeta(stepKey) {
      return SEMED_WORKFLOW_STEPS.find(s => s.key === stepKey) || SEMED_WORKFLOW_STEPS[0];
    }

    function ensureInsumosState() {
      if (!appState) return false;
      let changed = false;
      if (!appState.infraChecklists || typeof appState.infraChecklists !== 'object') {
        appState.infraChecklists = {};
        changed = true;
      }
      if (!Array.isArray(appState.semedDemands)) {
        appState.semedDemands = [];
        changed = true;
      }
      if (!appState.activeInsumosSubTab) {
        appState.activeInsumosSubTab = 'heatmap';
        changed = true;
      }
      if (!appState.insumosSemedStatusFilter) {
        appState.insumosSemedStatusFilter = 'ALL';
        changed = true;
      }
      if (!appState.insumosPoloFilter) {
        appState.insumosPoloFilter = 'ALL';
        changed = true;
      }
      if (!appState.insumosExpandedSchools || typeof appState.insumosExpandedSchools !== 'object') {
        appState.insumosExpandedSchools = {};
        changed = true;
      }

      const units = Array.isArray(appState.units) ? appState.units : [];
      units.forEach(u => {
        if (!u || !u.id) return;
        if (!appState.infraChecklists[u.id] || typeof appState.infraChecklists[u.id] !== 'object') {
          appState.infraChecklists[u.id] = {};
          changed = true;
        }
        DEFAULT_INFRA_ITEMS.forEach(item => {
          if (!appState.infraChecklists[u.id][item.id]) {
            appState.infraChecklists[u.id][item.id] = {
              status: 'conforme',
              resolutionChannel: null,
              pddeStatus: null,
              semedDemandId: null,
              note: '',
              updatedAt: typeof getTodayDateString === 'function' ? getTodayDateString() : '2026-11-23',
              updatedBy: 'Sistema'
            };
            changed = true;
          }
        });
      });

      appState.semedDemands.forEach(d => {
        if (!d) return;
        if (!d.id) { d.id = typeof generateCanonicalId === 'function' ? generateCanonicalId('dem') : ('dem-' + Date.now()); changed = true; }
        if (!d.escolaId && d.schoolName && typeof resolveUnitId === 'function') {
          const uId = resolveUnitId(d.schoolName);
          if (uId) { d.escolaId = uId; changed = true; }
        }
        const unitObj = typeof findUnitByIdOrName === 'function' ? findUnitByIdOrName(d.escolaId || d.schoolName) : null;
        if (unitObj) {
          if (d.schoolName !== unitObj.name) { d.schoolName = unitObj.name; changed = true; }
          if (unitObj.poloId && d.poloId !== unitObj.poloId) { d.poloId = unitObj.poloId; changed = true; }
          if (unitObj.polo && d.poloName !== unitObj.polo) { d.poloName = unitObj.polo; changed = true; }
        }
      });

      return changed;
    }

    function calculateUnitInfraCompliance(escolaIdOrName) {
      ensureInsumosState();
      const unitObj = typeof findUnitByIdOrName === 'function'
        ? findUnitByIdOrName(escolaIdOrName)
        : (appState.units || []).find(u => u.id === escolaIdOrName || u.name === escolaIdOrName);
      const escolaId = unitObj ? unitObj.id : escolaIdOrName;
      const checklist = (appState.infraChecklists && appState.infraChecklists[escolaId]) || {};

      let conformeCount = 0;
      let pendenteCount = 0;
      let naCount = 0;
      let pddeOpenCount = 0;
      let pddeResolvedCount = 0;
      let semedOpenCount = 0;
      const pendingItems = [];

      DEFAULT_INFRA_ITEMS.forEach(item => {
        const entry = checklist[item.id] || { status: 'conforme' };
        if (entry.status === 'nao_aplicavel') {
          naCount++;
          return;
        }
        if (entry.status === 'conforme') {
          conformeCount++;
          if (entry.resolutionChannel === 'pdde' && entry.pddeStatus === 'concluido') {
            pddeResolvedCount++;
          }
          return;
        }
        pendenteCount++;
        const linkedDemand = entry.semedDemandId
          ? (appState.semedDemands || []).find(d => d.id === entry.semedDemandId)
          : (appState.semedDemands || []).find(d => d.escolaId === escolaId && d.itemId === item.id && d.status !== 'entregue');
        if (entry.resolutionChannel === 'pdde' && entry.pddeStatus === 'em_execucao') {
          pddeOpenCount++;
        }
        if (linkedDemand && linkedDemand.status !== 'entregue') {
          semedOpenCount++;
        }
        pendingItems.push({
          itemId: item.id,
          axis: item.axis,
          title: item.title,
          entry,
          linkedDemand: linkedDemand || null
        });
      });

      const eligible = conformeCount + pendenteCount;
      const compliancePct = eligible > 0 ? Math.round((conformeCount / eligible) * 100) : 100;

      return {
        escolaId,
        schoolName: unitObj ? unitObj.name : String(escolaIdOrName || 'Unidade Escolar'),
        poloId: (unitObj && unitObj.poloId) || null,
        poloName: (unitObj && unitObj.polo) || 'Polo não definido',
        totalItems: DEFAULT_INFRA_ITEMS.length,
        eligible,
        conformeCount,
        pendenteCount,
        naCount,
        pddeOpenCount,
        pddeResolvedCount,
        semedOpenCount,
        compliancePct,
        pendingItems
      };
    }

    function setInfraItemStatus(escolaId, itemId, nextStatus, shouldRender = true) {
      ensureInsumosState();
      const user = typeof getCurrentUser === 'function' ? getCurrentUser() : {};
      if (user.roleKey !== 'gestor' && !(typeof isNucleoEI === 'function' && isNucleoEI(user))) {
        showToast('Apenas o Gestor Escolar ou Núcleo de EI pode atualizar o checklist de infraestrutura.');
        return false;
      }
      if (user.roleKey === 'gestor' && user.escolaId && user.escolaId !== escolaId) {
        showToast('Permissão restrita à sua Unidade Escolar.');
        return false;
      }
      if (!appState.infraChecklists[escolaId]) appState.infraChecklists[escolaId] = {};
      const current = appState.infraChecklists[escolaId][itemId] || {};
      const today = typeof getTodayDateString === 'function' ? getTodayDateString() : '2026-11-23';

      appState.infraChecklists[escolaId][itemId] = {
        ...current,
        status: nextStatus,
        resolutionChannel: nextStatus === 'pendente' ? (current.resolutionChannel || null) : (nextStatus === 'conforme' ? current.resolutionChannel : null),
        pddeStatus: nextStatus === 'pendente' ? current.pddeStatus : (nextStatus === 'conforme' && current.resolutionChannel === 'pdde' ? 'concluido' : null),
        updatedAt: today,
        updatedBy: user.name || 'Gestor Escolar'
      };

      saveState();
      if (shouldRender && document.getElementById('screenInsumos')?.classList.contains('active')) {
        renderInsumosScreen();
      }
      return true;
    }

    function routeInfraItemToPDDE(escolaId, itemId, pddeStatus = 'em_execucao', note = '', shouldRender = true) {
      ensureInsumosState();
      const user = typeof getCurrentUser === 'function' ? getCurrentUser() : {};
      if (user.roleKey !== 'gestor' && !(typeof isNucleoEI === 'function' && isNucleoEI(user))) {
        showToast('Permissão restrita ao Gestor Escolar para execução via PDDE.');
        return false;
      }
      if (user.roleKey === 'gestor' && user.escolaId && user.escolaId !== escolaId) {
        showToast('Permissão restrita à sua Unidade Escolar.');
        return false;
      }

      if (!appState.infraChecklists[escolaId]) appState.infraChecklists[escolaId] = {};
      const current = appState.infraChecklists[escolaId][itemId] || {};
      const today = typeof getTodayDateString === 'function' ? getTodayDateString() : '2026-11-23';
      const isDone = (pddeStatus === 'concluido');

      appState.infraChecklists[escolaId][itemId] = {
        ...current,
        status: isDone ? 'conforme' : 'pendente',
        resolutionChannel: 'pdde',
        pddeStatus: isDone ? 'concluido' : 'em_execucao',
        note: note || current.note || (isDone ? 'Resolvido internamente com verba PDDE da escola.' : 'Em execução direta pela escola (PDDE).'),
        updatedAt: today,
        updatedBy: user.name || 'Gestor Escolar'
      };

      saveState();
      showToast(isDone ? 'Pendência concluída via PDDE e item marcado como Conforme!' : 'Item encaminhado para resolução interna via PDDE.');
      if (shouldRender && document.getElementById('screenInsumos')?.classList.contains('active')) {
        renderInsumosScreen();
      }
      return true;
    }

    function submitInfraDemandToSEMED(escolaId, itemId, quantity = '', priority = 'alta', description = '', shouldRender = true) {
      ensureInsumosState();
      const user = typeof getCurrentUser === 'function' ? getCurrentUser() : {};
      if (user.roleKey !== 'gestor' && !(typeof isNucleoEI === 'function' && isNucleoEI(user))) {
        showToast('Apenas o Gestor Escolar ou Núcleo de EI pode protocolar demandas à SEMED.');
        return null;
      }
      if (user.roleKey === 'gestor' && user.escolaId && user.escolaId !== escolaId) {
        showToast('Permissão restrita à sua Unidade Escolar.');
        return null;
      }

      const itemMeta = DEFAULT_INFRA_ITEMS.find(i => i.id === itemId) || { id: itemId, axis: 'Infraestrutura', title: itemId };
      const unitObj = typeof findUnitByIdOrName === 'function' ? findUnitByIdOrName(escolaId) : null;
      const today = typeof getTodayDateString === 'function' ? getTodayDateString() : '2026-11-23';

      // Impede duplicação de demanda aberta para o mesmo item na mesma escola
      const existingOpen = (appState.semedDemands || []).find(d =>
        d.escolaId === (unitObj ? unitObj.id : escolaId) &&
        d.itemId === itemId &&
        d.status !== 'entregue'
      );

      if (existingOpen) {
        if (quantity) existingOpen.quantity = quantity;
        if (description) existingOpen.description = description;
        existingOpen.priority = priority || existingOpen.priority;
        existingOpen.updatedAt = today;
        saveState();
        showToast('Demanda aberta na SEMED atualizada com sucesso.');
        if (shouldRender && document.getElementById('screenInsumos')?.classList.contains('active')) {
          renderInsumosScreen();
        }
        return existingOpen;
      }

      const demandId = typeof generateCanonicalId === 'function' ? generateCanonicalId('dem') : ('dem-' + Date.now());
      const newDemand = {
        id: demandId,
        escolaId: unitObj ? unitObj.id : escolaId,
        schoolName: unitObj ? unitObj.name : String(escolaId),
        poloId: (unitObj && unitObj.poloId) || null,
        poloName: (unitObj && unitObj.polo) || 'Polo Regional',
        itemId: itemMeta.id,
        itemTitle: itemMeta.title,
        category: itemMeta.axis,
        quantity: quantity || 'Conforme vistoria técnica',
        priority: priority || 'alta',
        description: description || 'Solicitação centralizada à Secretaria de Educação (SEMED).',
        status: 'recebido',
        requestedBy: user.name || 'Gestor Escolar',
        createdAt: today,
        updatedAt: today,
        history: [
          {
            status: 'recebido',
            note: 'Solicitação protocolada pela Unidade Escolar para o Setor de Suprimentos (SEMED).',
            at: today,
            by: user.name || 'Gestor Escolar'
          }
        ]
      };

      appState.semedDemands.unshift(newDemand);
      if (!appState.infraChecklists[newDemand.escolaId]) appState.infraChecklists[newDemand.escolaId] = {};
      appState.infraChecklists[newDemand.escolaId][itemId] = {
        ...(appState.infraChecklists[newDemand.escolaId][itemId] || {}),
        status: 'pendente',
        resolutionChannel: 'semed',
        pddeStatus: null,
        semedDemandId: demandId,
        note: newDemand.description,
        updatedAt: today,
        updatedBy: user.name || 'Gestor Escolar'
      };

      saveState();
      showToast('Demanda submetida eletronicamente para a Secretaria de Educação (SEMED)!');
      if (shouldRender && document.getElementById('screenInsumos')?.classList.contains('active')) {
        renderInsumosScreen();
      }
      return newDemand;
    }

    function advanceSemedDemandStatus(demandId, nextStatus = null, note = '', shouldRender = true) {
      ensureInsumosState();
      const user = typeof getCurrentUser === 'function' ? getCurrentUser() : {};
      if (user.roleKey !== 'suprimentos' && !(typeof isNucleoEI === 'function' && isNucleoEI(user))) {
        showToast('Apenas o Setor de Suprimentos (SEMED) ou Núcleo de EI pode avançar esta demanda.');
        return null;
      }

      const demand = (appState.semedDemands || []).find(d => d.id === demandId);
      if (!demand) return null;

      const stepOrder = SEMED_WORKFLOW_STEPS.map(s => s.key);
      const curIdx = stepOrder.indexOf(demand.status);
      const targetStatus = nextStatus && stepOrder.includes(nextStatus)
        ? nextStatus
        : stepOrder[Math.min(stepOrder.length - 1, Math.max(0, curIdx + 1))];

      const today = typeof getTodayDateString === 'function' ? getTodayDateString() : '2026-11-23';
      const stepMeta = getSemedStepMeta(targetStatus);

      demand.status = targetStatus;
      demand.updatedAt = today;
      if (!Array.isArray(demand.history)) demand.history = [];
      demand.history.push({
        status: targetStatus,
        note: note || `Status atualizado para: ${stepMeta.label}`,
        at: today,
        by: user.name || 'Setor de Suprimentos (SEMED)'
      });

      // Baixa automática no checklist da unidade quando a entrega é concluída pela SEMED
      if (targetStatus === 'entregue' && demand.escolaId && demand.itemId) {
        if (!appState.infraChecklists[demand.escolaId]) appState.infraChecklists[demand.escolaId] = {};
        appState.infraChecklists[demand.escolaId][demand.itemId] = {
          ...(appState.infraChecklists[demand.escolaId][demand.itemId] || {}),
          status: 'conforme',
          resolutionChannel: 'semed',
          semedDemandId: demand.id,
          note: note || `Atendido pela SEMED (${demand.quantity || 'entrega concluída'}).`,
          updatedAt: today,
          updatedBy: user.name || 'Setor de Suprimentos (SEMED)'
        };
      }

      saveState();
      showToast(`Demanda atualizada para "${stepMeta.label}".`);
      if (shouldRender && document.getElementById('screenInsumos')?.classList.contains('active')) {
        renderInsumosScreen();
      }
      return demand;
    }

    function submitInfraDemandFromForm(escolaId, itemId) {
      const qtyEl = document.getElementById(`semedQty_${itemId}`);
      const prioEl = document.getElementById(`semedPrio_${itemId}`);
      const descEl = document.getElementById(`semedDesc_${itemId}`);
      const qty = qtyEl ? qtyEl.value.trim() : '';
      const prio = prioEl ? prioEl.value : 'alta';
      const desc = descEl ? descEl.value.trim() : '';
      submitInfraDemandToSEMED(escolaId, itemId, qty, prio, desc, true);
    }

    function routeInfraPDDEFromForm(escolaId, itemId, pddeStatus) {
      const noteEl = document.getElementById(`pddeNote_${itemId}`);
      const note = noteEl ? noteEl.value.trim() : '';
      routeInfraItemToPDDE(escolaId, itemId, pddeStatus, note, true);
    }

    function switchInsumosSubTab(tabKey) {
      appState.activeInsumosSubTab = tabKey || 'heatmap';
      renderInsumosScreen();
    }

    function setInsumosSemedFilter(field, val) {
      if (field === 'status') appState.insumosSemedStatusFilter = val || 'ALL';
      if (field === 'polo') appState.insumosPoloFilter = val || 'ALL';
      if (field === 'school') appState.insumosSelectedSchoolId = val || '';
      renderInsumosScreen();
    }

    function toggleInsumosHeatmapSchool(escolaId) {
      if (!appState.insumosExpandedSchools) appState.insumosExpandedSchools = {};
      appState.insumosExpandedSchools[escolaId] = !appState.insumosExpandedSchools[escolaId];
      renderInsumosScreen();
    }

    function renderSemedStepperHtml(currentStatus) {
      const idx = SEMED_WORKFLOW_STEPS.findIndex(s => s.key === currentStatus);
      return `
        <div class="semed-stepper" aria-label="Etapas da esteira SEMED">
          ${SEMED_WORKFLOW_STEPS.map((st, sIdx) => {
            const stateCls = sIdx < idx ? 'is-done' : (sIdx === idx ? 'is-current' : '');
            return `
              <div class="semed-step ${stateCls}">
                <span class="semed-step-dot"></span>
                <span class="semed-step-text">${escapeInsumosHtml(st.shortLabel)}</span>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    function renderGestorChecklistView(escolaId, isReadOnlyView = false) {
      const comp = calculateUnitInfraCompliance(escolaId);
      const checklist = (appState.infraChecklists && appState.infraChecklists[escolaId]) || {};
      const axes = Array.from(new Set(DEFAULT_INFRA_ITEMS.map(i => i.axis)));
      const schoolDemands = (appState.semedDemands || []).filter(d => d.escolaId === escolaId);

      const badgeColor = comp.compliancePct >= 85
        ? 'background:var(--sem-green-bg); color:var(--sem-green-ink); border:1px solid var(--sem-green-border);'
        : (comp.compliancePct >= 60
            ? 'background:var(--sem-amber-bg); color:var(--sem-amber-ink); border:1px solid var(--sem-amber-border);'
            : 'background:var(--sem-red-bg); color:var(--sem-red-ink); border:1px solid var(--sem-red-border);');

      const axesHtml = axes.map(axisName => {
        const axisItems = DEFAULT_INFRA_ITEMS.filter(i => i.axis === axisName);
        const rowsHtml = axisItems.map(item => {
          const entry = checklist[item.id] || { status: 'conforme' };
          const linkedDemand = entry.semedDemandId
            ? (appState.semedDemands || []).find(d => d.id === entry.semedDemandId)
            : (appState.semedDemands || []).find(d => d.escolaId === escolaId && d.itemId === item.id && d.status !== 'entregue');
          const demandMeta = linkedDemand ? getSemedStepMeta(linkedDemand.status) : null;

          let statusPill = '';
          if (entry.status === 'conforme') {
            const originTag = entry.resolutionChannel === 'pdde'
              ? ' · Resolvido via PDDE'
              : (entry.resolutionChannel === 'semed' ? ' · Atendido pela SEMED' : '');
            statusPill = `<span class="insumo-status-pill is-green">Conforme${escapeInsumosHtml(originTag)}</span>`;
          } else if (entry.status === 'pendente') {
            statusPill = `<span class="insumo-status-pill is-red">Pendência ativa</span>`;
          } else {
            statusPill = `<span class="insumo-status-pill is-neutral">Não se aplica</span>`;
          }

          let bifurcationHtml = '';
          if (entry.status === 'pendente' && !isReadOnlyView) {
            const pddeActive = entry.resolutionChannel === 'pdde';
            const semedActive = Boolean(linkedDemand);
            bifurcationHtml = `
              <div class="insumo-bifurcation-box">
                <div class="insumo-bifurcation-col ${pddeActive ? 'is-selected' : ''}">
                  <div class="insumo-bifurcation-title">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                    <span>Resolução interna (PDDE da escola)</span>
                  </div>
                  <p class="insumo-bifurcation-desc">Para compras diretas e reparos com verba descentralizada da unidade (ex.: areia tratada, pequenos reparos).</p>
                  <input type="text" id="pddeNote_${item.id}" class="form-control" style="margin-bottom:8px; min-height:38px; font-size:12px;" value="${escapeInsumosHtml(pddeActive ? (entry.note || '') : '')}" placeholder="Ex.: Compra de areia tratada autorizada pelo PDDE...">
                  <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-secondary" style="min-height:44px; font-size:12px;" onclick="routeInfraPDDEFromForm('${escapeInsumosJsArg(escolaId)}', '${item.id}', 'em_execucao')">
                      Tratar via PDDE
                    </button>
                    <button type="button" class="btn btn-primary" style="min-height:44px; font-size:12px;" onclick="routeInfraPDDEFromForm('${escapeInsumosJsArg(escolaId)}', '${item.id}', 'concluido')">
                      Concluir via PDDE
                    </button>
                  </div>
                </div>

                <div class="insumo-bifurcation-col ${semedActive ? 'is-selected' : ''}">
                  <div class="insumo-bifurcation-title">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
                    <span>Demanda centralizada (Secretaria · SEMED)</span>
                  </div>
                  <p class="insumo-bifurcation-desc">Para lotes padronizados ou reformas estruturais (ex.: 200 tampas de tomada, troca de pias/vasos infantis).</p>
                  <div style="display:grid; grid-template-columns:1fr 120px; gap:8px; margin-bottom:8px;">
                    <input type="text" id="semedQty_${item.id}" class="form-control" style="min-height:38px; font-size:12px;" value="${escapeInsumosHtml(linkedDemand ? (linkedDemand.quantity || '') : '')}" placeholder="Qtd. (ex.: 200 tampas)">
                    <select id="semedPrio_${item.id}" class="form-select form-control" style="min-height:38px; font-size:12px;">
                      <option value="alta" ${(!linkedDemand || linkedDemand.priority === 'alta') ? 'selected' : ''}>Alta</option>
                      <option value="media" ${(linkedDemand && linkedDemand.priority === 'media') ? 'selected' : ''}>Média</option>
                      <option value="normal" ${(linkedDemand && linkedDemand.priority === 'normal') ? 'selected' : ''}>Normal</option>
                    </select>
                  </div>
                  <input type="text" id="semedDesc_${item.id}" class="form-control" style="margin-bottom:8px; min-height:38px; font-size:12px;" value="${escapeInsumosHtml(linkedDemand ? (linkedDemand.description || '') : '')}" placeholder="Detalhamento técnico da demanda para a SEMED...">
                  ${linkedDemand ? `
                    <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                      <span class="insumo-status-pill" style="background:${demandMeta.badgeBg}; color:${demandMeta.badgeInk}; border:1px solid ${demandMeta.badgeBorder};">
                        SEMED · ${escapeInsumosHtml(demandMeta.label)}
                      </span>
                      <button type="button" class="btn btn-secondary" style="min-height:44px; font-size:12px;" onclick="submitInfraDemandFromForm('${escapeInsumosJsArg(escolaId)}', '${item.id}')">
                        Atualizar solicitação
                      </button>
                    </div>
                  ` : `
                    <button type="button" class="btn btn-primary" style="min-height:44px; width:100%; justify-content:center; font-size:12px;" onclick="submitInfraDemandFromForm('${escapeInsumosJsArg(escolaId)}', '${item.id}')">
                      Enviar solicitação à SEMED
                    </button>
                  `}
                </div>
              </div>
            `;
          } else if (entry.status === 'pendente' && linkedDemand) {
            bifurcationHtml = `
              <div style="margin-top:8px; font-size:12px; color:var(--ink-body);">
                Encaminhamento ativo: <strong style="color:var(--brand-primary);">SEMED · ${escapeInsumosHtml(demandMeta.label)}</strong> (${escapeInsumosHtml(linkedDemand.quantity)})
              </div>
            `;
          }

          return `
            <div class="insumo-item-card" id="infra-item-card-${item.id}">
              <div class="insumo-item-top">
                <div style="min-width:0; flex:1;">
                  <div style="font-size:13.5px; font-weight:700; color:var(--ink-primary); line-height:1.4;">${escapeInsumosHtml(item.title)}</div>
                  <div style="margin-top:4px; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    ${statusPill}
                    ${entry.note ? `<span style="font-size:12px; color:var(--ink-muted);">${escapeInsumosHtml(entry.note)}</span>` : ''}
                  </div>
                </div>
                <div class="insumo-status-actions">
                  <button type="button" class="insumo-state-btn ${entry.status === 'conforme' ? 'active-conforme' : ''}" ${isReadOnlyView ? 'disabled' : ''} onclick="setInfraItemStatus('${escapeInsumosJsArg(escolaId)}', '${item.id}', 'conforme')">Conforme</button>
                  <button type="button" class="insumo-state-btn ${entry.status === 'pendente' ? 'active-pendente' : ''}" ${isReadOnlyView ? 'disabled' : ''} onclick="setInfraItemStatus('${escapeInsumosJsArg(escolaId)}', '${item.id}', 'pendente')">Pendente</button>
                  <button type="button" class="insumo-state-btn ${entry.status === 'nao_aplicavel' ? 'active-na' : ''}" ${isReadOnlyView ? 'disabled' : ''} onclick="setInfraItemStatus('${escapeInsumosJsArg(escolaId)}', '${item.id}', 'nao_aplicavel')">Não se aplica</button>
                </div>
              </div>
              ${bifurcationHtml}
            </div>
          `;
        }).join('');

        return `
          <div class="card" style="margin-bottom:16px;">
            <h3 style="margin:0 0 12px 0; font-size:15px; font-weight:800; color:var(--ink-primary);">${escapeInsumosHtml(axisName)}</h3>
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${rowsHtml}
            </div>
          </div>
        `;
      }).join('');

      const demandsTrackingHtml = schoolDemands.length > 0 ? `
        <div class="card">
          <h3 style="margin:0 0 12px 0; font-size:15px; font-weight:800; color:var(--ink-primary);">Demandas enviadas à Secretaria (SEMED)</h3>
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${schoolDemands.map(d => {
              const sm = getSemedStepMeta(d.status);
              return `
                <div class="insumo-demand-row">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
                    <div>
                      <strong style="font-size:13.5px; color:var(--ink-primary);">${escapeInsumosHtml(d.itemTitle)}</strong>
                      <div style="font-size:12px; color:var(--ink-muted); margin-top:2px;">Quantidade: <strong>${escapeInsumosHtml(d.quantity)}</strong> · Prioridade: ${escapeInsumosHtml(d.priority)} · Atualizado em ${typeof formatDateBR === 'function' ? formatDateBR(d.updatedAt) : d.updatedAt}</div>
                    </div>
                    <span class="insumo-status-pill" style="background:${sm.badgeBg}; color:${sm.badgeInk}; border:1px solid ${sm.badgeBorder};">${escapeInsumosHtml(sm.label)}</span>
                  </div>
                  ${renderSemedStepperHtml(d.status)}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : '';

      return `
        <div class="insumos-kpi-grid">
          <div class="card" style="margin:0;">
            <div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Conformidade estrutural</div>
            <div style="margin:6px 0;"><span style="font-size:28px; font-weight:800; color:var(--ink-primary); font-variant-numeric:tabular-nums;">${comp.compliancePct}%</span></div>
            <span class="insumo-status-pill" style="${badgeColor}">${comp.conformeCount} de ${comp.eligible} itens conformes</span>
          </div>
          <div class="card" style="margin:0;">
            <div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Pendências ativas</div>
            <div style="font-size:28px; font-weight:800; color:var(--ink-primary); margin:6px 0; font-variant-numeric:tabular-nums;">${comp.pendenteCount}</div>
            <div style="font-size:12px; color:var(--ink-muted);">${comp.pddeOpenCount} em execução PDDE · ${comp.semedOpenCount} na SEMED</div>
          </div>
          <div class="card" style="margin:0;">
            <div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Resolvidos via PDDE</div>
            <div style="font-size:28px; font-weight:800; color:var(--green); margin:6px 0; font-variant-numeric:tabular-nums;">${comp.pddeResolvedCount}</div>
            <div style="font-size:12px; color:var(--ink-muted);">${escapeInsumosHtml(comp.schoolName)}</div>
          </div>
        </div>
        ${axesHtml}
        ${demandsTrackingHtml}
      `;
    }

    function renderSemedQueueView(scopedPoloId = null, canAdvanceWorkflow = true) {
      ensureInsumosState();
      const statusFilter = appState.insumosSemedStatusFilter || 'ALL';
      const poloFilter = scopedPoloId || appState.insumosPoloFilter || 'ALL';
      const allDemands = (appState.semedDemands || []).filter(d => {
        if (scopedPoloId && d.poloId !== scopedPoloId && d.poloName !== scopedPoloId) return false;
        if (!scopedPoloId && poloFilter !== 'ALL' && d.poloId !== poloFilter && d.poloName !== poloFilter) return false;
        return true;
      });

      const counts = {
        recebido: allDemands.filter(d => d.status === 'recebido').length,
        em_cotacao: allDemands.filter(d => d.status === 'em_cotacao').length,
        em_distribuicao: allDemands.filter(d => d.status === 'em_distribuicao').length,
        entregue: allDemands.filter(d => d.status === 'entregue').length
      };

      const filtered = statusFilter === 'ALL' ? allDemands : allDemands.filter(d => d.status === statusFilter);
      const poloOptions = (appState.polos || []).map(p =>
        `<option value="${escapeInsumosHtml(p.id)}" ${poloFilter === p.id ? 'selected' : ''}>${escapeInsumosHtml(p.name)}</option>`
      ).join('');

      const listHtml = filtered.length > 0 ? filtered.map(d => {
        const sm = getSemedStepMeta(d.status);
        const isDone = d.status === 'entregue';
        const actionsHtml = canAdvanceWorkflow && !isDone ? `
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
            ${SEMED_WORKFLOW_STEPS.map(st => {
              const active = st.key === d.status;
              return `
                <button type="button"
                        class="btn ${active ? 'btn-primary' : 'btn-secondary'}"
                        style="min-height:44px; font-size:12px; padding:6px 12px;"
                        ${active ? 'disabled' : ''}
                        onclick="advanceSemedDemandStatus('${escapeInsumosJsArg(d.id)}', '${st.key}')">
                  ${escapeInsumosHtml(st.label)}
                </button>
              `;
            }).join('')}
          </div>
        ` : '';

        return `
          <div class="card insumo-semed-card" id="semed-demand-${escapeInsumosHtml(d.id)}" style="margin-bottom:12px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:8px;">
              <div>
                <div style="font-size:12px; font-weight:700; color:var(--brand-primary); margin-bottom:2px;">
                  ${escapeInsumosHtml(d.schoolName)} · ${escapeInsumosHtml(d.poloName || '')}
                </div>
                <div style="font-size:15px; font-weight:800; color:var(--ink-primary);">${escapeInsumosHtml(d.itemTitle)}</div>
                <div style="font-size:12.5px; color:var(--ink-body); margin-top:4px;">
                  Quantidade: <strong>${escapeInsumosHtml(d.quantity)}</strong> · Prioridade: <strong>${escapeInsumosHtml(d.priority)}</strong> · Solicitante: ${escapeInsumosHtml(d.requestedBy || 'Gestão UE')}
                </div>
                <div style="font-size:12px; color:var(--ink-muted); margin-top:4px;">${escapeInsumosHtml(d.description || '')}</div>
              </div>
              <span class="insumo-status-pill" style="background:${sm.badgeBg}; color:${sm.badgeInk}; border:1px solid ${sm.badgeBorder};">${escapeInsumosHtml(sm.label)}</span>
            </div>
            ${renderSemedStepperHtml(d.status)}
            ${actionsHtml}
          </div>
        `;
      }).join('') : `
        <div class="card" style="text-align:center; padding:28px;">
          <strong style="color:var(--ink-primary);">Nenhuma solicitação encontrada neste filtro</strong>
          <p style="margin:6px 0 0 0; font-size:13px; color:var(--ink-muted);">Ajuste o filtro de status ou polo regional para visualizar demandas da rede.</p>
        </div>
      `;

      return `
        <div class="insumos-kpi-grid insumos-kpi-grid-4">
          <div class="card" style="margin:0;"><div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Recebidas</div><div style="font-size:26px; font-weight:800; color:#1D4ED8; margin-top:4px;">${counts.recebido}</div></div>
          <div class="card" style="margin:0;"><div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Em Cotação / Compra</div><div style="font-size:26px; font-weight:800; color:#854D0E; margin-top:4px;">${counts.em_cotacao}</div></div>
          <div class="card" style="margin:0;"><div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Em Distribuição</div><div style="font-size:26px; font-weight:800; color:#6D28D9; margin-top:4px;">${counts.em_distribuicao}</div></div>
          <div class="card" style="margin:0;"><div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Entregues / Concluídas</div><div style="font-size:26px; font-weight:800; color:#166534; margin-top:4px;">${counts.entregue}</div></div>
        </div>

        <div class="card" style="margin-bottom:16px;">
          <div class="insumos-filters-row">
            <div>
              <label style="display:block; font-size:12px; font-weight:700; color:var(--ink-muted); margin-bottom:4px;">Filtrar por estado da esteira</label>
              <select id="semedStatusFilterSelect" class="form-select form-control" onchange="setInsumosSemedFilter('status', this.value)">
                <option value="ALL" ${statusFilter === 'ALL' ? 'selected' : ''}>Todos os estados (${allDemands.length})</option>
                ${SEMED_WORKFLOW_STEPS.map(s => `<option value="${s.key}" ${statusFilter === s.key ? 'selected' : ''}>${escapeInsumosHtml(s.label)} (${counts[s.key]})</option>`).join('')}
              </select>
            </div>
            ${!scopedPoloId ? `
              <div>
                <label style="display:block; font-size:12px; font-weight:700; color:var(--ink-muted); margin-bottom:4px;">Filtrar por Polo Regional</label>
                <select id="semedPoloFilterSelect" class="form-select form-control" onchange="setInsumosSemedFilter('polo', this.value)">
                  <option value="ALL" ${poloFilter === 'ALL' ? 'selected' : ''}>Todos os Polos da Rede</option>
                  ${poloOptions}
                </select>
              </div>
            ` : ''}
          </div>
        </div>

        <div id="semedDemandsQueueList">${listHtml}</div>
      `;
    }

    function renderNucleoInfraHeatmapView(scopedPoloId = null) {
      ensureInsumosState();
      const poloFilter = scopedPoloId || appState.insumosPoloFilter || 'ALL';
      const units = (appState.units || []).filter(u => {
        if (!u) return false;
        if (scopedPoloId) return u.poloId === scopedPoloId || u.polo === scopedPoloId;
        if (poloFilter !== 'ALL') return u.poloId === poloFilter || u.polo === poloFilter;
        return true;
      });

      const statsList = units.map(u => calculateUnitInfraCompliance(u.id)).sort((a, b) => a.compliancePct - b.compliancePct);
      const avgCompliance = statsList.length > 0
        ? Math.round(statsList.reduce((acc, s) => acc + s.compliancePct, 0) / statsList.length)
        : 100;
      const unitsWithPendencies = statsList.filter(s => s.pendenteCount > 0).length;
      const totalOpenSemed = statsList.reduce((acc, s) => acc + s.semedOpenCount, 0);

      const cardsHtml = statsList.map(st => {
        const isExpanded = Boolean(appState.insumosExpandedSchools && appState.insumosExpandedSchools[st.escolaId]);
        const levelClass = st.compliancePct >= 90 ? 'is-green' : (st.compliancePct >= 70 ? 'is-amber' : 'is-red');
        const pendingDetails = isExpanded ? `
          <div class="heatmap-pending-drawer">
            ${st.pendingItems.length > 0 ? st.pendingItems.map(p => {
              const channelLabel = p.linkedDemand
                ? `SEMED · ${getSemedStepMeta(p.linkedDemand.status).label}`
                : (p.entry.resolutionChannel === 'pdde' ? 'PDDE · Em execução interna' : 'Aguardando encaminhamento');
              return `
                <div class="heatmap-pending-row">
                  <div style="font-weight:600; color:var(--ink-primary);">${escapeInsumosHtml(p.title)}</div>
                  <span class="insumo-status-pill is-amber">${escapeInsumosHtml(channelLabel)}</span>
                </div>
              `;
            }).join('') : `<div style="font-size:12px; color:var(--sem-green-ink); font-weight:600;">100% dos itens estruturais conformes nesta unidade.</div>`}
          </div>
        ` : '';

        return `
          <div class="card heatmap-unit-card ${levelClass}" id="heatmap-unit-${escapeInsumosHtml(st.escolaId)}">
            <div class="heatmap-unit-top">
              <div>
                <div style="font-size:15px; font-weight:800; color:var(--ink-primary);">${escapeInsumosHtml(st.schoolName)}</div>
                <div style="font-size:12px; color:var(--ink-muted); margin-top:2px;">${escapeInsumosHtml(st.poloName)} · ${st.conformeCount}/${st.eligible} itens conformes</div>
              </div>
              <div style="text-align:right;">
                <div class="heatmap-pct-badge ${levelClass}">${st.compliancePct}%</div>
                <div style="font-size:11.5px; color:var(--ink-muted); margin-top:4px;">${st.pendenteCount} pendência(s)</div>
              </div>
            </div>
            <div class="heatmap-bar-track"><div class="heatmap-bar-fill ${levelClass}" style="width:${st.compliancePct}%;"></div></div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:10px;">
              <div style="font-size:12px; color:var(--ink-body);">
                PDDE em curso: <strong>${st.pddeOpenCount}</strong> · SEMED abertas: <strong>${st.semedOpenCount}</strong>
              </div>
              <button type="button" class="btn btn-secondary" style="min-height:44px; font-size:12px; padding:6px 12px;" onclick="toggleInsumosHeatmapSchool('${escapeInsumosJsArg(st.escolaId)}')">
                ${isExpanded ? 'Ocultar itens pendentes' : 'Inspecionar pendências'}
              </button>
            </div>
            ${pendingDetails}
          </div>
        `;
      }).join('');

      return `
        <div class="insumos-kpi-grid">
          <div class="card" style="margin:0;"><div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Conformidade média da rede</div><div style="font-size:28px; font-weight:800; color:var(--ink-primary); margin-top:6px;">${avgCompliance}%</div><div style="font-size:12px; color:var(--ink-muted);">${statsList.length} unidade(s) monitorada(s)</div></div>
          <div class="card" style="margin:0;"><div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Escolas com pendências estruturais</div><div style="font-size:28px; font-weight:800; color:#854D0E; margin-top:6px;">${unitsWithPendencies}</div><div style="font-size:12px; color:var(--ink-muted);">Rastreabilidade por item em tempo real</div></div>
          <div class="card" style="margin:0;"><div style="font-size:12px; font-weight:700; color:var(--ink-muted);">Demandas abertas na SEMED</div><div style="font-size:28px; font-weight:800; color:#1D4ED8; margin-top:6px;">${totalOpenSemed}</div><div style="font-size:12px; color:var(--ink-muted);">Aguardando entrega do Setor de Suprimentos</div></div>
        </div>
        <div id="infraHeatmapGrid" class="heatmap-units-grid">${cardsHtml}</div>
      `;
    }

    function renderInsumosScreen() {
      const root = document.getElementById('insumosRootContainer');
      if (!root) return;
      ensureInsumosState();

      const user = typeof getCurrentUser === 'function' ? getCurrentUser() : {};
      const roleKey = user.roleKey || '';

      if (roleKey === 'coordenador' || roleKey === 'professora' || roleKey === 'pendente') {
        root.innerHTML = `<div class="card" style="padding:24px;">Acesso restrito ao Gestor Escolar, Setor de Suprimentos e Gestão de Rede.</div>`;
        return;
      }

      if (roleKey === 'gestor') {
        const escolaId = user.escolaId || (typeof resolveUnitId === 'function' ? resolveUnitId(user.school) : 'ue-1');
        root.innerHTML = `
          <div class="page-title-row" style="margin-bottom:14px;">
            <div>
              <div class="page-title">Infraestrutura e insumos escolares</div>
              <div style="font-size:13px; color:var(--ink-muted);">Gestão estrutural de <strong>${escapeInsumosHtml(user.school || 'Unidade Escolar')}</strong> · Bifurcação PDDE vs. Secretaria de Educação (SEMED)</div>
            </div>
          </div>
          ${renderGestorChecklistView(escolaId, false)}
        `;
        return;
      }

      if (roleKey === 'suprimentos') {
        root.innerHTML = `
          <div class="page-title-row" style="margin-bottom:14px;">
            <div>
              <div class="page-title">Setor de suprimentos · Esteira SEMED</div>
              <div style="font-size:13px; color:var(--ink-muted);">Fila centralizada de solicitações de infraestrutura enviadas pelas Unidades Escolares da rede de Patos/PB</div>
            </div>
          </div>
          ${renderSemedQueueView(null, true)}
        `;
        return;
      }

      // Visão do Núcleo de EI ou Formadora Regional
      const isNucleo = typeof isNucleoEI === 'function' && isNucleoEI(user);
      const scopedPoloId = (!isNucleo && roleKey === 'formador')
        ? (user.poloId || (typeof resolvePoloId === 'function' ? resolvePoloId(user.school) : user.school))
        : null;
      const activeSub = appState.activeInsumosSubTab || 'heatmap';
      const unitsScope = (appState.units || []).filter(u => !scopedPoloId || u.poloId === scopedPoloId || u.polo === scopedPoloId);
      const selectedSchoolId = (appState.insumosSelectedSchoolId && unitsScope.some(u => u.id === appState.insumosSelectedSchoolId))
        ? appState.insumosSelectedSchoolId
        : (unitsScope[0] ? unitsScope[0].id : '');

      let bodyHtml = '';
      if (activeSub === 'semed') {
        bodyHtml = renderSemedQueueView(scopedPoloId, isNucleo);
      } else if (activeSub === 'unit_inspect') {
        bodyHtml = `
          <div class="card" style="margin-bottom:16px;">
            <label style="display:block; font-size:12px; font-weight:700; color:var(--ink-muted); margin-bottom:6px;">Unidade Escolar inspecionada</label>
            <select class="form-select form-control" onchange="setInsumosSemedFilter('school', this.value)">
              ${unitsScope.map(u => `<option value="${escapeInsumosHtml(u.id)}" ${u.id === selectedSchoolId ? 'selected' : ''}>${escapeInsumosHtml(u.name)} (${escapeInsumosHtml(u.polo || '')})</option>`).join('')}
            </select>
          </div>
          ${selectedSchoolId ? renderGestorChecklistView(selectedSchoolId, !isNucleo) : ''}
        `;
      } else {
        bodyHtml = renderNucleoInfraHeatmapView(scopedPoloId);
      }

      root.innerHTML = `
        <div class="page-title-row" style="margin-bottom:14px;">
          <div>
            <div class="page-title">Conformidade estrutural e insumos da rede</div>
            <div style="font-size:13px; color:var(--ink-muted);">Mapa de calor em tempo real de segurança física, infraestrutura e demandas junto à Secretaria (SEMED)</div>
          </div>
        </div>
        <div class="indicators-subtabs-nav" id="insumosSubTabsNav" style="margin-bottom:16px;">
          <button type="button" class="indicators-icon-tab-btn ${activeSub === 'heatmap' ? 'active' : ''}" onclick="switchInsumosSubTab('heatmap')">
            <svg class="tab-icon-svg" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
            <span>Mapa de Calor (${unitsScope.length} UEs)</span>
          </button>
          <button type="button" class="indicators-icon-tab-btn ${activeSub === 'semed' ? 'active' : ''}" onclick="switchInsumosSubTab('semed')">
            <svg class="tab-icon-svg" viewBox="0 0 24 24"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
            <span>Esteira SEMED</span>
          </button>
          <button type="button" class="indicators-icon-tab-btn ${activeSub === 'unit_inspect' ? 'active' : ''}" onclick="switchInsumosSubTab('unit_inspect')">
            <svg class="tab-icon-svg" viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            <span>Checklist por UE</span>
          </button>
        </div>
        ${bodyHtml}
      `;
    }
