    // --- 12. DRILL-DOWN DASHBOARD & INDICATORS ---
    
    /**
     * Retorna o nome do Polo Regional de uma Unidade Escolar
     */
    function getPoloForSchool(schoolName) {
      if (!schoolName) return null;
      const clean = schoolName.trim().toLowerCase();
      const unit = (appState.units || []).find(u => (u.name || '').trim().toLowerCase() === clean);
      return unit ? unit.polo : null;
    }

    /**
     * Retorna todas as Unidades Escolares pertencentes a um Polo Regional
     */
    function getUnitsForPolo(poloName) {
      if (!poloName) return [];
      const pNorm = poloName.trim().toLowerCase();
      return (appState.units || []).filter(u => {
        if (!u.polo) return false;
        const up = u.polo.trim().toLowerCase();
        return up === pNorm || up.includes(pNorm) || pNorm.includes(up);
      }).map(u => u.name);
    }

    /**
     * Ação Rápida: Focar filtro de Unidade Escolar ou Polo a partir da Tabela Executiva
     */
    function focusUnitFilter(uName) {
      const unitSelect = document.getElementById('indicatorsUnitFilter');
      if (unitSelect) {
        unitSelect.value = uName;
        const memberSelect = document.getElementById('indicatorsMemberFilter');
        if (memberSelect) memberSelect.value = 'ALL';
        const teacherSelect = document.getElementById('indicatorsTeacherFilter');
        if (teacherSelect) teacherSelect.value = 'ALL';
        renderIndicatorsScreen();
        // Rola suavemente até o topo dos indicadores
        const toolbar = document.getElementById('indicatorsFilterToolbar');
        if (toolbar) toolbar.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    /**
     * Alterna a gaveta retrátil de turmas pendentes no Card 2 de Cobertura Bimestral
     */
    function togglePendingClassesDrawer() {
      const drawer = document.getElementById('pendingClassesDrawer');
      if (drawer) {
        drawer.style.display = (drawer.style.display === 'none' || drawer.style.display === '') ? 'block' : 'none';
      }
    }

    /**
     * Expande todos os nós (Dimensões e Subdimensões) na Matriz de Critérios
     */
    function expandAllDrilldown() {
      if (!appState.expandedDrilldowns) appState.expandedDrilldowns = {};
      const groups = document.querySelectorAll('.drilldown-group');
      groups.forEach((g, idx) => {
        appState.expandedDrilldowns[`dim_${idx}`] = true;
      });
      const subHeaders = document.querySelectorAll('.drilldown-subheader');
      subHeaders.forEach(sh => {
        const onclickAttr = sh.getAttribute('onclick') || '';
        const match = onclickAttr.match(/toggleDrilldown\('([^']+)'\)/);
        if (match && match[1]) {
          appState.expandedDrilldowns[match[1]] = true;
        }
      });
      renderIndicatorsScreen();
      switchIndicatorsSubTab('drilldown');
    }

    /**
     * Recolhe todos os nós na Matriz de Critérios
     */
    function collapseAllDrilldown() {
      appState.expandedDrilldowns = {};
      renderIndicatorsScreen();
      switchIndicatorsSubTab('drilldown');
    }

    /**
     * Busca instantânea por texto ou código de critério na Matriz de Critérios
     */
    function onDrilldownSearch(query) {
      appState._drilldownSearchQuery = (query || '').trim().toLowerCase();
      const q = appState._drilldownSearchQuery;
      const items = document.querySelectorAll('.drilldown-sub-item');
      let matchCount = 0;

      items.forEach(item => {
        const text = (item.innerText || '').toLowerCase();
        if (!q || text.includes(q)) {
          item.style.display = '';
          matchCount++;
          // Se estiver pesquisando termo ativo, expande os ancestrais automaticamente
          if (q) {
            const subgroup = item.closest('.drilldown-subgroup');
            if (subgroup) {
              const subContent = subgroup.querySelector('.drilldown-content');
              if (subContent) subContent.classList.add('show');
              const subHeader = subgroup.querySelector('.drilldown-subheader');
              if (subHeader) subHeader.classList.add('expanded');
            }
            const group = item.closest('.drilldown-group');
            if (group) {
              const groupContent = group.querySelector('.drilldown-content');
              if (groupContent) groupContent.classList.add('show');
              const groupHeader = group.querySelector('.drilldown-header');
              if (groupHeader) groupHeader.classList.add('expanded');
            }
          }
        } else {
          item.style.display = 'none';
        }
      });
    }

    /**
     * Filtro rápido por chips de faixa percentual de consistência na Matriz
     */
    function filterDrilldownByScore(range) {
      appState._drilldownScoreFilter = range; // 'all', 'low', 'med', 'high'
      const lowLimit = (typeof CONSISTENCY_THRESHOLDS !== 'undefined' && CONSISTENCY_THRESHOLDS.attention) ? CONSISTENCY_THRESHOLDS.attention : 50;
      const highLimit = (typeof CONSISTENCY_THRESHOLDS !== 'undefined' && CONSISTENCY_THRESHOLDS.strong) ? CONSISTENCY_THRESHOLDS.strong : 75;
      const items = document.querySelectorAll('.drilldown-sub-item');
      items.forEach(item => {
        const scoreAttr = item.getAttribute('data-score');
        const score = scoreAttr !== null && scoreAttr !== '' ? parseInt(scoreAttr, 10) : null;
        if (range === 'all' || score === null) {
          item.style.display = '';
        } else if (range === 'low' && score < lowLimit) {
          item.style.display = '';
        } else if (range === 'med' && score >= lowLimit && score < highLimit) {
          item.style.display = '';
        } else if (range === 'high' && score >= highLimit) {
          item.style.display = '';
        } else {
          item.style.display = 'none';
        }
      });
      // Atualiza botões de chip
      document.querySelectorAll('.drilldown-chip-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-range') === range);
      });
    }

    /**
     * Motor Universal de Ranqueamento de Critérios (Fragilidades e Práticas Consolidadas)
     * @param {Object} scopeHierarchy Estatísticas da UE/Polo/Rede
     * @param {Object} benchmarkHierarchy Estatísticas consolidadas do referencial
     * @param {String} mode 'lowest' (menor consistência), 'delta' (maior desvio vs rede), 'highest' (pontos fortes)
     * @param {Number} count Quantidade de registros a retornar (padrão: 3)
     */
    function calculateTopCriteria(scopeHierarchy, benchmarkHierarchy, mode, count) {
      const allCriteria = [];
      if (!scopeHierarchy || !scopeHierarchy.dims) return [];

      scopeHierarchy.dims.forEach((dim, dIdx) => {
        const dimTitle = (dim.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        (dim.subSections || []).forEach((sub, sIdx) => {
          const subTitle = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
          const subKey = `sub_${dIdx}_${sIdx}`;
          (sub.criteria || []).forEach((crit, cIdx) => {
            if (crit.validTotal > 0) {
              const score = crit.score !== undefined && crit.score !== null
                ? crit.score
                : Math.round((crit.consistent / crit.validTotal) * 100);

              let benchScore = null;
              if (benchmarkHierarchy && benchmarkHierarchy.dims && benchmarkHierarchy.dims[dIdx]) {
                const rDim = benchmarkHierarchy.dims[dIdx];
                if (rDim.subSections && rDim.subSections[sIdx] && rDim.subSections[sIdx].criteria && rDim.subSections[sIdx].criteria[cIdx]) {
                  const rCrit = rDim.subSections[sIdx].criteria[cIdx];
                  if (rCrit.validTotal > 0) {
                    benchScore = rCrit.score !== undefined && rCrit.score !== null
                      ? rCrit.score
                      : Math.round((rCrit.consistent / rCrit.validTotal) * 100);
                  }
                }
              }

              const delta = (benchScore !== null) ? (score - benchScore) : 0;
              const band = typeof getConsistencyBand === 'function'
                ? getConsistencyBand(score)
                : { severity: score < 50 ? 'critical' : (score < 75 ? 'warning' : 'stable') };

              allCriteria.push({
                critId: crit.id,
                critText: crit.text,
                dimIndex: dIdx,
                dimTitle: `${dIdx + 1}. ${dimTitle}`,
                subKey: subKey,
                subId: sub.id,
                subTitle: `${sub.id} ${subTitle}`,
                score: score,
                redeScore: benchScore,
                benchScore: benchScore,
                delta: delta,
                consistent: crit.consistent,
                partial: crit.partial,
                notDone: crit.notDone,
                na: crit.na || 0,
                validTotal: crit.validTotal,
                severity: band.severity
              });
            }
          });
        });
      });

      if (allCriteria.length === 0) return [];

      if (mode === 'highest') {
        // Ordena pelos maiores scores (decrescente)
        allCriteria.sort((a, b) => b.score - a.score || b.validTotal - a.validTotal);
      } else if (mode === 'delta') {
        // Ordena pela maior defasagem negativa em relação ao benchmark
        allCriteria.sort((a, b) => a.delta - b.delta || a.score - b.score);
      } else {
        // mode === 'lowest' (padrão)
        allCriteria.sort((a, b) => a.score - b.score || a.delta - b.delta);
      }

      return allCriteria.slice(0, count || 3);
    }

    function toggleDrilldown(key) {
      appState.expandedDrilldowns[key] = !appState.expandedDrilldowns[key];
      renderIndicatorsScreen();
    }

    // Disparadores Reativos para Mudança de Filtros no Painel
        function syncIndicatorsFilterUI() {
      // Sincronização e validação de estado visual dos seletores de indicadores
    }

    function onIndicatorsTargetTypeChange() {
      const targetSelect = document.getElementById('indicatorsTargetTypeFilter');
      if (targetSelect) {
        const user = getCurrentUser();
        if (user) targetSelect.dataset.userSelectedRole = user.email;
        if (targetSelect.value === 'professora') {
          appState.indicatorsBenchmark = 'polo';
        }
      }
      const unitSelect = document.getElementById('indicatorsUnitFilter');
      if (unitSelect) unitSelect.value = 'ALL';
      const memberSelect = document.getElementById('indicatorsMemberFilter');
      if (memberSelect) memberSelect.value = 'ALL';
      const teacherSelect = document.getElementById('indicatorsTeacherFilter');
      if (teacherSelect) teacherSelect.value = 'ALL';
      renderIndicatorsScreen();
    }

    function onIndicatorsUnitChange() {
      const memberSelect = document.getElementById('indicatorsMemberFilter');
      if (memberSelect) memberSelect.value = 'ALL';
      const teacherSelect = document.getElementById('indicatorsTeacherFilter');
      if (teacherSelect) teacherSelect.value = 'ALL';
      renderIndicatorsScreen();
    }

    function doesObservationMatchTeacher(obs, teacherName) {
      if (!obs || !teacherName) return false;
      const clean = String(teacherName).trim().toLowerCase();
      if (!clean) return false;
      if ((obs.teacherName || '').trim().toLowerCase() === clean) return true;
      if (Array.isArray(obs.teachers) && obs.teachers.some(t => (t || '').trim().toLowerCase() === clean)) return true;
      if (Array.isArray(obs.teachersMorning) && obs.teachersMorning.some(t => (t || '').trim().toLowerCase() === clean)) return true;
      if (Array.isArray(obs.teachersAfternoon) && obs.teachersAfternoon.some(t => (t || '').trim().toLowerCase() === clean)) return true;
      if (obs.teacherSynthesis && typeof obs.teacherSynthesis === 'object') {
        const synKeys = Object.keys(obs.teacherSynthesis);
        if (synKeys.some(k => (k || '').trim().toLowerCase() === clean)) return true;
      }
      return false;
    }

    function getComparableCoordinatorsForScope(targetSchoolsInFocus) {
      const schoolsSet = new Set(Array.isArray(targetSchoolsInFocus) ? targetSchoolsInFocus : []);
      const coords = (appState.teamMembers || []).filter(m =>
        m &&
        m.roleKey === 'coordenador' &&
        (!schoolsSet.size || (m.school && schoolsSet.has(m.school)))
      );
      const seen = new Set();
      return coords.filter(c => {
        const key = `${(c.name || '').trim().toLowerCase()}::${(c.school || '').trim().toLowerCase()}`;
        if (!c.name || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    function doesObservationMatchCoordinator(obs, coordName, targetSchoolsInFocus = []) {
      if (!obs || !coordName) return false;
      const cleanName = String(coordName).trim().toLowerCase();
      if (!cleanName) return false;
      const coords = getComparableCoordinatorsForScope(targetSchoolsInFocus);
      const matchedCoord = coords.find(c => (c.name || '').trim().toLowerCase() === cleanName);
      if (matchedCoord && matchedCoord.school && obs.schoolName === matchedCoord.school) {
        return true;
      }
      return (obs.observerName || '').trim().toLowerCase() === cleanName;
    }

    function syncIndicatorsMutualFilterState() {
      const memEl = document.getElementById('indicatorsMemberFilter');
      const teaEl = document.getElementById('indicatorsTeacherFilter');
      const memWrap = document.getElementById('indicatorsMemberWrapper');
      const teaWrap = document.getElementById('indicatorsTeacherWrapper');
      const hasClass = Boolean(memEl && memEl.value && memEl.value !== 'ALL');
      const hasTeacher = Boolean(teaEl && teaEl.value && teaEl.value !== 'ALL');

      if (memWrap) {
        memWrap.classList.toggle('is-active-filter', hasClass);
        memWrap.classList.toggle('is-muted-by-mutual', !hasClass && hasTeacher);
      }
      if (teaWrap) {
        teaWrap.classList.toggle('is-active-filter', hasTeacher);
        teaWrap.classList.toggle('is-muted-by-mutual', !hasTeacher && hasClass);
      }

      const mobMemEl = document.getElementById('mobileIndMemberFilter');
      const mobTeaEl = document.getElementById('mobileIndTeacherFilter');
      const mobMemWrap = document.getElementById('mobileIndMemberGroup');
      const mobTeaWrap = document.getElementById('mobileIndTeacherGroup');
      const mobHasClass = Boolean(mobMemEl && mobMemEl.value && mobMemEl.value !== 'ALL');
      const mobHasTeacher = Boolean(mobTeaEl && mobTeaEl.value && mobTeaEl.value !== 'ALL');

      if (mobMemWrap) {
        mobMemWrap.classList.toggle('is-active-filter', mobHasClass);
        mobMemWrap.classList.toggle('is-muted-by-mutual', !mobHasClass && mobHasTeacher);
      }
      if (mobTeaWrap) {
        mobTeaWrap.classList.toggle('is-active-filter', mobHasTeacher);
        mobTeaWrap.classList.toggle('is-muted-by-mutual', !mobHasTeacher && mobHasClass);
      }
    }

    function onIndicatorsMemberFilterChange() {
      const memEl = document.getElementById('indicatorsMemberFilter');
      const teaEl = document.getElementById('indicatorsTeacherFilter');
      if (memEl && memEl.value !== 'ALL' && teaEl && teaEl.value !== 'ALL') {
        teaEl.value = 'ALL';
      }
      syncIndicatorsMutualFilterState();
      renderIndicatorsScreen();
    }

    function onIndicatorsTeacherFilterChange() {
      const memEl = document.getElementById('indicatorsMemberFilter');
      const teaEl = document.getElementById('indicatorsTeacherFilter');
      if (teaEl && teaEl.value !== 'ALL' && memEl && memEl.value !== 'ALL') {
        memEl.value = 'ALL';
      }
      syncIndicatorsMutualFilterState();
      renderIndicatorsScreen();
    }

    function clearIndicatorsTeacherFilter() {
      const teaEl = document.getElementById('indicatorsTeacherFilter');
      if (teaEl) teaEl.value = 'ALL';
      syncIndicatorsMutualFilterState();
      renderIndicatorsScreen();
    }

    function onIndicatorsBenchmarkChange() {
      const benchSelect = document.getElementById('indicatorsBenchmarkFilter');
      if (benchSelect) {
        appState.indicatorsBenchmark = benchSelect.value;
      }
      const mobBench = document.getElementById('mobileIndBenchmarkFilter');
      if (mobBench && benchSelect) {
        mobBench.value = benchSelect.value;
      }
      renderIndicatorsScreen();
    }

    function selectTeacherForLongitudinalAnalysis(teacherName) {
      const targetSelect = document.getElementById('indicatorsTargetTypeFilter');
      const targetType = (targetSelect && targetSelect.value) || 'professora';
      const teacherSelect = document.getElementById('indicatorsTeacherFilter');
      const memberSelect = document.getElementById('indicatorsMemberFilter');

      if (targetType !== 'coordenador' && teacherSelect) {
        const exists = Array.from(teacherSelect.options).some(opt => opt.value === teacherName);
        if (!exists) {
          const opt = document.createElement('option');
          opt.value = teacherName;
          opt.text = teacherName;
          teacherSelect.appendChild(opt);
        }
        teacherSelect.value = teacherName;
        if (memberSelect) memberSelect.value = 'ALL';
      } else if (memberSelect) {
        const exists = Array.from(memberSelect.options).some(opt => opt.value === teacherName);
        if (!exists) {
          const opt = document.createElement('option');
          opt.value = teacherName;
          opt.text = teacherName;
          memberSelect.appendChild(opt);
        }
        memberSelect.value = teacherName;
      }
      appState.activeIndicatorsSubTab = 'drilldown';
      appState.indicatorsActiveLens = 'evolution';
      renderIndicatorsScreen();
      const container = document.getElementById('indicatorsBodyContainer');
      if (container) {
        container.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    function clearTeacherLongitudinalFilter() {
      const memberSelect = document.getElementById('indicatorsMemberFilter');
      if (memberSelect) {
        memberSelect.value = 'ALL';
      }
      const teacherSelect = document.getElementById('indicatorsTeacherFilter');
      if (teacherSelect) {
        teacherSelect.value = 'ALL';
      }
      appState.activeIndicatorsSubTab = 'longitudinal';
      renderIndicatorsScreen();
    }

    function switchIndicatorsSubTab(tabKey) {
      appState.activeIndicatorsSubTab = tabKey;
      appState.indicatorsCompareMode = 'standard';
      appState.indicatorsActiveLens = (tabKey === 'drilldown')
        ? 'evolution'
        : (tabKey === 'longitudinal' ? 'coverage' : 'summary');

      const memberSelect = document.getElementById('indicatorsMemberFilter');
      if (tabKey === 'longitudinal' && memberSelect && memberSelect.value !== 'ALL') {
        memberSelect.value = 'ALL';
        renderIndicatorsScreen();
        return;
      }

      if (!document.getElementById('indicatorsSectionKPIs')) {
        renderIndicatorsScreen();
        return;
      }

      if (typeof syncIndicatorsLensButtonsUI === 'function') {
        syncIndicatorsLensButtonsUI();
      }

      document.querySelectorAll('.indicators-subtab-pill').forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById(
        tabKey === 'kpis' ? 'pillIndKpis' : 
        tabKey === 'drilldown' ? 'pillIndDrilldown' : 'pillIndLongitudinal'
      );
      if (activeBtn) activeBtn.classList.add('active');

      const secKpis = document.getElementById('indicatorsSectionKPIs');
      const secDrilldown = document.getElementById('indicatorsSectionDrilldown');
      const secLongitudinal = document.getElementById('indicatorsSectionLongitudinal');

      if (secKpis) secKpis.style.display = (tabKey === 'kpis') ? 'block' : 'none';
      if (secDrilldown) secDrilldown.style.display = (tabKey === 'drilldown') ? 'block' : 'none';
      if (secLongitudinal) secLongitudinal.style.display = (tabKey === 'longitudinal') ? 'block' : 'none';
    }

    // Cálculo da Tendência / Trajetória Pedagógica de um Critério Individual
    /**
     * Helper: Retorna o pictograma vetorial SVG para as pílulas de bimestre do Semáforo
     * Substitui os glifos antigos (✓, ⚠, ⏳, ○) por SVGs inline nítidos e padronizados
     */
    function renderSemaphorePillIconSvg(status) {
      if (status === 'completed') {
        return `<svg class="sem-pill-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
      }
      if (status === 'missed') {
        return `<svg class="sem-pill-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="8" y1="8" x2="16" y2="16"/></svg>`;
      }
      if (status === 'overdue') {
        return `<svg class="sem-pill-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
      }
      if (status === 'in_progress') {
        return `<svg class="sem-pill-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
      }
      return `<svg class="sem-pill-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8" stroke-dasharray="2 3"/></svg>`;
    }

    /**
     * Helper: Retorna o pictograma vetorial SVG para as tendências de critérios
     */
    function renderTrendIconSvg(cssClass) {
      if (cssClass === 'badge-trend-up') {
        return `<svg class="trend-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>`;
      }
      if (cssClass === 'badge-trend-stable') {
        return `<svg class="trend-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
      }
      if (cssClass === 'badge-trend-alert') {
        return `<svg class="trend-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
      }
      if (cssClass === 'badge-trend-down') {
        return `<svg class="trend-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;
      }
      return `<svg class="trend-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>`;
    }

    function calculateCriterionTrend(responsesByBimester, critOrId = null) {
      // responsesByBimester: { '1º Bimestre': 'partial', '2º Bimestre': 'consistent', ... }
      const bimesters = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const scoreMap = { 'consistent': 2, 'partial': 1, 'not_done': 0 };

      const validBims = [];
      let sawNA = false;
      bimesters.forEach(bim => {
        const raw = responsesByBimester[bim];
        const canonical = typeof normalizeResponseToCanonicalCategory === 'function'
          ? normalizeResponseToCanonicalCategory(raw, critOrId)
          : raw;
        if (canonical === 'na') {
          sawNA = true;
        } else if (canonical && scoreMap[canonical] !== undefined) {
          validBims.push({ bimester: bim, val: scoreMap[canonical], raw: canonical });
        }
      });

      if (validBims.length === 0) {
        if (sawNA) return { text: 'Não se Aplica', cssClass: 'badge-trend-diag', icon: renderTrendIconSvg('badge-trend-diag') };
        return { text: 'Sem Avaliação', cssClass: 'badge-trend-diag', icon: '—' };
      }

      if (validBims.length === 1) {
        const single = validBims[0];
        if (single.val === 2) return { text: 'Diagnóstico Consistente', cssClass: 'badge-trend-stable', icon: renderTrendIconSvg('badge-trend-stable') };
        if (single.val === 1) return { text: 'Diagnóstico Parcial', cssClass: 'badge-trend-alert', icon: renderTrendIconSvg('badge-trend-alert') };
        return { text: 'Diagnóstico Não Realizado', cssClass: 'badge-trend-down', icon: renderTrendIconSvg('badge-trend-down') };
      }

      const first = validBims[0].val;
      const last = validBims[validBims.length - 1].val;
      const diff = last - first;

      if (diff > 0) {
        return { text: 'Progrediu (+)', cssClass: 'badge-trend-up', icon: renderTrendIconSvg('badge-trend-up') };
      } else if (diff === 0) {
        if (last === 2) {
          return { text: 'Consolidado', cssClass: 'badge-trend-stable', icon: renderTrendIconSvg('badge-trend-stable') };
        } else if (last === 1) {
          return { text: 'Estável em Parcial', cssClass: 'badge-trend-alert', icon: renderTrendIconSvg('badge-trend-alert') };
        } else {
          return { text: 'Estável em Alerta', cssClass: 'badge-trend-down', icon: renderTrendIconSvg('badge-trend-down') };
        }
      } else {
        return { text: 'Fragilização (-)', cssClass: 'badge-trend-down', icon: renderTrendIconSvg('badge-trend-down') };
      }
    }

    // =========================================================================
    // MOTOR CANÔNICO DE PONTUAÇÃO HIERÁRQUICA (CONSISTÊNCIA PURA + CAMINHO B)
    // =========================================================================

    function roundCategoryPercentages(cRate, pRate, ndRate) {
      if (cRate === null || cRate === undefined || Number.isNaN(cRate)) {
        return { consistent: null, partial: null, notDone: null };
      }
      const c = Math.round(cRate);
      const pRaw = Math.round(pRate || 0);
      const p = Math.min(100 - c, Math.max(0, pRaw));
      const nd = Math.max(0, 100 - c - p);
      return { consistent: c, partial: p, notDone: nd };
    }

    function formatCategoryBreakdownHtml(categoryPct, options = {}) {
      if (!categoryPct || categoryPct.consistent === null || categoryPct.consistent === undefined) return '';
      const compact = Boolean(options.compact);
      const isBinaryOnly = Boolean(options.isBinaryOnly);
      if (isBinaryOnly) {
        return `
          <div class="ind-cat-breakdown">
            <span class="ind-cat-pill is-c">${compact ? 'Adeq.' : 'Adequado'} ${categoryPct.consistent}%</span>
            <span class="ind-cat-pill is-nd">${compact ? 'Inad.' : 'Inadequado'} ${categoryPct.notDone}%</span>
          </div>
        `;
      }
      return `
        <div class="ind-cat-breakdown">
          <span class="ind-cat-pill is-c">${compact ? 'Cons.' : 'Consistente'} ${categoryPct.consistent}%</span>
          <span class="ind-cat-pill is-p">${compact ? 'Parc.' : 'Parcial'} ${categoryPct.partial}%</span>
          <span class="ind-cat-pill is-nd">${compact ? 'N. realiz.' : 'Não realiz.'} ${categoryPct.notDone}%</span>
        </div>
      `;
    }

    function renderDrilldownDistributionRowHtml(categoryPct, options = {}) {
      const includeMiniBar = Boolean(options.includeMiniBar);
      const isBinaryOnly = Boolean(options.isBinaryOnly);
      const showNetworkRef = Boolean(options.showNetworkRef);
      const benchPct = options.benchPct;
      const benchRefShortName = options.benchRefShortName || 'rede';
      const badgeHtml = options.badgeHtml || '';
      const hasCats = Boolean(categoryPct && categoryPct.consistent !== null && categoryPct.consistent !== undefined);

      let barHtml = '';
      if (includeMiniBar && hasCats) {
        const cPct = Number(categoryPct.consistent) || 0;
        const pPct = Number(categoryPct.partial) || 0;
        const ndPct = Number(categoryPct.notDone) || 0;
        if ((cPct + pPct + ndPct) > 0) {
          const segs = [
            { cls: 'sf-idx-consistent', val: cPct },
            { cls: 'sf-idx-partial', val: pPct },
            { cls: 'sf-idx-not_done', val: ndPct }
          ].filter(s => s.val > 0);
          barHtml = `<span class="sf-mini-bar ind-dd-dist-bar" aria-hidden="true">${segs.map(s => `<span class="sf-dist-seg ${s.cls}" style="flex:${s.val}"></span>`).join('')}</span>`;
        }
      }

      const refHtml = (showNetworkRef && benchPct !== null && benchPct !== undefined)
        ? `<span class="ind-dd-ref-inline">Média da ${escapeCompareHtml(benchRefShortName)}: <strong>${benchPct}%</strong></span>`
        : '';

      if (!barHtml && !badgeHtml && !refHtml) return '';

      return `
        <div class="ind-dd-dist-row">
          ${barHtml}
          ${badgeHtml}
          ${refHtml}
        </div>
      `;
    }

    function renderDrilldownCategoriesRowHtml(categoryPct, options = {}) {
      const isBinaryOnly = Boolean(options.isBinaryOnly);
      const hasCats = Boolean(categoryPct && categoryPct.consistent !== null && categoryPct.consistent !== undefined);
      if (!hasCats) return '';

      const cPct = Number(categoryPct.consistent) || 0;
      const pPct = Number(categoryPct.partial) || 0;
      const ndPct = Number(categoryPct.notDone) || 0;

      const items = isBinaryOnly
        ? [
            { cls: 'sf-idx-consistent', label: 'Adequado', val: cPct },
            { cls: 'sf-idx-not_done', label: 'Inadequado', val: ndPct }
          ]
        : [
            { cls: 'sf-idx-consistent', label: 'Consistente', val: cPct },
            { cls: 'sf-idx-partial', label: 'Parcial', val: pPct },
            { cls: 'sf-idx-not_done', label: 'Não realizado', val: ndPct }
          ];

      const statsHtml = items.map(s => `
        <span class="sf-idx-stat ${s.cls} ${s.val === 0 ? 'is-zero' : ''}"><i class="sf-dot" aria-hidden="true"></i>${s.label} <strong>${s.val}%</strong></span>
      `).join('');

      return `
        <div class="ind-dd-cats-row">
          ${statsHtml}
        </div>
      `;
    }

    function getObservationEntityKey(obs) {
      if (!obs) return 'unknown';
      const norm = (v) => String(v || '').trim().toLowerCase();
      const stateRef = (typeof appState !== 'undefined' && appState) ? appState : null;

      let resolvedSchool = obs.schoolName || '';
      if (!resolvedSchool && obs.escolaId && stateRef && Array.isArray(stateRef.units)) {
        const u = stateRef.units.find(item => item && item.id === obs.escolaId);
        if (u && u.name) resolvedSchool = u.name;
      }
      const schoolKey = norm(resolvedSchool || obs.escolaId);

      if (obs.evaluatedType === 'coordenador') {
        let resolvedCoord = obs.teacherName || '';
        if (!resolvedCoord && obs.avaliadoId && stateRef && Array.isArray(stateRef.teamMembers)) {
          const m = stateRef.teamMembers.find(item => item && item.id === obs.avaliadoId);
          if (m && m.name) resolvedCoord = m.name;
        }
        const targetKey = norm(resolvedCoord || obs.avaliadoId || obs.id);
        return `coord::${schoolKey}::${targetKey}`;
      }

      const rawClsId = obs.turmaId || obs.classId;
      let resolvedClass = '';
      if (rawClsId && stateRef && Array.isArray(stateRef.classes)) {
        const c = stateRef.classes.find(item => item && item.id === rawClsId);
        if (c && c.name) resolvedClass = c.name;
      }
      const classKey = norm(resolvedClass || obs.className || rawClsId || obs.id);
      return `class::${schoolKey}::${classKey}`;
    }

    function compareObservationsChronologically(a, b) {
      const getBimNum = (o) => {
        const m = String((o && o.bimester) || '').match(/([1-4])/);
        return m ? parseInt(m[1], 10) : 0;
      };
      const bimDiff = getBimNum(a) - getBimNum(b);
      if (bimDiff !== 0) return bimDiff;

      const dateA = String((a && (a.endDate || a.date || a.startDate)) || '');
      const dateB = String((b && (b.endDate || b.date || b.startDate)) || '');
      const dateCmp = dateA.localeCompare(dateB);
      if (dateCmp !== 0) return dateCmp;

      const tsA = String((a && (a.finalizedAt || a.updatedAt || a.id)) || '');
      const tsB = String((b && (b.finalizedAt || b.updatedAt || b.id)) || '');
      return tsA.localeCompare(tsB);
    }

    function deduplicateLatestObservations(observations) {
      if (!Array.isArray(observations) || observations.length <= 1) {
        return Array.isArray(observations) ? observations.slice() : [];
      }
      const latestMap = new Map();
      observations.forEach(obs => {
        if (!obs) return;
        const key = getObservationEntityKey(obs);
        const prev = latestMap.get(key);
        if (!prev || compareObservationsChronologically(prev, obs) <= 0) {
          latestMap.set(key, obs);
        }
      });
      return Array.from(latestMap.values());
    }

    /**
     * Calcula a hierarquia completa (Critério -> Subdimensão -> Dimensão -> Geral)
     * para UMA única observação mantendo precisão de ponto flutuante nos níveis intermediários.
     */
    function calculateSingleObservationStats(obs, activeSections) {
      const sections = activeSections || [];
      let totalValid = 0;
      let totalConsistent = 0;
      let totalPartial = 0;
      let totalNotDone = 0;
      let totalNA = 0;

      const dims = sections.map(sec => {
        const subStats = (sec.subSections || []).map(sub => {
          const scaleCriteria = (sub.criteria || []).filter(crit => !(typeof isSpecialMaterialCriterion === 'function' && isSpecialMaterialCriterion(crit)));
          let sConsistent = 0;
          let sPartial = 0;
          let sNotDone = 0;
          let sNA = 0;
          let sValid = 0;

          const critStats = scaleCriteria.map(crit => {
            const rawVal = obs && obs.responses ? obs.responses[crit.id] : null;
            const cat = typeof normalizeResponseToCanonicalCategory === 'function'
              ? normalizeResponseToCanonicalCategory(rawVal, crit)
              : (rawVal === 'na' || rawVal === 'nao_observado' ? 'na' : rawVal);

            let cConsistent = 0;
            let cPartial = 0;
            let cNotDone = 0;
            let cNA = 0;
            let cValid = 0;

            if (cat === 'na') {
              cNA = 1;
              sNA++;
              totalNA++;
            } else if (cat === 'consistent') {
              cConsistent = 1; cValid = 1;
              sConsistent++; sValid++;
              totalConsistent++; totalValid++;
            } else if (cat === 'partial') {
              cPartial = 1; cValid = 1;
              sPartial++; sValid++;
              totalPartial++; totalValid++;
            } else if (cat === 'not_done') {
              cNotDone = 1; cValid = 1;
              sNotDone++; sValid++;
              totalNotDone++; totalValid++;
            }

            return {
              id: crit.id,
              text: crit.text,
              rawVal: rawVal || null,
              category: cat || null,
              consistent: cConsistent,
              partial: cPartial,
              notDone: cNotDone,
              na: cNA,
              validTotal: cValid
            };
          });

          const subConsistentRate = sValid > 0 ? (sConsistent / sValid) * 100 : null;
          const subPartialRate = sValid > 0 ? (sPartial / sValid) * 100 : null;
          const subNotDoneRate = sValid > 0 ? (sNotDone / sValid) * 100 : null;

          return {
            id: sub.id,
            title: sub.title,
            consistent: sConsistent,
            partial: sPartial,
            notDone: sNotDone,
            na: sNA,
            validTotal: sValid,
            consistentRate: subConsistentRate,
            partialRate: subPartialRate,
            notDoneRate: subNotDoneRate,
            score: subConsistentRate !== null ? Math.round(subConsistentRate) : null,
            categoryPct: roundCategoryPercentages(subConsistentRate, subPartialRate, subNotDoneRate),
            criteria: critStats
          };
        });

        const validSubs = subStats.filter(s => s.consistentRate !== null);
        const dimConsistentRate = validSubs.length > 0
          ? validSubs.reduce((acc, s) => acc + s.consistentRate, 0) / validSubs.length
          : null;
        const dimPartialRate = validSubs.length > 0
          ? validSubs.reduce((acc, s) => acc + s.partialRate, 0) / validSubs.length
          : null;
        const dimNotDoneRate = validSubs.length > 0
          ? validSubs.reduce((acc, s) => acc + s.notDoneRate, 0) / validSubs.length
          : null;

        return {
          key: sec.key,
          title: sec.title,
          consistent: subStats.reduce((a, s) => a + s.consistent, 0),
          partial: subStats.reduce((a, s) => a + s.partial, 0),
          notDone: subStats.reduce((a, s) => a + s.notDone, 0),
          na: subStats.reduce((a, s) => a + s.na, 0),
          validTotal: subStats.reduce((a, s) => a + s.validTotal, 0),
          consistentRate: dimConsistentRate,
          partialRate: dimPartialRate,
          notDoneRate: dimNotDoneRate,
          score: dimConsistentRate !== null ? Math.round(dimConsistentRate) : null,
          categoryPct: roundCategoryPercentages(dimConsistentRate, dimPartialRate, dimNotDoneRate),
          subSections: subStats
        };
      });

      const validDims = dims.filter(d => d.consistentRate !== null);
      const overallConsistentRate = validDims.length > 0
        ? validDims.reduce((acc, d) => acc + d.consistentRate, 0) / validDims.length
        : null;
      const overallPartialRate = validDims.length > 0
        ? validDims.reduce((acc, d) => acc + d.partialRate, 0) / validDims.length
        : null;
      const overallNotDoneRate = validDims.length > 0
        ? validDims.reduce((acc, d) => acc + d.notDoneRate, 0) / validDims.length
        : null;

      return {
        dims,
        overall: {
          consistentRate: overallConsistentRate,
          partialRate: overallPartialRate,
          notDoneRate: overallNotDoneRate,
          score: overallConsistentRate !== null ? Math.round(overallConsistentRate) : null,
          categoryPct: roundCategoryPercentages(overallConsistentRate, overallPartialRate, overallNotDoneRate)
        },
        totalValid,
        totalConsistent,
        totalPartial,
        totalNotDone,
        totalNA
      };
    }

    function calculateObservationScore(obs, activeSections) {
      if (!obs) return null;
      const sections = activeSections || (typeof getActiveSections === 'function' ? getActiveSections(obs) : []);
      const single = calculateSingleObservationStats(obs, sections);
      return single.overall ? single.overall.score : null;
    }

    /**
     * Calcula as métricas consolidadas em 3 níveis (Dimensão, Subdimensão e Critério)
     * seguindo o Caminho B:
     * 1) Considera apenas a última observação por turma/coordenador (salvo options.latestPerEntity === false);
     * 2) Calcula subdimensões -> dimensões -> geral por observação (excluindo N/A);
     * 3) Agrega pela média entre observações em ponto flutuante, arredondando só na exibição.
     */
    function calculateHierarchyStats(observations, activeSections, options = {}) {
      const rawObs = Array.isArray(observations) ? observations : [];
      const effectiveObs = options.latestPerEntity === false ? rawObs : deduplicateLatestObservations(rawObs);
      const sections = activeSections || [];
      const perObsStats = effectiveObs.map(obs => calculateSingleObservationStats(obs, sections));

      let totalValid = 0;
      let totalConsistent = 0;
      let totalPartial = 0;
      let totalNotDone = 0;
      let totalNA = 0;

      const dims = sections.map((sec, dIdx) => {
        const subSections = (sec.subSections || []).map((sub, sIdx) => {
          const scaleCriteria = (sub.criteria || []).filter(crit => !(typeof isSpecialMaterialCriterion === 'function' && isSpecialMaterialCriterion(crit)));

          const criteria = scaleCriteria.map((crit, cIdx) => {
            let consistent = 0;
            let partial = 0;
            let notDone = 0;
            let na = 0;
            let validTotal = 0;
            let singleObsRawValue = null;
            let singleObsCategory = null;

            perObsStats.forEach(obsStat => {
              const cStat = obsStat.dims[dIdx] && obsStat.dims[dIdx].subSections[sIdx] && obsStat.dims[dIdx].subSections[sIdx].criteria[cIdx];
              if (!cStat) return;
              consistent += cStat.consistent;
              partial += cStat.partial;
              notDone += cStat.notDone;
              na += cStat.na;
              validTotal += cStat.validTotal;
              if (perObsStats.length === 1) {
                singleObsRawValue = cStat.rawVal;
                singleObsCategory = cStat.category;
              }
            });

            const cRate = validTotal > 0 ? (consistent / validTotal) * 100 : null;
            const pRate = validTotal > 0 ? (partial / validTotal) * 100 : null;
            const ndRate = validTotal > 0 ? (notDone / validTotal) * 100 : null;
            const scaleCfg = typeof getCriterionScaleConfig === 'function' ? getCriterionScaleConfig(crit) : { isBinary: false };

            return {
              id: crit.id,
              text: crit.text,
              isBinary: scaleCfg.isBinary,
              consistent,
              partial,
              notDone,
              na,
              validTotal,
              consistentRate: cRate,
              partialRate: pRate,
              notDoneRate: ndRate,
              score: cRate !== null ? Math.round(cRate) : null,
              categoryPct: roundCategoryPercentages(cRate, pRate, ndRate),
              singleObsRawValue,
              singleObsCategory
            };
          });

          const obsWithSub = perObsStats
            .map(st => st.dims[dIdx] && st.dims[dIdx].subSections[sIdx])
            .filter(subSt => subSt && subSt.consistentRate !== null);

          const subConsistentRate = obsWithSub.length > 0
            ? obsWithSub.reduce((acc, s) => acc + s.consistentRate, 0) / obsWithSub.length
            : null;
          const subPartialRate = obsWithSub.length > 0
            ? obsWithSub.reduce((acc, s) => acc + s.partialRate, 0) / obsWithSub.length
            : null;
          const subNotDoneRate = obsWithSub.length > 0
            ? obsWithSub.reduce((acc, s) => acc + s.notDoneRate, 0) / obsWithSub.length
            : null;

          const subConsistent = criteria.reduce((a, c) => a + c.consistent, 0);
          const subPartial = criteria.reduce((a, c) => a + c.partial, 0);
          const subNotDone = criteria.reduce((a, c) => a + c.notDone, 0);
          const subNA = criteria.reduce((a, c) => a + c.na, 0);
          const subValidTotal = criteria.reduce((a, c) => a + c.validTotal, 0);
          const isBinarySub = criteria.length > 0 && criteria.every(c => c.isBinary);

          return {
            id: sub.id,
            title: sub.title,
            isBinaryOnly: isBinarySub,
            consistent: subConsistent,
            partial: subPartial,
            notDone: subNotDone,
            na: subNA,
            validTotal: subValidTotal,
            consistentRate: subConsistentRate,
            partialRate: subPartialRate,
            notDoneRate: subNotDoneRate,
            score: subConsistentRate !== null ? Math.round(subConsistentRate) : null,
            categoryPct: roundCategoryPercentages(subConsistentRate, subPartialRate, subNotDoneRate),
            criteria
          };
        });

        const obsWithDim = perObsStats
          .map(st => st.dims[dIdx])
          .filter(dimSt => dimSt && dimSt.consistentRate !== null);

        const dimConsistentRate = obsWithDim.length > 0
          ? obsWithDim.reduce((acc, d) => acc + d.consistentRate, 0) / obsWithDim.length
          : null;
        const dimPartialRate = obsWithDim.length > 0
          ? obsWithDim.reduce((acc, d) => acc + d.partialRate, 0) / obsWithDim.length
          : null;
        const dimNotDoneRate = obsWithDim.length > 0
          ? obsWithDim.reduce((acc, d) => acc + d.notDoneRate, 0) / obsWithDim.length
          : null;

        const dimConsistent = subSections.reduce((a, s) => a + s.consistent, 0);
        const dimPartial = subSections.reduce((a, s) => a + s.partial, 0);
        const dimNotDone = subSections.reduce((a, s) => a + s.notDone, 0);
        const dimNA = subSections.reduce((a, s) => a + s.na, 0);
        const dimValidTotal = subSections.reduce((a, s) => a + s.validTotal, 0);

        totalConsistent += dimConsistent;
        totalPartial += dimPartial;
        totalNotDone += dimNotDone;
        totalNA += dimNA;
        totalValid += dimValidTotal;

        return {
          key: sec.key,
          title: sec.title,
          consistent: dimConsistent,
          partial: dimPartial,
          notDone: dimNotDone,
          na: dimNA,
          validTotal: dimValidTotal,
          consistentRate: dimConsistentRate,
          partialRate: dimPartialRate,
          notDoneRate: dimNotDoneRate,
          score: dimConsistentRate !== null ? Math.round(dimConsistentRate) : null,
          categoryPct: roundCategoryPercentages(dimConsistentRate, dimPartialRate, dimNotDoneRate),
          subSections
        };
      });

      const obsWithOverall = perObsStats
        .map(st => st.overall)
        .filter(ov => ov && ov.consistentRate !== null);

      const overallConsistentRate = obsWithOverall.length > 0
        ? obsWithOverall.reduce((acc, ov) => acc + ov.consistentRate, 0) / obsWithOverall.length
        : null;
      const overallPartialRate = obsWithOverall.length > 0
        ? obsWithOverall.reduce((acc, ov) => acc + ov.partialRate, 0) / obsWithOverall.length
        : null;
      const overallNotDoneRate = obsWithOverall.length > 0
        ? obsWithOverall.reduce((acc, ov) => acc + ov.notDoneRate, 0) / obsWithOverall.length
        : null;

      return {
        dims,
        totalValid,
        totalConsistent,
        totalPartial,
        totalNotDone,
        totalPts: totalConsistent,
        totalNA,
        consistentRate: overallConsistentRate,
        partialRate: overallPartialRate,
        notDoneRate: overallNotDoneRate,
        score: overallConsistentRate !== null ? Math.round(overallConsistentRate) : null,
        categoryPct: roundCategoryPercentages(overallConsistentRate, overallPartialRate, overallNotDoneRate),
        effectiveObsCount: effectiveObs.length,
        rawObsCount: rawObs.length,
        isSingleObservation: effectiveObs.length === 1
      };
    }

    /**
     * Formata visualmente o Delta percentual comparativo entre o Escopo e a Rede.
     */
    function formatBenchmarkDelta(delta, isCompact = false) {
      if (delta === null || delta === undefined) {
        return `<span class="benchmark-delta-badge benchmark-delta-tag delta-neutral">—</span>`;
      }

      if (delta <= -15) {
        const text = isCompact ? `${delta}%` : `${delta}% · Atenção Crítica`;
        return `<span class="benchmark-delta-badge benchmark-delta-tag benchmark-delta-critical delta-critical">${text}</span>`;
      } else if (delta < 0) {
        const text = isCompact ? `${delta}%` : `${delta}% · Abaixo da Média`;
        return `<span class="benchmark-delta-badge benchmark-delta-tag benchmark-delta-warning delta-warning">${text}</span>`;
      } else if (delta === 0) {
        const text = isCompact ? `0%` : `0% · Na Média`;
        return `<span class="benchmark-delta-badge benchmark-delta-tag benchmark-delta-neutral delta-neutral">${text}</span>`;
      } else if (delta < 15) {
        const text = isCompact ? `+${delta}%` : `+${delta}% · Acima da Média`;
        return `<span class="benchmark-delta-badge benchmark-delta-tag benchmark-delta-success delta-success">${text}</span>`;
      } else {
        const text = isCompact ? `+${delta}%` : `+${delta}% · Destaque Positivo`;
        return `<span class="benchmark-delta-badge benchmark-delta-tag benchmark-delta-highlight delta-positive">${text}</span>`;
      }
    }

    // =========================================================================
    // PILAR 8: DIAGNÓSTICO DE PRIORIDADES - FOCO NOS MENORES ÍNDICES (GARGALOS)
    // =========================================================================

    /**
     * Extrai, cruza e ranqueia os critérios da matriz para identificar os menores índices (gargalos).
     * @param {Object} scopeHierarchy Estatísticas hierárquicas do escopo ativo (UE/Polo/Rede)
     * @param {Object} redeHierarchy Estatísticas hierárquicas consolidadas de toda a Rede
     * @param {String} sortMode 'absolute' (menor consistência na UE) ou 'delta' (maior defasagem vs. rede)
     * @param {Number} limit Quantidade de critérios a retornar (padrão: 3)
     */
    function calculateTopBottlenecks(scopeHierarchy, redeHierarchy, sortMode = 'absolute', limit = 3) {
      if (!scopeHierarchy || !scopeHierarchy.dims) return [];

      const list = [];

      scopeHierarchy.dims.forEach((dim, sIdx) => {
        const redeDim = (redeHierarchy && redeHierarchy.dims && redeHierarchy.dims[sIdx]) ? redeHierarchy.dims[sIdx] : null;
        
        (dim.subSections || []).forEach((sub, subIdx) => {
          const redeSub = (redeDim && redeDim.subSections && redeDim.subSections[subIdx]) ? redeDim.subSections[subIdx] : null;
          const subKey = `sub_${sIdx}_${subIdx}`;

          (sub.criteria || []).forEach((crit, cIdx) => {
            const redeCrit = (redeSub && redeSub.criteria && redeSub.criteria[cIdx]) ? redeSub.criteria[cIdx] : null;

            // Critérios elegíveis: apenas aqueles com pelo menos 1 resposta válida no escopo
            if (crit.validTotal > 0) {
              const score = crit.score !== undefined && crit.score !== null
                ? crit.score
                : Math.round((crit.consistent / crit.validTotal) * 100);

              let redeScore = null;
              let delta = null;
              if (redeCrit && redeCrit.validTotal > 0) {
                redeScore = redeCrit.score !== undefined && redeCrit.score !== null
                  ? redeCrit.score
                  : Math.round((redeCrit.consistent / redeCrit.validTotal) * 100);
                delta = score - redeScore;
              }

              const dimTitle = (dim.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
              const subTitle = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
              const band = typeof getConsistencyBand === 'function'
                ? getConsistencyBand(score)
                : { severity: score < 50 ? 'critical' : (score < 75 ? 'warning' : 'stable') };

              list.push({
                critId: crit.id,
                critText: crit.text,
                dimIndex: sIdx,
                dimTitle: `${sIdx + 1}. ${dimTitle}`,
                subKey: subKey,
                subId: sub.id,
                subTitle: `${sub.id} ${subTitle}`,
                validTotal: crit.validTotal,
                consistent: crit.consistent,
                partial: crit.partial,
                notDone: crit.notDone,
                na: crit.na,
                score: score,
                redeScore: redeScore,
                delta: delta,
                severity: band.severity
              });
            }
          });
        });
      });

      if (list.length === 0) return [];

      // Ordenação conforme o modo ativo
      list.sort((a, b) => {
        if (sortMode === 'delta') {
          // Prioriza itens com desvio negativo mais acentuado (delta mais baixo: ex: -45% antes de -15%)
          if (a.delta !== null && b.delta !== null) {
            if (a.delta !== b.delta) return a.delta - b.delta;
            // Desempate 1: menor score absoluto na UE
            if (a.score !== b.score) return a.score - b.score;
            // Desempate 2: maior quantidade de fragilidades somadas
            return (b.notDone + b.partial) - (a.notDone + a.partial);
          }
          if (a.delta !== null) return -1;
          if (b.delta !== null) return 1;
          return a.score - b.score;
        } else {
          // Menor consistência absoluta (padrão): menor score primeiro
          if (a.score !== b.score) return a.score - b.score;
          // Desempate 1: menor delta em relação à rede
          if (a.delta !== null && b.delta !== null) return a.delta - b.delta;
          // Desempate 2: maior quantidade de respostas 'not_done' e 'partial'
          return (b.notDone + b.partial) - (a.notDone + a.partial);
        }
      });

      return list.slice(0, limit);
    }

    /**
     * Alterna o modo de ordenação do Bloco do Pilar 8 e re-renderiza o bloco
     */
    function toggleBottlenecksSortMode(newMode) {
      appState.bottlenecksSortMode = newMode;
      renderIndicatorsScreen();
    }

    /**
     * Rola suavemente até o Bloco de Diagnóstico de Gargalos
     */
    function scrollToBottlenecksBlock() {
      const el = document.getElementById('indicatorsSectionBottlenecks');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    /**
     * Alterna para a sub-aba de Afunilamento, expande a dimensão e subdimensão correspondentes
     * e rola até o critério destacando-o com animação de pulso visual.
     */
    function locateBottleneckCriterionInDrilldown(critId, dimIndex, subKey) {
      if (!critId) return;

      // 1. Muda para a sub-aba Afunilamento
      switchIndicatorsSubTab('drilldown');

      // 2. Garante a expansão no estado da aplicação
      appState.expandedDrilldowns[`dim_${dimIndex}`] = true;
      appState.expandedDrilldowns[subKey] = true;

      // 3. Re-renderiza a tela para garantir que o DOM reflita as seções expandidas
      renderIndicatorsScreen();
      switchIndicatorsSubTab('drilldown');

      // 4. Aguarda microtarefa de renderização para localizar e animar o elemento no DOM
      setTimeout(() => {
        const domId = `drilldownCrit_${critId.replace(/\./g, '_')}`;
        const targetEl = document.getElementById(domId);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          targetEl.classList.remove('highlight-bottleneck-pulse');
          // Força reflow
          void targetEl.offsetWidth;
          targetEl.classList.add('highlight-bottleneck-pulse');
        } else {
          if (typeof showToast === 'function') {
            showToast(`Critério [${critId}] expandido na Visualização por Dimensão.`);
          }
        }
      }, 100);
    }

    /**
     * Gera e copia para o clipboard o resumo diagnóstico dos critérios prioritários (gargalos).
     */
    function copyMeetingAgendaToClipboard(scopeLabelText, targetType, benchmarkLabel = 'Rede Patos') {
      const targetTypeName = targetType === 'coordenador' ? 'Coordenação Pedagógica' : 'Prática Docente Infantil';
      const bottlenecks = appState._lastComputedBottlenecks || [];

      if (bottlenecks.length === 0) {
        if (typeof showToast === 'function') showToast('Nenhum gargalo identificado para compor o resumo.', 'warning');
        return;
      }

      const today = new Date().toLocaleDateString('pt-BR');
      let text = `DIAGNÓSTICO DE CRITÉRIOS PRIORITÁRIOS (GARGALOS) · SERTÃO CRIANÇA\n`;
      text += `Data: ${today} | Escopo: ${scopeLabelText} | Segmento: ${targetTypeName}\n`;
      text += `Referencial Comparativo: ${benchmarkLabel}\n`;
      text += `------------------------------------------------------------\n`;
      text += `OS 3 CRITÉRIOS PRIORITÁRIOS PARA INTERVENÇÃO PEDAGÓGICA:\n\n`;

      const isCoord = targetType === 'coordenador';
      const scopeScoreLabel = isCoord ? (scopeLabelText === 'Rede Consolidada' ? 'Consistência na Rede' : `Consistência (${scopeLabelText})`) : 'Consistência na UE';

      bottlenecks.forEach((b, idx) => {
        const rank = idx + 1;
        const benchVal = b.benchScore !== undefined ? b.benchScore : b.redeScore;
        const deltaText = b.delta !== null ? `${b.delta > 0 ? '+' : ''}${b.delta}% vs. ${benchmarkLabel}` : 'Sem referencial comparativo';
        text += `${rank}. [${b.critId}] ${b.critText}\n`;
        text += `   • Localização: ${b.dimTitle} · ${b.subTitle}\n`;
        text += `   • ${scopeScoreLabel}: ${b.score}% (${benchmarkLabel}: ${benchVal !== null ? benchVal + '%' : '—'} · Δ: ${deltaText})\n`;
        text += `   • Evidências Observadas: C: ${b.consistent} | P: ${b.partial} | NR: ${b.notDone}\n\n`;
      });

      text += `QUESTÕES NORTEADORAS PARA A EQUIPE:\n`;
      if (isCoord) {
        text += `1. Quais desafios e potências as coordenadoras pedagógicas vivenciaram na rotina desses 3 critérios?\n`;
        text += `2. Que combinados e apoios formativos pactuaremos para apoiar a coordenação pedagógica neste ciclo?\n`;
      } else {
        text += `1. Quais desafios e potências as docentes vivenciaram na rotina desses 3 critérios?\n`;
        text += `2. Que combinados e apoios pedagógicos coletivos pactuaremos para apoiar as salas neste ciclo?\n`;
      }
      text += `------------------------------------------------------------\n`;
      text += `Sistema de Supervisão SerTão Criança · Patos/PB`;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          if (typeof showToast === 'function') {
            showToast('Resumo diagnóstico dos gargalos copiado para a área de transferência.');
          } else {
            alert('Diagnóstico copiado com sucesso!');
          }
        }).catch(err => {
          console.warn('Erro ao copiar clipboard:', err);
        });
      }
    }

    /**
     * Renderiza o HTML completo do Bloco do Pilar 8
     */
    function renderChevronSvg(isOpen = false) {
      return `<svg class="ind-chevron-svg ${isOpen ? 'is-open' : ''}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`;
    }

    function renderBottlenecksPrioritySection(scopeHierarchy, redeHierarchy, scopeLabelText, targetType, benchmarkLabelText = 'Rede Patos') {
      const sortMode = appState.bottlenecksSortMode || 'absolute';
      const criteriaMode = sortMode === 'highest' ? 'highest' : (sortMode === 'delta' ? 'delta' : 'lowest');
      const bottlenecks = calculateTopCriteria(scopeHierarchy, redeHierarchy, criteriaMode, 3);
      appState._lastComputedBottlenecks = bottlenecks;

      const unitEl = document.getElementById('indicatorsUnitFilter');
      const currentUnitVal = unitEl ? unitEl.value : 'ALL';
      const isConsolidatedRede = (currentUnitVal === 'ALL' || (scopeLabelText && (scopeLabelText.includes('Toda a Rede') || scopeLabelText.includes('Rede Consolidada') || scopeLabelText.includes('Visão Geral')))) || (bottlenecks.length > 0 && bottlenecks.every(b => b.delta === 0));

      let listHtml = '';
      if (bottlenecks.length === 0) {
        listHtml = `
          <div class="ind-empty-subtle">
            Finalize observações para identificar automaticamente os critérios prioritários.
          </div>
        `;
      } else {
        listHtml = bottlenecks.map((b, idx) => {
          const rank = idx + 1;
          const scoreColor = typeof getConsistencyBand === 'function' ? getConsistencyBand(b.score).color : (b.score >= 75 ? 'var(--green)' : (b.score >= 50 ? 'var(--yellow)' : 'var(--red)'));
          const safeCritId = String(b.critId || '').replace(/'/g, "\\'");
          const safeSubKey = String(b.subKey || '').replace(/'/g, "\\'");
          const scopeShort = isConsolidatedRede ? 'Rede' : 'Escola';
          const benchCompareShort = (benchmarkLabelText && benchmarkLabelText !== 'Rede Municipal')
            ? benchmarkLabelText
            : 'Média da rede';
          const showRefCompare = (sortMode === 'delta') && !isConsolidatedRede && b.redeScore !== null;

          return `
            <button type="button" class="ind-priority-row" id="cardBottleneckRank_${rank}" onclick="locateBottleneckCriterionInDrilldown('${safeCritId}', ${b.dimIndex}, '${safeSubKey}')">
              <span class="ind-priority-rank ${b.severity === 'critical' ? 'is-critical' : (b.severity === 'warning' ? 'is-warning' : 'is-stable')}">${rank}</span>
              <div class="ind-priority-body">
                <div class="ind-priority-crit"><strong>[${b.critId}]</strong> ${b.critText}</div>
                <div class="ind-priority-meta">${b.dimTitle} · ${b.subTitle}</div>
                ${showRefCompare ? `<div class="ind-priority-compare-line">${scopeShort}: <strong>${b.score}%</strong> · ${escapeCompareHtml(benchCompareShort)}: <strong>${b.redeScore}%</strong></div>` : ''}
              </div>
              <div class="ind-priority-metrics">
                <span class="ind-priority-score" style="color:${scoreColor};">${b.score}%</span>
              </div>
              ${renderChevronSvg(false)}
            </button>
          `;
        }).join('');
      }

      let consolidatedNotice = '';
      if (sortMode === 'delta' && isConsolidatedRede && bottlenecks.length > 0) {
        consolidatedNotice = `
          <div class="ind-inline-hint">
            Na média geral da rede a diferença é 0%; selecione uma escola ou polo nos filtros para comparar desvios.
          </div>
        `;
      }

      const deltaBtnTitle = benchmarkLabelText ? `Maior defasagem em relação a ${benchmarkLabelText}` : 'Maior defasagem em relação ao referencial';
      const deltaBtnLabel = (benchmarkLabelText && benchmarkLabelText.startsWith('Polo')) ? 'vs. Par' : 'vs. Rede';

      return `
        <div class="ind-surface-card bottlenecks-priority-block" id="indicatorsSectionBottlenecks">
          <div class="ind-card-head">
            <h3 class="ind-card-title">Prioridades formativas</h3>
            <div class="bottlenecks-toggle-pill ind-segmented-mini">
              <button type="button" class="bottlenecks-toggle-btn ${sortMode === 'absolute' ? 'active' : ''}" onclick="toggleBottlenecksSortMode('absolute')" title="Menores índices no escopo">Atenção</button>
              <button type="button" class="bottlenecks-toggle-btn ${sortMode === 'delta' ? 'active' : ''}" onclick="toggleBottlenecksSortMode('delta')" title="${escapeCompareHtml(deltaBtnTitle)}">${deltaBtnLabel}</button>
              <button type="button" class="bottlenecks-toggle-btn ${sortMode === 'highest' ? 'active' : ''}" onclick="toggleBottlenecksSortMode('highest')" title="Práticas com maior consistência">Destaques</button>
            </div>
          </div>
          ${consolidatedNotice}
          <div class="ind-priority-list">
            ${listHtml}
          </div>
          ${bottlenecks.length > 0 ? `
            <div class="ind-card-foot">
              <button type="button" class="btn btn-secondary ind-foot-btn" onclick="copyMeetingAgendaToClipboard('${scopeLabelText.replace(/'/g, "\\'")}', '${targetType}', '${benchmarkLabelText.replace(/'/g, "\\'")}')">
                <svg class="btn-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>
                <span>Copiar pauta</span>
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }

    // =========================================================================
    // DESTAQUES SISTÊMICOS (PROBLEMAS E VIRTUDES SISTÊMICAS) & REDE DE FORMADORAS
    // =========================================================================

    function getFormadoraForPolo(poloName) {
      if (!poloName || !Array.isArray(appState?.teamMembers)) return null;
      const pNorm = String(poloName).trim().toLowerCase();
      const poloObj = (typeof findPoloByIdOrName === 'function') ? findPoloByIdOrName(poloName) : null;
      return appState.teamMembers.find(m => {
        if (!m || m.roleKey !== 'formador') return false;
        if (poloObj && poloObj.id && m.poloId && m.poloId === poloObj.id) return true;
        const mSch = String(m.school || '').trim().toLowerCase();
        return mSch === pNorm || mSch.includes(pNorm) || pNorm.includes(mSch);
      }) || null;
    }

    function getPoloUnitsForUser(user) {
      if (!user) return [];
      const userPolo = String(user.school || '').trim().toLowerCase();
      const poloUnits = (appState.units || []).filter(u => {
        if (user.poloId && u.poloId && u.poloId === user.poloId) return true;
        if (!u.polo) return false;
        const up = String(u.polo).trim().toLowerCase();
        return up === userPolo || up.includes(userPolo) || userPolo.includes(up);
      }).map(u => u.name);
      const supervisedCoords = (appState.teamMembers || []).filter(m =>
        m && m.roleKey === 'coordenador' && (
          m.supervisor === user.name ||
          (user.id && m.supervisorId === user.id) ||
          (m.school && poloUnits.includes(m.school))
        )
      );
      return Array.from(new Set([...poloUnits, ...supervisedCoords.map(c => c.school)])).filter(Boolean);
    }

    function getFormadorasPolosDirectory(obsList = null) {
      const polos = (typeof getAllPolosList === 'function')
        ? getAllPolosList()
        : Array.from(new Set((appState.polos || []).map(p => p.name || p).filter(Boolean)));
      const sourceObs = Array.isArray(obsList) ? obsList : [];

      return polos.slice().sort().map(poloName => {
        const poloObj = (typeof findPoloByIdOrName === 'function') ? findPoloByIdOrName(poloName) : null;
        const formadora = getFormadoraForPolo(poloName);
        const units = getUnitsForPolo(poloName);
        const obs = sourceObs.filter(o =>
          (poloObj && poloObj.id && o.poloId === poloObj.id) ||
          (o.schoolName && units.includes(o.schoolName))
        );
        const formadoraName = formadora ? formadora.name : '';
        const label = formadoraName ? `${poloName} · ${formadoraName}` : poloName;
        const shortLabel = formadoraName ? `${formadoraName.split(' ')[0]} (${poloName.replace(/^Polo Regional\s*/i, 'P')})` : poloName;

        return {
          poloName,
          poloId: poloObj ? poloObj.id : null,
          formadoraName,
          formadoraId: formadora ? formadora.id : null,
          units,
          obs,
          obsCount: obs.length,
          label,
          shortLabel
        };
      });
    }

    function analyzeSystemicHighlights(scopeHierarchy, benchmarkHierarchy, effectiveScopedObs, activeSections, options = {}) {
      const result = {
        difficulties: [],
        virtues: [],
        dimStatusMap: {},
        subStatusMap: {}
      };
      if (!scopeHierarchy || !Array.isArray(scopeHierarchy.dims) || scopeHierarchy.dims.length === 0) {
        return result;
      }

      const rawObs = Array.isArray(effectiveScopedObs) ? effectiveScopedObs : [];
      const dedupObs = typeof deduplicateLatestObservations === 'function'
        ? deduplicateLatestObservations(rawObs)
        : rawObs;
      const perObs = dedupObs.map(obs => ({
        obs,
        stats: calculateSingleObservationStats(obs, activeSections || [])
      }));

      const evaluateNode = ({ level, dimIndex, subIndex, subKey, id, title, parentTitle, score, benchScore }) => {
        if (score === null || score === undefined || Number.isNaN(Number(score))) return;

        let totalObs = 0;
        let lowObsCount = 0;
        let attentionObsCount = 0;
        let highObsCount = 0;
        let veryHighObsCount = 0;
        const schoolBuckets = new Map();

        perObs.forEach(({ obs, stats }) => {
          const dSt = stats && stats.dims ? stats.dims[dimIndex] : null;
          const nodeSt = level === 'dim'
            ? dSt
            : (dSt && dSt.subSections ? dSt.subSections[subIndex] : null);
          if (!nodeSt || nodeSt.score === null || nodeSt.score === undefined) return;

          const sVal = nodeSt.score;
          totalObs++;
          if (sVal < 50) lowObsCount++;
          if (sVal < 65) attentionObsCount++;
          if (sVal >= 75) highObsCount++;
          if (sVal >= 80) veryHighObsCount++;

          const schKey = obs.schoolName || obs.escolaId || 'Unidade';
          if (!schoolBuckets.has(schKey)) schoolBuckets.set(schKey, []);
          schoolBuckets.get(schKey).push(sVal);
        });

        let totalSchools = 0;
        let lowSchoolsCount = 0;
        let attentionSchoolsCount = 0;
        let highSchoolsCount = 0;
        schoolBuckets.forEach(scoresArr => {
          if (!scoresArr.length) return;
          totalSchools++;
          const avg = scoresArr.reduce((a, b) => a + b, 0) / scoresArr.length;
          if (avg < 50) lowSchoolsCount++;
          if (avg < 65) attentionSchoolsCount++;
          if (avg >= 75) highSchoolsCount++;
        });

        const delta = (benchScore !== null && benchScore !== undefined) ? (score - benchScore) : null;
        const lowRatio = totalObs > 0 ? (lowObsCount / totalObs) : 0;
        const attRatio = totalObs > 0 ? (attentionObsCount / totalObs) : 0;
        const highRatio = totalObs > 0 ? (highObsCount / totalObs) : 0;

        let status = null;
        let tier = null;
        let badgeLabel = '';

        if (score < 50) {
          status = 'systemic_difficulty';
          tier = 'critical';
          badgeLabel = (totalObs >= 2 && lowRatio >= 0.5) ? 'Dificuldade comum' : 'Dificuldade crítica';
        } else if (score < 65 && ((totalObs >= 2 && attRatio >= 0.5) || (delta !== null && delta <= -10))) {
          status = 'systemic_difficulty';
          tier = 'warning';
          badgeLabel = 'Atenção comum';
        } else if (score >= 80) {
          status = 'systemic_virtue';
          tier = 'strong';
          badgeLabel = (totalObs >= 2 && highRatio >= 0.6) ? 'Virtude comum' : 'Prática muito boa';
        } else if (score >= 75 && ((totalObs >= 2 && highRatio >= 0.6) || (delta !== null && delta >= 10))) {
          status = 'systemic_virtue';
          tier = 'strong';
          badgeLabel = 'Virtude consolidada';
        }

        if (!status) return;

        const obsWord = totalObs === 1 ? 'turma' : 'turmas';
        const schWord = totalSchools === 1 ? 'escola' : 'escolas';
        let spreadText = '';
        if (totalObs > 0) {
          if (status === 'systemic_difficulty') {
            spreadText = `${attentionObsCount} de ${totalObs} ${obsWord} em alerta`;
          } else {
            spreadText = `${highObsCount} de ${totalObs} ${obsWord} consolidadas`;
          }
          if (totalSchools > 1) {
            spreadText += ` · ${totalSchools} ${schWord}`;
          }
        }

        const item = {
          level,
          dimIndex,
          subIndex: subIndex !== undefined ? subIndex : null,
          subKey: subKey || null,
          id,
          title,
          parentTitle: parentTitle || '',
          score,
          benchScore: (benchScore !== null && benchScore !== undefined) ? benchScore : null,
          delta,
          totalObs,
          lowObsCount,
          attentionObsCount,
          highObsCount,
          veryHighObsCount,
          totalSchools,
          lowSchoolsCount,
          attentionSchoolsCount,
          highSchoolsCount,
          status,
          tier,
          badgeLabel,
          spreadText
        };

        if (level === 'dim') {
          result.dimStatusMap[dimIndex] = item;
        } else if (subKey) {
          result.subStatusMap[subKey] = item;
        }

        if (status === 'systemic_difficulty') {
          result.difficulties.push(item);
        } else {
          result.virtues.push(item);
        }
      };

      scopeHierarchy.dims.forEach((dim, dIdx) => {
        const cleanDimTitle = (dim.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        const dimDisplay = `${dIdx + 1}. ${cleanDimTitle}`;
        const benchDim = (benchmarkHierarchy && benchmarkHierarchy.dims && benchmarkHierarchy.dims[dIdx])
          ? benchmarkHierarchy.dims[dIdx]
          : null;

        evaluateNode({
          level: 'dim',
          dimIndex: dIdx,
          subIndex: null,
          subKey: null,
          id: dim.key || `dim_${dIdx}`,
          title: dimDisplay,
          parentTitle: '',
          score: dim.score,
          benchScore: benchDim ? benchDim.score : null
        });

        (dim.subSections || []).forEach((sub, sIdx) => {
          const cleanSubTitle = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
          const subDisplay = `${sub.id} ${cleanSubTitle}`;
          const benchSub = (benchDim && benchDim.subSections && benchDim.subSections[sIdx])
            ? benchDim.subSections[sIdx]
            : null;

          evaluateNode({
            level: 'subdim',
            dimIndex: dIdx,
            subIndex: sIdx,
            subKey: `sub_${dIdx}_${sIdx}`,
            id: sub.id,
            title: subDisplay,
            parentTitle: dimDisplay,
            score: sub.score,
            benchScore: benchSub ? benchSub.score : null
          });
        });
      });

      result.difficulties.sort((a, b) => {
        if (a.score !== b.score) return a.score - b.score;
        const ratioA = a.totalObs > 0 ? (a.attentionObsCount / a.totalObs) : 0;
        const ratioB = b.totalObs > 0 ? (b.attentionObsCount / b.totalObs) : 0;
        if (ratioB !== ratioA) return ratioB - ratioA;
        if (a.delta !== null && b.delta !== null && a.delta !== b.delta) return a.delta - b.delta;
        return a.level === 'dim' ? -1 : 1;
      });

      result.virtues.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const ratioA = a.totalObs > 0 ? (a.highObsCount / a.totalObs) : 0;
        const ratioB = b.totalObs > 0 ? (b.highObsCount / b.totalObs) : 0;
        if (ratioB !== ratioA) return ratioB - ratioA;
        if (a.delta !== null && b.delta !== null && a.delta !== b.delta) return b.delta - a.delta;
        return a.level === 'dim' ? -1 : 1;
      });

      return result;
    }

    function setSystemicHighlightsLevelFilter(level) {
      appState.indicatorsSystemicLevelFilter = ['all', 'dims', 'subdims'].includes(level) ? level : 'all';
      saveState();
      renderIndicatorsScreen();
    }

    function toggleSystemicHighlightsShowAll() {
      appState.indicatorsSystemicShowAll = !Boolean(appState.indicatorsSystemicShowAll);
      saveState();
      renderIndicatorsScreen();
    }

    function locateDimensionOrSubdimensionInDrilldown(dimIndex, subKey = null) {
      if (!appState.expandedDrilldowns) appState.expandedDrilldowns = {};
      appState.expandedDrilldowns[`dim_${dimIndex}`] = true;
      if (subKey) {
        appState.expandedDrilldowns[subKey] = true;
      }
      setIndicatorsLens('evolution');

      setTimeout(() => {
        let domId = `drilldownDimGroup_${dimIndex}`;
        if (subKey && String(subKey).startsWith('sub_')) {
          const parts = String(subKey).split('_');
          if (parts.length === 3) {
            domId = `drilldownSub_${parts[1]}_${parts[2]}`;
          }
        }
        const targetEl = document.getElementById(domId) || document.getElementById(`drilldownDimGroup_${dimIndex}`);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          targetEl.classList.remove('highlight-bottleneck-pulse');
          void targetEl.offsetWidth;
          targetEl.classList.add('highlight-bottleneck-pulse');
        }
      }, 100);
    }

    function renderSystemicHighlightsSection(systemicData, options = {}) {
      if (!systemicData) return '';
      const levelFilter = appState.indicatorsSystemicLevelFilter || 'all';
      const showAll = Boolean(appState.indicatorsSystemicShowAll);
      const showRef = Boolean(options.showNetworkRef);
      const benchShort = options.benchRefShortName || 'rede';

      const matchesLevel = (item) => {
        if (levelFilter === 'dims') return item.level === 'dim';
        if (levelFilter === 'subdims') return item.level === 'subdim';
        return true;
      };

      const filteredDiffs = (systemicData.difficulties || []).filter(matchesLevel);
      const filteredVirtues = (systemicData.virtues || []).filter(matchesLevel);
      const visibleDiffs = showAll ? filteredDiffs : filteredDiffs.slice(0, 3);
      const visibleVirtues = showAll ? filteredVirtues : filteredVirtues.slice(0, 3);
      const hasOverflow = filteredDiffs.length > 3 || filteredVirtues.length > 3;

      const buildItemHtml = (item, isDifficulty) => {
        const levelTag = item.level === 'dim' ? 'Dimensão' : 'Subdimensão';
        const subArg = item.subKey ? `'${item.subKey}'` : 'null';
        const deltaText = (showRef && item.delta !== null)
          ? `${item.delta > 0 ? '+' : ''}${item.delta}% vs. ${benchShort}`
          : '';
        const metaParts = [item.spreadText, deltaText].filter(Boolean).join(' · ');

        return `
          <button type="button" class="ind-systemic-item ${isDifficulty ? 'is-difficulty' : 'is-virtue'}" onclick="locateDimensionOrSubdimensionInDrilldown(${item.dimIndex}, ${subArg})">
            <div class="ind-systemic-item-body">
              <div class="ind-systemic-item-top">
                <span class="ind-systemic-level-tag">${levelTag}</span>
                <span class="ind-systemic-tier-tag ${item.tier === 'critical' ? 'is-critical' : (isDifficulty ? 'is-warning' : 'is-strong')}">${escapeCompareHtml(item.badgeLabel)}</span>
              </div>
              <div class="ind-systemic-title">${escapeCompareHtml(item.title)}</div>
              ${item.parentTitle ? `<div class="ind-systemic-parent">${escapeCompareHtml(item.parentTitle)}</div>` : ''}
              ${metaParts ? `<div class="ind-systemic-meta">${escapeCompareHtml(metaParts)}</div>` : ''}
            </div>
            <div class="ind-systemic-score-col">
              <strong class="ind-systemic-score ${isDifficulty ? 'is-difficulty' : 'is-virtue'}">${item.score}%</strong>
              ${renderChevronSvg(false)}
            </div>
          </button>
        `;
      };

      return `
        <div class="ind-surface-card" id="indicatorsSystemicHighlightsCard">
          <div class="ind-card-head">
            <div>
              <h3 class="ind-card-title">Problemas e virtudes sistêmicas</h3>
              <div class="ind-muted-count">Dimensões e subdimensões com maior fragilidade ou solidez neste recorte</div>
            </div>
            <div class="ind-segmented-mini" role="group" aria-label="Filtrar nível sistêmico">
              <button type="button" class="bottlenecks-toggle-btn ${levelFilter === 'all' ? 'active' : ''}" onclick="setSystemicHighlightsLevelFilter('all')">Todos</button>
              <button type="button" class="bottlenecks-toggle-btn ${levelFilter === 'dims' ? 'active' : ''}" onclick="setSystemicHighlightsLevelFilter('dims')">Dimensões</button>
              <button type="button" class="bottlenecks-toggle-btn ${levelFilter === 'subdims' ? 'active' : ''}" onclick="setSystemicHighlightsLevelFilter('subdims')">Subdimensões</button>
            </div>
          </div>

          <div class="ind-systemic-grid">
            <div class="ind-systemic-col is-difficulty">
              <div class="ind-systemic-col-head">
                <span class="ind-systemic-col-title">Dificuldades sistêmicas</span>
                <span class="ind-systemic-col-count">${filteredDiffs.length}</span>
              </div>
              <div class="ind-systemic-list">
                ${visibleDiffs.length > 0
                  ? visibleDiffs.map(item => buildItemHtml(item, true)).join('')
                  : `<div class="ind-empty-subtle">Nenhuma dimensão ou subdimensão em alerta sistêmico neste recorte.</div>`}
              </div>
            </div>

            <div class="ind-systemic-col is-virtue">
              <div class="ind-systemic-col-head">
                <span class="ind-systemic-col-title">Virtudes sistêmicas</span>
                <span class="ind-systemic-col-count">${filteredVirtues.length}</span>
              </div>
              <div class="ind-systemic-list">
                ${visibleVirtues.length > 0
                  ? visibleVirtues.map(item => buildItemHtml(item, false)).join('')
                  : `<div class="ind-empty-subtle">Nenhuma dimensão ou subdimensão acima do limiar de virtude neste recorte.</div>`}
              </div>
            </div>
          </div>

          ${hasOverflow ? `
            <div class="ind-card-foot" style="justify-content:flex-end;">
              <button type="button" class="ind-inline-link" onclick="toggleSystemicHighlightsShowAll()">
                ${showAll ? 'Mostrar principais' : 'Ver todos os destaques'}
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }

    function collectFlatCriteriaFromHierarchy(scopeHierarchy, benchmarkHierarchy = null) {
      const items = [];
      if (!scopeHierarchy || !Array.isArray(scopeHierarchy.dims)) return items;
      scopeHierarchy.dims.forEach((dim, dIdx) => {
        (dim.subSections || []).forEach((sub, sIdx) => {
          const subKey = `sub_${dIdx}_${sIdx}`;
          (sub.criteria || []).forEach((crit, cIdx) => {
            if (!crit || crit.validTotal <= 0) return;
            const score = (crit.score !== undefined && crit.score !== null)
              ? crit.score
              : Math.round((crit.consistent / crit.validTotal) * 100);
            let benchScore = null;
            if (benchmarkHierarchy && benchmarkHierarchy.dims && benchmarkHierarchy.dims[dIdx]) {
              const rDim = benchmarkHierarchy.dims[dIdx];
              const rCrit = rDim.subSections && rDim.subSections[sIdx] && rDim.subSections[sIdx].criteria && rDim.subSections[sIdx].criteria[cIdx];
              if (rCrit && rCrit.validTotal > 0) {
                benchScore = (rCrit.score !== undefined && rCrit.score !== null)
                  ? rCrit.score
                  : Math.round((rCrit.consistent / rCrit.validTotal) * 100);
              }
            }
            items.push({
              critId: crit.id,
              critText: crit.text,
              dimIndex: dIdx,
              subKey,
              score,
              delta: benchScore !== null ? (score - benchScore) : null,
              consistent: crit.consistent || 0,
              partial: crit.partial || 0,
              notDone: crit.notDone || 0,
              validTotal: crit.validTotal || 0
            });
          });
        });
      });
      return items;
    }

    function renderItemsHighlightsSection(options = {}) {
      const isIndividualScope = Boolean(options.isIndividualScope);
      const scopeHierarchy = options.scopeHierarchy;
      const benchmarkHierarchy = options.benchmarkHierarchy || null;
      const scopedObsAllYear = Array.isArray(options.scopedObsAllYear) ? options.scopedObsAllYear : [];
      const activeSections = options.activeSections || [];
      const showRef = Boolean(options.showNetworkRef);
      const benchShort = options.benchRefShortName || 'rede';
      const showAll = Boolean(appState.indicatorsSystemicShowAll);

      let cardTitle = 'Dificuldades e virtudes comuns';
      let cardSubtitle = '5 itens menos e mais reportados como consistentes neste recorte';
      let leftTitle = 'Dificuldades comuns';
      let rightTitle = 'Virtudes comuns';
      let leftEmpty = 'Nenhum item com defasagem identificado neste recorte.';
      let rightEmpty = 'Nenhum item reportado como consistente neste recorte.';
      let difficulties = [];
      let virtues = [];
      let totalDiffsCount = 0;
      let totalVirtuesCount = 0;

      if (isIndividualScope) {
        cardTitle = 'Dificuldades e virtudes persistentes';
        cardSubtitle = 'Itens que permaneceram não consistentes ou consistentes ao longo das observações do ano';
        leftTitle = 'Dificuldades persistentes';
        rightTitle = 'Virtudes persistentes';
        leftEmpty = 'Nenhum item permaneceu não consistente nas observações analisadas.';
        rightEmpty = 'Nenhum item permaneceu consistente nas observações analisadas.';

        const yearStats = calculateHierarchyStats(scopedObsAllYear, activeSections, { latestPerEntity: false });
        const yearCriteria = collectFlatCriteriaFromHierarchy(yearStats, null);
        const totalYearObs = scopedObsAllYear.length;

        const rawDiffs = yearCriteria.filter(it => it.consistent === 0 && (it.partial + it.notDone) > 0);
        const rawVirtues = yearCriteria.filter(it => it.consistent === it.validTotal && it.validTotal > 0);

        const multiDiffs = totalYearObs >= 2 ? rawDiffs.filter(it => it.validTotal >= 2) : rawDiffs;
        const multiVirtues = totalYearObs >= 2 ? rawVirtues.filter(it => it.validTotal >= 2) : rawVirtues;

        const orderedDiffs = (multiDiffs.length > 0 ? multiDiffs : rawDiffs).slice().sort((a, b) =>
          (b.validTotal - a.validTotal) || (b.notDone - a.notDone) || String(a.critId).localeCompare(String(b.critId))
        );
        const orderedVirtues = (multiVirtues.length > 0 ? multiVirtues : rawVirtues).slice().sort((a, b) =>
          (b.validTotal - a.validTotal) || String(a.critId).localeCompare(String(b.critId))
        );

        totalDiffsCount = orderedDiffs.length;
        totalVirtuesCount = orderedVirtues.length;
        difficulties = showAll ? orderedDiffs : orderedDiffs.slice(0, 5);
        virtues = showAll ? orderedVirtues : orderedVirtues.slice(0, 5);
      } else {
        const flatCriteria = collectFlatCriteriaFromHierarchy(scopeHierarchy, benchmarkHierarchy);
        if (flatCriteria.length === 0) return '';

        const orderedDiffs = flatCriteria
          .filter(it => it.score < 100)
          .slice()
          .sort((a, b) => (a.score - b.score) || (b.notDone - a.notDone) || (b.validTotal - a.validTotal));
        difficulties = orderedDiffs.slice(0, 5);
        totalDiffsCount = difficulties.length;

        const diffIds = new Set(difficulties.map(d => d.critId));
        const orderedVirtues = flatCriteria
          .filter(it => it.score > 0 && !diffIds.has(it.critId))
          .slice()
          .sort((a, b) => (b.score - a.score) || (b.consistent - a.consistent) || (a.notDone - b.notDone));
        virtues = orderedVirtues.slice(0, 5);
        totalVirtuesCount = virtues.length;
      }

      const hasOverflow = isIndividualScope && (totalDiffsCount > 5 || totalVirtuesCount > 5);

      const buildItemHtml = (item, isDifficulty) => {
        let metaText = '';
        let scoreDisplay = `${item.score}%`;
        if (isIndividualScope) {
          if (isDifficulty) {
            metaText = item.validTotal >= 2
              ? `Não consistente em ${item.validTotal}/${item.validTotal} observações no ano`
              : 'Não consistente na observação registrada';
            scoreDisplay = '0%';
          } else {
            metaText = item.validTotal >= 2
              ? `Consistente em ${item.validTotal}/${item.validTotal} observações no ano`
              : 'Consistente na observação registrada';
            scoreDisplay = '100%';
          }
        } else {
          const deltaText = (showRef && item.delta !== null)
            ? `${item.delta > 0 ? '+' : ''}${item.delta}% vs. ${benchShort}`
            : '';
          metaText = [`${item.consistent}/${item.validTotal} consistentes`, deltaText].filter(Boolean).join(' · ');
        }

        return `
          <button type="button" class="ind-systemic-item ${isDifficulty ? 'is-difficulty' : 'is-virtue'}" onclick="locateBottleneckCriterionInDrilldown('${escapeCompareHtml(item.critId)}', ${item.dimIndex}, '${escapeCompareHtml(item.subKey)}')">
            <div class="ind-systemic-item-body">
              <div class="ind-systemic-title"><span class="ind-item-code-tag">${escapeCompareHtml(item.critId)}</span>${escapeCompareHtml(item.critText)}</div>
              ${metaText ? `<div class="ind-systemic-meta">${escapeCompareHtml(metaText)}</div>` : ''}
            </div>
            <div class="ind-systemic-score-col">
              <strong class="ind-systemic-score ${isDifficulty ? 'is-difficulty' : 'is-virtue'}">${scoreDisplay}</strong>
              ${renderChevronSvg(false)}
            </div>
          </button>
        `;
      };

      return `
        <div class="ind-surface-card" id="indicatorsSystemicHighlightsCard">
          <div class="ind-card-head">
            <div>
              <h3 class="ind-card-title">${cardTitle}</h3>
              <div class="ind-muted-count">${cardSubtitle}</div>
            </div>
          </div>

          <div class="ind-systemic-grid">
            <div class="ind-systemic-col is-difficulty">
              <div class="ind-systemic-col-head">
                <span class="ind-systemic-col-title">${leftTitle}</span>
                <span class="ind-systemic-col-count">${totalDiffsCount}</span>
              </div>
              <div class="ind-systemic-list">
                ${difficulties.length > 0
                  ? difficulties.map(item => buildItemHtml(item, true)).join('')
                  : `<div class="ind-empty-subtle">${leftEmpty}</div>`}
              </div>
            </div>

            <div class="ind-systemic-col is-virtue">
              <div class="ind-systemic-col-head">
                <span class="ind-systemic-col-title">${rightTitle}</span>
                <span class="ind-systemic-col-count">${totalVirtuesCount}</span>
              </div>
              <div class="ind-systemic-list">
                ${virtues.length > 0
                  ? virtues.map(item => buildItemHtml(item, false)).join('')
                  : `<div class="ind-empty-subtle">${rightEmpty}</div>`}
              </div>
            </div>
          </div>

          ${hasOverflow ? `
            <div class="ind-card-foot" style="justify-content:flex-end;">
              <button type="button" class="ind-inline-link" onclick="toggleSystemicHighlightsShowAll()">
                ${showAll ? 'Mostrar principais' : 'Ver todos'}
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }

    // =========================================================================
    // PILAR 9: CONTROLADORES DA GAVETA DESLIZANTE E GATILHO FLUTUANTE MOBILE
    // =========================================================================

    function syncMobileIndicatorsNetworkRefUI() {
      const deskWrap = document.getElementById('indicatorsNetworkRefWrap');
      const deskLabel = document.getElementById('indicatorsNetworkRefLabel');
      const mobGroup = document.getElementById('mobileIndNetworkRefGroup');
      const mobBtn = document.getElementById('btnMobileIndNetworkRefToggle');
      const mobLabel = document.getElementById('mobileIndNetworkRefLabel');
      const isVisible = deskWrap ? (deskWrap.style.display !== 'none') : true;
      if (mobGroup) {
        mobGroup.style.display = isVisible ? 'block' : 'none';
      }
      const isOn = (appState.indicatorsShowNetworkRef !== false);
      if (mobBtn) {
        mobBtn.classList.toggle('is-on', isOn);
        mobBtn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      }
      if (mobLabel && deskLabel && deskLabel.innerText) {
        mobLabel.innerText = deskLabel.innerText;
      }
    }

    function toggleMobileIndicatorsNetworkRef() {
      if (typeof toggleIndicatorsNetworkRef === 'function') {
        toggleIndicatorsNetworkRef();
      }
      syncMobileIndicatorsNetworkRefUI();
    }

    function openMobileIndicatorsFiltersModal() {
      const modal = document.getElementById('modalIndicatorsFiltersMobile');
      if (!modal) return;

      const user = getCurrentUser();
      const deskTarget = document.getElementById('indicatorsTargetTypeFilter');
      const deskUnit = document.getElementById('indicatorsUnitFilter');
      const deskMember = document.getElementById('indicatorsMemberFilter');
      const deskTeacher = document.getElementById('indicatorsTeacherFilter');
      const deskBim = document.getElementById('indicatorsBimesterFilter');

      const mobTargetGroup = document.getElementById('mobileIndTargetTypeGroup');
      const mobTarget = document.getElementById('mobileIndTargetTypeFilter');
      const mobUnit = document.getElementById('mobileIndUnitFilter');
      const mobMember = document.getElementById('mobileIndMemberFilter');
      const mobMemberLabel = document.getElementById('mobileIndMemberLabel');
      const mobTeacherGroup = document.getElementById('mobileIndTeacherGroup');
      const mobTeacher = document.getElementById('mobileIndTeacherFilter');
      const mobClearTeacherBtn = document.getElementById('btnMobileIndClearTeacher');
      const mobBim = document.getElementById('mobileIndBimesterFilter');
      const mobClearBtn = document.getElementById('btnMobileIndClearMember');

      // 1. Sincroniza visibilidade do seletor de Público-Alvo
      const secondaryOn = (typeof areSecondaryModulesActive === 'function') ? areSecondaryModulesActive() : false;
      if (!secondaryOn || user.roleKey === 'coordenador' || user.roleKey === 'professora') {
        if (mobTargetGroup) mobTargetGroup.style.display = 'none';
      } else {
        if (mobTargetGroup) mobTargetGroup.style.display = 'block';
        if (mobTarget && deskTarget) mobTarget.value = deskTarget.value || 'professora';
      }

      // 2. Clona opções e sincroniza valor de Unidade Escolar / Polo Regional (oculta visualmente se travado)
      const mobUnitGroup = document.getElementById('mobileIndUnitGroup');
      if (mobUnit && deskUnit) {
        mobUnit.innerHTML = deskUnit.innerHTML;
        mobUnit.value = deskUnit.value;
        mobUnit.disabled = deskUnit.disabled;
      }
      if (mobUnitGroup && deskUnit) {
        mobUnitGroup.classList.toggle('ind-sr-hidden-group', Boolean(deskUnit.disabled));
      }
      const mobUnitLabel = document.getElementById('mobileIndUnitLabel');
      const deskUnitLabel = document.getElementById('indicatorsUnitLabel');
      if (mobUnitLabel && deskUnitLabel) {
        mobUnitLabel.innerText = deskUnitLabel.innerText;
      }

      // 3. Clona opções e sincroniza valor de Docente/Turma e Professor(a)
      const targetType = (deskTarget && deskTarget.value) || 'professora';
      if (mobMember && deskMember) {
        mobMember.innerHTML = deskMember.innerHTML;
        mobMember.value = deskMember.value;
        const currentMember = mobMember.value;
        if (mobClearBtn) {
          mobClearBtn.style.display = (currentMember && currentMember !== 'ALL') ? 'inline' : 'none';
        }
      }
      if (mobMemberLabel && deskMember) {
        mobMemberLabel.innerText = targetType === 'coordenador' ? 'Coordenador(a)' : 'Turma';
      }
      if (mobTeacherGroup) {
        mobTeacherGroup.style.display = targetType === 'coordenador' ? 'none' : 'block';
      }
      const mobTeacherLabel = document.getElementById('mobileIndTeacherLabel');
      if (mobTeacherLabel) {
        mobTeacherLabel.innerText = (user && user.roleKey === 'formador' && targetType !== 'coordenador')
          ? 'Coordenador(a)'
          : 'Professor(a)';
      }
      if (mobTeacher && deskTeacher) {
        mobTeacher.innerHTML = deskTeacher.innerHTML;
        mobTeacher.value = deskTeacher.value;
        if (mobClearTeacherBtn) {
          mobClearTeacherBtn.style.display = (mobTeacher.value && mobTeacher.value !== 'ALL') ? 'inline' : 'none';
        }
      }

      // 4. Sincroniza valor de Bimestre
      if (mobBim && deskBim) {
        mobBim.value = deskBim.value || 'ALL';
      }

      // 5. Sincroniza Referencial Comparativo no Mobile (oculta se travado no perfil)
      const deskBench = document.getElementById('indicatorsBenchmarkFilter');
      const mobBench = document.getElementById('mobileIndBenchmarkFilter');
      const mobBenchGroup = document.getElementById('mobileIndBenchmarkGroup');
      if (mobBench && deskBench) {
        mobBench.innerHTML = deskBench.innerHTML;
        mobBench.value = deskBench.value;
        mobBench.disabled = deskBench.disabled;
      }
      if (mobBenchGroup && deskBench) {
        mobBenchGroup.style.display = deskBench.disabled ? 'none' : 'block';
      }

      syncMobileIndicatorsNetworkRefUI();
      syncIndicatorsMutualFilterState();

      modal.classList.add('active');
    }

    function closeMobileIndicatorsFiltersModal(e) {
      if (e && e.target && e.target.id !== 'modalIndicatorsFiltersMobile') return;
      const modal = document.getElementById('modalIndicatorsFiltersMobile');
      if (modal) modal.classList.remove('active');
    }

    function syncMobileToDesktopFilters(field) {
      const deskTarget = document.getElementById('indicatorsTargetTypeFilter');
      const deskUnit = document.getElementById('indicatorsUnitFilter');
      const deskMember = document.getElementById('indicatorsMemberFilter');
      const deskTeacher = document.getElementById('indicatorsTeacherFilter');
      const deskBim = document.getElementById('indicatorsBimesterFilter');

      const mobTarget = document.getElementById('mobileIndTargetTypeFilter');
      const mobUnit = document.getElementById('mobileIndUnitFilter');
      const mobMember = document.getElementById('mobileIndMemberFilter');
      const mobMemberLabel = document.getElementById('mobileIndMemberLabel');
      const mobTeacherGroup = document.getElementById('mobileIndTeacherGroup');
      const mobTeacher = document.getElementById('mobileIndTeacherFilter');
      const mobClearTeacherBtn = document.getElementById('btnMobileIndClearTeacher');
      const mobBim = document.getElementById('mobileIndBimesterFilter');
      const mobClearBtn = document.getElementById('btnMobileIndClearMember');

      if (field === 'targetType' && deskTarget && mobTarget) {
        deskTarget.value = mobTarget.value;
        onIndicatorsTargetTypeChange();
        // Repopula os seletores móveis espelhados após mudança de público-alvo
        if (deskUnit && mobUnit) {
          mobUnit.innerHTML = deskUnit.innerHTML;
          mobUnit.value = deskUnit.value;
          mobUnit.disabled = deskUnit.disabled;
        }
        const mobUnitLabel = document.getElementById('mobileIndUnitLabel');
        const deskUnitLabel = document.getElementById('indicatorsUnitLabel');
        if (mobUnitLabel && deskUnitLabel) {
          mobUnitLabel.innerText = deskUnitLabel.innerText;
        }
        if (deskMember && mobMember) {
          mobMember.innerHTML = deskMember.innerHTML;
          mobMember.value = deskMember.value;
        }
        if (mobMemberLabel && deskMember) {
          mobMemberLabel.innerText = mobTarget.value === 'coordenador' ? 'Coordenador(a)' : 'Turma';
        }
        if (mobTeacherGroup) {
          mobTeacherGroup.style.display = mobTarget.value === 'coordenador' ? 'none' : 'block';
        }
        const mobTeacherLabel = document.getElementById('mobileIndTeacherLabel');
        if (mobTeacherLabel) {
          mobTeacherLabel.innerText = (user && user.roleKey === 'formador' && mobTarget.value !== 'coordenador')
            ? 'Coordenador(a)'
            : 'Professor(a)';
        }
        if (deskTeacher && mobTeacher) {
          mobTeacher.innerHTML = deskTeacher.innerHTML;
          mobTeacher.value = deskTeacher.value;
        }
      } else if (field === 'unit' && deskUnit && mobUnit) {
        deskUnit.value = mobUnit.value;
        onIndicatorsUnitChange();
        // Repopula o seletor móvel de membros, professores e referencial após mudança de unidade
        if (deskMember && mobMember) {
          mobMember.innerHTML = deskMember.innerHTML;
          mobMember.value = deskMember.value;
        }
        if (deskTeacher && mobTeacher) {
          mobTeacher.innerHTML = deskTeacher.innerHTML;
          mobTeacher.value = deskTeacher.value;
        }
        const deskBench = document.getElementById('indicatorsBenchmarkFilter');
        const mobBench = document.getElementById('mobileIndBenchmarkFilter');
        const mobBenchGroup = document.getElementById('mobileIndBenchmarkGroup');
        if (deskBench && mobBench) {
          mobBench.innerHTML = deskBench.innerHTML;
          mobBench.value = deskBench.value;
          mobBench.disabled = deskBench.disabled;
        }
        if (mobBenchGroup && deskBench) {
          mobBenchGroup.style.display = deskBench.disabled ? 'none' : 'block';
        }
        syncMobileIndicatorsNetworkRefUI();
      } else if (field === 'member' && deskMember && mobMember) {
        deskMember.value = mobMember.value;
        if (mobMember.value !== 'ALL') {
          if (mobTeacher) mobTeacher.value = 'ALL';
          if (deskTeacher) deskTeacher.value = 'ALL';
          if (mobClearTeacherBtn) mobClearTeacherBtn.style.display = 'none';
        }
        if (mobClearBtn) {
          mobClearBtn.style.display = (mobMember.value !== 'ALL') ? 'inline' : 'none';
        }
      } else if (field === 'teacher' && deskTeacher && mobTeacher) {
        deskTeacher.value = mobTeacher.value;
        if (mobTeacher.value !== 'ALL') {
          if (mobMember) mobMember.value = 'ALL';
          if (deskMember) deskMember.value = 'ALL';
          if (mobClearBtn) mobClearBtn.style.display = 'none';
        }
        if (mobClearTeacherBtn) {
          mobClearTeacherBtn.style.display = (mobTeacher.value !== 'ALL') ? 'inline' : 'none';
        }
      } else if (field === 'bimester' && deskBim && mobBim) {
        deskBim.value = mobBim.value;
      } else if (field === 'benchmark') {
        const deskBench = document.getElementById('indicatorsBenchmarkFilter');
        const mobBench = document.getElementById('mobileIndBenchmarkFilter');
        if (deskBench && mobBench) {
          deskBench.value = mobBench.value;
          appState.indicatorsBenchmark = mobBench.value;
          onIndicatorsBenchmarkChange();
        }
        syncMobileIndicatorsNetworkRefUI();
      }
      syncIndicatorsMutualFilterState();
    }

    function clearMobileIndicatorsMemberFilter() {
      const mobMember = document.getElementById('mobileIndMemberFilter');
      const deskMember = document.getElementById('indicatorsMemberFilter');
      if (mobMember) mobMember.value = 'ALL';
      if (deskMember) deskMember.value = 'ALL';
      const mobClearBtn = document.getElementById('btnMobileIndClearMember');
      if (mobClearBtn) mobClearBtn.style.display = 'none';
      syncIndicatorsMutualFilterState();
    }

    function clearMobileIndicatorsTeacherFilter() {
      const mobTeacher = document.getElementById('mobileIndTeacherFilter');
      const deskTeacher = document.getElementById('indicatorsTeacherFilter');
      if (mobTeacher) mobTeacher.value = 'ALL';
      if (deskTeacher) deskTeacher.value = 'ALL';
      const mobClearTeacherBtn = document.getElementById('btnMobileIndClearTeacher');
      if (mobClearTeacherBtn) mobClearTeacherBtn.style.display = 'none';
      syncIndicatorsMutualFilterState();
    }

    function resetMobileIndicatorsFilters() {
      const user = getCurrentUser();
      const deskTarget = document.getElementById('indicatorsTargetTypeFilter');
      const deskUnit = document.getElementById('indicatorsUnitFilter');
      const deskMember = document.getElementById('indicatorsMemberFilter');
      const deskTeacher = document.getElementById('indicatorsTeacherFilter');
      const deskBim = document.getElementById('indicatorsBimesterFilter');

      if (deskTarget) deskTarget.value = 'professora';
      if (deskUnit) deskUnit.value = (user.roleKey === 'coordenador' && user.school) ? user.school : 'ALL';
      if (deskMember) deskMember.value = 'ALL';
      if (deskTeacher) deskTeacher.value = 'ALL';
      if (deskBim) deskBim.value = 'ALL';

      // Re-executa os handlers para repopular dependências
      if (typeof onIndicatorsUnitChange === 'function') onIndicatorsUnitChange();
      else renderIndicatorsScreen();

      // Atualiza os seletores móveis espelhados
      openMobileIndicatorsFiltersModal();
      syncMobileIndicatorsNetworkRefUI();
      showToast('Filtros restaurados para o padrão.');
    }

    function applyAndCloseMobileIndicatorsFilters() {
      const mobTarget = document.getElementById('mobileIndTargetTypeFilter');
      const mobUnit = document.getElementById('mobileIndUnitFilter');
      const mobMember = document.getElementById('mobileIndMemberFilter');
      const mobTeacher = document.getElementById('mobileIndTeacherFilter');
      const mobBim = document.getElementById('mobileIndBimesterFilter');

      const deskTarget = document.getElementById('indicatorsTargetTypeFilter');
      const deskUnit = document.getElementById('indicatorsUnitFilter');
      const deskMember = document.getElementById('indicatorsMemberFilter');
      const deskTeacher = document.getElementById('indicatorsTeacherFilter');
      const deskBim = document.getElementById('indicatorsBimesterFilter');

      if (deskTarget && mobTarget && mobTarget.value) deskTarget.value = mobTarget.value;
      if (deskUnit && mobUnit && mobUnit.value) deskUnit.value = mobUnit.value;
      if (deskMember && mobMember && mobMember.value) deskMember.value = mobMember.value;
      if (deskTeacher && mobTeacher && mobTeacher.value) deskTeacher.value = mobTeacher.value;
      if (deskBim && mobBim && mobBim.value) deskBim.value = mobBim.value;

      // Garante exclusão mútua ao aplicar
      if (deskMember && deskTeacher && deskMember.value !== 'ALL' && deskTeacher.value !== 'ALL') {
        deskTeacher.value = 'ALL';
      }

      renderIndicatorsScreen();

      const modal = document.getElementById('modalIndicatorsFiltersMobile');
      if (modal) modal.classList.remove('active');

      showToast('Filtros aplicados com sucesso!');
    }

    function updateMobileIndicatorsActiveBadge() {
      const badgeEl = document.getElementById('mobileIndFiltersActiveBadge');
      if (!badgeEl) return;

      const user = getCurrentUser();
      const unitSelect = document.getElementById('indicatorsUnitFilter');
      const memberSelect = document.getElementById('indicatorsMemberFilter');
      const teacherSelect = document.getElementById('indicatorsTeacherFilter');
      const bimesterSelect = document.getElementById('indicatorsBimesterFilter');

      const activeUnit = (unitSelect && unitSelect.value) ? unitSelect.value : (user.school || 'Todas UEs');
      const activeMember = (memberSelect && memberSelect.value) ? memberSelect.value : 'ALL';
      const activeTeacher = (teacherSelect && teacherSelect.value) ? teacherSelect.value : 'ALL';
      const activeBim = (bimesterSelect && bimesterSelect.value) ? bimesterSelect.value : 'ALL';

      const targetTypeSelect = document.getElementById('indicatorsTargetTypeFilter');
      const targetType = targetTypeSelect ? targetTypeSelect.value : 'professora';

      let unitLabel = activeUnit === 'ALL' 
        ? (targetType === 'coordenador' ? 'Todos Polos' : 'Todas UEs') 
        : activeUnit.replace(/^(CEI|EMEI|CMEI)\s+/i, '');
      let memberLabel = 'Visão Geral';
      if (activeMember !== 'ALL') {
        memberLabel = activeMember.startsWith('CLASS::')
          ? activeMember.split('::').slice(2).join('::')
          : activeMember.split(' ')[0];
      } else if (activeTeacher !== 'ALL' && targetType !== 'coordenador') {
        memberLabel = activeTeacher.split(' ')[0];
      }
      let bimLabel = activeBim === 'ALL' ? 'Ano Todo' : activeBim.replace('º Bimestre', 'º Bim');

      badgeEl.innerText = `${unitLabel} · ${memberLabel} · ${bimLabel}`;
      badgeEl.title = `${targetType === 'coordenador' ? 'Polo' : 'Unidade'}: ${activeUnit} | Avaliando: ${activeMember !== 'ALL' ? activeMember : activeTeacher} | Período: ${activeBim}`;

      const triggerBtn = document.getElementById('btnMobileIndicatorsFilters');
      if (triggerBtn) {
        triggerBtn.title = `Filtrar Indicadores (${unitLabel} · ${memberLabel} · ${bimLabel})`;
      }

      const dotEl = document.getElementById('mobileIndFilterDot');
      if (dotEl) {
        const isFiltered = (activeUnit !== 'ALL' && activeUnit !== (user.school || '')) || activeMember !== 'ALL' || (activeTeacher !== 'ALL' && targetType !== 'coordenador') || activeBim !== 'ALL';
        dotEl.style.display = isFiltered ? 'block' : 'none';
      }
    }

    // =========================================================================
    // PILAR 10: MOTOR ALGORÍTMICO DO QUADRO DE CONTROLE BIMESTRAL (SEMÁFORO)
    // =========================================================================

    /**
     * Calcula o status semafórico determinístico de uma Turma em um determinado Bimestre
     * @param {string} className - Nome da Turma (ex: 'Infantil I - Turma A')
     * @param {string} schoolName - Nome da Unidade Escolar
     * @param {string} bimesterName - Nome do Bimestre (ex: '1º Bimestre')
     * @param {Date|string} referenceDate - Data de referência do calendário
     * @returns {Object} { status, colorKey, label, subLabel, score, date, obsId, hasSchedule, scheduleDate, isDraft, bimesterNum, currentBimNum }
     */
    function calculateClassBimesterStatus(className, schoolName, bimesterName, referenceDate = new Date(), targetYear = null) {
      if (!className) return { status: 'future', colorKey: 'gray', label: '—' };
      const activeYear = targetYear || (appState && appState.selectedAcademicYear) || '2026';
      
      const cleanClass = (className || '').trim().toLowerCase();
      const cleanSchool = (schoolName || '').trim().toLowerCase();
      
      const bimMatch = (bimesterName || '').match(/([1-4])/);
      const bimesterNum = bimMatch ? parseInt(bimMatch[1], 10) : 1;
      
      const currentBimStr = getCurrentSchoolBimester(referenceDate, activeYear);
      const currentBimMatch = currentBimStr.match(/([1-4])/);
      const currentBimNum = currentBimMatch ? parseInt(currentBimMatch[1], 10) : 1;

      // 1. Busca observação finalizada para a TURMA neste bimestre e ano letivo
      const finalizedObs = (appState.observations || []).find(o => {
        if ((o.academicYear || '2026') !== activeYear) return false;
        if (o.status !== 'finalized' && o.status !== 'concluida') return false;
        if (!o.className) return false;
        const oCls = o.className.trim().toLowerCase();
        // Casamento preciso de turmas com proteção estrita de numerais romanos (evita falso positivo Infantil I vs Infantil II)
        let matchesClass = (cleanClass === oCls);
        if (!matchesClass) {
          const t1 = new Set(cleanClass.match(/[a-z0-9]+/g) || []);
          const t2 = new Set(oCls.match(/[a-z0-9]+/g) || []);
          const romans = ['i', 'ii', 'iii', 'iv', 'v'];
          const r1 = romans.filter(r => t1.has(r));
          const r2 = romans.filter(r => t2.has(r));
          const romanConflict = (r1.length > 0 && r2.length > 0 && r1[0] !== r2[0]);
          if (!romanConflict) {
            const isSub1 = [...t2].every(x => t1.has(x));
            const isSub2 = [...t1].every(x => t2.has(x));
            matchesClass = isSub1 || isSub2;
          }
        }
        if (!matchesClass) return false;
        if (cleanSchool && o.schoolName && o.schoolName.trim().toLowerCase() !== cleanSchool) return false;
        const oBimMatch = (o.bimester || '').match(/([1-4])/);
        return oBimMatch && parseInt(oBimMatch[1], 10) === bimesterNum;
      });

      if (finalizedObs) {
        // Calcula consistência hierárquica pura da observação
        const obsSections = typeof getActiveSections === 'function'
          ? getActiveSections(finalizedObs)
          : (appState.activeSectionsTeacher || DEFAULT_SECTIONS_TEACHER);
        const score = calculateObservationScore(finalizedObs, obsSections);
        const dateFormatted = finalizedObs.date ? finalizedObs.date.split('-').reverse().slice(0, 2).join('/') : '';

        return {
          status: 'completed',
          colorKey: 'green',
          label: score !== null ? `Concluída (${score}%)` : 'Concluída',
          subLabel: dateFormatted ? `Realizada em ${dateFormatted}` : 'Observação Finalizada',
          score: score,
          date: finalizedObs.date,
          obsId: finalizedObs.id,
          hasSchedule: false,
          scheduleDate: null,
          isDraft: false,
          bimesterNum,
          currentBimNum
        };
      }

      // 2. Busca se há observação em Rascunho (draft / rascunho)
      const draftObs = (appState.observations || []).find(o => {
        if ((o.academicYear || '2026') !== activeYear) return false;
        if (o.status !== 'draft' && o.status !== 'rascunho') return false;
        if (!o.className) return false;
        const oCls = o.className.trim().toLowerCase();
        // Casamento preciso de turmas evitando colisao de numerais romanos (ex: infantil i vs infantil ii)
        const normalizeClass = s => s.replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
        const normClean = normalizeClass(cleanClass);
        const normObs = normalizeClass(oCls);
        const matchesClass = normClean === normObs || 
          (normClean.length > 5 && normObs.length > 5 && (new RegExp('\\b' + normClean + '\\b').test(normObs) || new RegExp('\\b' + normObs + '\\b').test(normClean)));
        if (!matchesClass) return false;
        if (cleanSchool && o.schoolName && o.schoolName.trim().toLowerCase() !== cleanSchool) return false;
        const oBimMatch = (o.bimester || '').match(/([1-4])/);
        return oBimMatch && parseInt(oBimMatch[1], 10) === bimesterNum;
      });

      // 3. Busca se há agendamento planejado no cronograma
      const sched = (appState.schedules || []).find(s => {
        if ((s.academicYear || '2026') !== activeYear) return false;
        if (s.archived || s.status === 'realizado' || s.status === 'cancelado' || s.status === 'cancelled') return false;
        const sTarget = (s.className || s.targetName || '').trim().toLowerCase();
        if (!sTarget) return false;
        let matchesClass = (sTarget === cleanClass);
        if (!matchesClass) {
          const t1 = new Set(cleanClass.match(/[a-z0-9]+/g) || []);
          const t2 = new Set(sTarget.match(/[a-z0-9]+/g) || []);
          const romans = ['i', 'ii', 'iii', 'iv', 'v'];
          const r1 = romans.filter(r => t1.has(r));
          const r2 = romans.filter(r => t2.has(r));
          const romanConflict = (r1.length > 0 && r2.length > 0 && r1[0] !== r2[0]);
          if (!romanConflict) {
            const isSub1 = [...t2].every(x => t1.has(x));
            const isSub2 = [...t1].every(x => t2.has(x));
            matchesClass = isSub1 || isSub2;
          }
        }
        if (!matchesClass) return false;
        if (cleanSchool && s.schoolName && s.schoolName.trim().toLowerCase() !== cleanSchool) return false;
        const sBimMatch = (s.bimester || '').match(/([1-4])/);
        return sBimMatch && parseInt(sBimMatch[1], 10) === bimesterNum;
      });

      const schedDateFormatted = (sched && (sched.date || sched.plannedDate)) ? (sched.date || sched.plannedDate).split('-').reverse().slice(0, 2).join('/') : '';
      const periodsMap = (typeof getBimesterPeriodsForYear === 'function')
        ? getBimesterPeriodsForYear(activeYear)
        : ((appState && appState.bimesterPeriods) ? appState.bimesterPeriods : DEFAULT_BIMESTER_PERIODS);
      const bimPeriod = periodsMap[bimesterName];
      const refIso = (typeof toIsoDateString === 'function') ? toIsoDateString(referenceDate) : getTodayDateString();
      const windowExpired = (typeof isBimesterWindowExpired === 'function')
        ? isBimesterWindowExpired(bimesterName, refIso, activeYear)
        : (bimesterNum < currentBimNum);
      const windowFuture = (typeof isBimesterWindowFuture === 'function')
        ? isBimesterWindowFuture(bimesterName, refIso, activeYear)
        : (bimesterNum > currentBimNum);

      // 4. Se a janela do bimestre já encerrou sem finalização ➔ NÃO REALIZADA (excluída dos índices agregados)
      if (windowExpired) {
        const deadlineStr = bimPeriod && bimPeriod.endDate ? bimPeriod.endDate.split('-').reverse().slice(0, 2).join('/') : '';
        let sub = deadlineStr ? `Período encerrado em ${deadlineStr} · Excluída dos índices` : 'Período encerrado sem observação';
        if (draftObs) sub = 'Rascunho não finalizado no período';
        else if (sched) sub = `Agendamento não realizado (${schedDateFormatted})`;

        return {
          status: 'missed',
          colorKey: 'red',
          label: 'Não realizada',
          subLabel: sub,
          score: null,
          date: null,
          obsId: draftObs ? draftObs.id : null,
          hasSchedule: !!sched,
          scheduleDate: sched ? (sched.date || sched.plannedDate) : null,
          isDraft: !!draftObs,
          isMissed: true,
          bimesterNum,
          currentBimNum
        };
      }

      // 5. Se o bimestre é o atual (janela vigente) ➔ NO PRAZO / EM ANDAMENTO
      if (!windowFuture) {
        const deadlineStr = bimPeriod && bimPeriod.endDate ? bimPeriod.endDate.split('-').reverse().slice(0, 2).join('/') : '';
        let sub = deadlineStr ? `Prazo vigente até ${deadlineStr}` : 'Período letivo em aberto';
        if (draftObs) sub = 'Rascunho iniciado em andamento';
        else if (sched) sub = `Agendada para ${schedDateFormatted}`;

        return {
          status: 'in_progress',
          colorKey: 'gray',
          label: draftObs ? 'Rascunho' : sched ? `Agendada (${schedDateFormatted})` : 'No Prazo',
          subLabel: sub,
          score: null,
          date: null,
          obsId: draftObs ? draftObs.id : null,
          hasSchedule: !!sched,
          scheduleDate: sched ? (sched.date || sched.plannedDate) : null,
          isDraft: !!draftObs,
          bimesterNum,
          currentBimNum
        };
      }

      // 6. Se o bimestre é futuro (antes do início da janela) ➔ CICLO FUTURO
      return {
        status: 'future',
        colorKey: 'gray',
        label: draftObs ? 'Rascunho' : (sched ? `Agendada (${schedDateFormatted})` : 'Ciclo Futuro'),
        subLabel: draftObs ? 'Rascunho iniciado antecipadamente' : (sched ? `Planejada antecipadamente` : 'Aguardando período letivo'),
        score: null,
        date: null,
        obsId: draftObs ? draftObs.id : null,
        hasSchedule: !!sched,
        scheduleDate: sched ? (sched.date || sched.plannedDate) : null,
        isDraft: !!draftObs,
        bimesterNum,
        currentBimNum
      };
    }

    /**
     * Retorna o próximo bimestre faltante elegível para novo agendamento da turma,
     * considerando janela temporal vigente/futura e ausência de agendamento ou rascunho vigente.
     */
    function getNextSchedulableBimesterForClass(className, schoolName, referenceDate = new Date(), targetYear = null) {
      if (!className) return null;
      const bims = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const activeYear = targetYear || (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const refIso = (typeof toIsoDateString === 'function')
        ? toIsoDateString(referenceDate)
        : (typeof getTodayDateString === 'function' ? getTodayDateString() : '');

      for (let i = 0; i < bims.length; i++) {
        const bName = bims[i];
        if (refIso && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(bName, refIso, activeYear)) {
          continue;
        }
        const st = calculateClassBimesterStatus(className, schoolName, bName, referenceDate, activeYear);
        if (!st || st.status === 'completed' || st.status === 'missed' || st.isDraft || st.hasSchedule) {
          continue;
        }
        return bName;
      }
      return null;
    }

    /**
     * Alternador de Visão no Acompanhamento Longitudinal: Turmas vs Docentes
     */
    function toggleLongitudinalViewMode(mode) {
      appState.longitudinalViewMode = mode; // 'classes' ou 'teachers'
      renderIndicatorsScreen();
    }

    /**
     * Filtro rápido de status no Semáforo de Turmas (Pilar 10)
     */
    function filterSemaphoreByStatus(statusKey) {
      appState.activeSemaphoreStatusFilter = statusKey; // 'all', 'overdue', 'in_progress', 'completed_cur', 'completed_all'
      appState.longitudinalViewMode = 'classes'; // Garante determinismo na exibição do semáforo de turmas
      renderIndicatorsScreen();
    }

    /**
     * Rola suavemente até o Quadro de Controle Bimestral (Semáforo)
     */
    function scrollToBimesterSemaphore() {
      switchIndicatorsSubTab('longitudinal');
      setTimeout(() => {
        const el = document.getElementById('bimesterSemaphoreSection');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }

    /**
     * Atalho rápido: Abre o modal de agendamento pré-configurado para a Turma e Bimestre
     */
    function quickScheduleForClass(className, schoolName, bimesterName) {
      const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const todayIso = getTodayDateString();
      if (bimesterName && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(bimesterName, todayIso, activeYear)) {
        showToast(`O período do ${bimesterName} já encerrou. Não é possível agendar observações retroativas.`, 'warning');
        return;
      }

      const periodsMap = (typeof getBimesterPeriodsForYear === 'function')
        ? getBimesterPeriodsForYear(activeYear)
        : ((appState && appState.bimesterPeriods) ? appState.bimesterPeriods : DEFAULT_BIMESTER_PERIODS);
      const p = bimesterName ? periodsMap[bimesterName] : null;
      let suggestedDate = todayIso;
      if (p && p.startDate) {
        if (p.startDate > todayIso) {
          suggestedDate = p.startDate;
        } else if (p.endDate && todayIso <= p.endDate) {
          suggestedDate = todayIso;
        } else {
          suggestedDate = p.startDate;
        }
      }

      openAddScheduleModal(suggestedDate);
      const schoolSelect = document.getElementById('scheduleSchool');
      if (schoolSelect && schoolName) {
        schoolSelect.value = schoolName;
        onScheduleSchoolChange();
      }
      const classSelect = document.getElementById('scheduleTarget') || document.getElementById('scheduleTargetClass');
      if (classSelect && className) {
        classSelect.value = className;
        if (typeof onScheduleTargetChange === 'function') onScheduleTargetChange();
        else if (typeof onScheduleClassChange === 'function') onScheduleClassChange();
      }
      const dateInput = document.getElementById('scheduleDate');
      if (dateInput && suggestedDate) {
        dateInput.value = suggestedDate;
      }
      const bimSelect = document.getElementById('scheduleBimester');
      if (bimSelect && bimesterName) {
        bimSelect.value = bimesterName;
      }
      if (typeof syncScheduleAutoBimesterUI === 'function') syncScheduleAutoBimesterUI();
      if (typeof checkScheduleDuplicationUI === 'function') checkScheduleDuplicationUI();
    }

    /**
     * Atalho rápido: Inicia diretamente a observação no Setup para a Turma e Bimestre
     */
    function quickStartObservationForClass(className, schoolName, bimesterName) {
      navigateToTab('setup');
      const schoolSelect = document.getElementById('setupSchool');
      if (schoolSelect && schoolName) {
        schoolSelect.value = schoolName;
        onSetupSchoolChange();
      }
      const classSelect = document.getElementById('setupClass') || document.getElementById('setupTargetClass');
      if (classSelect && className) {
        classSelect.value = className;
        if (typeof onSetupClassChange === 'function') onSetupClassChange();
      }
      const bimSelect = document.getElementById('setupBimester');
      if (bimSelect && bimesterName) {
        bimSelect.value = bimesterName;
        if (typeof updateSetupBimesterValidationUI === 'function') updateSetupBimesterValidationUI();
      }
    }

    /**
     * Atalho rápido ao tocar em uma célula do Semáforo
     */
    function handleSemaphoreCellClick(className, schoolName, bimesterName, statusObj) {
      if (!statusObj) return;
      if (statusObj.status === 'missed') {
        showToast(`O período do ${bimesterName} encerrou. Esta observação ficou como Não realizada e não é considerada nos índices agregados.`, 'warning');
        return;
      }
      if (statusObj.status === 'completed' && statusObj.obsId) {
        openReadOnlyObsModal(statusObj.obsId, 'indicators');
      } else if (statusObj.isDraft && statusObj.obsId) {
        resumeObservation(statusObj.obsId);
      } else if (statusObj.status === 'overdue' || statusObj.status === 'in_progress') {
        const curUser = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
        if (curUser && curUser.roleKey === 'coordenador') {
          quickScheduleForClass(className, schoolName, bimesterName);
        } else {
          showToast('Observação de turma sob responsabilidade da coordenação da unidade.', 'info');
        }
      }
    }

    function setIndicatorsCoverageGroupMode(mode) {
      if (!['auto', 'schools', 'classes'].includes(mode)) return;
      appState.indicatorsCoverageGroupMode = mode;
      saveState();
      renderIndicatorsScreen();
    }

    function focusCoverageSchoolClasses(unitName) {
      if (!unitName) return;
      const unitFilter = document.getElementById('indicatorsUnitFilter');
      if (unitFilter) unitFilter.value = unitName;
      appState.indicatorsCoverageGroupMode = 'classes';
      saveState();
      renderIndicatorsScreen();
    }

    /**
     * PILAR 10: Calcula o status semafórico temporal de um DOCENTE REGENTE no ciclo bimestral.
     * Considera observações diretas do professor, observações da turma onde atua e agendamentos no cronograma.
     * Retorna objeto canônico: { status, colorKey, label, score, obsId, obsDate, className, scheduleId, bimesterNum, currentBimNum }
     */
    function calculateTeacherBimesterStatus(teacherName, schoolName, bimesterName, referenceDate = new Date(), targetYear = null) {
      if (!teacherName) return { status: 'future', colorKey: 'gray', label: '—', score: null };
      const activeYear = targetYear || (appState && appState.selectedAcademicYear) || '2026';

      const cleanTeacher = (teacherName || '').trim().toLowerCase();
      const cleanSchool = (schoolName || '').trim().toLowerCase();

      const bimMatch = (bimesterName || '').match(/([1-4])/);
      const bimesterNum = bimMatch ? parseInt(bimMatch[1], 10) : 1;

      const currentBimStr = getCurrentSchoolBimester(referenceDate, activeYear);
      const currentBimMatch = currentBimStr.match(/([1-4])/);
      const currentBimNum = currentBimMatch ? parseInt(currentBimMatch[1], 10) : 1;

      // Localiza o membro na equipe para obter turma vinculada
      const member = (appState.teamMembers || []).find(m => (m.name || '').trim().toLowerCase() === cleanTeacher);
      const assignedClassClean = (member?.classAssigned || '').trim().toLowerCase();

      // Localiza as turmas que possuem este docente no catálogo canônico do ano
      const teacherClassNames = (appState.classes || []).filter(c => {
        if ((c.academicYear || '2026') !== activeYear) return false;
        if (cleanSchool && c.school && c.school.trim().toLowerCase() !== cleanSchool) return false;
        const inReg = Array.isArray(c.teachers) && c.teachers.some(t => (t || '').trim().toLowerCase() === cleanTeacher);
        const inMorn = Array.isArray(c.teachersMorning) && c.teachersMorning.some(t => (t || '').trim().toLowerCase() === cleanTeacher);
        const inAft = Array.isArray(c.teachersAfternoon) && c.teachersAfternoon.some(t => (t || '').trim().toLowerCase() === cleanTeacher);
        return inReg || inMorn || inAft;
      }).map(c => (c.name || '').trim().toLowerCase());

      if (assignedClassClean && !teacherClassNames.includes(assignedClassClean)) {
        teacherClassNames.push(assignedClassClean);
      }

      const defaultClassName = member?.classAssigned || (teacherClassNames.length > 0 ? teacherClassNames[0] : 'Educação Infantil');

      // 1. Busca observação finalizada correspondente ao docente neste bimestre e ano
      const finalizedObs = (appState.observations || []).find(o => {
        if ((o.academicYear || '2026') !== activeYear) return false;
        if (o.status !== 'finalized' && o.status !== 'concluida') return false;
        if (cleanSchool && o.schoolName && o.schoolName.trim().toLowerCase() !== cleanSchool) return false;

        const oBimMatch = (o.bimester || '').match(/([1-4])/);
        if (!oBimMatch || parseInt(oBimMatch[1], 10) !== bimesterNum) return false;

        // Correspondência nominal direta
        if (o.teacherName && o.teacherName.trim().toLowerCase().includes(cleanTeacher)) return true;
        if (Array.isArray(o.teachers) && o.teachers.some(t => (t || '').trim().toLowerCase() === cleanTeacher)) return true;
        if (Array.isArray(o.teachersMorning) && o.teachersMorning.some(t => (t || '').trim().toLowerCase() === cleanTeacher)) return true;
        if (Array.isArray(o.teachersAfternoon) && o.teachersAfternoon.some(t => (t || '').trim().toLowerCase() === cleanTeacher)) return true;
        if (o.teacherSynthesis && Object.keys(o.teacherSynthesis).some(k => (k || '').trim().toLowerCase() === cleanTeacher)) return true;

        // Correspondência através da turma vinculada ao docente
        if (o.className) {
          const oClsClean = o.className.trim().toLowerCase();
          if (teacherClassNames.some(tCls => tCls === oClsClean || tCls.includes(oClsClean) || oClsClean.includes(tCls))) {
            return true;
          }
        }
        return false;
      });

      if (finalizedObs) {
        const obsSections = typeof getActiveSections === 'function'
          ? getActiveSections(finalizedObs)
          : (appState.activeSectionsTeacher || DEFAULT_SECTIONS_TEACHER);
        const score = calculateObservationScore(finalizedObs, obsSections);
        const dateStr = formatDateBR(finalizedObs.date || finalizedObs.startDate || '');
        return {
          status: 'completed',
          colorKey: 'green',
          label: dateStr ? `Concluída (${dateStr})` : 'Concluída',
          score: score,
          obsId: finalizedObs.id,
          obsDate: finalizedObs.date,
          className: finalizedObs.className || defaultClassName,
          bimesterNum,
          currentBimNum
        };
      }

      // 2. Busca rascunho em andamento
      const draftObs = (appState.observations || []).find(o => {
        if ((o.academicYear || '2026') !== activeYear) return false;
        if (o.status !== 'draft') return false;
        if (cleanSchool && o.schoolName && o.schoolName.trim().toLowerCase() !== cleanSchool) return false;
        const oBimMatch = (o.bimester || '').match(/([1-4])/);
        if (!oBimMatch || parseInt(oBimMatch[1], 10) !== bimesterNum) return false;

        if (o.teacherName && o.teacherName.trim().toLowerCase().includes(cleanTeacher)) return true;
        if (Array.isArray(o.teachers) && o.teachers.some(t => (t || '').trim().toLowerCase() === cleanTeacher)) return true;
        if (o.className) {
          const oClsClean = o.className.trim().toLowerCase();
          return teacherClassNames.some(tCls => tCls === oClsClean || tCls.includes(oClsClean) || oClsClean.includes(tCls));
        }
        return false;
      });

      if (draftObs) {
        return {
          status: 'in_progress',
          colorKey: 'blue',
          label: 'Rascunho Aberto',
          score: null,
          obsId: draftObs.id,
          className: draftObs.className || defaultClassName,
          isDraft: true,
          bimesterNum,
          currentBimNum
        };
      }

      // 3. Busca agendamento previsto no cronograma
      const sched = (appState.schedules || []).find(s => {
        if ((s.academicYear || '2026') !== activeYear) return false;
        if (s.status === 'cancelado' || s.status === 'realizado') return false;
        if (cleanSchool && s.schoolName && s.schoolName.trim().toLowerCase() !== cleanSchool) return false;
        const sBimMatch = (s.bimester || '').match(/([1-4])/);
        if (!sBimMatch || parseInt(sBimMatch[1], 10) !== bimesterNum) return false;

        if (s.targetName && s.targetName.trim().toLowerCase().includes(cleanTeacher)) return true;
        if (Array.isArray(s.teachers) && s.teachers.some(t => (t || '').trim().toLowerCase() === cleanTeacher)) return true;
        if (s.className) {
          const sClsClean = s.className.trim().toLowerCase();
          return teacherClassNames.some(tCls => tCls === sClsClean || tCls.includes(sClsClean) || sClsClean.includes(tCls));
        }
        return false;
      });

      // 4. Regra temporal das janelas bimestrais definidas pela Secretaria
      const refIsoT = (typeof toIsoDateString === 'function') ? toIsoDateString(referenceDate) : getTodayDateString();
      const windowExpiredT = (typeof isBimesterWindowExpired === 'function')
        ? isBimesterWindowExpired(bimesterName, refIsoT, activeYear)
        : (bimesterNum < currentBimNum);
      const windowFutureT = (typeof isBimesterWindowFuture === 'function')
        ? isBimesterWindowFuture(bimesterName, refIsoT, activeYear)
        : (bimesterNum > currentBimNum);

      if (windowExpiredT) {
        return {
          status: 'missed',
          colorKey: 'red',
          label: 'Não realizada',
          score: null,
          obsId: draftObs ? draftObs.id : null,
          scheduleId: sched ? sched.id : null,
          scheduleDate: sched ? (sched.date || sched.plannedDate) : null,
          className: defaultClassName,
          isMissed: true,
          bimesterNum,
          currentBimNum
        };
      }

      if (sched) {
        const schedDate = formatDateBR(sched.date || sched.plannedDate || '');
        return {
          status: 'in_progress',
          colorKey: 'blue',
          label: schedDate ? `Agendada (${schedDate})` : 'Agendada',
          score: null,
          scheduleId: sched.id,
          scheduleDate: sched.date || sched.plannedDate,
          className: sched.className || defaultClassName,
          isDraft: false,
          bimesterNum,
          currentBimNum
        };
      }

      if (!windowFutureT) {
        return {
          status: 'in_progress',
          colorKey: 'blue',
          label: 'No Prazo (Pendente)',
          score: null,
          className: defaultClassName,
          bimesterNum,
          currentBimNum
        };
      }

      return {
        status: 'future',
        colorKey: 'gray',
        label: 'Ciclo Futuro',
        score: null,
        className: defaultClassName,
        bimesterNum,
        currentBimNum
      };
    }

    /**
     * Determina o próximo bimestre elegível para agendamento rápido de um docente
     */
    function getNextEligibleBimesterForTeacher(teacherName, schoolName) {
      const BIMESTERS_CANONICAL = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      for (const bName of BIMESTERS_CANONICAL) {
        const st = calculateTeacherBimesterStatus(teacherName, schoolName, bName);
        if (st.status === 'in_progress' && !st.obsId && !st.scheduleId) {
          return bName;
        }
      }
      return getCurrentSchoolBimester();
    }

    /**
     * Interação com a célula semafórica do Docente Regente (Pilar 10)
     */
    function handleTeacherSemaphoreCellClick(teacherName, schoolName, bimesterName, statusObj) {
      if (!statusObj) return;
      if (statusObj.status === 'missed') {
        showToast(`O período do ${bimesterName} encerrou. Esta observação ficou como Não realizada e não é considerada nos índices agregados.`, 'warning');
        return;
      }

      const member = (appState.teamMembers || []).find(m => m.name === teacherName);
      const targetClass = statusObj.className || member?.classAssigned || 'Infantil I - Turma A';

      if (statusObj.status === 'completed' && statusObj.obsId) {
        // Redireciona para o Histórico focando na observação finalizada
        appState.activeTabIndex = 3;
        appState.historyFilter = 'finalized';
        renderHistoryScreen();
        switchTab(3);
        setTimeout(() => {
          const card = document.getElementById(`obs-card-${statusObj.obsId}`);
          if (card) {
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            card.style.outline = '3px solid var(--primary)';
            setTimeout(() => { card.style.outline = ''; }, 3000);
          }
        }, 150);
      } else if (statusObj.status === 'in_progress' && statusObj.obsId && statusObj.isDraft) {
        resumeObservation(statusObj.obsId, false);
      } else if (statusObj.status === 'overdue' || statusObj.status === 'in_progress') {
        quickScheduleForClass(targetClass, schoolName, bimesterName);
      }
    }

    /**
     * Alternador de filtro rápido no Semáforo de Docentes (Pilar 10)
     */
    function filterTeacherSemaphoreByStatus(statusKey) {
      appState.activeSemaphoreTeacherStatusFilter = statusKey; // 'all', 'overdue', 'in_progress', 'completed_cur', 'completed_all'
      appState.longitudinalViewMode = 'teachers'; // Garante determinismo na exibição do semáforo de docentes
      renderIndicatorsScreen();
    }

    function renderIndicatorsScreen() {
      const container = document.getElementById('indicatorsBodyContainer');
      if (!container) return;

      const user = getCurrentUser();
      const activeYear = (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      const bimesterFilterEl = document.getElementById('indicatorsBimesterFilter');
      const selectedBim = (bimesterFilterEl && bimesterFilterEl.value) ? bimesterFilterEl.value : 'ALL';
      const btnExportView = document.getElementById('btnExportIndicatorsView');
      const subTabsNav = document.getElementById('indicatorsSubTabsNav');
      const modeSwitcher = document.getElementById('indicatorsModeSwitcher');
      const classCompareBar = document.getElementById('indicatorsClassCompareBar');
      const lensNav = document.getElementById('indicatorsLensNav');
      const contextBar = document.getElementById('indicatorsContextBar');
      const bimPillsEl = document.getElementById('indicatorsBimesterPills');
      const controlsStrip = document.getElementById('indicatorsControlsStrip');

      if (typeof isReportEmbargoedForUser === 'function' && isReportEmbargoedForUser(user, activeYear, selectedBim)) {
        if (btnExportView) btnExportView.style.display = 'none';
        if (subTabsNav) subTabsNav.style.display = 'none';
        if (modeSwitcher) modeSwitcher.style.display = 'none';
        if (classCompareBar) classCompareBar.style.display = 'none';
        if (lensNav) lensNav.style.display = 'none';
        if (contextBar) contextBar.style.display = 'none';
        if (bimPillsEl) bimPillsEl.style.display = 'none';
        if (controlsStrip) controlsStrip.style.display = 'none';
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
      if (lensNav) lensNav.style.display = 'grid';
      if (contextBar) contextBar.style.display = '';
      if (controlsStrip) controlsStrip.style.display = '';

      const targetTypeSelect = document.getElementById('indicatorsTargetTypeFilter');
      const targetTypeBadge = document.getElementById('indicatorsTargetTypeBadge');
      const unitSelect = document.getElementById('indicatorsUnitFilter');
      const memberSelect = document.getElementById('indicatorsMemberFilter');

      const targetTypeWrapper = document.getElementById('indicatorsTargetTypeWrapper');
      const secondaryOn = (typeof areSecondaryModulesActive === 'function') ? areSecondaryModulesActive() : false;

      // Blindagem estrita por perfil + Módulos secundários ocultos: trava em 'professora'
      let targetType = 'professora';
      if (!secondaryOn || user.roleKey === 'coordenador' || user.roleKey === 'professora') {
        targetType = 'professora';
        if (targetTypeWrapper) targetTypeWrapper.style.display = 'none';
        if (targetTypeSelect) {
          targetTypeSelect.value = 'professora';
          targetTypeSelect.style.display = 'none';
        }
        if (targetTypeBadge) {
          targetTypeBadge.style.display = 'none';
        }
      } else {
        if (targetTypeWrapper) targetTypeWrapper.style.display = 'flex';
        if (targetTypeSelect) {
          targetTypeSelect.style.display = 'inline-block';
          if (!targetTypeSelect.value) {
            targetTypeSelect.value = 'professora';
          }
          targetType = targetTypeSelect.value || 'professora';
        }
        if (targetTypeBadge) {
          targetTypeBadge.style.display = 'none';
        }
      }

      // Atualiza rótulo do Seletor 2 conforme Público-Alvo (Polo Regional vs. Unidade Escolar)
      const unitLabelDesk = document.getElementById('indicatorsUnitLabel');
      const unitLabelMob = document.getElementById('mobileIndUnitLabel');
      const unitLabelText = targetType === 'coordenador' ? 'Polo Regional' : 'Unidade Escolar';
      if (unitLabelDesk) unitLabelDesk.innerText = unitLabelText;
      if (unitLabelMob) unitLabelMob.innerText = unitLabelText;

      // 1. Popula ou sincroniza opções do Seletor de Unidades Escolares / Polos Regionais
      let availableUnits = [];
      if (unitSelect) {
        const currentSelectedUnit = unitSelect.value || 'ALL';

        if (targetType === 'coordenador') {
          // =========================================================================
          // PÚBLICO COORDENADORAS: ESCOPO POR POLO REGIONAL
          // =========================================================================
          if (user.roleKey === 'formador') {
            const formadorPolo = user.school || 'Polo Regional';
            unitSelect.innerHTML = `<option value="${formadorPolo}">Meu Polo: ${formadorPolo} [vs. Rede]</option>`;
            unitSelect.value = formadorPolo;
            unitSelect.disabled = true;
          } else if (isNucleoEI(user)) {
            const allPolos = (appState.polos || []).map(p => p.name).sort();
            let poloOptionsHtml = `<option value="ALL">Todos os Polos (Rede Consolidada)</option>`;
            allPolos.forEach(pName => {
              poloOptionsHtml += `<option value="${pName}">${pName} [vs. Rede]</option>`;
            });
            unitSelect.innerHTML = poloOptionsHtml;
            unitSelect.disabled = false;
            if (allPolos.includes(currentSelectedUnit) || currentSelectedUnit === 'ALL') {
              unitSelect.value = currentSelectedUnit;
            } else {
              unitSelect.value = 'ALL';
            }
          }
        } else {
          // =========================================================================
          // PÚBLICO PROFESSORAS: ARQUITETURA DUAL (POLO VS. REDE E UE VS. POLO)
          // =========================================================================
          let unitOptionsHtml = '';

          if (isNucleoEI(user)) {
            availableUnits = (appState.units || []).map(u => u.name);
            const allPolos = (appState.polos || []).map(p => p.name).sort();

            // Opção 1: Rede Consolidada
            unitOptionsHtml += `<option value="ALL">Rede Consolidada (Média Geral de Patos/PB)</option>`;

            // Grupo 1: Comparação de Qualquer Polo vs. Rede
            unitOptionsHtml += `<optgroup label="── POLOS REGIONAIS (Polo vs. Rede) ──">`;
            allPolos.forEach(pName => {
              unitOptionsHtml += `<option value="POLO:${pName}">Polo: ${pName} [vs. Rede]</option>`;
            });
            unitOptionsHtml += `</optgroup>`;

            // Grupos 2..N: Comparação de Unidade vs. Respectivo Polo
            const unitsByPolo = {};
            (appState.units || []).forEach(u => {
              const pName = u.polo || 'Sem Polo Definido';
              if (!unitsByPolo[pName]) unitsByPolo[pName] = [];
              unitsByPolo[pName].push(u.name);
            });

            allPolos.forEach(pName => {
              const uList = unitsByPolo[pName] || [];
              if (uList.length > 0) {
                unitOptionsHtml += `<optgroup label="── ${pName.toUpperCase()} (UE vs. Polo) ──">`;
                uList.sort().forEach(uName => {
                  unitOptionsHtml += `<option value="${uName}">${uName}</option>`;
                });
                unitOptionsHtml += `</optgroup>`;
              }
            });

            unitSelect.innerHTML = unitOptionsHtml;
            unitSelect.disabled = false;
            
            // Preserva seleção válida
            const validOptions = ['ALL', ...allPolos.map(p => `POLO:${p}`), ...availableUnits];
            if (validOptions.includes(currentSelectedUnit)) {
              unitSelect.value = currentSelectedUnit;
            } else {
              unitSelect.value = 'ALL';
            }
          } else if (user.roleKey === 'formador') {
            const formadorPolo = user.school || 'Polo Regional 1 (Norte)';
            const ownUnits = getPoloUnitsForUser(user);
            availableUnits = ownUnits.length > 0 ? ownUnits : (appState.units || []).map(u => u.name);

            const polosDir = getFormadorasPolosDirectory();
            const otherPolos = polosDir.filter(p => p.poloName !== formadorPolo);
            const allUnitsObjs = (appState.units || []).slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
            const otherUnitsObjs = allUnitsObjs.filter(u => !availableUnits.includes(u.name));

            // Opção 1: Seu Polo (Padrão)
            unitOptionsHtml += `<option value="ALL">Meu Polo: ${escapeCompareHtml(formadorPolo)} (Padrão)</option>`;
            // Opção 2: Rede Consolidada (Consulta aberta)
            unitOptionsHtml += `<option value="REDE">Rede Consolidada (Média Geral de Patos/PB)</option>`;

            // Grupo 1: Unidades do Próprio Polo
            unitOptionsHtml += `<optgroup label="── UNIDADES DO MEU POLO (${escapeCompareHtml(formadorPolo)}) ──">`;
            availableUnits.slice().sort().forEach(uName => {
              unitOptionsHtml += `<option value="${escapeCompareHtml(uName)}">${escapeCompareHtml(uName)}</option>`;
            });
            unitOptionsHtml += `</optgroup>`;

            // Grupo 2: Outros Polos / Formadoras (Consulta e Comparação entre Pares)
            if (otherPolos.length > 0) {
              unitOptionsHtml += `<optgroup label="── OUTROS POLOS / FORMADORAS (Consulta) ──">`;
              otherPolos.forEach(p => {
                unitOptionsHtml += `<option value="POLO:${escapeCompareHtml(p.poloName)}">Polo: ${escapeCompareHtml(p.label)}</option>`;
              });
              unitOptionsHtml += `</optgroup>`;
            }

            // Grupo 3: Escolas de Outros Polos (Consulta)
            if (otherUnitsObjs.length > 0) {
              unitOptionsHtml += `<optgroup label="── ESCOLAS DE OUTROS POLOS (Consulta) ──">`;
              otherUnitsObjs.forEach(u => {
                const poloTag = u.polo ? ` (${u.polo})` : '';
                unitOptionsHtml += `<option value="${escapeCompareHtml(u.name)}">${escapeCompareHtml(u.name + poloTag)}</option>`;
              });
              unitOptionsHtml += `</optgroup>`;
            }

            unitSelect.innerHTML = unitOptionsHtml;
            unitSelect.disabled = false;
            const validFormadorOptions = [
              'ALL',
              'REDE',
              ...allUnitsObjs.map(u => u.name),
              ...otherPolos.map(p => `POLO:${p.poloName}`)
            ];
            if (validFormadorOptions.includes(currentSelectedUnit)) {
              unitSelect.value = currentSelectedUnit;
            } else {
              unitSelect.value = 'ALL';
            }
          } else if (user.roleKey === 'coordenador') {
            const schoolName = user.school || '';
            availableUnits = schoolName ? [schoolName] : [];
            unitSelect.innerHTML = `<option value="${schoolName}">Minha UE: ${schoolName} [vs. Rede Municipal]</option>`;
            unitSelect.value = schoolName;
            unitSelect.disabled = true;
          }
        }
      }

      const benchSelect = document.getElementById('indicatorsBenchmarkFilter');
      const rawUnitFilter = (unitSelect && unitSelect.value) ? unitSelect.value : 'ALL';

      // Determinação do estado de foco e opções permitidas de Referencial Comparativo
      const isFocusedOnUnit = Boolean(rawUnitFilter && rawUnitFilter !== 'ALL' && rawUnitFilter !== 'REDE' && !rawUnitFilter.startsWith('POLO:'));
      let activeBenchmarkChoice = appState.indicatorsBenchmark || 'polo';

      if (benchSelect) {
        if (user.roleKey === 'coordenador') {
          // 1. COORDENADOR: SÓ PODERÁ COMPARAR COM A REDE
          benchSelect.innerHTML = `<option value="rede">Rede Municipal (Patos/PB)</option>`;
          benchSelect.value = 'rede';
          benchSelect.disabled = true;
          activeBenchmarkChoice = 'rede';
        } else if (user.roleKey === 'formador' || isNucleoEI(user)) {
          const formadorPolo = user.school || 'Polo Regional 1 (Norte)';
          const focusedPoloCtx = isFocusedOnUnit
            ? (getPoloForSchool(rawUnitFilter) || formadorPolo)
            : (rawUnitFilter.startsWith('POLO:') ? rawUnitFilter.replace('POLO:', '').trim() : formadorPolo);
          const polosDirBench = getFormadorasPolosDirectory();
          const otherPolosBench = polosDirBench.filter(p => p.poloName !== focusedPoloCtx);

          if (rawUnitFilter === 'REDE' || (isNucleoEI(user) && rawUnitFilter === 'ALL')) {
            // Visão consolidada da Rede Municipal
            benchSelect.innerHTML = `<option value="rede">Rede Municipal (Patos/PB)</option>`;
            benchSelect.value = 'rede';
            benchSelect.disabled = true;
            activeBenchmarkChoice = 'rede';
          } else if (!isFocusedOnUnit) {
            // Foco em Polo: pode comparar com a Rede Municipal ou diretamente com outra Formadora/Polo
            let benchOpts = `<option value="rede">Rede Municipal (Patos/PB)</option>`;
            otherPolosBench.forEach(p => {
              benchOpts += `<option value="POLO:${escapeCompareHtml(p.poloName)}">Comparar com: ${escapeCompareHtml(p.label)}</option>`;
            });
            benchSelect.innerHTML = benchOpts;
            benchSelect.disabled = (otherPolosBench.length === 0);

            const savedBench = appState.indicatorsBenchmark || 'rede';
            const validBenchVals = ['rede', ...otherPolosBench.map(p => `POLO:${p.poloName}`)];
            activeBenchmarkChoice = validBenchVals.includes(savedBench) ? savedBench : 'rede';
            benchSelect.value = activeBenchmarkChoice;
          } else {
            // Foco em Unidade Escolar: comparar com seu Polo, Rede Municipal ou outro Polo/Formadora
            const uPolo = getPoloForSchool(rawUnitFilter) || formadorPolo;
            const poloPrefix = (user.roleKey === 'formador' && uPolo === formadorPolo) ? 'Meu Polo' : 'Polo Regional';
            let benchOpts = `
              <option value="polo">${escapeCompareHtml(poloPrefix)} (${escapeCompareHtml(uPolo)})</option>
              <option value="rede">Rede Municipal (Patos/PB)</option>
            `;
            otherPolosBench.forEach(p => {
              benchOpts += `<option value="POLO:${escapeCompareHtml(p.poloName)}">Outro Polo: ${escapeCompareHtml(p.label)}</option>`;
            });
            benchSelect.innerHTML = benchOpts;
            benchSelect.disabled = false;

            const savedBench = appState.indicatorsBenchmark || 'polo';
            const validBenchVals = ['polo', 'rede', ...otherPolosBench.map(p => `POLO:${p.poloName}`)];
            activeBenchmarkChoice = validBenchVals.includes(savedBench) ? savedBench : 'polo';
            benchSelect.value = activeBenchmarkChoice;
          }
        }
      }

      // Resolução dos tipos de foco territorial
      let isPoloFocus = false;
      let focusedPoloName = null;
      let focusedUnitName = null;
      let isRedeConsolidated = false;

      if (targetType === 'coordenador') {
        if (user.roleKey === 'formador') {
          isPoloFocus = true;
          focusedPoloName = user.school || 'Polo Regional';
        } else {
          if (rawUnitFilter === 'ALL' || rawUnitFilter === 'REDE') {
            isRedeConsolidated = true;
          } else {
            isPoloFocus = true;
            focusedPoloName = rawUnitFilter;
          }
        }
      } else {
        if (rawUnitFilter === 'REDE') {
          isRedeConsolidated = true;
        } else if (rawUnitFilter.startsWith('POLO:')) {
          isPoloFocus = true;
          focusedPoloName = rawUnitFilter.replace('POLO:', '').trim();
        } else if (rawUnitFilter === 'ALL') {
          if (user.roleKey === 'formador') {
            isPoloFocus = true;
            focusedPoloName = user.school || 'Polo Regional 1 (Norte)';
          } else {
            isRedeConsolidated = true;
          }
        } else {
          focusedUnitName = rawUnitFilter;
          focusedPoloName = getPoloForSchool(focusedUnitName) || (user.roleKey === 'formador' ? user.school : 'Polo Regional');
        }
      }

      // PILAR 9: Resolução do Filtro de Bimestre de Referência
      const bimesterSelect = document.getElementById('indicatorsBimesterFilter');
      const activeBimesterFilter = (bimesterSelect && bimesterSelect.value) ? bimesterSelect.value : 'ALL';

      // 2. Base Geral de Observações Concluídas da Rede (ano todo e com filtro de bimestre)
      const redeObsAllYear = (appState.observations || []).filter(o => {
        if ((o.academicYear || '2026') !== activeYear) return false;
        if (o.status !== 'finalized' && o.status !== 'concluida') return false;
        if (targetType === 'coordenador') {
          return o.evaluatedType === 'coordenador';
        } else {
          return o.evaluatedType === 'professora' || o.evaluatedType === 'turma';
        }
      });
      let redeObs = activeBimesterFilter !== 'ALL'
        ? redeObsAllYear.filter(o => o.bimester === activeBimesterFilter)
        : redeObsAllYear.slice();

      // 3. Resolução das UEs e Observações em Foco (scopedObs e scopedAvaliandos)
      let targetSchoolsInFocus = [];
      if (isRedeConsolidated) {
        targetSchoolsInFocus = (appState.units || []).map(u => u.name);
      } else if (isPoloFocus && focusedPoloName) {
        targetSchoolsInFocus = getUnitsForPolo(focusedPoloName);
      } else if (focusedUnitName) {
        targetSchoolsInFocus = [focusedUnitName];
      }

      const ownFormadorUnits = (user.roleKey === 'formador') ? getPoloUnitsForUser(user) : [];
      const isViewingExternalScopeForFormadora = (user.roleKey === 'formador') && (
        isRedeConsolidated ||
        (isPoloFocus && focusedPoloName && focusedPoloName !== (user.school || '')) ||
        (focusedUnitName && !ownFormadorUnits.includes(focusedUnitName))
      );

      let scopedAvaliandos = isViewingExternalScopeForFormadora
        ? (appState.teamMembers || []).filter(m => m && m.roleKey === targetType)
        : getScopedAvaliandos(targetType);
      const scopedObsAllYear = redeObsAllYear.filter(o => o.schoolName && targetSchoolsInFocus.includes(o.schoolName));
      let scopedObs = redeObs.filter(o => o.schoolName && targetSchoolsInFocus.includes(o.schoolName));

      if (targetType === 'coordenador') {
        if (focusedPoloName) {
          scopedAvaliandos = scopedAvaliandos.filter(m => {
            if (m.school && targetSchoolsInFocus.includes(m.school)) return true;
            if (m.supervisor === user.name) return true;
            return false;
          });
        }
      } else {
        if (focusedUnitName) {
          scopedAvaliandos = scopedAvaliandos.filter(m => m.school === focusedUnitName);
        } else if (isPoloFocus) {
          scopedAvaliandos = scopedAvaliandos.filter(m => m.school && targetSchoolsInFocus.includes(m.school));
        }
      }

      // 4. Determinação do Benchmark Comparador (benchmarkObs) e Rótulos Canônicos
      let benchmarkObs = [];
      let scopeLabelText = '';
      let benchmarkLabelText = '';
      let benchmarkBadgeHtml = '';

      const isPeerPoloBenchmark = !isRedeConsolidated && typeof activeBenchmarkChoice === 'string' && activeBenchmarkChoice.startsWith('POLO:');

      if (isRedeConsolidated) {
        // PANORAMA GERAL DA REDE
        scopeLabelText = 'Rede Consolidada';
        benchmarkLabelText = 'Rede Municipal';
        benchmarkObs = redeObs;
        benchmarkBadgeHtml = `
          <div class="benchmark-info-bar ind-benchmark-strip">
            <span><strong>Panorama Geral da Rede Municipal:</strong> Média consolidada de Patos/PB.</span>
          </div>
        `;
      } else if (isPeerPoloBenchmark) {
        const benchPoloName = activeBenchmarkChoice.replace('POLO:', '').trim();
        const benchFormadora = getFormadoraForPolo(benchPoloName);
        const benchPoloUnits = getUnitsForPolo(benchPoloName);
        benchmarkObs = redeObs.filter(o => o.schoolName && benchPoloUnits.includes(o.schoolName));
        if (isPoloFocus) {
          const isOwn = (user.roleKey === 'formador') && focusedPoloName === (user.school || '');
          scopeLabelText = isOwn ? `Meu Polo (${focusedPoloName})` : focusedPoloName;
        } else {
          scopeLabelText = focusedUnitName;
        }
        benchmarkLabelText = benchFormadora ? `${benchPoloName} (${benchFormadora.name})` : benchPoloName;
        benchmarkBadgeHtml = `
          <div class="benchmark-info-bar ind-benchmark-strip">
            <span><strong>Comparativo entre Formadoras / Polos:</strong> ${escapeCompareHtml(scopeLabelText)} vs. ${escapeCompareHtml(benchmarkLabelText)}.</span>
          </div>
        `;
      } else if (isPoloFocus) {
        // POLO VS. REDE
        const isOwn = (user.roleKey === 'formador') && focusedPoloName === (user.school || '');
        scopeLabelText = isOwn ? `Meu Polo (${focusedPoloName})` : focusedPoloName;
        benchmarkLabelText = 'Rede Municipal';
        benchmarkObs = redeObs;
        benchmarkBadgeHtml = `
          <div class="benchmark-info-bar ind-benchmark-strip">
            <span><strong>Referencial da Rede Municipal:</strong> ${escapeCompareHtml(focusedPoloName)} vs. Média de Patos/PB.</span>
          </div>
        `;
      } else {
        // UNIDADE EM FOCO (focusedUnitName)
        scopeLabelText = focusedUnitName;
        
        if (activeBenchmarkChoice === 'rede' || user.roleKey === 'coordenador') {
          // COMPARAÇÃO COM A REDE MUNICIPAL (Obrigatória para Coordenador, Opção para Formador e Núcleo)
          benchmarkLabelText = 'Rede Municipal';
          benchmarkObs = redeObs;
          benchmarkBadgeHtml = `
            <div class="benchmark-info-bar ind-benchmark-strip">
              <span><strong>Referencial da Rede Municipal:</strong> ${escapeCompareHtml(focusedUnitName)} vs. Média de Patos/PB.</span>
            </div>
          `;
        } else {
          // COMPARAÇÃO COM O RESPECTIVO POLO REGIONAL
          benchmarkLabelText = focusedPoloName || 'Polo Regional';
          const poloUnits = getUnitsForPolo(focusedPoloName);
          const poloObservations = redeObs.filter(o => o.schoolName && poloUnits.includes(o.schoolName));
          benchmarkObs = poloObservations.length > 0 ? poloObservations : redeObs;
          benchmarkBadgeHtml = `
            <div class="benchmark-info-bar ind-benchmark-strip">
              <span><strong>Referencial do Polo Regional:</strong> ${escapeCompareHtml(focusedUnitName)} vs. ${escapeCompareHtml(focusedPoloName || 'Polo Regional')}.</span>
            </div>
          `;
        }
      }

      const activeSections = targetType === 'coordenador' 
        ? (appState.activeSectionsCoordinator || DEFAULT_SECTIONS_COORDINATOR)
        : (appState.activeSectionsTeacher || DEFAULT_SECTIONS_TEACHER);

      // Lente Unificada (Resumo | Comparar | Evolução | Cobertura) + Pilar 20
      const activeLens = appState.indicatorsActiveLens || (appState.indicatorsCompareMode === 'class_vs_class' ? 'compare' : 'summary');
      appState.indicatorsActiveLens = activeLens;

      if (activeLens === 'summary') appState.activeIndicatorsSubTab = 'kpis';
      else if (activeLens === 'evolution') appState.activeIndicatorsSubTab = 'drilldown';
      else if (activeLens === 'coverage') appState.activeIndicatorsSubTab = 'longitudinal';

      if (typeof syncIndicatorsLensButtonsUI === 'function') {
        syncIndicatorsLensButtonsUI();
      }
      if (typeof syncBimesterPillsUI === 'function') {
        syncBimesterPillsUI(activeBimesterFilter);
      }
      if (typeof updateIndicatorsContextSummary === 'function') {
        updateIndicatorsContextSummary();
      }

      // Oculta filtros travados na toolbar desktop e exibe contexto limpo no cabeçalho
      const unitWrapperEl = document.getElementById('indicatorsUnitWrapper');
      const benchWrapperEl = document.getElementById('indicatorsBenchmarkWrapper');
      const teacherWrapperEl = document.getElementById('indicatorsTeacherWrapper');
      const teacherSelect = document.getElementById('indicatorsTeacherFilter');
      if (unitWrapperEl && unitSelect) {
        unitWrapperEl.style.display = unitSelect.disabled ? 'none' : '';
      }
      if (benchWrapperEl && benchSelect) {
        benchWrapperEl.style.display = benchSelect.disabled ? 'none' : '';
      }
      const teacherLabelEl = document.getElementById('indicatorsTeacherLabel');
      const isFormadorCoordFilter = (user.roleKey === 'formador' && targetType !== 'coordenador');
      if (teacherLabelEl) {
        teacherLabelEl.innerText = isFormadorCoordFilter ? 'Coordenador(a)' : 'Professor(a)';
      }
      if (teacherSelect) {
        teacherSelect.title = isFormadorCoordFilter
          ? 'Selecione um(a) coordenador(a) para filtrar (exclui o filtro de turma)'
          : 'Selecione um(a) professor(a) para filtrar (exclui o filtro de turma)';
      }
      if (teacherWrapperEl) {
        teacherWrapperEl.style.display = (targetType === 'coordenador') ? 'none' : '';
      }
      const headerScopeSubEl = document.getElementById('indicatorsHeaderScopeSub');
      const showNetworkRef = (appState.indicatorsShowNetworkRef !== false) && !isRedeConsolidated;
      const benchRefShortNameEarly = (benchmarkLabelText === 'Rede Municipal') ? 'rede' : benchmarkLabelText;
      const netRefWrapEl = document.getElementById('indicatorsNetworkRefWrap');
      const netRefBtnEl = document.getElementById('btnIndicatorsNetworkRefToggle');
      const netRefLabelEl = document.getElementById('indicatorsNetworkRefLabel');
      if (netRefWrapEl) {
        netRefWrapEl.style.display = isRedeConsolidated ? 'none' : 'flex';
      }
      if (netRefBtnEl) {
        netRefBtnEl.classList.toggle('is-on', showNetworkRef);
        netRefBtnEl.setAttribute('aria-pressed', showNetworkRef ? 'true' : 'false');
      }
      if (netRefLabelEl) {
        netRefLabelEl.innerText = `Comparar com a ${benchRefShortNameEarly}`;
      }
      if (headerScopeSubEl) {
        const cleanScope = (scopeLabelText || 'Rede Municipal').replace(/^Meu Polo\s*\(([^)]+)\)$/i, '$1');
        headerScopeSubEl.innerText = isRedeConsolidated
          ? 'Rede Municipal · Patos/PB'
          : cleanScope;
      }

      const isCompareModeActive = (targetType === 'professora' && (activeLens === 'compare' || appState.indicatorsCompareMode === 'class_vs_class'));
      if (modeSwitcher) {
        modeSwitcher.style.display = 'none';
      }
      const btnModeStd = document.getElementById('btnIndModeStandard');
      const btnModeCmp = document.getElementById('btnIndModeClassCompare');
      if (btnModeStd) btnModeStd.classList.toggle('active', !isCompareModeActive);
      if (btnModeCmp) btnModeCmp.classList.toggle('active', isCompareModeActive);

      if (isCompareModeActive) {
        if (subTabsNav) subTabsNav.style.display = 'none';
        const effectiveSubMode = resolveCompareSubModeForUser(user);

        const buildCompareSubSwitcher = (activeKey) => {
          if (user.roleKey === 'coordenador' || user.roleKey === 'professora') {
            return `
              <div class="compare-submode-switcher">
                <button type="button" class="compare-submode-btn ${activeKey === 'bimesters' ? 'active' : ''}" onclick="setIndicatorsLens('compare', 'bimesters')">Entre bimestres</button>
                <button type="button" class="compare-submode-btn ${activeKey === 'classes' ? 'active' : ''}" onclick="setIndicatorsLens('compare', 'classes')">Entre turmas</button>
                <button type="button" class="compare-submode-btn ${activeKey === 'teachers' ? 'active' : ''}" onclick="setIndicatorsLens('compare', 'teachers')">Entre professores</button>
              </div>
            `;
          }
          const firstLabel = user.roleKey === 'formador' ? 'Entre escolas' : 'Polos e Unidades';
          const firstMode = user.roleKey === 'formador' ? 'coordinators' : 'polos';
          return `
            <div class="compare-submode-switcher">
              <button type="button" class="compare-submode-btn ${activeKey === firstMode ? 'active' : ''}" onclick="setIndicatorsLens('compare', '${firstMode}')">${firstLabel}</button>
              <button type="button" class="compare-submode-btn ${activeKey === 'formadoras' ? 'active' : ''}" onclick="setIndicatorsLens('compare', 'formadoras')">Entre formadoras</button>
              <button type="button" class="compare-submode-btn ${activeKey === 'bimesters' ? 'active' : ''}" onclick="setIndicatorsLens('compare', 'bimesters')">Entre bimestres</button>
              <button type="button" class="compare-submode-btn ${activeKey === 'classes' ? 'active' : ''}" onclick="setIndicatorsLens('compare', 'classes')">Entre turmas</button>
              <button type="button" class="compare-submode-btn ${activeKey === 'teachers' ? 'active' : ''}" onclick="setIndicatorsLens('compare', 'teachers')">Entre professores</button>
            </div>
          `;
        };

        if (effectiveSubMode === 'formadoras') {
          if (classCompareBar) classCompareBar.style.display = 'none';
          container.innerHTML = `
            ${buildCompareSubSwitcher('formadoras')}
            <div id="compareContentInner"></div>
          `;
          const innerEl = document.getElementById('compareContentInner');
          renderFormadorasComparisonView(innerEl, redeObs, activeSections, user, {
            targetSchoolsInFocus,
            scopeLabelText,
            activeBimesterFilter
          });
        } else if (effectiveSubMode === 'bimesters') {
          if (classCompareBar) classCompareBar.style.display = 'none';
          if (bimPillsEl) bimPillsEl.style.display = 'none';
          const activeMemberVal = (memberSelect && memberSelect.value) ? memberSelect.value : 'ALL';
          const activeTeacherVal = (teacherSelect && teacherSelect.value) ? teacherSelect.value : 'ALL';
          let bimesterObsAllYear = scopedObsAllYear;
          let compareScopeSentence = 'Comparação entre períodos da Rede Municipal no geral (considerando todas as turmas observadas em cada bimestre)';
          if (activeMemberVal.startsWith('CLASS::')) {
            const parts = activeMemberVal.split('::');
            const clsSchool = parts[1] || '';
            const clsName = parts.slice(2).join('::');
            const clsLower = clsName.trim().toLowerCase();
            bimesterObsAllYear = scopedObsAllYear.filter(o =>
              o.schoolName === clsSchool &&
              (o.className || '').trim().toLowerCase() === clsLower
            );
            compareScopeSentence = `Comparação entre períodos da turma ${clsName}`;
          } else if (activeMemberVal !== 'ALL') {
            bimesterObsAllYear = scopedObsAllYear.filter(o => doesObservationMatchTeacher(o, activeMemberVal));
            compareScopeSentence = `Comparação entre períodos de ${activeMemberVal}`;
          } else if (activeTeacherVal !== 'ALL') {
            if (user.roleKey === 'formador') {
              bimesterObsAllYear = scopedObsAllYear.filter(o => doesObservationMatchCoordinator(o, activeTeacherVal, targetSchoolsInFocus));
              compareScopeSentence = `Comparação entre períodos do(a) coordenador(a) ${activeTeacherVal}`;
            } else {
              bimesterObsAllYear = scopedObsAllYear.filter(o => doesObservationMatchTeacher(o, activeTeacherVal));
              compareScopeSentence = `Comparação entre períodos do(a) professor(a) ${activeTeacherVal}`;
            }
          } else if (focusedUnitName) {
            compareScopeSentence = `Comparação entre períodos da escola ${focusedUnitName} no geral (considerando todas as turmas observadas em cada bimestre)`;
          } else if (isPoloFocus && focusedPoloName) {
            compareScopeSentence = `Comparação entre períodos do polo ${focusedPoloName} no geral (considerando todas as turmas observadas em cada bimestre)`;
          }
          container.innerHTML = `
            ${buildCompareSubSwitcher('bimesters')}
            <div id="compareContentInner"></div>
          `;
          const innerEl = document.getElementById('compareContentInner');
          renderBimesterVsBimesterComparison(innerEl, bimesterObsAllYear, activeSections, user, {
            targetSchoolsInFocus,
            scopeLabelText,
            compareScopeSentence
          });
        } else if (effectiveSubMode === 'classes') {
          if (classCompareBar) classCompareBar.style.display = 'block';
          const sideALabelEl = document.getElementById('compareSideALabelText');
          const sideBLabelEl = document.getElementById('compareSideBLabelText');
          if (sideALabelEl) sideALabelEl.innerText = 'Turma 1';
          if (sideBLabelEl) sideBLabelEl.innerText = 'Turma 2';
          if (bimPillsEl) bimPillsEl.style.display = 'none';
          container.innerHTML = `
            ${buildCompareSubSwitcher('classes')}
            <div id="compareContentInner"></div>
          `;
          const innerEl = document.getElementById('compareContentInner');
          renderClassVsClassComparison(innerEl, scopedObsAllYear, activeSections, user, {
            targetSchoolsInFocus,
            scopeLabelText,
            activeBimesterFilter
          });
        } else if (effectiveSubMode === 'teachers') {
          if (classCompareBar) classCompareBar.style.display = 'block';
          const sideALabelEl = document.getElementById('compareSideALabelText');
          const sideBLabelEl = document.getElementById('compareSideBLabelText');
          if (sideALabelEl) sideALabelEl.innerText = 'Professor(a) 1';
          if (sideBLabelEl) sideBLabelEl.innerText = 'Professor(a) 2';
          if (bimPillsEl) bimPillsEl.style.display = 'none';
          container.innerHTML = `
            ${buildCompareSubSwitcher('teachers')}
            <div id="compareContentInner"></div>
          `;
          const innerEl = document.getElementById('compareContentInner');
          renderTeacherVsTeacherComparison(innerEl, scopedObsAllYear, activeSections, user, {
            targetSchoolsInFocus,
            scopeLabelText,
            activeBimesterFilter
          }, scopedAvaliandos);
        } else if (user.roleKey === 'formador') {
          if (classCompareBar) {
            classCompareBar.style.display = 'block';
            const lblA = document.getElementById('compareSideALabelText');
            const lblB = document.getElementById('compareSideBLabelText');
            if (lblA) lblA.textContent = 'Escola 1';
            if (lblB) lblB.textContent = 'Escola 2';
          }
          container.innerHTML = `
            ${buildCompareSubSwitcher('coordinators')}
            <div id="compareContentInner">
              <div id="schoolPairCompareContainer"></div>
              <div id="coordinatorCompareContainerWrap" style="margin-top:16px;"></div>
            </div>
          `;
          const pairEl = document.getElementById('schoolPairCompareContainer');
          const rankEl = document.getElementById('coordinatorCompareContainerWrap');
          renderSchoolVsSchoolComparison(pairEl, redeObs, activeSections, user, {
            targetSchoolsInFocus,
            scopeLabelText,
            activeBimesterFilter
          });
          renderCoordinatorComparisonView(rankEl, redeObs, activeSections, user, {
            targetSchoolsInFocus,
            scopeLabelText,
            activeBimesterFilter
          });
        } else {
          if (classCompareBar) classCompareBar.style.display = 'none';
          container.innerHTML = `
            ${buildCompareSubSwitcher('polos')}
            <div id="compareContentInner"></div>
          `;
          const innerEl = document.getElementById('compareContentInner');
          renderNetworkUnitsComparisonView(innerEl, redeObs, activeSections, user, {
            targetSchoolsInFocus,
            scopeLabelText,
            activeBimesterFilter
          });
        }

        if (typeof updateMobileIndicatorsActiveBadge === 'function') {
          updateMobileIndicatorsActiveBadge();
        }
        return;
      } else {
        if (classCompareBar) classCompareBar.style.display = 'none';
        if (subTabsNav) subTabsNav.style.display = 'flex';
      }

      // 3. Popula ou sincroniza opções do Seletor de Turma (ou Coordenador) e de Professor(a)
      let selectedClassFilterObj = null;
      if (memberSelect) {
        const currentSelectedMember = memberSelect.value || 'ALL';
        if (targetType === 'coordenador') {
          const generalScopeLabel = focusedPoloName ? `Todas do Polo (${focusedPoloName})` : 'Todas da Rede';
          let memberOptionsHtml = `<option value="ALL">Coordenadoras: ${generalScopeLabel}</option>`;
          scopedAvaliandos.sort((a,b) => a.name.localeCompare(b.name)).forEach(m => {
            const schInfo = m.school ? ` · ${m.school}` : '';
            memberOptionsHtml += `<option value="${m.name}">${m.name}${schInfo}</option>`;
          });
          memberSelect.innerHTML = memberOptionsHtml;
          const memberExists = scopedAvaliandos.some(m => m.name === currentSelectedMember);
          memberSelect.value = memberExists ? currentSelectedMember : 'ALL';
        } else {
          // Filtro principal por TURMA
          const comparableClasses = getComparableClassesForScope(scopedObsAllYear, targetSchoolsInFocus);
          let memberOptionsHtml = `<option value="ALL">Todas as turmas</option>`;

          const bySchool = {};
          comparableClasses.forEach(c => {
            const sch = c.school || 'Unidade Escolar';
            if (!bySchool[sch]) bySchool[sch] = [];
            bySchool[sch].push(c);
          });
          const schoolList = Object.keys(bySchool).sort();

          if (schoolList.length > 1 && !focusedUnitName) {
            schoolList.forEach(sch => {
              memberOptionsHtml += `<optgroup label="${escapeCompareHtml(sch)}">`;
              bySchool[sch].sort((a,b) => a.name.localeCompare(b.name)).forEach(c => {
                const shiftShort = c.shift ? ` · ${formatMECShift(c.shift)}` : '';
                const optVal = `CLASS::${c.school}::${c.name}`;
                memberOptionsHtml += `<option value="${escapeCompareHtml(optVal)}">${escapeCompareHtml(c.name + shiftShort)}</option>`;
              });
              memberOptionsHtml += `</optgroup>`;
            });
          } else {
            comparableClasses.sort((a,b) => a.name.localeCompare(b.name)).forEach(c => {
              const shiftShort = c.shift ? ` · ${formatMECShift(c.shift)}` : '';
              const optVal = `CLASS::${c.school}::${c.name}`;
              memberOptionsHtml += `<option value="${escapeCompareHtml(optVal)}">${escapeCompareHtml(c.name + shiftShort)}</option>`;
            });
          }

          memberSelect.innerHTML = memberOptionsHtml;
          const validValues = new Set(Array.from(memberSelect.options).map(o => o.value));
          memberSelect.value = validValues.has(currentSelectedMember) ? currentSelectedMember : 'ALL';

          if (memberSelect.value && memberSelect.value.startsWith('CLASS::')) {
            const parts = memberSelect.value.split('::');
            const clsSchool = parts[1] || '';
            const clsName = parts.slice(2).join('::');
            selectedClassFilterObj = { school: clsSchool, name: clsName };
          }
        }
      }

      // 3B. Popula ou sincroniza opções do Seletor de Professor(a) / Coordenador(a) (mutuamente exclusivo com Turma)
      let selectedTeacherFilterName = '';
      if (teacherSelect) {
        if (targetType === 'coordenador') {
          teacherSelect.value = 'ALL';
        } else if (user.roleKey === 'formador') {
          const currentSelectedCoord = teacherSelect.value || 'ALL';
          const comparableCoords = getComparableCoordinatorsForScope(targetSchoolsInFocus);
          let coordOptionsHtml = `<option value="ALL">Todos os coordenadores</option>`;

          const bySchoolC = {};
          comparableCoords.forEach(c => {
            const sch = c.school || 'Unidade Escolar';
            if (!bySchoolC[sch]) bySchoolC[sch] = [];
            bySchoolC[sch].push(c);
          });
          const schoolListC = Object.keys(bySchoolC).sort();

          if (schoolListC.length > 1 && !focusedUnitName) {
            schoolListC.forEach(sch => {
              coordOptionsHtml += `<optgroup label="${escapeCompareHtml(sch)}">`;
              bySchoolC[sch].sort((a, b) => a.name.localeCompare(b.name)).forEach(c => {
                coordOptionsHtml += `<option value="${escapeCompareHtml(c.name)}">${escapeCompareHtml(c.name)}</option>`;
              });
              coordOptionsHtml += `</optgroup>`;
            });
          } else {
            comparableCoords.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(c => {
              coordOptionsHtml += `<option value="${escapeCompareHtml(c.name)}">${escapeCompareHtml(c.name)}</option>`;
            });
          }

          teacherSelect.innerHTML = coordOptionsHtml;
          const validCoords = new Set(Array.from(teacherSelect.options).map(o => o.value));
          if (selectedClassFilterObj) {
            teacherSelect.value = 'ALL';
          } else {
            teacherSelect.value = validCoords.has(currentSelectedCoord) ? currentSelectedCoord : 'ALL';
          }
          if (teacherSelect.value && teacherSelect.value !== 'ALL') {
            selectedTeacherFilterName = teacherSelect.value;
          }
        } else {
          const currentSelectedTeacher = teacherSelect.value || 'ALL';
          const comparableTeachers = getComparableTeachersForScope(scopedObsAllYear, targetSchoolsInFocus, scopedAvaliandos);
          let teacherOptionsHtml = `<option value="ALL">Todos os professores</option>`;

          const bySchoolT = {};
          comparableTeachers.forEach(t => {
            const sch = t.school || 'Unidade Escolar';
            if (!bySchoolT[sch]) bySchoolT[sch] = [];
            bySchoolT[sch].push(t);
          });
          const schoolListT = Object.keys(bySchoolT).sort();

          if (schoolListT.length > 1 && !focusedUnitName) {
            schoolListT.forEach(sch => {
              teacherOptionsHtml += `<optgroup label="${escapeCompareHtml(sch)}">`;
              bySchoolT[sch].sort((a, b) => a.name.localeCompare(b.name)).forEach(t => {
                teacherOptionsHtml += `<option value="${escapeCompareHtml(t.name)}">${escapeCompareHtml(t.name)}</option>`;
              });
              teacherOptionsHtml += `</optgroup>`;
            });
          } else {
            comparableTeachers.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(t => {
              teacherOptionsHtml += `<option value="${escapeCompareHtml(t.name)}">${escapeCompareHtml(t.name)}</option>`;
            });
          }

          teacherSelect.innerHTML = teacherOptionsHtml;
          const validTeachers = new Set(Array.from(teacherSelect.options).map(o => o.value));
          if (selectedClassFilterObj) {
            teacherSelect.value = 'ALL';
          } else {
            teacherSelect.value = validTeachers.has(currentSelectedTeacher) ? currentSelectedTeacher : 'ALL';
          }
          if (teacherSelect.value && teacherSelect.value !== 'ALL') {
            selectedTeacherFilterName = teacherSelect.value;
          }
        }
      }

      const activeMemberFilter = (memberSelect && memberSelect.value) ? memberSelect.value : 'ALL';

      // Se uma TURMA ou um(a) PROFESSOR(A) específico(a) foi selecionado(a), filtra diretamente as coleções do escopo
      let effectiveScopedObs = scopedObs;
      let effectiveScopedObsAllYear = scopedObsAllYear;
      if (selectedClassFilterObj) {
        const targetClsLower = selectedClassFilterObj.name.trim().toLowerCase();
        const matchClassObs = (o) =>
          o.schoolName === selectedClassFilterObj.school &&
          (o.className || '').trim().toLowerCase() === targetClsLower;
        effectiveScopedObs = scopedObs.filter(matchClassObs);
        effectiveScopedObsAllYear = scopedObsAllYear.filter(matchClassObs);
      } else if (selectedTeacherFilterName) {
        const matchPersonObs = (user.roleKey === 'formador' && targetType !== 'coordenador')
          ? (o) => doesObservationMatchCoordinator(o, selectedTeacherFilterName, targetSchoolsInFocus)
          : (o) => doesObservationMatchTeacher(o, selectedTeacherFilterName);
        effectiveScopedObs = scopedObs.filter(matchPersonObs);
        effectiveScopedObsAllYear = scopedObsAllYear.filter(matchPersonObs);
      }

      // 5. Computação Hierárquica Dupla: Escopo em Foco (ou Turma/Professor selecionado) vs. Benchmark Ativo
      const scopeHierarchy = calculateHierarchyStats(effectiveScopedObs, activeSections);
      const benchmarkHierarchy = calculateHierarchyStats(benchmarkObs, activeSections);

      // Atualiza rótulos, resumo mobile e botões de limpar dos seletores (e feedback visual mútuo)
      const memberLabelEl = document.getElementById('indicatorsMemberLabel');
      if (memberLabelEl) {
        memberLabelEl.innerText = targetType === 'coordenador' ? 'Coordenador(a)' : 'Turma';
      }
      const btnClearMember = document.getElementById('btnIndicatorsClearMember');
      if (btnClearMember) {
        btnClearMember.style.display = (activeMemberFilter !== 'ALL') ? 'inline' : 'none';
        btnClearMember.innerText = targetType === 'coordenador' ? 'Ver todos' : 'Ver todas';
      }
      const btnClearTeacher = document.getElementById('btnIndicatorsClearTeacher');
      if (btnClearTeacher) {
        btnClearTeacher.style.display = selectedTeacherFilterName ? 'inline' : 'none';
      }
      syncIndicatorsMutualFilterState();
      if (typeof updateIndicatorsContextSummary === 'function') {
        updateIndicatorsContextSummary();
      }

      // Atualiza o botão de exportação do cabeçalho
      const btnExportHeader = document.getElementById('btnExportIndicatorsView');
      if (btnExportHeader) {
        btnExportHeader.innerHTML = `
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
          </svg>
          <span>PDF</span>
        `;
        btnExportHeader.className = 'btn btn-secondary ind-compact-pdf-btn';
        btnExportHeader.title = (activeMemberFilter !== 'ALL' || selectedTeacherFilterName) ? 'Exportar Ficha Individual em PDF' : 'Exportar Relatório Geral em PDF';
      }

      const bimesters = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];

      const currentSubTab = appState.activeIndicatorsSubTab || 'kpis';
      appState.activeIndicatorsSubTab = currentSubTab;

      // Sincroniza rótulos das sub-abas conforme contexto geral vs individual (preservando rótulos responsivos duplos)
      const pillKpisLabel = document.getElementById('pillIndKpisLabel');
      const pillDrilldownLabel = document.getElementById('pillIndDrilldownLabel');
      const pillLongitudinalLabel = document.getElementById('pillIndLongitudinalLabel');

      if (activeMemberFilter !== 'ALL' || selectedTeacherFilterName) {
        const displayTargetName = selectedTeacherFilterName || activeMemberFilter;
        const shortName = displayTargetName.split(' ')[0];
        if (pillKpisLabel) {
          pillKpisLabel.innerHTML = `
            <span class="tab-text-full">Dossiê & KPIs (${shortName})</span>
            <span class="tab-text-mobile">Dossiê</span>
          `;
        }
        if (pillDrilldownLabel) {
          pillDrilldownLabel.innerHTML = `
            <span class="tab-text-full">Raio-X Item a Item</span>
            <span class="tab-text-mobile">Itens</span>
          `;
        }
        if (pillLongitudinalLabel) {
          pillLongitudinalLabel.innerHTML = `
            <span class="tab-text-full">Acompanhamento Geral</span>
            <span class="tab-text-mobile">Quadro</span>
          `;
        }
      } else {
        if (pillKpisLabel) {
          pillKpisLabel.innerHTML = `
            <span class="tab-text-full">Visão Geral & Prioridades</span>
            <span class="tab-text-mobile">Geral</span>
          `;
        }
        if (pillDrilldownLabel) {
          pillDrilldownLabel.innerHTML = `
            <span class="tab-text-full">Visualização por Dimensão</span>
            <span class="tab-text-mobile">Dimensões</span>
          `;
        }
        if (pillLongitudinalLabel) {
          pillLongitudinalLabel.innerHTML = `
            <span class="tab-text-full">Prazos & Turmas (Quadro de Controle)</span>
            <span class="tab-text-mobile">Quadro</span>
          `;
        }
      }

      document.querySelectorAll('.indicators-subtab-pill').forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById(
        currentSubTab === 'kpis' ? 'pillIndKpis' : 
        currentSubTab === 'drilldown' ? 'pillIndDrilldown' : 'pillIndLongitudinal'
      );
      if (activeBtn) activeBtn.classList.add('active');

      // =========================================================================
      // CASO B: COORDENADOR ESPECÍFICO SELECIONADO (RAIO-X INDIVIDUAL)
      // =========================================================================
      if (targetType === 'coordenador' && activeMemberFilter !== 'ALL' && !selectedClassFilterObj) {
        const selectedMember = scopedAvaliandos.find(m => m.name === activeMemberFilter) || 
                               (appState.teamMembers || []).find(m => m.name === activeMemberFilter);
        
        // PILAR 17: Captura observações onde a docente atuou, seja titular, regente compartilhada ou dobrada
        const memberObs = scopedObs.filter(o => 
          o.teacherName === activeMemberFilter ||
          (Array.isArray(o.teachers) && o.teachers.includes(activeMemberFilter)) ||
          (Array.isArray(o.teachersMorning) && o.teachersMorning.includes(activeMemberFilter)) ||
          (Array.isArray(o.teachersAfternoon) && o.teachersAfternoon.includes(activeMemberFilter)) ||
          (o.teacherSynthesis && Object.prototype.hasOwnProperty.call(o.teacherSynthesis, activeMemberFilter))
        );
        memberObs.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

        // PILAR 17: Mapeamento de todas as turmas ativas da docente
        const activeYear = appState.selectedAcademicYear || '2026';
        const teacherClasses = (appState.classes || []).filter(c => 
          (c.academicYear || '2026') === activeYear &&
          (
            (Array.isArray(c.teachers) && c.teachers.includes(activeMemberFilter)) ||
            (Array.isArray(c.teachersMorning) && c.teachersMorning.includes(activeMemberFilter)) ||
            (Array.isArray(c.teachersAfternoon) && c.teachersAfternoon.includes(activeMemberFilter))
          )
        );

        let memberClassDisplay = 'Educação Infantil';
        if (teacherClasses.length > 1) {
          memberClassDisplay = teacherClasses.map(c => {
            const shiftShort = (c.shift || '').toLowerCase().includes('vespertino') ? 'Tarde' : 'Manhã';
            return `${c.name} (${shiftShort})`;
          }).join(' · ');
        } else if (teacherClasses.length === 1) {
          const c = teacherClasses[0];
          const shiftShort = (c.shift || '').toLowerCase().includes('vespertino') ? 'Tarde' : 'Manhã';
          memberClassDisplay = `${c.name} (${shiftShort})`;
        } else {
          memberClassDisplay = selectedMember?.classAssigned || (memberObs[0]?.className) || 'Educação Infantil';
        }

        const memberSchool = selectedMember?.school || (memberObs[0]?.schoolName) || 'Não informada';
        const memberRole = selectedMember?.roleTitle || (targetType === 'coordenador' ? 'Coordenação Pedagógica' : 'Professor(a) de Educação Infantil');
        const memberClass = memberClassDisplay;
        const memberSupervisor = selectedMember?.supervisor || (memberObs[0]?.evaluatedBy) || user.name;

        // Cálculos bimestrais do profissional (média hierárquica de consistência pura)
        const bimData = {};
        const bimSingleStats = {};
        bimesters.forEach(bim => {
          const obs = memberObs.find(o => o.bimester === bim);
          if (obs) {
            const obsStats = calculateSingleObservationStats(obs, activeSections);
            bimSingleStats[bim] = obsStats;
            const pct = obsStats.overall && obsStats.overall.score !== null ? obsStats.overall.score : 0;
            bimData[bim] = {
              pct: pct,
              categoryPct: obsStats.overall ? obsStats.overall.categoryPct : null,
              date: obs.date,
              materialDim: obs.synthesisMaterialDimension || null,
              materialText: obs.synthesisPredominant || 'Não informado',
              obsId: obs.id
            };
          }
        });

        // Balanço geral de critérios
        let countUp = 0;
        let countStable = 0;
        let countAlert = 0;
        let countTotalCriteria = 0;

        activeSections.forEach(sec => {
          sec.subSections.forEach(sub => {
            sub.criteria.forEach(crit => {
              if (typeof isSpecialMaterialCriterion === 'function' && isSpecialMaterialCriterion(crit)) return;
              countTotalCriteria++;
              const responsesByBim = {};
              bimesters.forEach(bim => {
                const obs = memberObs.find(o => o.bimester === bim);
                if (obs && obs.responses && obs.responses[crit.id]) {
                  responsesByBim[bim] = obs.responses[crit.id];
                }
              });
              const trend = calculateCriterionTrend(responsesByBim, crit);
              if (trend.cssClass === 'badge-trend-up') countUp++;
              else if (trend.cssClass === 'badge-trend-stable') countStable++;
              else if (trend.cssClass === 'badge-trend-alert' || trend.cssClass === 'badge-trend-down') countAlert++;
            });
          });
        });

        // Dados da Escala de Materiais do Docente
        const lastObs = memberObs.length > 0 ? memberObs[memberObs.length - 1] : null;
        const matLevel = (lastObs && lastObs.synthesisMaterialDimension) ? Number(lastObs.synthesisMaterialDimension) : null;
        
        let matColor = 'var(--text-secondary)';
        let matBg = '#F8FAFC';
        let matBorder = '#E2E8F0';
        let matTag = 'Sem registro';
        
        if (matLevel === 4) {
          matColor = 'var(--green)';
          matBg = '#F0FDF4';
          matBorder = '#BBF7D0';
          matTag = 'Uso Rico e Autônomo';
        } else if (matLevel === 3) {
          matColor = '#0284C7';
          matBg = '#F0F9FF';
          matBorder = '#BAE6FD';
          matTag = 'Materiais Diversificados';
        } else if (matLevel === 2) {
          matColor = 'var(--yellow)';
          matBg = '#FFFBEB';
          matBorder = '#FDE68A';
          matTag = 'Folhas Estruturadas';
        } else if (matLevel === 1) {
          matColor = 'var(--red)';
          matBg = '#FEF2F2';
          matBorder = '#FECACA';
          matTag = 'Folhas Pré-prontas';
        }

        const levelObj = (typeof SYNTHESIS_LEVELS !== 'undefined') ? SYNTHESIS_LEVELS.find(l => l.level === matLevel) : null;
        const matText = (lastObs && lastObs.synthesisPredominant) 
          ? lastObs.synthesisPredominant 
          : (levelObj ? levelObj.title.replace(/^Nível \d+:\s*/i, '') : 'Nenhum registro de uso de materiais');
        const matFullDesc = levelObj ? `${levelObj.title}: ${levelObj.desc}` : matText;

        let indHtml = `
          <div id="indicatorsSectionKPIs" style="display:${currentSubTab === 'kpis' ? 'block' : 'none'};">
            <!-- Cabeçalho limpo do Dossiê Individual (estilo Setup) -->
            <div class="ind-dossier-header">
              <button type="button" class="btn-back-arrow" onclick="clearTeacherLongitudinalFilter()" aria-label="Voltar para visão geral" title="Voltar para visão geral">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              <div style="min-width:0; flex:1;">
                <h2 class="ind-dossier-name">${activeMemberFilter}</h2>
                <div class="ind-dossier-meta">
                  ${memberSchool} · ${memberClassDisplay}${teacherClasses.length > 1 ? ' <span class="badge-hallmark-accent" style="margin-left:4px;">Dobra de Turno</span>' : ''}
                </div>
              </div>
            </div>

            <!-- Card único de evolução bimestral e síntese -->
            <div class="ind-surface-card ind-dossier-summary-card">
              <div class="ind-dossier-bims-grid">
                ${bimesters.map((bim, idx) => {
                  const bData = bimData[bim];
                  const hasData = Boolean(bData);
                  const pct = hasData ? bData.pct : null;
                  const isMissed = !hasData && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(bim, null, activeYear);
                  const bimBand = hasData && typeof getConsistencyBand === 'function' ? getConsistencyBand(pct) : null;
                  const color = !hasData ? (isMissed ? 'var(--red)' : 'var(--ink-subtle)') : (bimBand ? bimBand.color : (pct >= 75 ? 'var(--green)' : pct >= 50 ? 'var(--yellow)' : 'var(--red)'));
                  const bg = !hasData ? (isMissed ? '#FEF2F2' : 'var(--bg-ground)') : (bimBand ? bimBand.bgColor : (pct >= 75 ? 'var(--sem-green-bg)' : pct >= 50 ? 'var(--sem-amber-bg)' : 'var(--sem-red-bg)'));
                  const border = !hasData ? (isMissed ? '#FECACA' : 'var(--border-rule)') : (bimBand ? bimBand.borderColor : (pct >= 75 ? 'var(--sem-green-border)' : pct >= 50 ? 'var(--sem-amber-border)' : 'var(--sem-red-border)'));
                  const valLabel = hasData ? `${pct}%` : (isMissed ? 'Não realiz.' : '—');
                  const titleText = hasData ? `${bim}: ${pct}%` : (isMissed ? `${bim}: Não realizada (período encerrado · excluída dos índices)` : `${bim}: Sem registro`);
                  return `
                    <div class="ind-dossier-bim-cell" style="background:${bg}; border-color:${border};" title="${titleText}">
                      <span class="ind-dossier-bim-label">${idx + 1}º Bim</span>
                      <span class="ind-dossier-bim-val" style="color:${color}; ${isMissed ? 'font-size:11px; font-weight:700;' : ''}">${valLabel}</span>
                    </div>
                  `;
                }).join('')}
              </div>
              <div class="ind-dossier-foot">
                <div class="ind-dossier-trends">
                  <span class="badge-trend-up">${renderTrendIconSvg('badge-trend-up')} ${countUp} progrediram</span>
                  <span class="badge-trend-stable">${renderTrendIconSvg('badge-trend-stable')} ${countStable} consolidados</span>
                  <span class="badge-trend-down">${renderTrendIconSvg('badge-trend-alert')} ${countAlert} atenção</span>
                </div>
                ${matLevel ? `<div class="ind-dossier-mat-tag" style="color:${matColor};">Materiais: Nível ${matLevel}/4 · ${matTag}</div>` : ''}
              </div>
            </div>
          </div>

          <div id="indicatorsSectionDrilldown" style="display:${currentSubTab === 'drilldown' ? 'block' : 'none'};">
        `;

        if (memberObs.length === 0) {
          indHtml += `
            <div class="ind-surface-card" style="text-align:center; padding:28px 18px;">
              <div style="font-size:15px; font-weight:700; color:var(--ink-primary); margin-bottom:6px;">
                Nenhuma observação finalizada
              </div>
              <p style="font-size:13px; color:var(--ink-muted); max-width:440px; margin:0 auto 14px auto;">
                Finalize uma observação para iniciar o acompanhamento longitudinal item a item.
              </p>
              <button class="btn btn-primary" onclick="handleNewObsButtonClick()">Nova observação</button>
            </div>
          `;
        } else {
          // Cascata em 3 Níveis para o Raio-X Individual (Dimensão -> Subdimensão -> Variáveis)
          activeSections.forEach((sec, sIdx) => {
            const dimKey = `rx_dim_${sIdx}`;
            const isDimOpen = Boolean(appState.expandedDrilldowns[dimKey]);

            const dimBimScores = {};
            bimesters.forEach(bim => {
              const obsStats = bimSingleStats[bim];
              const dStat = obsStats && obsStats.dims ? obsStats.dims[sIdx] : null;
              if (dStat && dStat.score !== null) dimBimScores[bim] = dStat.score;
            });

            const dimBimPills = bimesters.map(b => {
              const shortName = b.replace(/º? Bimestre$/, 'º').replace(/ºº/g, 'º');
              const val = dimBimScores[b];
              if (val !== undefined) {
                const band = typeof getConsistencyBand === 'function' ? getConsistencyBand(val) : null;
                const col = band ? band.inkColor : (val >= 75 ? 'var(--sem-green-ink)' : val >= 50 ? 'var(--sem-amber-ink)' : 'var(--sem-red-ink)');
                const bg = band ? band.bgColor : (val >= 75 ? 'var(--sem-green-bg)' : val >= 50 ? 'var(--sem-amber-bg)' : 'var(--sem-red-bg)');
                return `<div class="ind-rx-bim-pill" style="background:${bg}; color:${col};">${shortName}: ${val}%</div>`;
              }
              return `<div class="ind-rx-bim-pill is-empty">${shortName}: —</div>`;
            }).join('');

            indHtml += `
              <div class="drilldown-group">
                <div class="drilldown-header ${isDimOpen ? 'expanded' : ''}" onclick="toggleDrilldown('${dimKey}')">
                  <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:0;">
                    ${renderChevronSvg(isDimOpen)}
                    <div style="min-width:0;">
                      <div style="font-size:14.5px; font-weight:700; color:var(--ink-primary); line-height:1.3;">
                        ${sIdx + 1}. ${(sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim()}
                      </div>
                    </div>
                  </div>
                  <div class="drilldown-bim-grid">
                    ${dimBimPills}
                  </div>
                </div>

                <div class="drilldown-content ${isDimOpen ? 'show' : ''}">
            `;

            sec.subSections.forEach((sub, subIdx) => {
              const subKey = `rx_sub_${sIdx}_${subIdx}`;
              const isSubOpen = Boolean(appState.expandedDrilldowns[subKey]);

              const subBimScores = {};
              bimesters.forEach(bim => {
                const obsStats = bimSingleStats[bim];
                const subStat = obsStats && obsStats.dims && obsStats.dims[sIdx] && obsStats.dims[sIdx].subSections ? obsStats.dims[sIdx].subSections[subIdx] : null;
                if (subStat && subStat.score !== null) subBimScores[bim] = subStat.score;
              });

              const subBimPills = bimesters.map(b => {
                const shortName = b.replace(/º? Bimestre$/, 'º').replace(/ºº/g, 'º');
                const val = subBimScores[b];
                if (val !== undefined) {
                  const band = typeof getConsistencyBand === 'function' ? getConsistencyBand(val) : null;
                  const col = band ? band.inkColor : (val >= 75 ? 'var(--sem-green-ink)' : val >= 50 ? 'var(--sem-amber-ink)' : 'var(--sem-red-ink)');
                  const bg = band ? band.bgColor : (val >= 75 ? 'var(--sem-green-bg)' : val >= 50 ? 'var(--sem-amber-bg)' : 'var(--sem-red-bg)');
                  return `<div class="ind-rx-bim-pill" style="background:${bg}; color:${col};">${shortName}: ${val}%</div>`;
                }
                return `<div class="ind-rx-bim-pill is-empty">${shortName}: —</div>`;
              }).join('');

              indHtml += `
                <div class="drilldown-subgroup">
                  <div class="drilldown-subheader ${isSubOpen ? 'expanded' : ''}" onclick="toggleDrilldown('${subKey}')">
                    <div style="display:flex; align-items:center; gap:8px; flex:1; min-width:0;">
                      ${renderChevronSvg(isSubOpen)}
                      <div style="min-width:0;">
                        <div style="font-size:13px; font-weight:700; color:var(--ink-primary); line-height:1.3;">
                          ${sub.id} ${(sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim()}
                        </div>
                      </div>
                    </div>
                    <div class="drilldown-bim-grid">
                      ${subBimPills}
                    </div>
                  </div>

                  <div class="drilldown-subcontent ${isSubOpen ? 'show' : ''}">
              `;

              let tableRowsHtml = '';
              let mobileCardsHtml = '';

              sub.criteria.forEach((crit) => {
                if (typeof isSpecialMaterialCriterion === 'function' && isSpecialMaterialCriterion(crit)) return;
                const responsesByBim = {};
                const commentsByBim = [];

                bimesters.forEach(bim => {
                  const obs = memberObs.find(o => o.bimester === bim);
                  if (obs) {
                    const r = obs.responses ? obs.responses[crit.id] : null;
                    if (r) responsesByBim[bim] = r;

                    const cText = (obs.criterionComments && obs.criterionComments[crit.id]) || (obs.notes && obs.notes[crit.id]);
                    if (cText && cText.trim() !== '') {
                      commentsByBim.push({
                        bimester: bim,
                        date: obs.date,
                        comment: cText.trim()
                      });
                    }
                  }
                });

                const trend = calculateCriterionTrend(responsesByBim, crit);

                const renderBimCell = (bimName) => {
                  const r = responsesByBim[bimName];
                  if (!r) return `<td style="text-align:center; color:var(--ink-subtle);">—</td>`;
                  if (typeof formatCriterionResponseMeta === 'function') {
                    const meta = formatCriterionResponseMeta(r, crit, targetType === 'coordenador');
                    const styleMap = {
                      'is-consistent': 'background:var(--sem-green-bg); color:var(--sem-green-ink);',
                      'is-partial': 'background:var(--sem-amber-bg); color:var(--sem-amber-ink);',
                      'is-notdone': 'background:var(--sem-red-bg); color:var(--sem-red-ink);',
                      'is-na': 'background:var(--bg-surface-subtle); color:var(--ink-muted);'
                    };
                    const stStyle = styleMap[meta.badgeClass] || 'background:var(--bg-surface-subtle); color:var(--ink-muted);';
                    const cellLabel = meta.badgeClass === 'is-na' ? 'N/A' : meta.label;
                    return `<td style="text-align:center;"><span style="${stStyle} padding:3px 7px; border-radius:4px; font-weight:700; font-size:11px;">${cellLabel}</span></td>`;
                  }
                  if (r === 'consistent') return `<td style="text-align:center;"><span style="background:var(--sem-green-bg); color:var(--sem-green-ink); padding:3px 7px; border-radius:4px; font-weight:700; font-size:11px;">Consistente</span></td>`;
                  if (r === 'partial') return `<td style="text-align:center;"><span style="background:var(--sem-amber-bg); color:var(--sem-amber-ink); padding:3px 7px; border-radius:4px; font-weight:700; font-size:11px;">Parcial</span></td>`;
                  if (r === 'not_done') return `<td style="text-align:center;"><span style="background:var(--sem-red-bg); color:var(--sem-red-ink); padding:3px 7px; border-radius:4px; font-weight:700; font-size:11px;">Não realizado</span></td>`;
                  if (r === 'na') return `<td style="text-align:center;"><span style="background:var(--bg-surface-subtle); color:var(--ink-muted); padding:3px 7px; border-radius:4px; font-weight:700; font-size:11px;">N/A</span></td>`;
                  return `<td style="text-align:center;">—</td>`;
                };

                tableRowsHtml += `
                  <tr>
                    <td style="line-height:1.4;">
                      <strong style="color:var(--ink-primary);">[${crit.id}]</strong> ${crit.text}
                      ${commentsByBim.length > 0 ? `
                        <div style="margin-top:6px; font-size:11px; background:var(--sem-amber-bg); border-left:3px solid var(--yellow); padding:4px 8px; border-radius:4px; color:var(--sem-amber-ink);">
                          ${commentsByBim.map(cb => `<div><strong>${cb.bimester} (${formatDateBR(cb.date)}):</strong> "${cb.comment}"</div>`).join('')}
                        </div>
                      ` : ''}
                    </td>
                    ${renderBimCell('1º Bimestre')}
                    ${renderBimCell('2º Bimestre')}
                    ${renderBimCell('3º Bimestre')}
                    ${renderBimCell('4º Bimestre')}
                    <td style="text-align:center;">
                      <span class="${trend.cssClass}">
                        ${trend.icon} ${trend.text}
                      </span>
                    </td>
                  </tr>
                `;

                const mobileBimStrip = bimesters.map(bimName => {
                  const r = responsesByBim[bimName];
                  const shortName = bimName.replace(/º? Bimestre$/, 'º').replace(/ºº/g, 'º');
                  if (!r) {
                    return `
                      <div class="rx-bimester-cell">
                        <div style="font-size:10px; font-weight:600; color:var(--ink-muted);">${shortName}</div>
                        <div style="font-size:11px; color:var(--ink-subtle);">—</div>
                      </div>
                    `;
                  }
                  let bg = 'var(--bg-surface-subtle)';
                  let text = 'N/A';
                  let col = 'var(--ink-muted)';
                  if (typeof formatCriterionResponseMeta === 'function') {
                    const meta = formatCriterionResponseMeta(r, crit, targetType === 'coordenador');
                    text = meta.shortLabel;
                    if (meta.badgeClass === 'is-consistent') { bg = 'var(--sem-green-bg)'; col = 'var(--sem-green-ink)'; }
                    else if (meta.badgeClass === 'is-partial') { bg = 'var(--sem-amber-bg)'; col = 'var(--sem-amber-ink)'; }
                    else if (meta.badgeClass === 'is-notdone') { bg = 'var(--sem-red-bg)'; col = 'var(--sem-red-ink)'; }
                  } else {
                    if (r === 'consistent') { bg = 'var(--sem-green-bg)'; text = 'Consist.'; col = 'var(--sem-green-ink)'; }
                    else if (r === 'partial') { bg = 'var(--sem-amber-bg)'; text = 'Parcial'; col = 'var(--sem-amber-ink)'; }
                    else if (r === 'not_done') { bg = 'var(--sem-red-bg)'; text = 'Não realiz.'; col = 'var(--sem-red-ink)'; }
                  }
                  return `
                    <div class="rx-bimester-cell" style="background:${bg}; border-color:transparent;">
                      <div style="font-size:10px; font-weight:700; color:${col};">${shortName}</div>
                      <div style="font-size:10px; font-weight:700; color:${col};">${text}</div>
                    </div>
                  `;
                }).join('');

                mobileCardsHtml += `
                  <div class="rx-criterion-card ind-rx-clean-card">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                      <div style="font-size:13px; font-weight:600; color:var(--ink-primary); line-height:1.4; flex:1;">
                        <strong style="color:var(--brand-primary);">[${crit.id}]</strong> ${crit.text}
                      </div>
                      <span class="${trend.cssClass}" style="flex-shrink:0;">${trend.icon}</span>
                    </div>

                    <div class="rx-bimesters-grid" style="margin-top:8px;">
                      ${mobileBimStrip}
                    </div>

                    ${commentsByBim.length > 0 ? `
                      <div style="margin-top:6px; font-size:11px; background:var(--sem-amber-bg); border-left:3px solid var(--yellow); padding:6px 8px; border-radius:4px; color:var(--sem-amber-ink); line-height:1.4;">
                        ${commentsByBim.map(cb => `<div style="margin-bottom:2px;"><strong>${cb.bimester} (${formatDateBR(cb.date)}):</strong> "${cb.comment}"</div>`).join('')}
                      </div>
                    ` : ''}
                  </div>
                `;
              });

              indHtml += `
                    <div class="rx-table-view">
                      <div style="overflow-x:auto;">
                        <table class="data-table" style="font-size:12px; margin-bottom:8px;">
                          <thead>
                            <tr>
                              <th style="min-width:260px;">Critério Avaliativo</th>
                              <th style="text-align:center; width:110px;">1º Bimestre</th>
                              <th style="text-align:center; width:110px;">2º Bimestre</th>
                              <th style="text-align:center; width:110px;">3º Bimestre</th>
                              <th style="text-align:center; width:110px;">4º Bimestre</th>
                              <th style="text-align:center; width:140px;">Tendência</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${tableRowsHtml}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div class="rx-cards-view">
                      ${mobileCardsHtml}
                    </div>
                  </div>
                </div>
              `;
            });

            indHtml += `
                </div>
              </div>
            `;
          });
        }

        indHtml += `
          </div>

          <div id="indicatorsSectionLongitudinal" style="display:${currentSubTab === 'longitudinal' ? 'block' : 'none'};">
            <div class="ind-surface-card" style="text-align:center; padding:28px 18px;">
              <div style="font-size:15px; font-weight:700; color:var(--ink-primary); margin-bottom:6px;">
                Você está vendo o raio-x de ${activeMemberFilter}
              </div>
              <p style="font-size:13px; color:var(--ink-muted); max-width:440px; margin:0 auto 14px auto;">
                Volte à visão geral para consultar o quadro de cobertura de todas as turmas e docentes.
              </p>
              <button class="btn btn-primary" onclick="clearTeacherLongitudinalFilter()">
                Ver cobertura geral
              </button>
            </div>
          </div>
        `;

        container.innerHTML = indHtml;
        updateMobileIndicatorsActiveBadge();
        return;
      }

      // =========================================================================
      // CASO A: VISÃO GERAL PANORÂMICA (PILAR 3: BENCHMARK DUAL)
      // =========================================================================

      // 2. Computação Hierárquica Dupla: Escopo Selecionado vs. Benchmark Ativo
      const totalValidResp = scopeHierarchy.totalValid;
      const totalPts = scopeHierarchy.totalPts;
      const totalNA = scopeHierarchy.totalNA;
      const totalAvaliandos = scopedAvaliandos.length;

      // =========================================================================
      // PILAR 7: CÁLCULO ESTRUTURADO DOS 4 KPIS DECISÓRIOS (EXTINÇÃO DE MÉTRICAS CARTORIAIS)
      // =========================================================================

      // 1. KPI 1: ÍNDICE DE CONSISTÊNCIA GERAL (Média Hierárquica de Consistência Pura · Caminho B)
      const overallPercent = scopeHierarchy.score !== undefined && scopeHierarchy.score !== null ? scopeHierarchy.score : null;
      const overallBand = typeof getConsistencyBand === 'function' ? getConsistencyBand(overallPercent) : null;
      const overallColor = overallBand ? overallBand.color : (overallPercent === null ? 'var(--text-secondary)' : (overallPercent >= 75 ? 'var(--green)' : overallPercent >= 50 ? 'var(--yellow)' : 'var(--red)'));
      const overallLabel = overallBand ? overallBand.label : (overallPercent === null ? 'Sem Observações Finalizadas' : (overallPercent >= 75 ? 'Consistência Forte' : overallPercent >= 50 ? 'Atenção Necessária' : 'Alerta de Fragilidade'));
      const overallDisplay = overallPercent !== null ? `${overallPercent}%` : '—';

      // 2. KPI 2: COBERTURA NO BIMESTRE CORRENTE (DESTAQUE MÁXIMO DO PILAR 7)
      const currentBimester = getCurrentSchoolBimester();
      const currentBimNumMatch = currentBimester.match(/([1-4])/);
      const currentBimNum = currentBimNumMatch ? currentBimNumMatch[1] : '1';

      let totalEntitiesCount = 0;
      let evaluatedEntitiesCurrentBim = 0;
      let pendingEntitiesCurrentBim = 0;
      let coverageCurrentBimPct = 0;
      let kpiCoverageTitle = `Cobertura · ${currentBimester}`;
      let kpiCoverageSubtitle = '';
      let kpiCoverageBorderColor = 'var(--primary)';

      // 3. KPI 3: META DO CICLO ANUAL (Avanço Longitudinal: Meta 4 Observações por Turma)
      let totalAnnualTargetObs = 0;
      let completedAnnualObs = scopedObs.length;
      let annualCycleProgressPct = 0;
      let entitiesStartedCycleCount = 0;
      let kpiCycleTitle = 'Meta do Ciclo Anual';
      let kpiCycleSubtitle = '';

      let scopedClasses = [];
      let indSchools = targetSchoolsInFocus;
      indSchools.forEach(uName => {
        scopedClasses = scopedClasses.concat(getClassesForSchool(uName));
      });
      if (selectedClassFilterObj) {
        const targetClsLower = selectedClassFilterObj.name.trim().toLowerCase();
        const targetSchLower = (selectedClassFilterObj.school || '').trim().toLowerCase();
        scopedClasses = scopedClasses.filter(c => {
          const cSch = (c.school || c.schoolName || '').trim().toLowerCase();
          return (c.name || '').trim().toLowerCase() === targetClsLower &&
            (!targetSchLower || !cSch || cSch === targetSchLower);
        });
        scopedObs = effectiveScopedObs;
      } else if (selectedTeacherFilterName) {
        scopedObs = effectiveScopedObs;
      }

      if (targetType === 'professora') {
        totalEntitiesCount = scopedClasses.length;

        // Turmas com observação finalizada no bimestre corrente
        evaluatedEntitiesCurrentBim = scopedClasses.filter(cls => {
          const cleanClassName = (cls.name || '').trim().toLowerCase();
          return scopedObs.some(o => {
            if (o.status !== 'finalized' && o.status !== 'concluida') return false;
            if (!o.className || o.className.trim().toLowerCase() !== cleanClassName) return false;
            const obsBimMatch = (o.bimester || '').match(/([1-4])/);
            return obsBimMatch && obsBimMatch[1] === currentBimNum;
          });
        }).length;

        pendingEntitiesCurrentBim = Math.max(0, totalEntitiesCount - evaluatedEntitiesCurrentBim);
        coverageCurrentBimPct = totalEntitiesCount > 0 ? Math.round((evaluatedEntitiesCurrentBim / totalEntitiesCount) * 100) : 0;

        // Turmas que possuem pelo menos 1 observação no ano letivo (ciclo iniciado)
        entitiesStartedCycleCount = scopedClasses.filter(cls => {
          const cleanClassName = (cls.name || '').trim().toLowerCase();
          return scopedObs.some(o => {
            if (o.status !== 'finalized' && o.status !== 'concluida') return false;
            return o.className && o.className.trim().toLowerCase() !== cleanClassName;
          });
        }).length;

        totalAnnualTargetObs = totalEntitiesCount * 4; // 4 bimestres obrigatórios
        annualCycleProgressPct = totalAnnualTargetObs > 0 ? Math.round((completedAnnualObs / totalAnnualTargetObs) * 100) : 0;

        kpiCoverageTitle = `Cobertura Turmas · ${currentBimester}`;
        if (totalEntitiesCount === 0) {
          kpiCoverageSubtitle = 'Nenhuma turma mapeada';
          kpiCoverageBorderColor = 'var(--text-secondary)';
        } else if (pendingEntitiesCurrentBim === 0) {
          kpiCoverageSubtitle = '100% das turmas concluídas';
          kpiCoverageBorderColor = 'var(--green)';
        } else {
          kpiCoverageSubtitle = `${pendingEntitiesCurrentBim} turma(s) pendente(s)`;
          kpiCoverageBorderColor = coverageCurrentBimPct >= 50 ? 'var(--yellow)' : 'var(--red)';
        }

        kpiCycleSubtitle = `${entitiesStartedCycleCount} de ${totalEntitiesCount} turmas com ciclo iniciado`;
      } else {
        // Escopo de Coordenação Pedagógica (Formadores)
        totalEntitiesCount = scopedAvaliandos.length;
        evaluatedEntitiesCurrentBim = scopedAvaliandos.filter(av => {
          const cleanAvName = (av.name || '').trim().toLowerCase();
          return scopedObs.some(o => {
            if (o.status !== 'finalized' && o.status !== 'concluida') return false;
            if (!o.teacherName || o.teacherName.trim().toLowerCase() !== cleanAvName) return false;
            const obsBimMatch = (o.bimester || '').match(/([1-4])/);
            return obsBimMatch && obsBimMatch[1] === currentBimNum;
          });
        }).length;

        pendingEntitiesCurrentBim = Math.max(0, totalEntitiesCount - evaluatedEntitiesCurrentBim);
        coverageCurrentBimPct = totalEntitiesCount > 0 ? Math.round((evaluatedEntitiesCurrentBim / totalEntitiesCount) * 100) : 0;

        entitiesStartedCycleCount = scopedAvaliandos.filter(av => {
          const cleanAvName = (av.name || '').trim().toLowerCase();
          return scopedObs.some(o => {
            if (o.status !== 'finalized' && o.status !== 'concluida') return false;
            return o.teacherName && o.teacherName.trim().toLowerCase() === cleanAvName;
          });
        }).length;

        totalAnnualTargetObs = totalEntitiesCount * 4;
        annualCycleProgressPct = totalAnnualTargetObs > 0 ? Math.round((completedAnnualObs / totalAnnualTargetObs) * 100) : 0;

        kpiCoverageTitle = `Cobertura Coord. · ${currentBimester}`;
        if (totalEntitiesCount === 0) {
          kpiCoverageSubtitle = 'Nenhuma coordenação vinculada';
          kpiCoverageBorderColor = 'var(--text-secondary)';
        } else if (pendingEntitiesCurrentBim === 0) {
          kpiCoverageSubtitle = '100% das coordenadoras atendidas';
          kpiCoverageBorderColor = 'var(--green)';
        } else {
          kpiCoverageSubtitle = `${pendingEntitiesCurrentBim} coord. pendente(s)`;
          kpiCoverageBorderColor = coverageCurrentBimPct >= 50 ? 'var(--yellow)' : 'var(--red)';
        }

        kpiCycleSubtitle = `${entitiesStartedCycleCount} de ${totalEntitiesCount} coord. com ciclo iniciado`;
      }

      // 4. KPI 4: DIMENSÃO PRIORITÁRIA DE INTERVENÇÃO (Gargalo Pedagógico da UE / Polo)
      let lowestDimTitle = '—';
      let lowestDimPct = null;
      let lowestDimDelta = null;
      let lowestDimColor = 'var(--text-secondary)';
      let lowestDimSubtitle = 'Sem dados suficientes';

      if (scopeHierarchy.dims && scopeHierarchy.dims.length > 0) {
        let minScore = 999;
        let candidateDim = null;
        let candidateIdx = -1;

        scopeHierarchy.dims.forEach((d, idx) => {
          if (d.score !== null && d.score !== undefined) {
            const score = d.score;
            if (score < minScore) {
              minScore = score;
              candidateDim = d;
              candidateIdx = idx;
            }
          }
        });

        if (candidateDim) {
          lowestDimPct = minScore;
          lowestDimColor = typeof getConsistencyBand === 'function'
            ? getConsistencyBand(lowestDimPct).color
            : (lowestDimPct >= 75 ? 'var(--green)' : (lowestDimPct >= 50 ? 'var(--yellow)' : 'var(--red)'));
          
          const cleanDimTitle = (candidateDim.title || '')
            .replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '')
            .trim();
          lowestDimTitle = `${candidateIdx + 1}. ${cleanDimTitle}`;

          // Delta em relação ao benchmark ativo (Rede ou Respectivo Polo)
          const benchCandidate = (benchmarkHierarchy.dims && benchmarkHierarchy.dims[candidateIdx]) ? benchmarkHierarchy.dims[candidateIdx] : null;
          if (benchCandidate && benchCandidate.score !== null && benchCandidate.score !== undefined) {
            lowestDimDelta = lowestDimPct - benchCandidate.score;
          }

          if (lowestDimPct >= ((typeof CONSISTENCY_THRESHOLDS !== 'undefined' && CONSISTENCY_THRESHOLDS.strong) ? CONSISTENCY_THRESHOLDS.strong : 75)) {
            lowestDimSubtitle = 'Todas as dimensões consistentes';
          } else {
            lowestDimSubtitle = lowestDimDelta !== null 
              ? `${lowestDimDelta > 0 ? '+' : ''}${lowestDimDelta}% vs. ${benchmarkLabelText}`
              : 'Pauta prioritária para formação';
          }
        }
      }

      // Renderiza Tabela Executiva de UEs quando escopo consolidado (Rede ou Polo) para Núcleo ou Formadora
      let executiveUETableHtml = '';
      if ((rawUnitFilter === 'ALL' || rawUnitFilter === 'REDE' || isPoloFocus || isRedeConsolidated) && (isNucleoEI(user) || user.roleKey === 'formador')) {
        const currentBim = getCurrentSchoolBimester();
        const currentBimNum = parseInt((currentBim.match(/([1-4])/) || [null, '1'])[1], 10);

        if (targetType === 'coordenador') {
          // =========================================================================
          // TABELA EXECUTIVA INSTITUCIONAL DE POLOS REGIONAIS (COORDENADORAS)
          // =========================================================================
          const polosList = (appState.polos || []).map(p => p.name).sort();
          let rowsHtml = '';
          polosList.forEach(pName => {
            const poloUnits = (appState.units || []).filter(u => {
              if (!u.polo) return false;
              const up = u.polo.trim().toLowerCase();
              const tp = pName.trim().toLowerCase();
              return up === tp || up.includes(tp) || tp.includes(up);
            }).map(u => u.name);

            const poloCoords = (appState.teamMembers || []).filter(m => 
              m.roleKey === 'coordenador' && m.school && poloUnits.includes(m.school)
            );

            const poloObs = (appState.observations || []).filter(o => 
              (o.status === 'finalized' || o.status === 'concluida') &&
              o.evaluatedType === 'coordenador' &&
              o.schoolName && poloUnits.includes(o.schoolName)
            );

            const evalCurrentBim = poloCoords.filter(c => {
              return poloObs.some(o => {
                if (o.teacherName !== c.name) return false;
                const bMatch = (o.bimester || '').match(/([1-4])/);
                return bMatch && parseInt(bMatch[1], 10) === currentBimNum;
              });
            }).length;

            const covPct = poloCoords.length > 0 ? Math.round((evalCurrentBim / poloCoords.length) * 100) : 0;
            const covColor = covPct >= 80 ? 'var(--green)' : (covPct >= 50 ? 'var(--yellow)' : 'var(--red)');

            const pHierarchy = calculateHierarchyStats(poloObs, activeSections);
            const pScore = pHierarchy.score !== undefined ? pHierarchy.score : null;
            const pScoreColor = typeof getConsistencyBand === 'function' ? getConsistencyBand(pScore).color : (pScore === null ? 'var(--text-secondary)' : (pScore >= 75 ? 'var(--green)' : pScore >= 50 ? 'var(--yellow)' : 'var(--red)'));

            rowsHtml += `
              <tr>
                <td>
                  <strong style="color:var(--primary-dark); font-size:13px;">${pName}</strong>
                  <div style="font-size:11px; color:var(--text-secondary);">${poloUnits.length} unidade(s) vinculada(s)</div>
                </td>
                <td>${poloCoords.length} coordenadora(s)</td>
                <td>
                  <div style="display:flex; align-items:center; gap:8px;">
                    <strong style="color:${covColor}; font-size:13px;">${evalCurrentBim} de ${poloCoords.length} (${covPct}%)</strong>
                    <div style="width:50px; height:6px; background:#F1F5F9; border-radius:3px; overflow:hidden;">
                      <div style="width:${covPct}%; height:100%; background:${covColor};"></div>
                    </div>
                  </div>
                </td>
                <td>
                  <strong style="color:${pScoreColor}; font-size:13px;">${pScore !== null ? pScore + '%' : '—'}</strong>
                  <span style="font-size:11px; color:var(--text-secondary);">(${poloObs.length} obs.)</span>
                </td>
                <td style="text-align:right;">
                  <button type="button" class="btn btn-secondary" style="font-size:11px; padding:4px 8px; font-weight:700;" onclick="focusUnitFilter('${pName.replace(/'/g, "\\'")}')">
                    Focar Polo ➔
                  </button>
                </td>
              </tr>
            `;
          });

          executiveUETableHtml = `
            <div class="ue-executive-table-wrap">
              <div class="ue-executive-table-header">
                <div>
                  <div style="display:flex; align-items:center; gap:6px;">
                    <svg class="btn-icon-sm" style="color:var(--primary);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon>
                      <line x1="8" y1="2" x2="8" y2="18"></line>
                      <line x1="16" y1="6" x2="16" y2="22"></line>
                    </svg>
                    <h4 style="font-size:15px; font-weight:800; color:var(--primary-dark); margin:0;">
                      Cobertura e Consistência por Polo Regional · ${currentBim}
                    </h4>
                  </div>
                  <p style="font-size:12px; color:var(--text-secondary); margin:2px 0 0 0;">
                    Acompanhamento territorial consolidado das coordenadoras pedagógicas por polo
                  </p>
                </div>
              </div>
              <div style="overflow-x:auto;">
                <table class="ue-executive-table">
                  <thead>
                    <tr>
                      <th>Polo Regional</th>
                      <th>Coordenadoras</th>
                      <th>Cobertura no Bimestre</th>
                      <th>Consistência Geral</th>
                      <th style="text-align:right;">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rowsHtml}
                  </tbody>
                </table>
              </div>
            </div>
          `;
        } else {
          // Lógica para docentes: usa escolas do recorte ativo (meu polo, outro polo ou rede completa)
          const uesList = targetSchoolsInFocus.length > 0
            ? targetSchoolsInFocus
            : ((user.roleKey === 'formador') ? availableUnits : (appState.units || []).map(u => u.name));

          let rowsHtml = '';
          uesList.forEach(uName => {
            const uClasses = getClassesForSchool(uName);
            const uObs = (appState.observations || []).filter(o => 
              (o.status === 'finalized' || o.status === 'concluida') && o.schoolName === uName
            );

            // Turmas avaliadas no bimestre corrente
            const evalCurrentBim = uClasses.filter(cls => {
              const cleanClassName = (cls.name || '').trim().toLowerCase();
              return uObs.some(o => {
                if (!o.className || o.className.trim().toLowerCase() !== cleanClassName) return false;
                const bMatch = (o.bimester || '').match(/([1-4])/);
                return bMatch && parseInt(bMatch[1], 10) === currentBimNum;
              });
            }).length;

            const covPct = uClasses.length > 0 ? Math.round((evalCurrentBim / uClasses.length) * 100) : 0;
            const covColor = covPct >= 80 ? 'var(--green)' : (covPct >= 50 ? 'var(--yellow)' : 'var(--red)');

            // Consistência da UE
            const uHierarchy = calculateHierarchyStats(uObs, activeSections);
            const uScore = uHierarchy.score !== undefined ? uHierarchy.score : null;
            const uScoreColor = typeof getConsistencyBand === 'function' ? getConsistencyBand(uScore).color : (uScore === null ? 'var(--text-secondary)' : (uScore >= 75 ? 'var(--green)' : uScore >= 50 ? 'var(--yellow)' : 'var(--red)'));

            const uObj = (appState.units || []).find(u => u.name === uName);
            const uPolo = uObj?.polo || '—';
            const uCoord = (appState.teamMembers || []).find(m =>
              m.roleKey === 'coordenador' && ((uObj && uObj.id && m.escolaId === uObj.id) || m.school === uName)
            );
            const coordName = uCoord ? uCoord.name : 'Coordenação não atribuída';
            const benchScorePreview = (benchmarkHierarchy && benchmarkHierarchy.score !== undefined) ? benchmarkHierarchy.score : null;
            const deltaRef = (showNetworkRef && benchScorePreview !== null && uScore !== null) ? (uScore - benchScorePreview) : null;
            const deltaHtml = deltaRef !== null
              ? `<span class="ue-delta-pill ${deltaRef >= 0 ? 'is-positive' : 'is-negative'}">${deltaRef > 0 ? '+' : ''}${deltaRef}%</span>`
              : '';
            const safeUnit = uName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            const safeCoord = coordName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            const formadorNoteBtnHtml = (user.roleKey === 'formador')
              ? `<button type="button" class="btn btn-primary ue-action-btn" onclick="openFormadoraNoteForSchool('${safeUnit}', '${safeCoord}')">Nota</button>`
              : '';

            rowsHtml += `
              <tr>
                <td>
                  <strong style="color:var(--primary-dark); font-size:13px;">${uName}</strong>
                  <div style="font-size:11px; color:var(--text-secondary);">Coord.: ${coordName} · ${uPolo}</div>
                </td>
                <td>${uClasses.length} turmas</td>
                <td>
                  <div style="display:flex; align-items:center; gap:8px;">
                    <strong style="color:${covColor}; font-size:13px;">${evalCurrentBim} de ${uClasses.length} (${covPct}%)</strong>
                    <div style="width:50px; height:6px; background:#F1F5F9; border-radius:3px; overflow:hidden;">
                      <div style="width:${covPct}%; height:100%; background:${covColor};"></div>
                    </div>
                  </div>
                </td>
                <td>
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <strong style="color:${uScoreColor}; font-size:13px;">${uScore !== null ? uScore + '%' : '—'}</strong>
                    ${deltaHtml}
                    <span style="font-size:11px; color:var(--text-secondary);">(${uObs.length} obs.)</span>
                  </div>
                </td>
                <td style="text-align:right;">
                  <div class="ue-action-group">
                    <button type="button" class="btn btn-secondary ue-action-btn" onclick="focusUnitFilter('${safeUnit}')">
                      Focar UE
                    </button>
                    <button type="button" class="btn btn-secondary ue-action-btn" onclick="compareWithSpecificSchool('${safeUnit}')">
                      Comparar
                    </button>
                    ${formadorNoteBtnHtml}
                  </div>
                </td>
              </tr>
            `;
          });

          executiveUETableHtml = `
            <div class="ue-executive-table-wrap">
              <div class="ue-executive-table-header">
                <div>
                  <div style="display:flex; align-items:center; gap:6px;">
                    <svg class="btn-icon-sm" style="color:var(--primary);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 21h18"></path>
                      <path d="M5 21V7l8-4v18"></path>
                      <path d="M19 21V11l-6-4"></path>
                      <line x1="9" y1="9" x2="9" y2="9.01"></line>
                      <line x1="9" y1="13" x2="9" y2="13.01"></line>
                      <line x1="9" y1="17" x2="9" y2="17.01"></line>
                    </svg>
                    <h4 style="font-size:15px; font-weight:800; color:var(--primary-dark); margin:0; display:flex; align-items:center;">
                      <span>Cobertura e Consistência por Unidade Escolar · ${currentBim}</span>
                      <button type="button" class="btn-platform-info" onclick="openPlatformInfoModal('Cobertura e Consistência por Unidade Escolar', 'Acompanhamento consolidado para priorização de suporte e visitas de campo')" aria-label="Informações sobre cobertura e consistência">
                        <svg class="info-pictogram" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                      </button>
                    </h4>
                  </div>
                  <p class="platform-info-text" style="font-size:12px; color:var(--text-secondary); margin:2px 0 0 0;">
                    Acompanhamento consolidado para priorização de suporte e visitas de campo
                  </p>
                </div>
              </div>
              <div style="overflow-x:auto;">
                <table class="ue-executive-table">
                  <thead>
                    <tr>
                      <th>Unidade Escolar</th>
                      <th>Turmas</th>
                      <th>Cobertura no Bimestre</th>
                      <th>Consistência Geral</th>
                      <th style="text-align:right;">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rowsHtml}
                  </tbody>
                </table>
              </div>
            </div>
          `;
        }
      }

      // Montagem do Bloco de Evolução ao Longo do Ano (1º -> 4º Bimestre)
      const evoBimesters = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const evoPoints = evoBimesters.map((bim) => {
        const bObs = effectiveScopedObsAllYear.filter(o => o.bimester === bim);
        if (bObs.length === 0) return { bim, short: bim, pct: null, count: 0 };
        const st = calculateHierarchyStats(bObs, activeSections);
        const pct = st.score !== undefined ? st.score : null;
        return { bim, short: bim, pct, count: st.effectiveObsCount || bObs.length };
      });
      const validEvoPoints = evoPoints.filter(p => p.pct !== null);
      let evoSummaryText = 'Sem observações finalizadas';
      let evoSummaryCls = 'is-neutral';
      if (validEvoPoints.length === 1) {
        evoSummaryText = `Apenas ${validEvoPoints[0].bim} registrado`;
      } else if (validEvoPoints.length >= 2) {
        const firstP = validEvoPoints[0];
        const lastP = validEvoPoints[validEvoPoints.length - 1];
        const diff = lastP.pct - firstP.pct;
        if (diff > 0) {
          evoSummaryText = `+${diff}% do ${firstP.bim} para o ${lastP.bim}`;
          evoSummaryCls = 'is-pos';
        } else if (diff < 0) {
          evoSummaryText = `${diff}% do ${firstP.bim} para o ${lastP.bim}`;
          evoSummaryCls = 'is-neg';
        } else {
          evoSummaryText = `Estável do ${firstP.bim} para o ${lastP.bim}`;
        }
      }

      let evolutionScopeName = scopeLabelText || 'Rede Municipal';
      if (selectedClassFilterObj) {
        evolutionScopeName = selectedClassFilterObj.name;
      } else if (selectedTeacherFilterName) {
        evolutionScopeName = selectedTeacherFilterName;
      } else if (activeMemberFilter !== 'ALL') {
        evolutionScopeName = activeMemberFilter;
      } else if (isRedeConsolidated) {
        evolutionScopeName = 'Rede Municipal';
      } else if (isPoloFocus) {
        evolutionScopeName = focusedPoloName || 'Polo Regional';
      } else if (focusedUnitName) {
        evolutionScopeName = focusedUnitName;
      }

      const schoolEvolutionHtml = `
        <div class="ind-surface-card ind-evolution-card">
          <div class="ind-card-head">
            <h3 class="ind-card-title">Evolução ao longo do ano · ${escapeCompareHtml(evolutionScopeName)}</h3>
            <span class="ind-evo-summary ${evoSummaryCls}">${evoSummaryText}</span>
          </div>
          <div class="ind-evo-grid">
            ${evoPoints.map(p => {
              const isSelected = activeBimesterFilter === p.bim;
              const isMissedBim = p.pct === null && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(p.bim, null, activeYear);
              const barColor = p.pct === null ? (isMissedBim ? '#FECACA' : 'var(--border-rule)') : (typeof getConsistencyBand === 'function' ? getConsistencyBand(p.pct).color : (p.pct >= 75 ? 'var(--green)' : (p.pct >= 50 ? 'var(--yellow)' : 'var(--red)')));
              const nextVal = isSelected ? 'ALL' : p.bim;
              const pctText = p.pct !== null ? `${p.pct}%` : (isMissedBim ? 'Não realiz.' : '—');
              const titleText = p.pct !== null ? `${p.bim}: ${p.pct}%` : (isMissedBim ? `${p.bim}: Não realizada (período encerrado · fora dos índices agregados)` : `${p.bim}: Sem dados`);
              return `
                <button type="button" class="ind-evo-col ${isSelected ? 'is-selected' : ''}" onclick="selectIndicatorsBimesterPill('${nextVal}')" title="${titleText}">
                  <strong class="ind-evo-pct" style="color:${p.pct === null ? (isMissedBim ? 'var(--red)' : 'var(--ink-subtle)') : 'var(--ink-primary)'}; ${isMissedBim ? 'font-size:10px;' : ''}">${pctText}</strong>
                  <div class="ind-evo-bar-wrap">
                    <div class="ind-evo-bar-fill" style="height:${p.pct !== null ? Math.max(8, p.pct) : 4}%; background:${barColor};"></div>
                  </div>
                  <span class="ind-evo-label">${p.bim}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;

      const benchRefShortName = (benchmarkLabelText === 'Rede Municipal') ? 'rede' : benchmarkLabelText;
      const personFilterLabel = (user.roleKey === 'formador' && targetType !== 'coordenador') ? 'Coordenador(a)' : 'Professor(a)';
      const scopeEntityShort = selectedClassFilterObj ? 'Turma' : (selectedTeacherFilterName ? personFilterLabel : (isRedeConsolidated ? 'Rede' : (isPoloFocus ? 'Polo' : 'Escola')));
      const networkToggleHtml = '';

      // Análise Sistêmica (Mantida para badges na visão por Dimensões) e Destaques de Itens para o Resumo
      const systemicAnalysis = analyzeSystemicHighlights(scopeHierarchy, benchmarkHierarchy, effectiveScopedObs, activeSections);
      const isIndividualHighlightsScope = Boolean(selectedClassFilterObj || selectedTeacherFilterName || activeMemberFilter !== 'ALL');
      const systemicHighlightsHtml = (isIndividualHighlightsScope ? effectiveScopedObsAllYear.length > 0 : (effectiveScopedObs && effectiveScopedObs.length > 0))
        ? renderItemsHighlightsSection({
            isIndividualScope: isIndividualHighlightsScope,
            scopeHierarchy,
            benchmarkHierarchy,
            scopedObsAllYear: effectiveScopedObsAllYear,
            activeSections,
            showNetworkRef,
            benchRefShortName
          })
        : '';

      const externalScopeBannerHtml = isViewingExternalScopeForFormadora ? `
        <div class="ind-readonly-scope-banner" id="indicatorsExternalScopeBanner">
          <span><strong>Modo de consulta aberta:</strong> visualizando dados de <strong>${escapeCompareHtml(scopeLabelText)}</strong> para comparação e aprendizagem entre pares.</span>
        </div>
      ` : '';

      // Montagem do Painel Síntese das Dimensões (Lista limpa em card único)
      let dimensionsSummaryHtml = '';
      if (scopeHierarchy.dims && scopeHierarchy.dims.length > 0) {
        let dimRowsHtml = '';
        scopeHierarchy.dims.forEach((d, idx) => {
          const dScore = d.score !== undefined ? d.score : null;
          const dColor = typeof getConsistencyBand === 'function'
            ? getConsistencyBand(dScore).mutedColor
            : (dScore === null ? 'var(--ink-muted)' : (dScore >= 75 ? 'var(--green)' : dScore >= 50 ? 'var(--yellow)' : 'var(--red)'));

          const benchD = (benchmarkHierarchy.dims && benchmarkHierarchy.dims[idx]) ? benchmarkHierarchy.dims[idx] : null;
          const benchScore = (benchD && benchD.score !== undefined) ? benchD.score : null;

          const cleanTitle = (d.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
          const isBinaryDim = Array.isArray(d.subSections) && d.subSections.length > 0 && d.subSections.every(s => s.isBinaryOnly);
          const dimCatHtml = formatCategoryBreakdownHtml(d.categoryPct, { compact: true, isBinaryOnly: isBinaryDim });
          const dimSys = systemicAnalysis.dimStatusMap ? systemicAnalysis.dimStatusMap[idx] : null;
          const dimSysBadgeHtml = dimSys
            ? `<span class="ind-systemic-badge ${dimSys.status === 'systemic_difficulty' ? 'is-difficulty' : 'is-virtue'}">${escapeCompareHtml(dimSys.badgeLabel)}</span>`
            : '';

          const highlightedSubsHtml = (d.subSections || []).map((sub, sIdx) => {
            const subKey = `sub_${idx}_${sIdx}`;
            const subSys = systemicAnalysis.subStatusMap ? systemicAnalysis.subStatusMap[subKey] : null;
            if (!subSys) return '';
            const cleanSub = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
            const isDiff = subSys.status === 'systemic_difficulty';
            return `<span role="button" tabindex="0" class="ind-sub-chip ${isDiff ? 'is-difficulty' : 'is-virtue'}" onclick="event.stopPropagation(); locateDimensionOrSubdimensionInDrilldown(${idx}, '${subKey}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();locateDimensionOrSubdimensionInDrilldown(${idx}, '${subKey}');}" title="${escapeCompareHtml(subSys.badgeLabel)}">${escapeCompareHtml(sub.id + ' ' + cleanSub)} · ${subSys.score}%</span>`;
          }).filter(Boolean).join('');

          dimRowsHtml += `
            <button type="button" class="ind-dim-row dim-summary-card" onclick="openDimensionInLens(${idx})">
              <div class="ind-dim-row-top">
                <span class="ind-dim-title">${idx + 1}. ${cleanTitle} ${dimSysBadgeHtml}</span>
                <span class="ind-dim-right">
                  <strong class="ind-dim-score" style="color:${dColor};">${dScore !== null ? dScore + '%' : '—'}</strong>
                  ${renderChevronSvg(false)}
                </span>
              </div>
              <div class="ind-dim-track" title="${(showNetworkRef && benchScore !== null) ? 'Traço: média da ' + benchRefShortName + ' (' + benchScore + '%)' : ''}">
                <div class="ind-dim-fill" style="width:${dScore || 0}%; background:${dColor};"></div>
                ${(showNetworkRef && benchScore !== null) ? `<span class="ind-dim-bench-tick" style="left:${benchScore}%;"></span>` : ''}
              </div>
              ${dimCatHtml}
              ${highlightedSubsHtml ? `<div class="ind-dim-sub-highlights">${highlightedSubsHtml}</div>` : ''}
              ${(showNetworkRef && benchScore !== null) ? `
                <div class="ind-dim-ref-sub">Média da ${benchRefShortName}: ${benchScore}%</div>
              ` : ''}
            </button>
          `;
        });

        dimensionsSummaryHtml = `
          <div class="ind-surface-card ind-dims-card">
            <div class="ind-card-head">
              <h3 class="ind-card-title">Por dimensão</h3>
              ${networkToggleHtml}
            </div>
            <div class="ind-dims-list">
              ${dimRowsHtml}
            </div>
          </div>
        `;
      }

      // Computação dos 4 Níveis da Escala de Materiais (Barra segmentada única)
      let materialsDistributionHtml = '';
      if (targetType === 'professora') {
        const matCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
        let matTotal = 0;

        scopedObs.forEach(o => {
          if (o.synthesisMaterialDimension && matCounts[o.synthesisMaterialDimension] !== undefined) {
            matCounts[o.synthesisMaterialDimension]++;
            matTotal++;
          }
        });

        const matConfigs = [
          { level: 1, label: 'N1 Pré-prontas', color: '#DC2626' },
          { level: 2, label: 'N2 Estruturadas', color: '#D97706' },
          { level: 3, label: 'N3 Diversificados', color: '#0284C7' },
          { level: 4, label: 'N4 Autônomo', color: '#16A34A' }
        ];

        const segmentsHtml = matTotal > 0 ? matConfigs.map(cfg => {
          const count = matCounts[cfg.level];
          const pct = (count / matTotal) * 100;
          if (count === 0) return '';
          return `<div class="ind-mat-seg" style="width:${pct.toFixed(1)}%; background:${cfg.color};" title="${cfg.label}: ${Math.round(pct)}% (${count})"></div>`;
        }).join('') : '';

        const legendHtml = matConfigs.map(cfg => {
          const count = matCounts[cfg.level];
          const pct = matTotal > 0 ? Math.round((count / matTotal) * 100) : 0;
          return `
            <div class="ind-mat-legend-item">
              <span class="ind-mat-dot" style="background:${cfg.color};"></span>
              <span class="ind-mat-legend-label">${cfg.label}</span>
              <strong class="ind-mat-legend-val">${pct}%</strong>
            </div>
          `;
        }).join('');

        materialsDistributionHtml = `
          <div class="materials-aggregate-card ind-surface-card ind-materials-card">
            <div class="ind-card-head">
              <h3 class="ind-card-title">Uso de materiais</h3>
              <span class="ind-muted-count">${matTotal} ${matTotal === 1 ? 'registro' : 'registros'}</span>
            </div>
            ${matTotal > 0 ? `
              <div class="ind-mat-stacked-bar" aria-label="Distribuição por nível de materiais">${segmentsHtml}</div>
              <div class="ind-mat-legend">${legendHtml}</div>
            ` : `
              <div class="ind-empty-subtle">Sem registros de escala de materiais neste recorte.</div>
            `}
          </div>
        `;
      }

      // Lista de turmas pendentes para a gaveta retrátil
      let pendingListItemsHtml = '';
      if (targetType === 'professora') {
        const pendingClassesList = scopedClasses.filter(cls => {
          const cleanClassName = (cls.name || '').trim().toLowerCase();
          return !scopedObs.some(o => {
            if (o.status !== 'finalized' && o.status !== 'concluida') return false;
            if (!o.className || o.className.trim().toLowerCase() !== cleanClassName) return false;
            const obsBimMatch = (o.bimester || '').match(/([1-4])/);
            return obsBimMatch && obsBimMatch[1] === currentBimNum;
          });
        });

        pendingListItemsHtml = pendingClassesList.map(cls => {
          const schLabel = cls.school || focusedUnitName || 'Unidade Escolar';
          const isCoordRole = user && user.roleKey === 'coordenador';
          const isOwnFormadorUnit = user && user.roleKey === 'formador' && (ownFormadorUnits.length === 0 || ownFormadorUnits.includes(schLabel));
          const curBimSt = calculateClassBimesterStatus(cls.name, schLabel, currentBimester);
          const allowSchedBtn = isCoordRole && curBimSt.status !== 'completed' && curBimSt.status !== 'missed' && !curBimSt.isDraft && !curBimSt.hasSchedule;
          const safeCls = cls.name.replace(/'/g, "\\'");
          const safeSch = schLabel.replace(/'/g, "\\'");
          const uCoord = (appState.teamMembers || []).find(m => m.roleKey === 'coordenador' && m.school === schLabel);
          const safeCoord = (uCoord ? uCoord.name : '').replace(/'/g, "\\'");
          return `
            <div class="pending-class-item">
              <div>
                <strong>${cls.name}</strong>
                <span style="font-size:11px; color:var(--ink-muted); margin-left:6px;">${schLabel}</span>
              </div>
              ${allowSchedBtn ? `
                <button type="button" class="btn btn-primary" style="font-size:11px; padding:4px 10px; min-height:32px;" onclick="quickScheduleForClass('${safeCls}', '${safeSch}', '${currentBimester}')">
                  Agendar
                </button>
              ` : isOwnFormadorUnit ? `
                <button type="button" class="btn btn-secondary" style="font-size:11px; padding:4px 10px; min-height:32px;" onclick="openFormadoraNoteForSchool('${safeSch}', '${safeCoord}')">
                  + Nota
                </button>
              ` : `<span style="font-size:11px; color:var(--ink-muted);">${isCoordRole ? escapeCompareHtml(curBimSt.label || 'Indisponível') : 'Consulta'}</span>`}
            </div>
          `;
        }).join('');
      }

      const benchOverallPercent = (benchmarkHierarchy && benchmarkHierarchy.score !== undefined)
        ? benchmarkHierarchy.score
        : null;
      const overallDelta = (overallPercent !== null && benchOverallPercent !== null && !isRedeConsolidated)
        ? (overallPercent - benchOverallPercent)
        : null;
      const overallPillCls = overallBand ? overallBand.pillClass : (overallPercent === null ? 'pill-neutral' : (overallPercent >= 75 ? 'pill-green' : (overallPercent >= 50 ? 'pill-amber' : 'pill-red')));
      const entityUnitWord = targetType === 'coordenador' ? 'coord.' : 'turmas';
      const classObservedBimsCount = selectedClassFilterObj
        ? ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'].filter(bim =>
            effectiveScopedObsAllYear.some(o => o.bimester === bim)
          ).length
        : 0;
      const teacherObservedBimsCount = selectedTeacherFilterName
        ? ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'].filter(bim =>
            effectiveScopedObsAllYear.some(o => o.bimester === bim)
          ).length
        : 0;
      let heroConsistencyEyebrow = 'Consistência geral da escola';
      if (selectedClassFilterObj) {
        heroConsistencyEyebrow = `Consistência geral da turma · ${escapeCompareHtml(selectedClassFilterObj.name)}`;
      } else if (selectedTeacherFilterName) {
        heroConsistencyEyebrow = (user.roleKey === 'formador' && targetType !== 'coordenador')
          ? `Consistência geral do(a) coordenador(a) · ${escapeCompareHtml(selectedTeacherFilterName)}`
          : `Consistência geral do(a) professor(a) · ${escapeCompareHtml(selectedTeacherFilterName)}`;
      } else if (activeMemberFilter !== 'ALL') {
        heroConsistencyEyebrow = targetType === 'coordenador'
          ? `Consistência geral da coordenadora · ${escapeCompareHtml(activeMemberFilter)}`
          : `Consistência geral da docente · ${escapeCompareHtml(activeMemberFilter)}`;
      } else if (isRedeConsolidated) {
        heroConsistencyEyebrow = 'Consistência geral da rede';
      } else if (isPoloFocus) {
        heroConsistencyEyebrow = 'Consistência geral do polo';
      }

      const heroCovEyebrow = selectedClassFilterObj
        ? 'Bimestres já observados nesta turma'
        : (selectedTeacherFilterName
            ? `Bimestres já observados · ${escapeCompareHtml(selectedTeacherFilterName)}`
            : (targetType === 'coordenador'
                ? `Quantidade de coordenadoras já observadas no ${currentBimester}`
                : `Quantidade de turmas já observadas no ${currentBimester}`));
      const heroCovNum = selectedClassFilterObj
        ? classObservedBimsCount
        : (selectedTeacherFilterName ? teacherObservedBimsCount : evaluatedEntitiesCurrentBim);
      const heroCovDenom = (selectedClassFilterObj || selectedTeacherFilterName) ? 4 : totalEntitiesCount;
      const heroCovUnit = (selectedClassFilterObj || selectedTeacherFilterName) ? 'bimestres' : entityUnitWord;
      const heroCovPct = selectedClassFilterObj
        ? Math.round((classObservedBimsCount / 4) * 100)
        : (selectedTeacherFilterName ? Math.round((teacherObservedBimsCount / 4) * 100) : coverageCurrentBimPct);

      let heroCompareMetaHtml = '';
      if (showNetworkRef && overallDelta !== null && benchOverallPercent !== null) {
        if (overallDelta > 0) {
          heroCompareMetaHtml = `<span class="ind-hero-delta is-pos">${overallDelta}% acima</span> da média da ${benchRefShortName} (${benchOverallPercent}%)`;
        } else if (overallDelta < 0) {
          heroCompareMetaHtml = `<span class="ind-hero-delta is-neg">${Math.abs(overallDelta)}% abaixo</span> da média da ${benchRefShortName} (${benchOverallPercent}%)`;
        } else {
          heroCompareMetaHtml = `<strong>Na média</strong> da ${benchRefShortName} (${benchOverallPercent}%)`;
        }
      }
      const catPct = scopeHierarchy.categoryPct;
      let heroCategoryHtml = '';
      if (catPct && catPct.consistent !== null && catPct.consistent !== undefined) {
        const cPct = Number(catPct.consistent) || 0;
        const pPct = Number(catPct.partial) || 0;
        const ndPct = Number(catPct.notDone) || 0;
        heroCategoryHtml = `
          <div class="ind-hero-cat-inline">
            <span class="ind-hero-cat-chip is-c"><i class="ind-hero-cat-dot"></i>Consistente <strong>${cPct}%</strong></span>
            <span class="ind-hero-cat-chip is-p"><i class="ind-hero-cat-dot"></i>Parcial <strong>${pPct}%</strong></span>
            <span class="ind-hero-cat-chip is-nd"><i class="ind-hero-cat-dot"></i>Não realizada <strong>${ndPct}%</strong></span>
          </div>
        `;
      }

      // 1. Lente Resumo: Banner (se consulta externa) + Hero Único + Dificuldades/Virtudes + Evolução + UEs
      let html = `
        <div id="indicatorsSectionKPIs" style="display:${currentSubTab === 'kpis' ? 'block' : 'none'};">
          ${externalScopeBannerHtml}
          <div class="ind-surface-card ind-hero-summary-card">
            <div class="ind-hero-grid">
              <div class="ind-hero-col">
                <div class="ind-hero-eyebrow">${heroConsistencyEyebrow}</div>
                <div class="ind-hero-value-row">
                  <span class="ind-hero-value" style="color:${overallColor};">${overallDisplay}</span>
                  ${heroCompareMetaHtml ? `<span class="ind-hero-meta-inline">${heroCompareMetaHtml}</span>` : ''}
                </div>
                ${heroCategoryHtml}
              </div>

              <div class="ind-hero-col ind-hero-col-sep">
                <div class="ind-hero-eyebrow">${heroCovEyebrow}</div>
                <div class="ind-hero-value-row is-cov-row">
                  <div class="ind-hero-cov-metric">
                    <span class="ind-hero-value">${heroCovNum}<span class="ind-hero-denom">/${heroCovDenom}</span></span>
                    <span class="ind-hero-unit">${heroCovUnit}</span>
                  </div>
                  <div class="ind-hero-cov-actions">
                    ${(!selectedClassFilterObj && !selectedTeacherFilterName && pendingEntitiesCurrentBim > 0 && targetType === 'professora') ? `
                      <button type="button" class="ind-inline-link is-amber" onclick="togglePendingClassesDrawer()">${pendingEntitiesCurrentBim} pendente(s)</button>
                    ` : ''}
                    <button type="button" class="ind-inline-link" onclick="setIndicatorsLens('coverage')">Ver cobertura →</button>
                  </div>
                </div>
                <div class="ind-hero-bar-track">
                  <div class="ind-hero-bar-fill" style="width:${heroCovPct}%; background:${heroCovPct >= 80 ? 'var(--green)' : (heroCovPct >= 50 ? 'var(--yellow)' : 'var(--red)')};"></div>
                </div>
              </div>
            </div>

            <div id="pendingClassesDrawer" class="pending-classes-drawer" style="display:none;">
              <div style="font-weight:700; color:var(--sem-amber-ink); margin-bottom:6px;">Turmas pendentes neste bimestre:</div>
              <div class="pending-classes-list">
                ${pendingListItemsHtml || '<div style="color:var(--ind-text-muted);">Nenhuma turma pendente</div>'}
              </div>
            </div>
          </div>

          ${schoolEvolutionHtml}

          ${systemicHighlightsHtml}

          ${executiveUETableHtml}
        </div>
      `;

      // 2. Lente Dimensões (Modelo limpo inspirado no Feedback e Apoio)
      const activeScoreFilter = appState._drilldownScoreFilter || 'all';
      html += `
        <div id="indicatorsSectionDrilldown" style="display:${currentSubTab === 'drilldown' ? 'block' : 'none'};">
          <div class="ind-drilldown-toolbar">
            <input type="search" id="drilldownSearchInput" class="form-control ind-drilldown-search" placeholder="Buscar critério..." oninput="onDrilldownSearch(this.value)">

            <div class="ind-drilldown-controls-row">
              <div class="ind-drilldown-chips-row">
                <button type="button" class="btn btn-secondary drilldown-chip-btn ${activeScoreFilter === 'all' ? 'active' : ''}" data-range="all" onclick="filterDrilldownByScore('all')">Todos</button>
                <button type="button" class="btn btn-secondary drilldown-chip-btn ${activeScoreFilter === 'low' ? 'active' : ''}" data-range="low" onclick="filterDrilldownByScore('low')">
                  <span class="score-chip-dot dot-red"></span> &lt; 50%
                </button>
                <button type="button" class="btn btn-secondary drilldown-chip-btn ${activeScoreFilter === 'med' ? 'active' : ''}" data-range="med" onclick="filterDrilldownByScore('med')">
                  <span class="score-chip-dot dot-yellow"></span> 50–74%
                </button>
                <button type="button" class="btn btn-secondary drilldown-chip-btn ${activeScoreFilter === 'high' ? 'active' : ''}" data-range="high" onclick="filterDrilldownByScore('high')">
                  <span class="score-chip-dot dot-green"></span> ≥ 75%
                </button>
              </div>

              <span class="ind-drilldown-expand-actions">
                <button type="button" class="ind-inline-link" onclick="expandAllDrilldown()">Expandir</button>
                <span style="color:var(--border-rule);">·</span>
                <button type="button" class="ind-inline-link" onclick="collapseAllDrilldown()">Recolher</button>
              </span>
            </div>
          </div>
      `;

      if (scopedObs.length === 0 && redeObs.length === 0) {
        html += `
          <div class="ind-surface-card" style="text-align:center; padding:28px 18px; margin-bottom:24px;">
            <div style="font-size:15px; font-weight:700; color:var(--ink-primary); margin-bottom:6px;">Nenhuma observação finalizada</div>
            <p style="font-size:13px; color:var(--ink-muted); max-width:420px; margin:0 auto 14px auto;">
              Finalize observações formativas para visualizar os índices por dimensão e critério.
            </p>
            <button class="btn btn-primary" onclick="handleNewObsButtonClick()">Nova observação</button>
          </div>
        `;
      } else {
        html += `<div class="ind-dd-sf-list">`;
        scopeHierarchy.dims.forEach((dim, sIdx) => {
          const benchDim = (benchmarkHierarchy.dims && benchmarkHierarchy.dims[sIdx]) ? benchmarkHierarchy.dims[sIdx] : { score: null, subSections: [] };

          const dimPct = dim.score !== undefined ? dim.score : null;
          const dimCol = typeof getConsistencyBand === 'function'
            ? getConsistencyBand(dimPct).mutedColor
            : (dimPct === null ? 'var(--ink-muted)' : (dimPct >= 75 ? 'var(--green)' : dimPct >= 50 ? 'var(--yellow)' : 'var(--red)'));

          const benchDimPct = benchDim.score !== undefined ? benchDim.score : null;
          const isDimOpen = Boolean(appState.expandedDrilldowns[`dim_${sIdx}`]);
          const isBinaryDim = Array.isArray(dim.subSections) && dim.subSections.length > 0 && dim.subSections.every(s => s.isBinaryOnly);
          const ddDimSys = systemicAnalysis.dimStatusMap ? systemicAnalysis.dimStatusMap[sIdx] : null;
          const ddDimBadge = ddDimSys
            ? `<span class="ind-systemic-badge ${ddDimSys.status === 'systemic_difficulty' ? 'is-difficulty' : 'is-virtue'}">${escapeCompareHtml(ddDimSys.badgeLabel)}</span>`
            : '';
          const dimDistRowHtml = renderDrilldownDistributionRowHtml(dim.categoryPct, {
            includeMiniBar: true,
            showNetworkRef,
            benchPct: benchDimPct,
            benchRefShortName,
            badgeHtml: ddDimBadge
          });
          const dimCatsRowHtml = renderDrilldownCategoriesRowHtml(dim.categoryPct, {
            isBinaryOnly: isBinaryDim
          });
          const dimAttnCls = dimPct !== null ? (dimPct < 50 ? 'has-attn' : (dimPct < 75 ? 'has-partial' : '')) : '';
          const cleanDimTitle = (dim.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();

          html += `
            <div class="drilldown-group sf-portrait-dim ind-dd-dim ${isDimOpen ? 'is-open' : ''} ${dimAttnCls}" id="drilldownDimGroup_${sIdx}">
              <button type="button" class="drilldown-header sf-portrait-dim-toggle ind-dd-dim-toggle ${isDimOpen ? 'expanded' : ''}" onclick="toggleDrilldown('dim_${sIdx}')" aria-expanded="${isDimOpen ? 'true' : 'false'}">
                <div class="sf-accordion-title-row ind-dd-title-row">
                  <svg class="sf-accordion-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
                  <span class="sf-portrait-dim-title">${sIdx + 1} - ${escapeCompareHtml(cleanDimTitle)}</span>
                  <strong class="ind-dd-pct-val" style="color:${dimCol};">${dimPct !== null ? dimPct + '%' : '—'}</strong>
                </div>
                ${dimDistRowHtml}
                ${dimCatsRowHtml}
              </button>

              <div class="drilldown-content sf-portrait-dim-body ind-dd-dim-body ${isDimOpen ? 'show' : ''}">
          `;

          dim.subSections.forEach((sub, subIdx) => {
            const benchSub = (benchDim.subSections && benchDim.subSections[subIdx]) ? benchDim.subSections[subIdx] : { score: null, criteria: [] };
            const subKey = `sub_${sIdx}_${subIdx}`;
            const isSubOpen = Boolean(appState.expandedDrilldowns[subKey]);

            const subPct = sub.score !== undefined ? sub.score : null;
            const subCol = typeof getConsistencyBand === 'function'
              ? getConsistencyBand(subPct).mutedColor
              : (subPct === null ? 'var(--ink-muted)' : (subPct >= 75 ? 'var(--green)' : subPct >= 50 ? 'var(--yellow)' : 'var(--red)'));

            const benchSubPct = benchSub.score !== undefined ? benchSub.score : null;
            const ddSubSys = systemicAnalysis.subStatusMap ? systemicAnalysis.subStatusMap[subKey] : null;
            const ddSubBadge = ddSubSys
              ? `<span class="ind-systemic-badge ${ddSubSys.status === 'systemic_difficulty' ? 'is-difficulty' : 'is-virtue'}">${escapeCompareHtml(ddSubSys.badgeLabel)}</span>`
              : '';
            const subDistRowHtml = renderDrilldownDistributionRowHtml(sub.categoryPct, {
              includeMiniBar: true,
              showNetworkRef,
              benchPct: benchSubPct,
              benchRefShortName,
              badgeHtml: ddSubBadge
            });
            const subCatsRowHtml = renderDrilldownCategoriesRowHtml(sub.categoryPct, {
              isBinaryOnly: Boolean(sub.isBinaryOnly)
            });
            const cleanSubTitle = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();

            html += `
              <div class="drilldown-subgroup sf-portrait-sub ind-dd-sub ${isSubOpen ? 'is-open' : ''}" id="drilldownSub_${sIdx}_${subIdx}">
                <button type="button" class="drilldown-subheader sf-portrait-sub-toggle ind-dd-sub-toggle ${isSubOpen ? 'expanded' : ''}" onclick="toggleDrilldown('${subKey}')" aria-expanded="${isSubOpen ? 'true' : 'false'}">
                  <div class="sf-accordion-title-row ind-dd-title-row">
                    <svg class="sf-accordion-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
                    <span class="sf-portrait-sub-title">${escapeCompareHtml(sub.id)} - ${escapeCompareHtml(cleanSubTitle)}</span>
                    <strong class="ind-dd-pct-val is-sub" style="color:${subCol};">${subPct !== null ? subPct + '%' : '—'}</strong>
                  </div>
                  ${subDistRowHtml}
                  ${subCatsRowHtml}
                </button>

                <div class="drilldown-subcontent sf-portrait-sub-body ind-dd-sub-body ${isSubOpen ? 'show' : ''}">
            `;

            sub.criteria.forEach((crit, cIdx) => {
              const benchCrit = (benchSub.criteria && benchSub.criteria[cIdx]) ? benchSub.criteria[cIdx] : { validTotal: 0, consistent: 0, partial: 0, score: null };

              const critPct = crit.score !== undefined ? crit.score : (crit.validTotal > 0 ? Math.round((crit.consistent / crit.validTotal) * 100) : null);
              const critCol = typeof getConsistencyBand === 'function'
                ? getConsistencyBand(critPct).mutedColor
                : (critPct === null ? 'var(--ink-muted)' : (critPct >= 75 ? 'var(--green)' : critPct >= 50 ? 'var(--yellow)' : 'var(--red)'));

              const benchCritPct = benchCrit.score !== undefined ? benchCrit.score : (benchCrit.validTotal > 0 ? Math.round((benchCrit.consistent / benchCrit.validTotal) * 100) : null);

              const critDomId = `drilldownCrit_${crit.id.replace(/\./g, '_')}`;
              const safeCritId = String(crit.id || '').replace(/'/g, "\\'");
              const critSevClass = critPct === null ? 'sf-st-na' : (critPct < 50 ? 'sf-st-not_done' : (critPct < 75 ? 'sf-st-partial' : 'sf-st-consistent'));

              let critMetaHtml = '';
              if (scopeHierarchy.isSingleObservation) {
                const respMeta = typeof formatCriterionResponseMeta === 'function'
                  ? formatCriterionResponseMeta(crit.singleObsRawValue, crit, targetType === 'coordenador')
                  : { label: crit.singleObsRawValue || 'Sem resposta', badgeClass: 'is-empty' };
                critMetaHtml = `
                  <span class="synth-badge ${respMeta.badgeClass}">${respMeta.label}</span>
                  ${(showNetworkRef && benchCritPct !== null) ? `<span class="ind-dd-ref-inline">· Média da ${escapeCompareHtml(benchRefShortName)}: <strong>${benchCritPct}%</strong></span>` : ''}
                `;
              } else {
                const countsText = crit.isBinary
                  ? `Adequado ${crit.consistent} · Inadequado ${crit.notDone}${crit.na ? ` · N/A ${crit.na}` : ''}`
                  : `Consistente ${crit.consistent} · Parcial ${crit.partial} · Não realizado ${crit.notDone}`;
                critMetaHtml = `
                  <span>${escapeCompareHtml(scopeEntityShort)}: <strong style="color:${critCol}; font-variant-numeric:tabular-nums;">${critPct !== null ? critPct + '%' : '—'}</strong></span>
                  ${(showNetworkRef && benchCritPct !== null) ? `<span class="ind-dd-ref-inline">· Média da ${escapeCompareHtml(benchRefShortName)}: <strong>${benchCritPct}%</strong></span>` : ''}
                  <span class="ind-dd-counts-inline">· ${countsText}</span>
                `;
              }

              html += `
                <div class="drilldown-sub-item sf-portrait-item ind-dd-crit ${critSevClass}" id="${critDomId}" data-score="${critPct !== null ? critPct : ''}">
                  <div class="sf-portrait-item-body">
                    <div class="sf-portrait-item-head">
                      <span class="sf-crit-code">${escapeCompareHtml(crit.id)}</span>
                      <span class="sf-crit-text">${escapeCompareHtml(crit.text)}</span>
                    </div>
                    <div class="ind-dd-crit-meta">
                      ${critMetaHtml}
                    </div>
                  </div>
                  <div class="sf-portrait-item-action">
                    <button type="button" class="ind-crit-info-btn" onclick="openCriterionDetailModal('${safeCritId}')" title="O que observar" aria-label="Detalhes do critério ${crit.id}">?</button>
                  </div>
                </div>
              `;
            });

            html += `
                </div>
              </div>
            `;
          });

          html += `
              </div>
            </div>
          `;
        });
        html += `</div>`;
      }

      // =======================================================================
      // PILAR 10: QUADRO DE CONTROLE BIMESTRAL (SEMÁFORO DE PRAZOS POR TURMA)
      // =======================================================================
      const BIMESTERS_CANONICAL = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const curBim = getCurrentSchoolBimester();
      const curBimNum = parseInt(curBim.match(/([1-4])/)[1], 10);
      
      const viewMode = (targetType === 'coordenador') ? 'teachers' : 'classes';
      const statusFilter = appState.activeSemaphoreStatusFilter || 'all';

      // 1. Coleta estatística de turmas no escopo
      let semOverdueClassesCount = 0;
      let semInProgressPendingCount = 0;
      let semCompletedCurrentBimCount = 0;
      let semCycleCompletedClassesCount = 0;
      let totalCompletedObsInCycle = 0;

      const classesStatusData = scopedClasses.map(cls => {
        const bimesterStatuses = {};
        let completedCount = 0;
        let hasOverdue = false;
        let hasCurrentPending = false;

        BIMESTERS_CANONICAL.forEach(bName => {
          const st = calculateClassBimesterStatus(cls.name, cls.school, bName);
          bimesterStatuses[bName] = st;
          if (st.status === 'completed') completedCount++;
          if (st.status === 'overdue' || st.status === 'missed') hasOverdue = true;
          if (st.status === 'in_progress' && st.bimesterNum === curBimNum) hasCurrentPending = true;
        });

        if (hasOverdue) semOverdueClassesCount++;
        if (hasCurrentPending) semInProgressPendingCount++;
        if (bimesterStatuses[curBim]?.status === 'completed') semCompletedCurrentBimCount++;
        if (completedCount === 4) semCycleCompletedClassesCount++;
        totalCompletedObsInCycle += completedCount;

        const cyclePct = Math.round((completedCount / 4) * 100);

        return {
          classObj: cls,
          bimesterStatuses,
          completedCount,
          cyclePct,
          hasOverdue,
          hasCurrentPending,
          isCompletedCurrent: bimesterStatuses[curBim]?.status === 'completed',
          isCycleCompleted: completedCount === 4
        };
      });

      // Aplica o filtro rápido de status do Semáforo
      const filteredClassesStatusData = classesStatusData.filter(item => {
        if (statusFilter === 'overdue') return item.hasOverdue;
        if (statusFilter === 'in_progress') return item.hasCurrentPending;
        if (statusFilter === 'completed_cur') return item.isCompletedCurrent;
        if (statusFilter === 'completed_all') return item.isCycleCompleted;
        return true;
      });

      const totalAnnualTarget = scopedClasses.length * 4;
      const overallCyclePct = totalAnnualTarget > 0 ? Math.round((totalCompletedObsInCycle / totalAnnualTarget) * 100) : 0;

      // 1.2 Coleta estatística de DOCENTES REGENTES no escopo
      let semOverdueTeachersCount = 0;
      let semInProgressPendingTeachersCount = 0;
      let semCompletedCurrentBimTeachersCount = 0;
      let semCycleCompletedTeachersCount = 0;
      let totalCompletedTeacherObsInCycle = 0;

      const teachersStatusData = scopedAvaliandos.map(member => {
        const bimesterStatuses = {};
        let completedCount = 0;
        let hasOverdue = false;
        let hasCurrentPending = false;

        BIMESTERS_CANONICAL.forEach(bName => {
          const st = calculateTeacherBimesterStatus(member.name, member.school, bName);
          bimesterStatuses[bName] = st;
          if (st.status === 'completed') completedCount++;
          if (st.status === 'overdue' || st.status === 'missed') hasOverdue = true;
          if (st.status === 'in_progress' && st.bimesterNum === curBimNum) hasCurrentPending = true;
        });

        if (hasOverdue) semOverdueTeachersCount++;
        if (hasCurrentPending) semInProgressPendingTeachersCount++;
        if (bimesterStatuses[curBim]?.status === 'completed') semCompletedCurrentBimTeachersCount++;
        if (completedCount === 4) semCycleCompletedTeachersCount++;
        totalCompletedTeacherObsInCycle += completedCount;

        const cyclePct = Math.round((completedCount / 4) * 100);

        return {
          member,
          bimesterStatuses,
          completedCount,
          cyclePct,
          hasOverdue,
          hasCurrentPending,
          isCompletedCurrent: bimesterStatuses[curBim]?.status === 'completed',
          isCycleCompleted: completedCount === 4
        };
      });

      const teacherStatusFilter = appState.activeSemaphoreTeacherStatusFilter || 'all';
      const filteredTeachersStatusData = teachersStatusData.filter(item => {
        if (teacherStatusFilter === 'overdue') return item.hasOverdue;
        if (teacherStatusFilter === 'in_progress') return item.hasCurrentPending;
        if (teacherStatusFilter === 'completed_cur') return item.isCompletedCurrent;
        if (teacherStatusFilter === 'completed_all') return item.isCycleCompleted;
        return true;
      });

      const totalTeacherAnnualTarget = scopedAvaliandos.length * 4;
      const overallTeacherCyclePct = totalTeacherAnnualTarget > 0 ? Math.round((totalCompletedTeacherObsInCycle / totalTeacherAnnualTarget) * 100) : 0;

      html += `
        </div>

        <!-- SUB-ABA 3: ACOMPANHAMENTO LONGITUDINAL (QUADRO DE CONTROLE) -->
        <div id="indicatorsSectionLongitudinal" style="display:${currentSubTab === 'longitudinal' ? 'block' : 'none'};">
          <div class="bimester-semaphore-container" id="bimesterSemaphoreSection">
            
            <!-- Cabeçalho -->
            <div class="semaphore-header-row">
              <div class="semaphore-title-group">
                <h3 style="margin:0;">Quadro de Controle Bimestral</h3>
              </div>
              ${(targetType === 'professora' && (user.roleKey === 'formador' || isNucleoEI(user)) && targetSchoolsInFocus.length > 1) ? (() => {
                const rawCovMode = appState.indicatorsCoverageGroupMode || 'auto';
                const effCovMode = rawCovMode === 'auto' ? 'schools' : rawCovMode;
                return `
                  <div class="compare-submode-switcher coverage-group-switcher" role="group" aria-label="Nível do quadro de cobertura">
                    <button type="button" class="compare-submode-btn ${effCovMode === 'schools' ? 'active' : ''}" onclick="setIndicatorsCoverageGroupMode('schools')">Por Escola</button>
                    <button type="button" class="compare-submode-btn ${effCovMode === 'classes' ? 'active' : ''}" onclick="setIndicatorsCoverageGroupMode('classes')">Por Turma</button>
                  </div>
                `;
              })() : ''}
            </div>
      `;

      const canGroupBySchool = targetType === 'professora' && (user.roleKey === 'formador' || isNucleoEI(user)) && targetSchoolsInFocus.length > 1;
      const rawCoverageMode = appState.indicatorsCoverageGroupMode || 'auto';
      const effectiveCoverageGroupMode = canGroupBySchool
        ? (rawCoverageMode === 'auto' ? 'schools' : rawCoverageMode)
        : 'classes';

      if (viewMode === 'classes' && effectiveCoverageGroupMode === 'schools') {
        const currentBimIdx = BIMESTERS_CANONICAL.indexOf(curBim);
        const schoolCoverageRows = targetSchoolsInFocus.map(uName => {
          const uObj = (appState.units || []).find(u => u.name === uName);
          const uCoord = (appState.teamMembers || []).find(m =>
            m.roleKey === 'coordenador' && ((uObj && uObj.id && m.escolaId === uObj.id) || m.school === uName)
          );
          const coordName = uCoord ? uCoord.name : 'Coordenação não atribuída';
          const uClasses = classesStatusData.filter(item => item.classObj && item.classObj.school === uName);
          const totalTurmas = uClasses.length;
          let completedSlots = 0;
          let hasOverdueCurrentOrPast = false;
          let curBimCompleted = 0;
          let curBimOverdue = 0;

          const bimSummaries = BIMESTERS_CANONICAL.map((bName, bIdx) => {
            let doneCount = 0;
            let overdueCount = 0;
            let draftOrSchedCount = 0;
            const scores = [];
            uClasses.forEach(item => {
              const st = item.bimesterStatuses[bName];
              if (!st) return;
              if (st.status === 'completed') {
                doneCount++;
                completedSlots++;
                if (st.score !== null && st.score !== undefined) scores.push(st.score);
              } else if (st.status === 'overdue' || st.status === 'missed') {
                overdueCount++;
              } else if (st.isDraft || st.hasSchedule || st.status === 'in_progress') {
                draftOrSchedCount++;
              }
            });
            if (bName === curBim) {
              curBimCompleted = doneCount;
              curBimOverdue = overdueCount;
            }
            if (overdueCount > 0 && bIdx <= (currentBimIdx >= 0 ? currentBimIdx : 0)) {
              hasOverdueCurrentOrPast = true;
            }
            const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
            let pillStatus = 'future';
            if (totalTurmas > 0 && doneCount === totalTurmas) {
              pillStatus = 'completed';
            } else if (overdueCount > 0) {
              pillStatus = 'overdue';
            } else if (bIdx <= (currentBimIdx >= 0 ? currentBimIdx : 0) && (doneCount > 0 || draftOrSchedCount > 0 || totalTurmas > 0)) {
              pillStatus = 'in_progress';
            }
            return {
              bName,
              doneCount,
              totalTurmas,
              avgScore,
              pillStatus
            };
          });

          const totalSlots = totalTurmas * 4;
          const cyclePct = totalSlots > 0 ? Math.round((completedSlots / totalSlots) * 100) : 0;
          const isOwnPolo = user.roleKey === 'formador' && (ownFormadorUnits.length === 0 || ownFormadorUnits.includes(uName));
          return {
            uName,
            coordName,
            totalTurmas,
            completedSlots,
            totalSlots,
            cyclePct,
            curBimCompleted,
            curBimOverdue,
            hasOverdueCurrentOrPast,
            isOwnPolo,
            bimSummaries
          };
        });

        const schoolsWithPending = schoolCoverageRows.filter(r => r.hasOverdueCurrentOrPast || (r.totalTurmas > 0 && r.curBimCompleted < r.totalTurmas && r.curBimOverdue > 0)).length;
        const schoolsInProgress = schoolCoverageRows.filter(r => r.totalTurmas > 0 && r.curBimCompleted > 0 && r.curBimCompleted < r.totalTurmas).length;
        const schools100Current = schoolCoverageRows.filter(r => r.totalTurmas > 0 && r.curBimCompleted === r.totalTurmas).length;
        const totalPoloSlots = schoolCoverageRows.reduce((acc, r) => acc + r.totalSlots, 0);
        const completedPoloSlots = schoolCoverageRows.reduce((acc, r) => acc + r.completedSlots, 0);
        const poloCyclePct = totalPoloSlots > 0 ? Math.round((completedPoloSlots / totalPoloSlots) * 100) : 0;

        let schoolRowsHtml = '';
        let schoolMobileCardsHtml = '';

        schoolCoverageRows.forEach(r => {
          const safeU = r.uName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const safeC = r.coordName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const bimCells = r.bimSummaries.map(bs => `
            <td style="text-align:center; padding:8px 6px;">
              <div class="sem-status-pill status-${bs.pillStatus}" onclick="focusCoverageSchoolClasses('${safeU}')" title="Ver turmas de ${escapeCompareHtml(r.uName)}">
                <div class="pill-top">
                  <span style="display:inline-flex; align-items:center;">
                    ${renderSemaphorePillIconSvg(bs.pillStatus)}
                    <span>${bs.doneCount}/${bs.totalTurmas}</span>
                  </span>
                  ${bs.avgScore !== null ? `<span style="font-weight:900;">${bs.avgScore}%</span>` : ''}
                </div>
                <div class="pill-sub">${bs.totalTurmas > 0 ? Math.round((bs.doneCount / bs.totalTurmas) * 100) + '% turmas' : 'Sem turmas'}</div>
              </div>
            </td>
          `).join('');

          const mobBimCells = r.bimSummaries.map(bs => `
            <div class="sem-status-pill status-${bs.pillStatus}" onclick="focusCoverageSchoolClasses('${safeU}')">
              <div class="pill-top">
                <span style="display:inline-flex; align-items:center; gap:3px;">
                  ${renderSemaphorePillIconSvg(bs.pillStatus)}
                  <span>${bs.bName.replace(' Bimestre', '')}</span>
                </span>
              </div>
              <div class="pill-sub">${bs.doneCount}/${bs.totalTurmas}${bs.avgScore !== null ? ' · ' + bs.avgScore + '%' : ''}</div>
            </div>
          `).join('');

          const cycleBar = `
            <div class="sem-cycle-progress-wrap">
              <div class="sem-cycle-text">
                <span>${r.completedSlots}/${r.totalSlots}</span>
                <span>${r.cyclePct}%</span>
              </div>
              <div class="sem-cycle-bar-bg">
                <div class="sem-cycle-bar-fill" style="width:${r.cyclePct}%; background:${r.cyclePct === 100 ? '#16A34A' : r.cyclePct >= 50 ? 'var(--primary)' : '#EAB308'};"></div>
              </div>
            </div>
          `;

          schoolRowsHtml += `
            <tr>
              <td>
                <strong style="color:var(--ink-primary); font-size:13px;">${escapeCompareHtml(r.uName)}</strong>
                <div style="font-size:11px; color:var(--ink-muted); margin-top:2px;">
                  Coord.: ${escapeCompareHtml(r.coordName)} · ${r.totalTurmas} turmas
                </div>
              </td>
              ${bimCells}
              <td>${cycleBar}</td>
              <td style="text-align:center; white-space:nowrap;">
                <div class="ue-action-group">
                  <button type="button" class="btn btn-secondary btn-action-sem" onclick="focusCoverageSchoolClasses('${safeU}')">Ver turmas</button>
                  ${r.isOwnPolo ? `<button type="button" class="btn btn-secondary btn-action-sem" onclick="openFormadoraNoteForSchool('${safeU}', '${safeC}')">+ Nota</button>` : ''}
                </div>
              </td>
            </tr>
          `;

          schoolMobileCardsHtml += `
            <div class="sem-mobile-class-card ${r.hasOverdueCurrentOrPast ? 'has-overdue' : ''}">
              <div class="sem-mobile-card-header">
                <div style="min-width:0;">
                  <div class="sem-mobile-class-name">${escapeCompareHtml(r.uName)}</div>
                  <div class="sem-mobile-class-sub">Coord.: ${escapeCompareHtml(r.coordName)} · ${r.totalTurmas} turmas</div>
                </div>
                <span class="sem-mobile-cycle-badge">${r.cyclePct}%</span>
              </div>
              <div class="sem-mobile-bim-grid">${mobBimCells}</div>
              <div class="sem-mobile-card-actions">
                <button type="button" class="btn btn-secondary btn-action-sem" onclick="focusCoverageSchoolClasses('${safeU}')">Ver turmas</button>
                ${r.isOwnPolo ? `<button type="button" class="btn btn-secondary btn-action-sem" onclick="openFormadoraNoteForSchool('${safeU}', '${safeC}')">+ Nota</button>` : ''}
              </div>
            </div>
          `;
        });

        html += `
          <div class="semaphore-summary-strip semaphore-stats-grid ind-sem-compact-strip">
            <div class="sem-summary-item sem-stat-card ${schoolsWithPending > 0 ? 'alert-card' : ''}">
              <div class="sem-stat-label"><span>Escolas c/ pendência</span></div>
              <div class="sem-stat-value">${schoolsWithPending}</div>
            </div>
            <div class="sem-stat-card">
              <div class="sem-stat-label"><span>Em andamento · ${curBim.replace(' Bimestre', '')}</span></div>
              <div class="sem-stat-value">${schoolsInProgress}</div>
            </div>
            <div class="sem-stat-card">
              <div class="sem-stat-label"><span>Escolas 100% · ${curBim.replace(' Bimestre', '')}</span></div>
              <div class="sem-stat-value">${schools100Current}<span class="ind-sem-denom">/${schoolCoverageRows.length}</span></div>
            </div>
            <div class="sem-stat-card">
              <div class="sem-stat-label"><span>Ciclo anual do polo</span></div>
              <div class="sem-stat-value">${poloCyclePct}%</div>
            </div>
          </div>
          <div class="semaphore-table-wrapper">
            <table class="semaphore-table">
              <thead>
                <tr>
                  <th style="width:24%;">Unidade Escolar</th>
                  <th style="text-align:center;">1º Bim</th>
                  <th style="text-align:center;">2º Bim</th>
                  <th style="text-align:center;">3º Bim</th>
                  <th style="text-align:center;">4º Bim</th>
                  <th style="width:14%;">Ciclo Anual</th>
                  <th style="text-align:center; width:14%;">Ação</th>
                </tr>
              </thead>
              <tbody>${schoolRowsHtml}</tbody>
            </table>
          </div>
          <div class="semaphore-mobile-list">${schoolMobileCardsHtml}</div>
        `;
      } else if (viewMode === 'classes') {
        html += `
            <!-- Fita Compacta de Resumo -->
            <div class="semaphore-summary-strip semaphore-stats-grid ind-sem-compact-strip">
              <div class="sem-summary-item sem-stat-card ${semOverdueClassesCount > 0 ? 'alert-card' : ''}">
                <div class="sem-stat-label"><span>Não realizadas</span></div>
                <div class="sem-stat-value">${semOverdueClassesCount}</div>
              </div>

              <div class="sem-stat-card">
                <div class="sem-stat-label"><span>Pendentes · ${curBim.replace(' Bimestre', '')}</span></div>
                <div class="sem-stat-value">${semInProgressPendingCount}</div>
              </div>

              <div class="sem-stat-card">
                <div class="sem-stat-label"><span>Concluídas · ${curBim.replace(' Bimestre', '')}</span></div>
                <div class="sem-stat-value">${semCompletedCurrentBimCount}<span class="ind-sem-denom">/${scopedClasses.length}</span></div>
              </div>

              <div class="sem-stat-card">
                <div class="sem-stat-label"><span>Ciclo anual</span></div>
                <div class="sem-stat-value">${overallCyclePct}%</div>
              </div>
            </div>

            <!-- Barra de Filtros Rápidos de Status -->
            <div class="semaphore-filters-bar">
              <button type="button" class="sem-filter-chip ${statusFilter === 'all' ? 'active' : ''}" onclick="filterSemaphoreByStatus('all')">
                Todas (${scopedClasses.length})
              </button>
              <button type="button" class="sem-filter-chip chip-red ${statusFilter === 'overdue' ? 'active' : ''}" onclick="filterSemaphoreByStatus('overdue')">
                <span>Não realizadas (${semOverdueClassesCount})</span>
              </button>
              <button type="button" class="sem-filter-chip ${statusFilter === 'in_progress' ? 'active' : ''}" onclick="filterSemaphoreByStatus('in_progress')">
                <span>No Prazo (${semInProgressPendingCount})</span>
              </button>
              <button type="button" class="sem-filter-chip chip-green ${statusFilter === 'completed_cur' ? 'active' : ''}" onclick="filterSemaphoreByStatus('completed_cur')">
                <span>Concluídas (${semCompletedCurrentBimCount})</span>
              </button>
              <button type="button" class="sem-filter-chip ${statusFilter === 'completed_all' ? 'active' : ''}" onclick="filterSemaphoreByStatus('completed_all')">
                <span>Ciclo 100% (${semCycleCompletedClassesCount})</span>
              </button>
            </div>
        `;

        if (filteredClassesStatusData.length === 0) {
          html += `
            <div class="ind-empty-subtle" style="text-align:center; padding:24px 16px;">
              Nenhuma turma encontrada para o filtro selecionado.
            </div>
          `;
        } else {
          // Renderização da Tabela Matricial (Desktop)
          let tableRows = '';
          let mobileCards = '';

          filteredClassesStatusData.forEach(item => {
            const cls = item.classObj;
            const teachersStr = (cls.teachers && cls.teachers.length > 0) ? cls.teachers.join(', ') : 'Equipe Regente Titular';
            const shiftStr = formatMECShift(cls.shift);

            const bimesterCellsHtml = BIMESTERS_CANONICAL.map(bName => {
              const st = item.bimesterStatuses[bName];
              return `
                <td style="text-align:center; padding:8px 6px;">
                  <div class="sem-status-pill status-${st.status}" onclick="handleSemaphoreCellClick('${cls.name.replace(/'/g, "\\'")}', '${cls.school.replace(/'/g, "\\'")}', '${bName}', ${JSON.stringify(st).replace(/"/g, '&quot;')})" title="Clique para detalhes ou ações imediatas">
                    <div class="pill-top">
                      <span style="display:inline-flex; align-items:center;">
                        ${renderSemaphorePillIconSvg(st.status)}
                        <span>${bName.replace(' Bimestre', '')}</span>
                      </span>
                      ${st.score !== null ? `<span style="font-weight:900;">${st.score}%</span>` : ''}
                    </div>
                    <div class="pill-sub">${st.label}</div>
                  </div>
                </td>
              `;
            }).join('');

            const mobileBimGridHtml = BIMESTERS_CANONICAL.map(bName => {
              const st = item.bimesterStatuses[bName];
              return `
                <div class="sem-status-pill status-${st.status}" onclick="handleSemaphoreCellClick('${cls.name.replace(/'/g, "\\'")}', '${cls.school.replace(/'/g, "\\'")}', '${bName}', ${JSON.stringify(st).replace(/"/g, '&quot;')})">
                  <div class="pill-top">
                    <span style="display:inline-flex; align-items:center; gap:3px;">
                      ${renderSemaphorePillIconSvg(st.status)}
                      <span>${bName.replace(' Bimestre', '')}</span>
                    </span>
                  </div>
                  <div class="pill-sub">${st.score !== null ? st.score + '%' : st.label}</div>
                </div>
              `;
            }).join('');

            const cycleProgressHtml = `
              <div class="sem-cycle-progress-wrap">
                <div class="sem-cycle-text">
                  <span>${item.completedCount}/4</span>
                  <span>${item.cyclePct}%</span>
                </div>
                <div class="sem-cycle-bar-bg">
                  <div class="sem-cycle-bar-fill" style="width:${item.cyclePct}%; background:${item.cyclePct === 100 ? '#16A34A' : item.cyclePct >= 50 ? 'var(--primary)' : '#EAB308'};"></div>
                </div>
              </div>
            `;

            const stageLabelHtml = cls.stage ? `<div style="font-size:11px; color:var(--ink-muted); margin-top:1px;">${normalizeStageName(cls.stage)}</div>` : '';
            const isCoordRole = user && user.roleKey === 'coordenador';
            const isOwnFormadorUnit = user && user.roleKey === 'formador' && (ownFormadorUnits.length === 0 || ownFormadorUnits.includes(cls.school));
            const nextSchedulableBim = getNextSchedulableBimesterForClass(cls.name, cls.school);
            const showSchedBtn = isCoordRole && Boolean(nextSchedulableBim);
            const schoolPrefixHtml = targetSchoolsInFocus.length > 1
              ? `<span style="font-weight:600; color:var(--ink-body);">${escapeCompareHtml(cls.school)}</span> · `
              : '';
            const safeClsName = cls.name.replace(/'/g, "\\'");
            const safeClsSchool = cls.school.replace(/'/g, "\\'");
            const clsCoord = (appState.teamMembers || []).find(m => m.roleKey === 'coordenador' && m.school === cls.school);
            const safeClsCoord = (clsCoord ? clsCoord.name : '').replace(/'/g, "\\'");
            tableRows += `
              <tr>
                <td>
                  <strong style="color:var(--ink-primary); font-size:13px;">${cls.name}</strong>
                  ${stageLabelHtml}
                  <div style="font-size:11px; color:var(--ink-muted); margin-top:2px;">
                    ${schoolPrefixHtml}<span style="font-weight:700; color:var(--primary);">${shiftStr}</span> · ${teachersStr}
                  </div>
                </td>
                ${bimesterCellsHtml}
                <td>${cycleProgressHtml}</td>
                <td style="text-align:center; white-space:nowrap;">
                  ${showSchedBtn ? `
                    <button type="button" class="btn btn-secondary btn-action-sem" style="font-size:11px; padding:5px 9px; display:inline-flex; align-items:center; gap:4px;" onclick="quickScheduleForClass('${safeClsName}', '${safeClsSchool}', '${nextSchedulableBim}')">
                      <span>Agendar</span>
                    </button>
                  ` : isOwnFormadorUnit ? `
                    <button type="button" class="btn btn-secondary btn-action-sem" style="font-size:11px; padding:5px 9px; display:inline-flex; align-items:center; gap:4px;" onclick="openFormadoraNoteForSchool('${safeClsSchool}', '${safeClsCoord}')">
                      <span>+ Nota</span>
                    </button>
                  ` : `<span style="font-size:11px; color:var(--ink-muted);">${isCoordRole ? '—' : 'Consulta'}</span>`}
                </td>
              </tr>
            `;

            mobileCards += `
              <div class="sem-mobile-class-card ${item.hasOverdue ? 'has-overdue' : ''}">
                <div class="sem-mobile-card-header">
                  <div style="min-width:0;">
                    <div class="sem-mobile-class-name">${cls.name}</div>
                    ${stageLabelHtml}
                    <div class="sem-mobile-class-sub"><span style="font-weight:600; color:var(--brand-primary);">${shiftStr}</span> · ${teachersStr}</div>
                  </div>
                  <span class="ind-sem-fraction">${item.completedCount}/4</span>
                </div>
                
                <div class="sem-mobile-bimesters-grid ind-sem-grid-4">
                  ${mobileBimGridHtml}
                </div>

                ${(item.completedCount < 4 && showSchedBtn) ? `
                  <div class="ind-sem-mobile-action">
                    <button type="button" class="btn btn-secondary btn-action-sem" style="font-size:12px; min-height:38px; padding:4px 12px; width:100%; justify-content:center;" onclick="quickScheduleForClass('${cls.name.replace(/'/g, "\\'")}', '${cls.school.replace(/'/g, "\\'")}', '${nextSchedulableBim}')">
                      Agendar próxima
                    </button>
                  </div>
                ` : ''}
              </div>
            `;
          });

          html += `
            <div class="semaphore-table-view">
              <table class="semaphore-table">
                <thead>
                  <tr>
                    <th>Turma da Educação Infantil</th>
                    <th class="col-bim">1º Bimestre<br><span class="sem-bim-dates" style="font-size:10px; font-weight:normal; opacity:0.8;">${getBimesterPeriodDisplay('1º Bimestre')}</span></th>
                    <th class="col-bim">2º Bimestre<br><span class="sem-bim-dates" style="font-size:10px; font-weight:normal; opacity:0.8;">${getBimesterPeriodDisplay('2º Bimestre')}</span></th>
                    <th class="col-bim">3º Bimestre<br><span class="sem-bim-dates" style="font-size:10px; font-weight:normal; opacity:0.8;">${getBimesterPeriodDisplay('3º Bimestre')}</span></th>
                    <th class="col-bim">4º Bimestre<br><span class="sem-bim-dates" style="font-size:10px; font-weight:normal; opacity:0.8;">${getBimesterPeriodDisplay('4º Bimestre')}</span></th>
                    <th style="width:120px;">Ciclo Anual</th>
                    <th style="width:90px; text-align:center;">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  ${tableRows}
                </tbody>
              </table>
            </div>

            <div class="semaphore-cards-view">
              ${mobileCards}
            </div>
          `;
        }
      } else {
        html += `
          <div class="semaphore-summary-strip semaphore-stats-grid ind-sem-compact-strip">
            <div class="sem-summary-item sem-stat-card ${semOverdueTeachersCount > 0 ? 'alert-card' : ''}">
              <div class="sem-stat-label"><span>Não realizadas</span></div>
              <div class="sem-stat-value">${semOverdueTeachersCount}</div>
            </div>

            <div class="sem-stat-card">
              <div class="sem-stat-label"><span>Pendentes · ${curBim.replace(' Bimestre', '')}</span></div>
              <div class="sem-stat-value">${semInProgressPendingTeachersCount}</div>
            </div>

            <div class="sem-stat-card">
              <div class="sem-stat-label"><span>Cobertos · ${curBim.replace(' Bimestre', '')}</span></div>
              <div class="sem-stat-value">${semCompletedCurrentBimTeachersCount}<span class="ind-sem-denom">/${scopedAvaliandos.length}</span></div>
            </div>

            <div class="sem-stat-card">
              <div class="sem-stat-label"><span>Avanço do Ciclo Docente</span></div>
              <div class="sem-stat-value">${overallTeacherCyclePct}%</div>
            </div>
          </div>

          <div class="semaphore-filters-bar">
            <button type="button" class="sem-filter-chip ${teacherStatusFilter === 'all' ? 'active' : ''}" onclick="filterTeacherSemaphoreByStatus('all')">
              Todos (${scopedAvaliandos.length})
            </button>
            <button type="button" class="sem-filter-chip chip-red ${teacherStatusFilter === 'overdue' ? 'active' : ''}" onclick="filterTeacherSemaphoreByStatus('overdue')">
              <span>Não realizadas (${semOverdueTeachersCount})</span>
            </button>
            <button type="button" class="sem-filter-chip ${teacherStatusFilter === 'in_progress' ? 'active' : ''}" onclick="filterTeacherSemaphoreByStatus('in_progress')">
              <span>No Prazo (${semInProgressPendingTeachersCount})</span>
            </button>
            <button type="button" class="sem-filter-chip chip-green ${teacherStatusFilter === 'completed_cur' ? 'active' : ''}" onclick="filterTeacherSemaphoreByStatus('completed_cur')">
              <span>Cobertos (${semCompletedCurrentBimTeachersCount})</span>
            </button>
            <button type="button" class="sem-filter-chip ${teacherStatusFilter === 'completed_all' ? 'active' : ''}" onclick="filterTeacherSemaphoreByStatus('completed_all')">
              <span>Ciclo 100% (${semCycleCompletedTeachersCount})</span>
            </button>
          </div>
        `;

        if (filteredTeachersStatusData.length === 0) {
          html += `
            <div class="ind-empty-subtle" style="text-align:center; padding:24px 16px;">
              Nenhum docente localizado para o filtro selecionado.
            </div>
          `;
        } else {
          let teacherTableRows = '';
          let teacherMobileCards = '';

          filteredTeachersStatusData.forEach(item => {
            const member = item.member;
            const targetClass = member.classAssigned || 'Turma Regente';
            const memberSchool = member.school || 'Unidade Escolar';
            const nextBim = getNextEligibleBimesterForTeacher(member.name, memberSchool);

            const bimesterCellsHtml = BIMESTERS_CANONICAL.map(bName => {
              const st = item.bimesterStatuses[bName];
              return `
                <td style="text-align:center; padding:8px 6px;">
                  <div class="sem-status-pill status-${st.status}" onclick="handleTeacherSemaphoreCellClick('${member.name.replace(/'/g, "\\'")}', '${memberSchool.replace(/'/g, "\\'")}', '${bName}', ${JSON.stringify(st).replace(/"/g, '&quot;')})" title="Clique para detalhes ou ações imediatas">
                    <div class="pill-top">
                      <span style="display:inline-flex; align-items:center;">
                        ${renderSemaphorePillIconSvg(st.status)}
                        <span>${bName.replace(' Bimestre', '')}</span>
                      </span>
                      ${st.score !== null ? `<span style="font-weight:900;">${st.score}%</span>` : ''}
                    </div>
                    <div class="pill-sub">${st.label}</div>
                  </div>
                </td>
              `;
            }).join('');

            const mobileBimGridHtml = BIMESTERS_CANONICAL.map(bName => {
              const st = item.bimesterStatuses[bName];
              return `
                <div class="sem-status-pill status-${st.status}" onclick="handleTeacherSemaphoreCellClick('${member.name.replace(/'/g, "\\'")}', '${memberSchool.replace(/'/g, "\\'")}', '${bName}', ${JSON.stringify(st).replace(/"/g, '&quot;')})">
                  <div class="pill-top">
                    <span style="display:inline-flex; align-items:center; gap:3px;">
                      ${renderSemaphorePillIconSvg(st.status)}
                      <span>${bName.replace(' Bimestre', '')}</span>
                    </span>
                  </div>
                  <div class="pill-sub">${st.score !== null ? st.score + '%' : st.label}</div>
                </div>
              `;
            }).join('');

            const cycleProgressHtml = `
              <div class="sem-cycle-progress-wrap">
                <div class="sem-cycle-text">
                  <span>${item.completedCount}/4</span>
                  <span>${item.cyclePct}%</span>
                </div>
                <div class="sem-cycle-bar-bg">
                  <div class="sem-cycle-bar-fill" style="width:${item.cyclePct}%; background:${item.cyclePct === 100 ? '#16A34A' : item.cyclePct >= 50 ? 'var(--primary)' : '#EAB308'};"></div>
                </div>
              </div>
            `;

            const activeYear = appState.selectedAcademicYear || '2026';
            const memberClasses = (appState.classes || []).filter(c => 
              (c.academicYear || '2026') === activeYear &&
              (
                (Array.isArray(c.teachers) && c.teachers.includes(member.name)) ||
                (Array.isArray(c.teachersMorning) && c.teachersMorning.includes(member.name)) ||
                (Array.isArray(c.teachersAfternoon) && c.teachersAfternoon.includes(member.name))
              )
            );

            let classesSummaryHtml = member.classAssigned || 'Turma Regente';
            if (memberClasses.length > 1) {
              const formattedList = memberClasses.map(c => {
                const shiftShort = (c.shift || '').toLowerCase().includes('vespertino') ? 'Tarde' : 'Manhã';
                return `${c.name} (${shiftShort})`;
              }).join(' · ');
              classesSummaryHtml = `<span style="font-weight:700; color:var(--primary);">${formattedList}</span> <span class="badge-hallmark-accent" style="font-size:10px; padding:1px 5px;">Dobra</span>`;
            } else if (memberClasses.length === 1) {
              const c = memberClasses[0];
              const shiftShort = (c.shift || '').toLowerCase().includes('vespertino') ? 'Tarde' : 'Manhã';
              classesSummaryHtml = `<span style="font-weight:700; color:var(--primary);">${c.name} (${shiftShort})</span>`;
            }
            const targetPrimaryClass = memberClasses[0] ? memberClasses[0].name : targetClass;
            const canScheduleMember = !(user.roleKey === 'formador' && ownFormadorUnits.length > 0 && !ownFormadorUnits.includes(memberSchool));

            teacherTableRows += `
              <tr>
                <td>
                  <strong style="color:var(--ink-primary); font-size:13px;">${member.name}</strong>
                  <div style="font-size:11px; color:var(--ink-muted); margin-top:2px;">
                    ${classesSummaryHtml} · ${memberSchool}
                  </div>
                </td>
                ${bimesterCellsHtml}
                <td>${cycleProgressHtml}</td>
                <td style="text-align:center; white-space:nowrap;">
                  <div style="display:flex; gap:6px; justify-content:center;">
                    ${canScheduleMember ? `<button type="button" class="btn btn-secondary btn-action-sem" style="font-size:11px; padding:5px 9px;" onclick="quickScheduleForClass('${targetPrimaryClass.replace(/'/g, "\\'")}', '${memberSchool.replace(/'/g, "\\'")}', '${nextBim}')">Agendar</button>` : ''}
                    <button type="button" class="btn btn-secondary btn-action-sem" style="font-size:11px; padding:5px 9px;" onclick="selectTeacherForLongitudinalAnalysis('${member.name.replace(/'/g, "\\'")}')">Raio-X</button>
                  </div>
                </td>
              </tr>
            `;

            teacherMobileCards += `
              <div class="sem-mobile-class-card ${item.hasOverdue ? 'has-overdue' : ''}">
                <div class="sem-mobile-card-header">
                  <div style="min-width:0;">
                    <div class="sem-mobile-class-name">${member.name}</div>
                    <div class="sem-mobile-class-sub">${classesSummaryHtml} · ${memberSchool}</div>
                  </div>
                  <span class="ind-sem-fraction">${item.completedCount}/4</span>
                </div>

                <div class="sem-mobile-bimesters-grid ind-sem-grid-4">
                  ${mobileBimGridHtml}
                </div>

                <div class="ind-sem-mobile-action" style="display:flex; gap:8px;">
                  ${(item.completedCount < 4 && canScheduleMember) ? `
                    <button type="button" class="btn btn-secondary btn-action-sem" style="flex:1; font-size:12px; min-height:38px; padding:4px 10px; justify-content:center;" onclick="quickScheduleForClass('${targetPrimaryClass.replace(/'/g, "\\'")}', '${memberSchool.replace(/'/g, "\\'")}', '${nextBim}')">
                      Agendar
                    </button>
                  ` : ''}
                  <button type="button" class="btn btn-secondary btn-action-sem" style="flex:1; font-size:12px; min-height:38px; padding:4px 10px; justify-content:center;" onclick="selectTeacherForLongitudinalAnalysis('${member.name.replace(/'/g, "\\'")}')">
                    Raio-X
                  </button>
                </div>
              </div>
            `;
          });

          html += `
            <div class="semaphore-table-view">
              <table class="semaphore-table">
                <thead>
                  <tr>
                    <th>Docente Regente Titular</th>
                    <th class="col-bim">1º Bimestre<br><span class="sem-bim-dates" style="font-size:10px; font-weight:normal; opacity:0.8;">${getBimesterPeriodDisplay('1º Bimestre')}</span></th>
                    <th class="col-bim">2º Bimestre<br><span class="sem-bim-dates" style="font-size:10px; font-weight:normal; opacity:0.8;">${getBimesterPeriodDisplay('2º Bimestre')}</span></th>
                    <th class="col-bim">3º Bimestre<br><span class="sem-bim-dates" style="font-size:10px; font-weight:normal; opacity:0.8;">${getBimesterPeriodDisplay('3º Bimestre')}</span></th>
                    <th class="col-bim">4º Bimestre<br><span class="sem-bim-dates" style="font-size:10px; font-weight:normal; opacity:0.8;">${getBimesterPeriodDisplay('4º Bimestre')}</span></th>
                    <th style="width:120px;">Ciclo Anual</th>
                    <th style="width:140px; text-align:center;">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  ${teacherTableRows}
                </tbody>
              </table>
            </div>

            <div class="semaphore-cards-view">
              ${teacherMobileCards}
            </div>
          `;
        }
      }

      html += `
          </div>
        </div>
      `;

      container.innerHTML = html;
      syncIndicatorsFilterUI();
      // PILAR 9: Atualiza o badge compacto do botão flutuante mobile
      updateMobileIndicatorsActiveBadge();
    }

    // =========================================================================
    // ROTINAS DE EXTRAÇÃO E EXPORTAÇÃO (PDF & CSV) DO PROFESSOR ESPECÍFICO
    // =========================================================================

    function exportCurrentIndicatorsView() {
      const activeYearEmb = (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      const bimesterEmb = document.getElementById('indicatorsBimesterFilter')?.value || 'ALL';
      if (typeof isReportEmbargoedForUser === 'function' && isReportEmbargoedForUser(getCurrentUser(), activeYearEmb, bimesterEmb)) {
        showToast('Os relatórios analíticos deste ciclo serão disponibilizados após a sessão presencial de devolutiva pedagógica pactuada pelo Núcleo de EI.');
        return;
      }

      const targetTypeSelExp = document.getElementById('indicatorsTargetTypeFilter');
      const targetTypeExp = targetTypeSelExp ? targetTypeSelExp.value : 'professora';
      if (targetTypeExp === 'professora' && appState.indicatorsCompareMode === 'class_vs_class') {
        if (typeof triggerSmartPdfPrint === 'function') {
          triggerSmartPdfPrint({ rootEl: document.getElementById('screenIndicators'), delayMs: 80 });
        } else {
          window.print();
        }
        return;
      }

      const memberSelect = document.getElementById('indicatorsMemberFilter');
      const activeMember = (memberSelect && memberSelect.value) ? memberSelect.value : 'ALL';

      if (activeMember !== 'ALL') {
        exportTeacherLongitudinalPDF(activeMember);
      } else {
        if (typeof triggerSmartPdfPrint === 'function') {
          triggerSmartPdfPrint({ rootEl: document.getElementById('screenIndicators'), delayMs: 80 });
        } else {
          window.print();
        }
      }
    }

    function exportTeacherLongitudinalPDF(teacherName) {
      const activeYearEmb = (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      const bimesterEmb = document.getElementById('indicatorsBimesterFilter')?.value || 'ALL';
      if (typeof isReportEmbargoedForUser === 'function' && isReportEmbargoedForUser(getCurrentUser(), activeYearEmb, bimesterEmb)) {
        showToast('Os relatórios analíticos deste ciclo serão disponibilizados após a sessão presencial de devolutiva pedagógica pactuada pelo Núcleo de EI.');
        return;
      }

      const targetTypeSelect = document.getElementById('indicatorsTargetTypeFilter');
      const targetType = targetTypeSelect ? targetTypeSelect.value : 'professora';
      const user = getCurrentUser();

      const member = (appState.teamMembers || []).find(m => m.name === teacherName) || { name: teacherName };
      const memberObs = getScopedObservations().filter(o => {
        if (o.status !== 'finalized' && o.status !== 'concluida') return false;
        const matchesType = targetType === 'coordenador' 
          ? o.evaluatedType === 'coordenador' 
          : (o.evaluatedType === 'professora' || o.evaluatedType === 'turma');
        if (!matchesType) return false;
        return o.teacherName === teacherName || (o.teachers && o.teachers.includes(teacherName)) || (o.teacherName && o.teacherName.includes(teacherName));
      });
      memberObs.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

      const memberSchool = member.school || (memberObs[0]?.schoolName) || 'Não informada';
      const memberRole = member.roleTitle || (targetType === 'coordenador' ? 'Coordenação Pedagógica' : 'Professor(a) de Educação Infantil');

      // PILAR 17: Mapeamento de todas as turmas para cabeçalho da Ficha Individual
      const activeYear = (appState && appState.selectedAcademicYear) || '2026';
      const teacherClasses = (appState.classes || []).filter(c => 
        (c.academicYear || '2026') === activeYear &&
        (
          (Array.isArray(c.teachers) && c.teachers.includes(teacherName)) ||
          (Array.isArray(c.teachersMorning) && c.teachersMorning.includes(teacherName)) ||
          (Array.isArray(c.teachersAfternoon) && c.teachersAfternoon.includes(teacherName))
        )
      );

      let memberClass = 'Educação Infantil';
      if (teacherClasses.length > 1) {
        memberClass = teacherClasses.map(c => `${c.name} (${c.shift || 'Parcial'})`).join(' | ');
      } else if (teacherClasses.length === 1) {
        memberClass = `${teacherClasses[0].name} (${teacherClasses[0].shift || 'Parcial'})`;
      } else {
        memberClass = member.classAssigned || (memberObs[0]?.className) || 'Educação Infantil';
      }

      const memberSupervisor = member.supervisor || (memberObs[0]?.evaluatedBy) || user.name;

      const activeSections = targetType === 'coordenador' 
        ? (appState.activeSectionsCoordinator || DEFAULT_SECTIONS_COORDINATOR)
        : (appState.activeSectionsTeacher || DEFAULT_SECTIONS_TEACHER);

      const bimesters = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];

      const printContainer = document.getElementById('teacherLongitudinalPrintSection');
      if (!printContainer) return;

      const todayStr = new Date().toLocaleDateString('pt-BR');

      let printHtml = `
        <div class="pdf-longitudinal-header" style="border-bottom: 2px solid #004C99; padding-bottom: 12px; margin-bottom: 20px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div>
              <h2 style="color:#004C99; font-size:18pt; font-weight:800; margin:0;">PROJETO SERTÃO CRIANÇA</h2>
              <p style="font-size:11pt; color:#334155; font-weight:600; margin:2px 0 0 0;">Supervisão e Acompanhamento Formativo em Educação Infantil</p>
            </div>
            <div style="text-align:right; font-size:9pt; color:#64748B;">
              <strong>Ficha de Acompanhamento Longitudinal Individual</strong><br>
              Emissão: ${todayStr}
            </div>
          </div>
        </div>

        <!-- Dossiê do Profissional -->
        <div class="pdf-longitudinal-dossier" style="border:1px solid #CBD5E1; border-radius:6px; padding:12px; margin-bottom:20px; background:#F8FAFC;">
          <table style="width:100%; font-size:10pt; border-collapse:collapse;">
            <tr>
              <td style="padding:4px 8px; width:50%;"><strong>Profissional:</strong> ${teacherName}</td>
              <td style="padding:4px 8px; width:50%;"><strong>Função / Cargo:</strong> ${memberRole}</td>
            </tr>
            <tr>
              <td style="padding:4px 8px;"><strong>Unidade Escolar:</strong> ${memberSchool}</td>
              <td style="padding:4px 8px;"><strong>Turma / Atuação:</strong> ${memberClass}</td>
            </tr>
            <tr>
              <td style="padding:4px 8px;"><strong>Supervisor(a) Formador(a):</strong> ${memberSupervisor}</td>
              <td style="padding:4px 8px;"><strong>Observações Finalizadas:</strong> ${memberObs.length} de 4 bimestres</td>
            </tr>
          </table>
        </div>

        <h3 class="pdf-heading" style="font-size:13pt; font-weight:800; color:#1E293B; margin-bottom:10px; text-transform:uppercase;">
          Matriz de Evolução Pedagógica Item a Item
        </h3>
      `;

      activeSections.forEach((sec, sIdx) => {
        printHtml += `
          <div class="pdf-block pdf-longitudinal-dim" style="margin-bottom:18px;">
            <div class="pdf-heading" style="font-size:11pt; font-weight:800; color:#004C99; border-bottom:1.5px solid #CBD5E1; padding-bottom:4px; margin-bottom:8px;">
              ${sIdx + 1}. ${(sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim()}
            </div>
        `;

        sec.subSections.forEach((sub) => {
          printHtml += `
            <div class="pdf-block pdf-longitudinal-sub" style="margin-bottom:12px;">
              <div class="pdf-heading" style="font-size:10pt; font-weight:700; color:#334155; margin-bottom:6px; background:#F1F5F9; padding:4px 8px;">
                ${sub.id} ${(sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim()}
              </div>

              <table class="teacher-print-table">
                <thead>
                  <tr>
                    <th style="width:45%;">Critério</th>
                    <th style="width:11%; text-align:center;">1º Bim</th>
                    <th style="width:11%; text-align:center;">2º Bim</th>
                    <th style="width:11%; text-align:center;">3º Bim</th>
                    <th style="width:11%; text-align:center;">4º Bim</th>
                    <th style="width:11%; text-align:center;">Tendência</th>
                  </tr>
                </thead>
                <tbody>
          `;

          sub.criteria.forEach((crit) => {
            if (typeof isSpecialMaterialCriterion === 'function' && isSpecialMaterialCriterion(crit)) return;
            const responsesByBim = {};
            const commentsByBim = [];

            bimesters.forEach(bim => {
              const obs = memberObs.find(o => o.bimester === bim);
              if (obs) {
                const r = obs.responses ? obs.responses[crit.id] : null;
                if (r) responsesByBim[bim] = r;

                const cText = (obs.criterionComments && obs.criterionComments[crit.id]) || (obs.notes && obs.notes[crit.id]);
                if (cText && cText.trim() !== '') {
                  commentsByBim.push({
                    bimester: bim,
                    comment: cText.trim()
                  });
                }
              }
            });

            const trend = calculateCriterionTrend(responsesByBim, crit);

            const formatPrintStatus = (r) => {
              if (!r) return '—';
              if (typeof formatCriterionResponseMeta === 'function') {
                const meta = formatCriterionResponseMeta(r, crit, targetType === 'coordenador');
                const colorMap = {
                  'is-consistent': '#166534',
                  'is-partial': '#B45309',
                  'is-notdone': '#991B1B',
                  'is-na': '#64748B'
                };
                if (meta.badgeClass === 'is-na') return '<span style="color:#64748B;">N/A</span>';
                return `<strong style="color:${colorMap[meta.badgeClass] || '#334155'};">${meta.shortLabel}</strong>`;
              }
              if (r === 'consistent') return '<strong style="color:#166534;">Consistente</strong>';
              if (r === 'partial') return '<strong style="color:#B45309;">Parcial</strong>';
              if (r === 'not_done') return '<strong style="color:#991B1B;">Não Realiz.</strong>';
              if (r === 'na') return '<span style="color:#64748B;">N/A</span>';
              return '—';
            };

            printHtml += `
              <tr style="page-break-inside:avoid;">
                <td style="padding:5px 6px;">
                  <strong>[${crit.id}]</strong> ${crit.text}
                  ${commentsByBim.length > 0 ? `
                    <div style="font-size:8.5pt; color:#475569; font-style:italic; margin-top:3px;">
                      ${commentsByBim.map(cb => `● ${cb.bimester}: "${cb.comment}"`).join(' ')}
                    </div>
                  ` : ''}
                </td>
                <td style="text-align:center;">${formatPrintStatus(responsesByBim['1º Bimestre'])}</td>
                <td style="text-align:center;">${formatPrintStatus(responsesByBim['2º Bimestre'])}</td>
                <td style="text-align:center;">${formatPrintStatus(responsesByBim['3º Bimestre'])}</td>
                <td style="text-align:center;">${formatPrintStatus(responsesByBim['4º Bimestre'])}</td>
                <td style="text-align:center; font-weight:700; font-size:9pt;">${trend.icon} ${trend.text}</td>
              </tr>
            `;
          });

          printHtml += `
                </tbody>
              </table>
            </div>
          `;
        });

        printHtml += `</div>`;
      });

      // Assinaturas Formais
      printHtml += `
        <div class="print-signatures-box" style="margin-top:40px; page-break-inside:avoid;">
          <div class="print-signature-line">
            Assinatura do(a) Profissional Avaliado(a)<br>
            <span style="font-size:9pt; font-weight:normal; color:#475569;">${teacherName}</span>
          </div>
          <div class="print-signature-line">
            Assinatura do(a) Supervisor(a) Pedagógico(a)<br>
            <span style="font-size:9pt; font-weight:normal; color:#475569;">${memberSupervisor}</span>
          </div>
        </div>
      `;

      printContainer.innerHTML = printHtml;

      // Dispara Impressão Isolada com Paginação Inteligente
      if (typeof triggerSmartPdfPrint === 'function') {
        triggerSmartPdfPrint({
          rootEl: printContainer,
          bodyClass: 'printing-teacher-longitudinal',
          delayMs: 150
        });
      } else {
        document.body.classList.add('printing-teacher-longitudinal');
        setTimeout(() => {
          window.print();
          setTimeout(() => {
            document.body.classList.remove('printing-teacher-longitudinal');
          }, 1000);
        }, 150);
      }
    }

    function exportTeacherLongitudinalCSV(teacherName) {
      const targetTypeSelect = document.getElementById('indicatorsTargetTypeFilter');
      const targetType = targetTypeSelect ? targetTypeSelect.value : 'professora';

      const memberObs = getScopedObservations().filter(o => {
        if (o.status !== 'finalized' && o.status !== 'concluida') return false;
        const matchesType = targetType === 'coordenador' 
          ? o.evaluatedType === 'coordenador' 
          : (o.evaluatedType === 'professora' || o.evaluatedType === 'turma');
        if (!matchesType) return false;
        return o.teacherName === teacherName || (o.teachers && o.teachers.includes(teacherName)) || (o.teacherName && o.teacherName.includes(teacherName));
      });
      memberObs.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

      const activeSections = targetType === 'coordenador' 
        ? (appState.activeSectionsCoordinator || DEFAULT_SECTIONS_COORDINATOR)
        : (appState.activeSectionsTeacher || DEFAULT_SECTIONS_TEACHER);

      const bimesters = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];

      const headers = [
        "Dimensao",
        "Subdimensao",
        "Codigo_Item",
        "Descricao_Item",
        "1_Bimestre",
        "Data_Bim1",
        "2_Bimestre",
        "Data_Bim2",
        "3_Bimestre",
        "Data_Bim3",
        "4_Bimestre",
        "Data_Bim4",
        "Variacao_Tendencia",
        "Comentarios_Supervisao"
      ];

      const rows = [];

      activeSections.forEach(sec => {
        sec.subSections.forEach(sub => {
          sub.criteria.forEach(crit => {
            if (typeof isSpecialMaterialCriterion === 'function' && isSpecialMaterialCriterion(crit)) return;
            const responsesByBim = {};
            const datesByBim = {};
            const commentsList = [];

            bimesters.forEach(bim => {
              const obs = memberObs.find(o => o.bimester === bim);
              if (obs) {
                const r = obs.responses ? obs.responses[crit.id] : null;
                responsesByBim[bim] = r || 'Pendente';
                datesByBim[bim] = obs.date || '';

                const cText = (obs.criterionComments && obs.criterionComments[crit.id]) || (obs.notes && obs.notes[crit.id]);
                if (cText && cText.trim() !== '') {
                  commentsList.push(`[${bim}]: ${cText.trim().replace(/"/g, '""')}`);
                }
              } else {
                responsesByBim[bim] = 'Pendente';
                datesByBim[bim] = '';
              }
            });

            const trend = calculateCriterionTrend(responsesByBim, crit);

            const translateStatus = (st) => {
              if (!st || st === 'Pendente') return 'Pendente';
              if (typeof formatCriterionResponseMeta === 'function') {
                const meta = formatCriterionResponseMeta(st, crit, targetType === 'coordenador');
                return meta.label;
              }
              if (st === 'consistent') return 'Consistente';
              if (st === 'partial') return 'Parcial';
              if (st === 'not_done') return 'Nao Realizado';
              if (st === 'na') return 'Nao se Aplica';
              return 'Pendente';
            };

            rows.push([
              `"${sec.title.replace(/"/g, '""')}"`,
              `"${sub.title.replace(/"/g, '""')}"`,
              `"${crit.id}"`,
              `"${crit.text.replace(/"/g, '""')}"`,
              `"${translateStatus(responsesByBim['1º Bimestre'])}"`,
              `"${datesByBim['1º Bimestre']}"`,
              `"${translateStatus(responsesByBim['2º Bimestre'])}"`,
              `"${datesByBim['2º Bimestre']}"`,
              `"${translateStatus(responsesByBim['3º Bimestre'])}"`,
              `"${datesByBim['3º Bimestre']}"`,
              `"${translateStatus(responsesByBim['4º Bimestre'])}"`,
              `"${datesByBim['4º Bimestre']}"`,
              `"${trend.text}"`,
              `"${commentsList.join(' | ')}"`
            ]);
          });
        });
      });

      // UTF-8 BOM (\uFEFF) para garantir compatibilidade imediata com Microsoft Excel
      const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\r\n');
      const safeName = teacherName.toLowerCase().replace(/[^a-z0-9]/gi, '_');
      const fileName = `longitudinal_${safeName}_${getTodayDateString()}.csv`;

      downloadFile(csvContent, fileName, 'text/csv;charset=utf-8;');
      showToast(`Extração longitudinal de ${teacherName} gerada com sucesso!`);
    }

    // =========================================================================
    // ARMAZENAMENTO AUTÔNOMO DE DOCUMENTOS PDF EM INDEXEDDB (PDFStorage)
    // =========================================================================
    const PDFStorage = {
      dbName: 'SertaoCriancaDocsDB',
      storeName: 'customPdfs',
      _dbPromise: null,

      _open() {
        if (this._dbPromise) return this._dbPromise;
        this._dbPromise = new Promise((resolve, reject) => {
          if (!window.indexedDB) {
            console.warn("IndexedDB não suportado neste navegador.");
            return resolve(null);
          }
          const req = indexedDB.open(this.dbName, 1);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(this.storeName)) {
              db.createObjectStore(this.storeName, { keyPath: 'id' });
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => {
            console.error("Erro ao abrir IndexedDB:", req.error);
            resolve(null);
          };
        });
        return this._dbPromise;
      },

      async savePDF(id, file) {
        const db = await this._open();
        if (!db) throw new Error("Armazenamento IndexedDB não disponível.");
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const tx = db.transaction(this.storeName, 'readwrite');
              const store = tx.objectStore(this.storeName);
              const record = {
                id: id,
                fileName: file.name,
                fileSize: file.size,
                mimeType: file.type || 'application/pdf',
                updatedAt: new Date().toISOString(),
                data: reader.result // ArrayBuffer
              };
              store.put(record);
              tx.oncomplete = () => resolve(record);
              tx.onerror = () => reject(tx.error);
            } catch (err) {
              reject(err);
            }
          };
          reader.onerror = () => reject(reader.error);
          reader.readAsArrayBuffer(file);
        });
      },

      async getPDF(id) {
        const db = await this._open();
        if (!db) return null;
        return new Promise((resolve) => {
          try {
            const tx = db.transaction(this.storeName, 'readonly');
            const store = tx.objectStore(this.storeName);
            const req = store.get(id);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
          } catch (err) {
            resolve(null);
          }
        });
      },

      async removePDF(id) {
        const db = await this._open();
        if (!db) return;
        return new Promise((resolve) => {
          try {
            const tx = db.transaction(this.storeName, 'readwrite');
            const store = tx.objectStore(this.storeName);
            const req = store.delete(id);
            req.onsuccess = () => resolve();
            req.onerror = () => resolve();
          } catch (err) {
            resolve();
          }
        });
      }
    };

    function triggerPDFUpload(matrixType) {
      if (!isNucleoEI(getCurrentUser())) {
        showToast('Acesso restrito: apenas a Coordenação do Núcleo de EI pode alterar as matrizes oficiais.');
        return;
      }
      if (!window.isRubricsEditMode) {
        if (!confirm("O Modo de Edição está desativado. Deseja habilitar o Modo de Edição para enviar um novo PDF da matriz?")) {
          return;
        }
        const chk = document.getElementById('toggleRubricsEditMode');
        if (chk) { chk.checked = true; toggleRubricsEditMode(true); }
      }
      const inputId = matrixType === 'coordinator' ? 'uploadPdfCoordinatorInput' : 'uploadPdfTeacherInput';
      const input = document.getElementById(inputId);
      if (input) input.click();
    }

    async function handlePDFUpload(matrixType, inputEl) {
      if (!isNucleoEI(getCurrentUser())) {
        showToast('Acesso restrito: apenas a Coordenação do Núcleo de EI pode alterar as matrizes oficiais.');
        if (inputEl && 'value' in inputEl) inputEl.value = '';
        return;
      }
      const file = inputEl.files && inputEl.files[0];
      if (!file) return;

      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        alert("Por favor, selecione exclusivamente um arquivo no formato PDF (.pdf).");
        inputEl.value = '';
        return;
      }

      const label = matrixType === 'coordinator' ? 'Matriz de Coordenadores' : 'Matriz de Professores';
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
      
      const msg = `Tem certeza que deseja substituir o documento oficial da ${label} pelo arquivo:\n\n📄 "${file.name}" (${sizeMB} MB)?\n\nEste arquivo passará a ser servido a todos os usuários da rede.`;
      if (!confirm(msg)) {
        inputEl.value = '';
        return;
      }

      try {
        await PDFStorage.savePDF(matrixType, file);
        showToast(`PDF da ${label} atualizado com sucesso!`);
        await updateRefDocsUI();
      } catch (err) {
        console.error("Erro ao salvar PDF:", err);
        alert("Não foi possível salvar o arquivo PDF localmente: " + err.message);
      }
      inputEl.value = '';
    }

    async function restoreDefaultPDF(matrixType) {
      if (!isNucleoEI(getCurrentUser())) {
        showToast('Acesso restrito: apenas a Coordenação do Núcleo de EI pode restaurar as matrizes oficiais.');
        return;
      }
      const label = matrixType === 'coordinator' ? 'Matriz de Coordenadores' : 'Matriz de Professores';
      if (!confirm(`Tem certeza que deseja remover a versão personalizada da ${label} e restaurar o PDF original de fábrica?`)) {
        return;
      }
      try {
        await PDFStorage.removePDF(matrixType);
        showToast(`PDF da ${label} restaurado para o original de fábrica.`);
        await updateRefDocsUI();
      } catch (err) {
        console.error("Erro ao remover PDF:", err);
      }
    }

    async function openOrDownloadPDF(matrixType, isDownload = false) {
      try {
        const custom = await PDFStorage.getPDF(matrixType);
        if (custom && custom.data) {
          const blob = new Blob([custom.data], { type: custom.mimeType || 'application/pdf' });
          const url = URL.createObjectURL(blob);
          if (isDownload) {
            const a = document.createElement('a');
            a.href = url;
            a.download = custom.fileName || `matriz_${matrixType}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 2000);
          } else {
            window.open(url, '_blank');
          }
          return;
        }
      } catch (err) {
        console.warn("Fallback para PDF original de fábrica:", err);
      }

      // Fallback para documentos estáticos originais
      const defaultPath = matrixType === 'coordinator' ? 'docs/matriz_coordenadores.pdf' : 'docs/matriz_professores.pdf';
      const defaultFileName = matrixType === 'coordinator' ? 'matriz_coordenadores.pdf' : 'matriz_professores.pdf';
      if (isDownload) {
        const a = document.createElement('a');
        a.href = defaultPath;
        a.download = defaultFileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        window.open(defaultPath, '_blank');
      }
    }

    async function updateRefDocsUI() {
      try {
        // Teacher
        const teacherDoc = await PDFStorage.getPDF('teacher');
        ['pdfTeacherMetaBadge', 'pdfTeacherMetaBadgeTab'].forEach(id => {
          const el = document.getElementById(id);
          if (el) {
            el.style.display = teacherDoc ? 'inline-flex' : 'none';
            if (teacherDoc) el.innerHTML = '<svg class="btn-icon-sm" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Atualizado pelo Município';
          }
        });
        ['pdfTeacherInfo', 'pdfTeacherInfoTab'].forEach(id => {
          const el = document.getElementById(id);
          if (el) {
            if (teacherDoc) {
              const dt = formatDateBR(teacherDoc.updatedAt.substring(0, 10));
              const sz = (teacherDoc.fileSize / 1024).toFixed(0);
              el.innerText = `${teacherDoc.fileName} · ${sz} KB · Atualizado em ${dt}`;
            } else {
              el.innerText = id === 'pdfTeacherInfoTab' ? '' : 'PDF de Fábrica · 925 KB';
            }
          }
        });
        ['btnRestorePdfTeacher', 'btnRestorePdfTeacherTab'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.style.display = teacherDoc ? 'inline-block' : 'none';
        });

        // Coordinator
        const coordDoc = await PDFStorage.getPDF('coordinator');
        ['pdfCoordinatorMetaBadge', 'pdfCoordinatorMetaBadgeTab'].forEach(id => {
          const el = document.getElementById(id);
          if (el) {
            el.style.display = coordDoc ? 'inline-flex' : 'none';
            if (coordDoc) el.innerHTML = '<svg class="btn-icon-sm" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Atualizado pelo Município';
          }
        });
        ['pdfCoordinatorInfo', 'pdfCoordinatorInfoTab'].forEach(id => {
          const el = document.getElementById(id);
          if (el) {
            if (coordDoc) {
              const dt = formatDateBR(coordDoc.updatedAt.substring(0, 10));
              const sz = (coordDoc.fileSize / 1024).toFixed(0);
              el.innerText = `${coordDoc.fileName} · ${sz} KB · Atualizado em ${dt}`;
            } else {
              el.innerText = id === 'pdfCoordinatorInfoTab' ? '' : 'PDF de Fábrica · 170 KB';
            }
          }
        });
        ['btnRestorePdfCoordinator', 'btnRestorePdfCoordinatorTab'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.style.display = coordDoc ? 'inline-block' : 'none';
        });

        // Atualiza preview se ativo
        const previewContainer = document.getElementById('refDocsPreviewContainer');
        if (previewContainer && previewContainer.style.display !== 'none' && window.activePreviewMatrixType) {
          previewPDFInTab(window.activePreviewMatrixType, false);
        }
      } catch (err) {
        console.warn("Erro ao atualizar interface de documentos de referência:", err);
      }
    }

    // Controles e visualização da aba de Matrizes de Referência
    window.activePreviewMatrixType = 'teacher';

    async function previewPDFInTab(matrixType, autoScroll = true) {
      const container = document.getElementById('refDocsPreviewContainer');
      const frame = document.getElementById('refDocsViewerFrame');
      const title = document.getElementById('refDocsPreviewTitle');
      if (!container || !frame) return;

      window.activePreviewMatrixType = matrixType;
      container.style.display = 'block';

      if (title) {
        title.innerHTML = matrixType === 'coordinator' 
          ? '<strong>Visualização:</strong> Instrumento de Acompanhamento das Observações Pedagógicas (Coordenadores)'
          : '<strong>Visualização:</strong> Matriz de Observação da Prática Docente (Professores)';
      }

      try {
        const custom = await PDFStorage.getPDF(matrixType);
        if (custom && custom.data) {
          const blob = new Blob([custom.data], { type: custom.mimeType || 'application/pdf' });
          const url = URL.createObjectURL(blob);
          frame.src = url;
          if (autoScroll) {
            setTimeout(() => {
              container.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 100);
          }
          return;
        }
      } catch (err) {
        console.warn("Fallback preview:", err);
      }

      const defaultPath = matrixType === 'coordinator' ? 'docs/matriz_coordenadores.pdf' : 'docs/matriz_professores.pdf';
      frame.src = defaultPath;
      if (autoScroll) {
        setTimeout(() => {
          container.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    }

    function togglePreviewDocument() {
      const nextType = window.activePreviewMatrixType === 'coordinator' ? 'teacher' : 'coordinator';
      previewPDFInTab(nextType);
    }

    function closePDFPreviewInTab() {
      const container = document.getElementById('refDocsPreviewContainer');
      const frame = document.getElementById('refDocsViewerFrame');
      if (container) container.style.display = 'none';
      if (frame) frame.src = 'about:blank';
    }

    function triggerPDFUploadTab(matrixType) {
      if (!isNucleoEI(getCurrentUser())) {
        showToast('Acesso restrito: apenas a Coordenação do Núcleo de EI pode alterar as matrizes oficiais.');
        return;
      }
      if (!window.isRubricsEditMode) {
        if (!confirm("O Modo de Edição está desativado. Deseja habilitar o Modo de Edição para enviar um novo PDF da matriz?")) {
          return;
        }
        const chk = document.getElementById('toggleRubricsEditMode');
        if (chk) { chk.checked = true; toggleRubricsEditMode(true); }
      }
      const inputId = matrixType === 'coordinator' ? 'uploadPdfCoordinatorInputTab' : 'uploadPdfTeacherInputTab';
      const input = document.getElementById(inputId) || document.getElementById(matrixType === 'coordinator' ? 'uploadPdfCoordinatorInput' : 'uploadPdfTeacherInput');
      if (input) input.click();
    }

    function renderRefDocsScreen() {
      if (typeof updateRefDocsUI === 'function') {
        updateRefDocsUI();
      }
    }

    // =========================================================================
    // GESTÃO AUTÔNOMA DE RUBRICAS (CRUD COMPLETO, TRAVA E PERSISTÊNCIA SSOT)
    // =========================================================================
    window.isRubricsEditMode = false;

    function toggleRubricsEditMode(checked) {
      window.isRubricsEditMode = checked;
      
      const banner = document.getElementById('rubricEditModeBanner');
      const title = document.getElementById('rubricModeStatusTitle');
      const desc = document.getElementById('rubricModeStatusDesc');
      const topBar = document.getElementById('rubricsEditTopBar');

      if (checked) {
        if (banner) {
          banner.className = 'rubric-mode-active';
        }
        if (title) {
          title.style.color = '#B45309';
          title.innerHTML = '⚠️ Modo de Edição Ativo: Gestão Estrutural Habilitada';
        }
        if (desc) {
          desc.innerHTML = 'Você pode <strong>adicionar ou excluir dimensões</strong>, <strong>editar títulos</strong> e <strong>incluir novos critérios</strong>. Todas as ações gravam no SSOT municipal após sua confirmação prévia.';
        }
        if (topBar) topBar.style.display = 'flex';
      } else {
        if (banner) {
          banner.className = 'rubric-mode-locked';
        }
        if (title) {
          title.style.color = '#334155';
          title.innerHTML = '🔒 Modo de Leitura Seguro: Alterações Estruturais Travadas';
        }
        if (desc) {
          desc.innerHTML = 'Para adicionar novos itens, incluir ou excluir dimensões, renomear títulos ou definir novos padrões oficiais, ative a chave ao lado. O sistema foi blindado para operação autônoma sem necessidade de suporte técnico, exigindo confirmações prévias de segurança.';
        }
        if (topBar) topBar.style.display = 'none';
      }

      renderRubricsAdminScreen();
    }

    function syncRubricMatrixSelect(val) {
      const s1 = document.getElementById('rubricMatrixSelect');
      const s2 = document.getElementById('rubricMatrixSelectExports');
      if (s1 && s1.value !== val) s1.value = val;
      if (s2 && s2.value !== val) s2.value = val;
      
      const lbl = document.getElementById('rubricsEditMatrixLabel');
      if (lbl) lbl.innerText = val === 'coordinator' ? 'Coordenadores' : 'Professores';

      if (document.getElementById('screenRubricsAdmin')?.classList.contains('active')) {
        renderRubricsAdminScreen();
      }
    }

    function getActiveMatrixSections(matrixType) {
      if (matrixType === 'coordinator') {
        if (!appState.activeSectionsCoordinator) {
          appState.activeSectionsCoordinator = appState.customDefaultCoordinator 
            ? JSON.parse(JSON.stringify(appState.customDefaultCoordinator)) 
            : JSON.parse(JSON.stringify(DEFAULT_SECTIONS_COORDINATOR));
        }
        return appState.activeSectionsCoordinator;
      } else {
        if (!appState.activeSectionsTeacher) {
          appState.activeSectionsTeacher = appState.customDefaultTeacher 
            ? JSON.parse(JSON.stringify(appState.customDefaultTeacher)) 
            : JSON.parse(JSON.stringify(DEFAULT_SECTIONS_TEACHER));
        }
        return appState.activeSectionsTeacher;
      }
    }

    function renderRubricsAdminScreen() {
      const container = document.getElementById('rubricsEditContainer') || document.getElementById('opRubricsContainer');
      if (!container) return;
      container.innerHTML = '';

      const matrixType = document.getElementById('rubricMatrixSelect') ? document.getElementById('rubricMatrixSelect').value : 'teacher';
      const sections = getActiveMatrixSections(matrixType);
      const isEdit = window.isRubricsEditMode;

      const lbl = document.getElementById('rubricsEditMatrixLabel');
      if (lbl) lbl.innerText = matrixType === 'coordinator' ? 'Coordenadores' : 'Professores';

      if (!sections || sections.length === 0) {
        container.innerHTML = `
          <div class="card" style="text-align:center; padding:30px; color:var(--text-secondary);">
            <div style="font-size:32px; margin-bottom:10px;">📋</div>
            <div style="font-weight:700; font-size:15px;">Nenhuma dimensão cadastrada nesta matriz.</div>
            ${isEdit ? `
              <button class="btn btn-primary" onclick="promptAddDimension()" style="margin-top:14px;">
                ➕ Criar Primeira Dimensão
              </button>
            ` : ''}
          </div>
        `;
        return;
      }

      sections.forEach((sec, sIdx) => {
        const secCard = document.createElement('div');
        secCard.className = 'card';
        secCard.style.marginBottom = '20px';

        let html = `
          <div class="rubric-dim-header">
            <div class="rubric-dim-title">
              <span>${sIdx + 1}. ${(sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim()}</span>
            </div>
            ${isEdit ? `
              <div class="rubric-action-btn-group">
                <button class="btn btn-secondary" onclick="promptAddDimension(${sIdx})" style="padding:4px 8px; font-size:11px; background:#F8FAFC;" title="Inserir nova dimensão antes desta (à frente)">
                  ➕ Inserir Antes
                </button>
                <button class="btn btn-secondary" onclick="promptEditDimensionTitle('${matrixType}', ${sIdx})" style="padding:4px 8px; font-size:11px;" title="Editar título da dimensão">
                  ✏️ Renomear
                </button>
                <button class="btn btn-secondary" onclick="promptAddSubSection('${matrixType}', ${sIdx})" style="padding:4px 8px; font-size:11px;" title="Adicionar subseção ou grupo a esta dimensão">
                  ➕ Subdimensão
                </button>
                <button class="btn btn-secondary" onclick="promptAddCriterion('${matrixType}', ${sIdx}, 0)" style="padding:4px 8px; font-size:11px; background:#EFF6FF; color:var(--primary);" title="Adicionar novo item ao final desta dimensão">
                  ➕ Adicionar Item
                </button>
                <button class="btn btn-secondary" onclick="confirmDeleteDimension('${matrixType}', ${sIdx})" style="padding:4px 8px; font-size:11px; color:#DC2626;" title="Excluir esta dimensão da matriz">
                  🗑️ Excluir
                </button>
              </div>
            ` : ''}
          </div>
        `;

        if (!sec.subSections || sec.subSections.length === 0) {
          sec.subSections = [{ id: `${sIdx + 1}.1`, title: 'Geral', criteria: [] }];
        }

        sec.subSections.forEach((sub, subIdx) => {
          html += `
            <div class="rubric-sub-header">
              <div style="font-size:13px; font-weight:700; color:var(--text-secondary);">
                ${sub.id} ${(sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim()}
              </div>
              ${isEdit ? `
                <div class="rubric-action-btn-group">
                  <button class="btn btn-secondary" onclick="promptAddSubSection('${matrixType}', ${sIdx}, ${subIdx})" style="padding:2px 6px; font-size:10px; background:#F8FAFC;" title="Inserir subdimensão antes desta">
                    ➕ Inserir Antes
                  </button>
                  <button class="btn btn-secondary" onclick="promptEditSubSectionTitle('${matrixType}', ${sIdx}, ${subIdx})" style="padding:2px 6px; font-size:10px;" title="Renomear subdimensão">
                    ✏️ Renomear
                  </button>
                  <button class="btn btn-secondary" onclick="promptAddCriterion('${matrixType}', ${sIdx}, ${subIdx})" style="padding:2px 8px; font-size:10px; background:#EFF6FF; color:var(--primary);" title="Adicionar novo critério nesta subdimensão">
                    ➕ Novo Item
                  </button>
                  ${sec.subSections.length > 1 ? `
                    <button class="btn btn-secondary" onclick="confirmDeleteSubSection('${matrixType}', ${sIdx}, ${subIdx})" style="padding:2px 6px; font-size:10px; color:#DC2626;" title="Excluir subdimensão">
                      🗑️
                    </button>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          `;

          if (!sub.criteria || sub.criteria.length === 0) {
            html += `
              <div style="padding:10px; font-size:12px; color:var(--text-secondary); font-style:italic; background:#F8FAFC; border-radius:6px; margin-bottom:10px;">
                Nenhum critério nesta subseção. ${isEdit ? `<a href="javascript:void(0)" onclick="promptAddCriterion('${matrixType}', ${sIdx}, ${subIdx})">+ Clique aqui para adicionar um item</a>` : ''}
              </div>
            `;
          }

          sub.criteria.forEach((crit, cIdx) => {
            const disabledAttr = isEdit ? '' : 'disabled';
            const bgStyle = isEdit ? '#FFFFFF' : '#F1F5F9';
            html += `
              <div class="rubric-crit-box">
                <div class="rubric-crit-header">
                  <div style="font-size:11px; font-weight:700; color:var(--primary);">Item ${crit.id}</div>
                  ${isEdit ? `
                    <div style="display:flex; gap:6px;">
                      <button class="btn btn-secondary" onclick="promptAddCriterion('${matrixType}', ${sIdx}, ${subIdx}, ${cIdx})" style="padding:2px 6px; font-size:10px; background:#F8FAFC; color:var(--primary);" title="Inserir novo item antes deste (à frente)">
                        ➕ Inserir Antes
                      </button>
                      <button class="btn btn-secondary" onclick="confirmDeleteCriterion('${matrixType}', ${sIdx}, ${subIdx}, ${cIdx})" style="padding:2px 6px; font-size:10px; color:#DC2626;" title="Excluir este item da matriz">
                        🗑️ Excluir Item
                      </button>
                    </div>
                  ` : ''}
                </div>
                <textarea class="form-textarea" style="min-height:55px; font-size:13px; background:${bgStyle}; width:100%; border-radius:6px;" ${disabledAttr}
                          placeholder="Texto descritivo do critério..."
                          onchange="updateCriterionText('${matrixType}', ${sIdx}, ${subIdx}, ${cIdx}, this.value)">${crit.text}</textarea>
              </div>
            `;
          });
        });

        secCard.innerHTML = html;
        container.appendChild(secCard);
      });
    }

    // =========================================================================
    // MOTOR DE REINDEXAÇÃO E MIGRAÇÃO RELACIONAL DE RUBRICAS (SSOT)
    // =========================================================================

    /**
     * Reindexa deterministicamente toda a matriz especificada ('teacher' ou 'coordinator'),
     * garantindo numeração sequencial contínua em dimensões, subdimensões e itens.
     * Retorna o mapa de migração de IDs { [oldId]: newId }.
     */
    function reindexRubricMatrix(matrixType, deletedIds = []) {
      const sections = getActiveMatrixSections(matrixType);
      if (!sections || sections.length === 0) return {};

      const idMigrationMap = {};
      const deletedIdsSet = new Set(deletedIds || []);

      sections.forEach((sec, sIdx) => {
        const dimNum = sIdx + 1;

        // Limpa prefixos redundantes tipo "Dimensão X:" no título da dimensão
        if (sec.title) {
          sec.title = sec.title.replace(/^Dimens[aã]o\s*\d+\s*:\s*/i, '').trim();
        }

        if (!sec.subSections || sec.subSections.length === 0) {
          sec.subSections = [{ id: `${dimNum}.1`, title: 'Geral', criteria: [] }];
        }

        const isCoord = matrixType === 'coordinator';
        const hasSingleSub = sec.subSections.length === 1;

        sec.subSections.forEach((sub, subIdx) => {
          const subNum = subIdx + 1;
          
          // Regra de ID de Subdimensão:
          // Se for matriz de coordenador ou dimensão com subseção única sem ponto no ID original, usa nível simples (ex: "1")
          // Caso contrário, usa nível composto (ex: "1.1", "1.2")
          let newSubId;
          const originalSubIdStr = String(sub.id || '');
          if (isCoord || (hasSingleSub && !originalSubIdStr.includes('.'))) {
            newSubId = String(dimNum);
          } else {
            newSubId = `${dimNum}.${subNum}`;
          }
          sub.id = newSubId;

          if (sub.criteria && Array.isArray(sub.criteria)) {
            sub.criteria.forEach((crit, cIdx) => {
              const critNum = cIdx + 1;
              const newCritId = `${newSubId}.${critNum}`;
              
              if (crit.id && crit.id !== 'temp' && crit.id !== 'temp_c' && crit.id !== newCritId) {
                idMigrationMap[crit.id] = newCritId;
              }
              crit.id = newCritId;
            });
          }
        });
      });

      // Migração de chaves em observações e rascunhos para preservar integridade
      if (Object.keys(idMigrationMap).length > 0 || deletedIdsSet.size > 0) {
        migrateObservationKeys(matrixType, idMigrationMap, deletedIdsSet);
      }

      saveState();
      return idMigrationMap;
    }

    /**
     * Atualiza as chaves dos objetos de observação (respostas, comentários e fotos)
     * quando itens da matriz de rubricas são renumerados ou excluídos.
     */
    function migrateObservationKeys(matrixType, idMigrationMap, deletedIdsSet) {
      const isCoord = matrixType === 'coordinator';
      
      const processObsRecord = (obs) => {
        if (!obs) return;
        const obsIsCoord = obs.evaluatedType === 'coordenador';
        if (obsIsCoord !== isCoord) return;

        // 1. Respostas
        if (obs.responses) {
          const newResponses = {};
          Object.keys(obs.responses).forEach(oldKey => {
            if (deletedIdsSet.has(oldKey)) return; // Excluído
            const targetKey = idMigrationMap[oldKey] || oldKey;
            newResponses[targetKey] = obs.responses[oldKey];
          });
          obs.responses = newResponses;
        }

        // 2. Comentários qualitativos de critérios
        if (obs.criterionComments) {
          const newComments = {};
          Object.keys(obs.criterionComments).forEach(oldKey => {
            if (deletedIdsSet.has(oldKey)) return;
            const targetKey = idMigrationMap[oldKey] || oldKey;
            newComments[targetKey] = obs.criterionComments[oldKey];
          });
          obs.criterionComments = newComments;
        }

        // 3. Fotos anexadas
        if (obs.photos) {
          const newPhotos = {};
          Object.keys(obs.photos).forEach(oldKey => {
            if (deletedIdsSet.has(oldKey)) return;
            const targetKey = idMigrationMap[oldKey] || oldKey;
            newPhotos[targetKey] = obs.photos[oldKey];
          });
          obs.photos = newPhotos;
        }
      };

      (appState.observations || []).forEach(processObsRecord);
      if (appState.currentObs) {
        processObsRecord(appState.currentObs);
      }
    }

    // =========================================================================
    // AÇÕES ESTRUTURAIS: DIMENSÕES
    // =========================================================================
    function promptAddDimension(targetSIdx = null) {
      if (!window.isRubricsEditMode) {
        alert("Habilite o 'Modo de Edição' antes de adicionar uma dimensão.");
        return;
      }
      const matrixType = document.getElementById('rubricMatrixSelect')?.value || 'teacher';
      const sections = getActiveMatrixSections(matrixType);
      const totalDims = sections.length;
      const matrixLabel = matrixType === 'coordinator' ? 'Coordenadores' : 'Professores';

      let insertIdx = totalDims;
      let promptTitleLabel = `Título da nova Dimensão:`;

      if (targetSIdx !== null && targetSIdx >= 0 && targetSIdx < totalDims) {
        insertIdx = targetSIdx;
        promptTitleLabel = `Título da nova Dimensão (será inserida ANTES da Dimensão ${targetSIdx + 1} "${sections[targetSIdx].title}"):`;
      } else {
        const posPrompt = prompt(`Posição da nova Dimensão na Matriz (1 a ${totalDims + 1}):\n\n• Digite 1 para inserir À FRENTE de todas (as demais avançarão +1 número)\n• Pressione Enter para adicionar ao final como Dimensão ${totalDims + 1}`, String(totalDims + 1));
        if (posPrompt === null) return;
        const parsedPos = parseInt(posPrompt, 10);
        if (!isNaN(parsedPos) && parsedPos >= 1 && parsedPos <= totalDims + 1) {
          insertIdx = parsedPos - 1;
        }
      }

      const title = prompt(promptTitleLabel, `Nova Dimensão`);
      if (!title || !title.trim()) return;

      const subTitle = prompt("Título da Subdimensão inicial (ou deixe 'Geral'):", "Geral") || "Geral";
      const critText = prompt("Texto descritivo do primeiro item desta dimensão:", "Observa e estimula o desenvolvimento integral com intencionalidade pedagógica.");
      if (!critText || !critText.trim()) return;

      if (!confirm(`Confirma a criação da nova Dimensão "${title.trim()}" na posição ${insertIdx + 1} da Matriz de ${matrixLabel}?`)) {
        return;
      }

      const newSec = {
        key: `dim_${Date.now()}`,
        title: title.trim().replace(/^Dimens[aã]o\s*\d+\s*:\s*/i, ''),
        subSections: [
          {
            id: `temp`,
            title: subTitle.trim(),
            criteria: [
              {
                id: `temp_c`,
                text: critText.trim()
              }
            ]
          }
        ]
      };

      sections.splice(insertIdx, 0, newSec);
      reindexRubricMatrix(matrixType);
      renderRubricsAdminScreen();
      showToast(`Dimensão "${title.trim()}" inserida na posição ${insertIdx + 1} com numeração atualizada!`);
    }

    function promptEditDimensionTitle(matrixType, sIdx) {
      if (!window.isRubricsEditMode) return;
      const sections = getActiveMatrixSections(matrixType);
      const sec = sections[sIdx];
      if (!sec) return;

      const currentTitle = (sec.title || '').replace(/^Dimens[aã]o\s*\d+\s*:\s*/i, '');
      const newTitle = prompt("Editar Título da Dimensão:", currentTitle);
      if (!newTitle || !newTitle.trim() || newTitle.trim() === currentTitle) return;

      if (!confirm(`Tem certeza que deseja renomear a Dimensão para "${newTitle.trim()}"?`)) {
        return;
      }

      sec.title = newTitle.trim().replace(/^Dimens[aã]o\s*\d+\s*:\s*/i, '');
      saveState();
      renderRubricsAdminScreen();
      showToast("Título da dimensão atualizado com sucesso!");
    }

    function confirmDeleteDimension(matrixType, sIdx) {
      if (!window.isRubricsEditMode) return;
      const sections = getActiveMatrixSections(matrixType);
      const sec = sections[sIdx];
      if (!sec) return;

      const msg = `⚠️ ATENÇÃO: Tem certeza que deseja EXCLUIR a Dimensão ${sIdx + 1} ("${sec.title}")?\n\nTodos os critérios pertencentes a ela serão removidos e as dimensões seguintes serão automaticamente reordenadas (-1 número).`;
      if (!confirm(msg)) return;

      // Coleta todos os critérios excluídos para limpeza relacional
      const deletedIds = [];
      (sec.subSections || []).forEach(sub => {
        (sub.criteria || []).forEach(c => {
          if (c.id) deletedIds.push(c.id);
        });
      });

      sections.splice(sIdx, 1);
      reindexRubricMatrix(matrixType, deletedIds);
      renderRubricsAdminScreen();
      showToast(`Dimensão removida e numeração das demais reordenada com sucesso!`);
    }

    // =========================================================================
    // AÇÕES ESTRUTURAIS: SUBDIMENSÕES
    // =========================================================================
    function promptAddSubSection(matrixType, sIdx, targetSubIdx = null) {
      if (!window.isRubricsEditMode) return;
      const sections = getActiveMatrixSections(matrixType);
      const sec = sections[sIdx];
      if (!sec) return;

      if (!sec.subSections) sec.subSections = [];
      const totalSubs = sec.subSections.length;

      let insertIdx = totalSubs;
      let promptTitleLabel = `Título da nova Subdimensão:`;

      if (targetSubIdx !== null && targetSubIdx >= 0 && targetSubIdx < totalSubs) {
        insertIdx = targetSubIdx;
        promptTitleLabel = `Título da nova Subdimensão (será inserida ANTES de "${sec.subSections[targetSubIdx].title}"):`;
      } else if (totalSubs > 0) {
        const posPrompt = prompt(`Posição da Subdimensão na Dimensão ${sIdx + 1} (1 a ${totalSubs + 1}):\n\n• Digite 1 para inserir À FRENTE de todas\n• Pressione Enter para adicionar ao final`, String(totalSubs + 1));
        if (posPrompt === null) return;
        const parsedPos = parseInt(posPrompt, 10);
        if (!isNaN(parsedPos) && parsedPos >= 1 && parsedPos <= totalSubs + 1) {
          insertIdx = parsedPos - 1;
        }
      }

      const subTitle = prompt(promptTitleLabel, "Novo Eixo Temático");
      if (!subTitle || !subTitle.trim()) return;

      const critText = prompt("Texto descritivo do primeiro item desta subdimensão:", "Realiza mediações pedagógicas com intencionalidade formativa.");
      if (!critText || !critText.trim()) return;

      if (!confirm(`Confirma a criação da Subdimensão "${subTitle.trim()}" na posição ${insertIdx + 1} da Dimensão ${sIdx + 1}?`)) return;

      sec.subSections.splice(insertIdx, 0, {
        id: `temp`,
        title: subTitle.trim(),
        criteria: [
          {
            id: `temp_c`,
            text: critText.trim()
          }
        ]
      });

      reindexRubricMatrix(matrixType);
      renderRubricsAdminScreen();
      showToast("Subdimensão inserida e numeração subsequente atualizada com sucesso!");
    }

    function promptEditSubSectionTitle(matrixType, sIdx, subIdx) {
      if (!window.isRubricsEditMode) return;
      const sections = getActiveMatrixSections(matrixType);
      const sub = sections[sIdx]?.subSections[subIdx];
      if (!sub) return;

      const newTitle = prompt("Novo título da Subdimensão:", sub.title);
      if (!newTitle || !newTitle.trim() || newTitle.trim() === sub.title) return;

      if (!confirm(`Renomear subdimensão para "${newTitle.trim()}"?`)) return;

      sub.title = newTitle.trim();
      saveState();
      renderRubricsAdminScreen();
      showToast("Subdimensão atualizada.");
    }

    function confirmDeleteSubSection(matrixType, sIdx, subIdx) {
      if (!window.isRubricsEditMode) return;
      const sections = getActiveMatrixSections(matrixType);
      const sec = sections[sIdx];
      const sub = sec?.subSections[subIdx];
      if (!sub) return;

      if (!confirm(`Tem certeza que deseja excluir a Subdimensão "${sub.title}" e todos os seus itens?\n\nAs subdimensões e critérios seguintes serão automaticamente renumerados.`)) return;

      // Coleta itens excluídos
      const deletedIds = (sub.criteria || []).map(c => c.id).filter(Boolean);

      sec.subSections.splice(subIdx, 1);
      reindexRubricMatrix(matrixType, deletedIds);
      renderRubricsAdminScreen();
      showToast("Subdimensão removida e numeração sequencial reordenada!");
    }

    // =========================================================================
    // AÇÕES ESTRUTURAIS: ITENS / CRITÉRIOS
    // =========================================================================
    function promptAddCriterion(matrixType, sIdx, subIdx = 0, targetCIdx = null) {
      if (!window.isRubricsEditMode) {
        alert("Habilite o 'Modo de Edição' antes de adicionar um item.");
        return;
      }
      const sections = getActiveMatrixSections(matrixType);
      const sec = sections[sIdx];
      if (!sec) return;

      if (!sec.subSections || sec.subSections.length === 0) {
        sec.subSections = [{ id: `${sIdx + 1}.1`, title: 'Geral', criteria: [] }];
      }
      const sub = sec.subSections[subIdx] || sec.subSections[0];
      if (!sub.criteria) sub.criteria = [];

      const totalCrits = sub.criteria.length;
      let insertIdx = totalCrits;
      let promptTextLabel = `Texto descritivo do novo Item:`;

      if (targetCIdx !== null && targetCIdx >= 0 && targetCIdx < totalCrits) {
        insertIdx = targetCIdx;
        const targetCrit = sub.criteria[targetCIdx];
        promptTextLabel = `Texto descritivo do novo Item (será inserido ANTES do Item ${targetCrit.id}):`;
      } else if (totalCrits > 0) {
        const posPrompt = prompt(`Posição do novo Item nesta seção (1 a ${totalCrits + 1}):\n\n• Digite 1 para inserir À FRENTE de todos (o atual item 1 avançará para o próximo número)\n• Pressione Enter para adicionar ao final (posição ${totalCrits + 1})`, String(totalCrits + 1));
        if (posPrompt === null) return;
        const parsedPos = parseInt(posPrompt, 10);
        if (!isNaN(parsedPos) && parsedPos >= 1 && parsedPos <= totalCrits + 1) {
          insertIdx = parsedPos - 1;
        }
      }

      const critText = prompt(promptTextLabel, "");
      if (!critText || !critText.trim()) return;

      if (!confirm(`Confirma a inserção do novo item na posição ${insertIdx + 1}? Os itens posteriores avançarão automaticamente +1 número.`)) {
        return;
      }

      sub.criteria.splice(insertIdx, 0, {
        id: `temp_c`,
        text: critText.trim()
      });

      reindexRubricMatrix(matrixType);
      renderRubricsAdminScreen();
      showToast(`Item inserido com sucesso na posição ${insertIdx + 1} e numeração subsequente atualizada (+1)!`);
    }

    function confirmDeleteCriterion(matrixType, sIdx, subIdx, cIdx) {
      if (!window.isRubricsEditMode) return;
      const sections = getActiveMatrixSections(matrixType);
      const crit = sections[sIdx]?.subSections[subIdx]?.criteria[cIdx];
      if (!crit) return;

      const msg = `⚠️ Confirma a exclusão do Item [${crit.id}]?\n\n"${crit.text.substring(0, 50)}..."\n\nAo excluir, todos os itens seguintes avançarão para cobrir a numeração (ex: ao excluir o item 1.1, o 1.2 passará a ser o 1.1).`;
      if (!confirm(msg)) {
        return;
      }

      const deletedId = crit.id;
      sections[sIdx].subSections[subIdx].criteria.splice(cIdx, 1);
      reindexRubricMatrix(matrixType, [deletedId]);
      renderRubricsAdminScreen();
      showToast(`Item [${deletedId}] excluído e numeração reordenada com sucesso!`);
    }

    function updateCriterionText(matrixType, sIdx, subIdx, cIdx, newText) {
      if (!newText.trim()) return;
      if (!window.isRubricsEditMode) {
        renderRubricsAdminScreen();
        return;
      }

      if (!confirm('Tem certeza que deseja alterar este descritor da matriz de rubricas no SSOT?')) {
        renderRubricsAdminScreen();
        return;
      }

      const sections = getActiveMatrixSections(matrixType);
      sections[sIdx].subSections[subIdx].criteria[cIdx].text = newText.trim();
      saveState();
      showToast('Descritor atualizado com sucesso no SSOT!');
    }

    // =========================================================================
    // GOVERNANÇA: DEFINIR NOVO PADRÃO, RESTAURAR E EXPORTAR/IMPORTAR
    // =========================================================================
    function setCustomDefaultRubricsPrompt() {
      if (!window.isRubricsEditMode) {
        alert("Para definir um novo padrão, habilite o 'Modo de Edição' na chave superior antes.");
        return;
      }
      
      const msg = "Tem certeza que deseja definir as rubricas atuais como o NOVO PADRÃO OFICIAL DO MUNICÍPIO?\n\nA partir de agora, qualquer restauração da rede utilizará esta matriz como referência oficial.\n\nAlém de salvar no SSOT, o sistema fará o download automático dos arquivos de backup (.json e .csv) para arquivamento pela secretaria.";
      if (!confirm(msg)) return;

      appState.customDefaultTeacher = JSON.parse(JSON.stringify(getActiveMatrixSections('teacher')));
      appState.customDefaultCoordinator = JSON.parse(JSON.stringify(getActiveMatrixSections('coordinator')));
      saveState();

      // Exportação imediata em .json e .csv dos novos padrões definidos
      exportRubricsJSON("sertao_crianca_rubricas_novo_padrao.json");
      setTimeout(() => {
        exportRubricsCSV("sertao_crianca_rubricas_novo_padrao.csv");
      }, 500);

      showToast('Novo padrão municipal definido e backups (.json e .csv) gerados com sucesso!');
    }

    function restoreDefaultRubricsPrompt() {
      if (!window.isRubricsEditMode) {
        alert("Para restaurar as rubricas, habilite o 'Modo de Edição' antes.");
        return;
      }

      const hasCustom = appState.customDefaultTeacher || appState.customDefaultCoordinator;
      if (hasCustom) {
        const opt = confirm("Deseja restaurar para o PADRÃO MUNICIPAL DEFINIDO (OK)?\n\n(Ou clique em Cancelar para restaurar para a Matriz de Fábrica Original do SerTão Criança)");
        if (opt) {
          appState.activeSectionsTeacher = JSON.parse(JSON.stringify(appState.customDefaultTeacher || DEFAULT_SECTIONS_TEACHER));
          appState.activeSectionsCoordinator = JSON.parse(JSON.stringify(appState.customDefaultCoordinator || DEFAULT_SECTIONS_COORDINATOR));
          saveState();
          renderRubricsAdminScreen();
          showToast('Rubricas restauradas para o padrão municipal da secretaria.');
          return;
        }
      }

      restoreFactoryDefaultRubricsPrompt();
    }

    function restoreFactoryDefaultRubricsPrompt() {
      if (!confirm("⚠️ ATENÇÃO: Tem certeza que deseja restaurar as rubricas para o PADRÃO ORIGINAL DE FÁBRICA (LEPES / SerTão Criança)?\n\nTodas as customizações e padrões municipais não exportados serão perdidos.")) {
        return;
      }
      appState.activeSectionsTeacher = JSON.parse(JSON.stringify(DEFAULT_SECTIONS_TEACHER));
      appState.activeSectionsCoordinator = JSON.parse(JSON.stringify(DEFAULT_SECTIONS_COORDINATOR));
      delete appState.customDefaultTeacher;
      delete appState.customDefaultCoordinator;
      saveState();
      renderRubricsAdminScreen();
      showToast('Rubricas restauradas para o padrão original de fábrica.');
    }

    // =========================================================================
    // PILAR 20: BENCHMARK SELETIVO "TURMA CONTRA TURMA"
    // =========================================================================

    function setIndicatorsCompareMode(mode) {
      if (mode === 'class_vs_class') {
        appState.indicatorsCompareMode = 'class_vs_class';
        appState.indicatorsActiveLens = 'compare';
        appState.indicatorsCompareSubMode = 'classes';
      } else {
        appState.indicatorsCompareMode = 'standard';
        if (appState.indicatorsActiveLens === 'compare') {
          appState.indicatorsActiveLens = 'summary';
          appState.activeIndicatorsSubTab = 'kpis';
        }
      }
      saveState();
      renderIndicatorsScreen();
    }

    function resolveCompareSubModeForUser(user) {
      const sub = appState.indicatorsCompareSubMode || 'auto';
      if (sub === 'bimesters') return 'bimesters';
      if (sub === 'classes') return 'classes';
      if (sub === 'teachers') return 'teachers';
      if (user && (user.roleKey === 'coordenador' || user.roleKey === 'professora')) {
        return 'bimesters';
      }
      if (sub === 'formadoras') return 'formadoras';
      if (sub === 'schools' || sub === 'coordinators') return 'coordinators';
      if (user && user.roleKey === 'formador') return 'coordinators';
      return 'polos';
    }

    function toggleIndicatorsNetworkRef() {
      appState.indicatorsShowNetworkRef = (appState.indicatorsShowNetworkRef === false);
      saveState();
      renderIndicatorsScreen();
    }

    function onBimesterCompareChange(changedSide = 'A') {
      const allBims = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const selA = document.getElementById('indCompareBimA');
      const selB = document.getElementById('indCompareBimB');
      const prevA = appState.indicatorsCompareBimA || '1º Bimestre';
      const prevB = appState.indicatorsCompareBimB || '2º Bimestre';
      let nextA = selA ? selA.value : prevA;
      let nextB = selB ? selB.value : prevB;

      let idxA = allBims.indexOf(nextA);
      let idxB = allBims.indexOf(nextB);
      if (idxA < 0) idxA = 0;
      if (idxB < 0) idxB = 1;

      if (idxA >= idxB) {
        if (changedSide === 'B') {
          if (idxB < idxA) {
            // Inverte automaticamente quando o lado direito escolhe período anterior
            const tmp = nextA;
            nextA = nextB;
            nextB = tmp;
          } else {
            nextA = allBims[Math.max(0, idxB - 1)];
            if (idxB === 0) nextB = '2º Bimestre';
          }
        } else {
          // Mudou o lado esquerdo (Período 1)
          const prevIdxB = allBims.indexOf(prevB);
          if (idxA === 2) {
            nextB = '4º Bimestre';
          } else if (prevIdxB >= 0 && prevIdxB < idxA) {
            nextA = prevB;
            nextB = allBims[idxA];
          } else {
            nextB = allBims[Math.min(3, idxA + 1)];
          }
        }
      }

      // Garante limite máximo do Período 1 até 3º Bimestre
      if (allBims.indexOf(nextA) >= 3) {
        nextA = '3º Bimestre';
        nextB = '4º Bimestre';
      }

      appState.indicatorsCompareBimA = nextA;
      appState.indicatorsCompareBimB = nextB;
      saveState();
      renderIndicatorsScreen();
    }

    function swapBimesterCompare() {
      const prevA = appState.indicatorsCompareBimA || '1º Bimestre';
      const prevB = appState.indicatorsCompareBimB || '2º Bimestre';
      appState.indicatorsCompareBimA = prevB;
      appState.indicatorsCompareBimB = prevA;
      saveState();
      renderIndicatorsScreen();
    }

    function toggleCompareDimAccordion(scopeKey, dimIdx) {
      if (!appState._compareExpandedDims || typeof appState._compareExpandedDims !== 'object') {
        appState._compareExpandedDims = {};
      }
      if (!appState._compareExpandedDims[scopeKey] || typeof appState._compareExpandedDims[scopeKey] !== 'object') {
        appState._compareExpandedDims[scopeKey] = {};
      }
      const nextOpen = !Boolean(appState._compareExpandedDims[scopeKey][dimIdx]);
      appState._compareExpandedDims[scopeKey][dimIdx] = nextOpen;

      if (scopeKey === 'classes' && document.getElementById('classCompareEvolutionCard')) {
        if (nextOpen) {
          appState._classCompareEvoFocus = { type: 'dim', dimIdx };
        } else if (appState._classCompareEvoFocus && appState._classCompareEvoFocus.dimIdx === dimIdx) {
          const openKey = Object.keys(appState._compareExpandedDims[scopeKey]).find(k => appState._compareExpandedDims[scopeKey][k]);
          appState._classCompareEvoFocus = openKey !== undefined ? { type: 'dim', dimIdx: Number(openKey) } : { type: 'overall' };
        }
        saveState();
        renderIndicatorsScreen();
        return;
      }

      const cardEl = document.querySelector(`[data-compare-scope="${scopeKey}"]`);
      if (!cardEl) return;
      const itemEl = cardEl.querySelector(`.compare-dim-accordion[data-dim-idx="${dimIdx}"]`);
      if (itemEl) {
        itemEl.classList.toggle('is-open', nextOpen);
        const btnEl = itemEl.querySelector('.compare-dim-trigger');
        if (btnEl) btnEl.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        const chevEl = itemEl.querySelector('.ind-chevron-svg');
        if (chevEl) chevEl.classList.toggle('is-open', nextOpen);
      }

      const toggleAllBtn = document.getElementById(`compareExpandAllBtn_${scopeKey}`);
      if (toggleAllBtn) {
        const allItems = cardEl.querySelectorAll('.compare-dim-accordion');
        const allOpen = allItems.length > 0 && Array.from(allItems).every(el => el.classList.contains('is-open'));
        toggleAllBtn.innerText = allOpen ? 'Recolher todas' : 'Expandir todas';
      }
    }

    function toggleAllCompareDims(scopeKey, totalDims) {
      if (!appState._compareExpandedDims || typeof appState._compareExpandedDims !== 'object') {
        appState._compareExpandedDims = {};
      }
      if (!appState._compareExpandedDims[scopeKey] || typeof appState._compareExpandedDims[scopeKey] !== 'object') {
        appState._compareExpandedDims[scopeKey] = {};
      }
      const stateMap = appState._compareExpandedDims[scopeKey];
      let openCount = 0;
      for (let i = 0; i < totalDims; i++) {
        if (stateMap[i]) openCount++;
      }
      const nextAllOpen = openCount < totalDims;
      for (let i = 0; i < totalDims; i++) {
        stateMap[i] = nextAllOpen;
      }

      if (scopeKey === 'classes' && document.getElementById('classCompareEvolutionCard') && !nextAllOpen) {
        appState._classCompareEvoFocus = { type: 'overall' };
        saveState();
        renderIndicatorsScreen();
        return;
      }

      const cardEl = document.querySelector(`[data-compare-scope="${scopeKey}"]`);
      if (cardEl) {
        cardEl.querySelectorAll('.compare-dim-accordion').forEach(itemEl => {
          itemEl.classList.toggle('is-open', nextAllOpen);
          const btnEl = itemEl.querySelector('.compare-dim-trigger');
          if (btnEl) btnEl.setAttribute('aria-expanded', nextAllOpen ? 'true' : 'false');
          const chevEl = itemEl.querySelector('.ind-chevron-svg');
          if (chevEl) chevEl.classList.toggle('is-open', nextAllOpen);
        });
      }
      const toggleAllBtn = document.getElementById(`compareExpandAllBtn_${scopeKey}`);
      if (toggleAllBtn) {
        toggleAllBtn.innerText = nextAllOpen ? 'Recolher todas' : 'Expandir todas';
      }
    }

    function buildCompareDimensionsAccordionCardHtml(statsA, statsB, options = {}) {
      const {
        panelId = 'compareDimensionsAccordionPanel',
        scopeKey = 'classes',
        labelA = 'Período 1',
        labelB = 'Período 2',
        legendA = null,
        legendB = null,
        diffDirection = 'a_minus_b',
        enableEvoFocus = false,
        renderInlineEvoCard = null
      } = options;

      const dimsA = (statsA && statsA.dims) || [];
      const dimsB = (statsB && statsB.dims) || [];
      if (dimsA.length === 0) return '';

      const expandedMap = (appState && appState._compareExpandedDims && appState._compareExpandedDims[scopeKey]) || {};
      const evoFocus = (appState && appState._classCompareEvoFocus) || { type: 'overall' };
      const isProgression = diffDirection === 'b_minus_a';
      let openCount = 0;

      const buildScoreStripHtml = (pctA, pctB) => {
        const valAStr = pctA !== null ? `${pctA}%` : '—';
        const valBStr = pctB !== null ? `${pctB}%` : '—';
        const sepHtml = isProgression
          ? `<span class="compare-progression-arrow" aria-hidden="true">→</span>`
          : `<span class="compare-side-sep" aria-hidden="true">|</span>`;
        return `
          <div class="compare-score-strip ${isProgression ? 'is-progression' : 'is-versus'}">
            <span class="compare-side-stat is-a" title="${escapeCompareHtml(legendA || labelA)}">
              <i class="class-compare-bar-dot is-a"></i>
              <span class="compare-side-name">${escapeCompareHtml(labelA)}</span>
              <strong>${valAStr}</strong>
            </span>
            ${sepHtml}
            <span class="compare-side-stat is-b" title="${escapeCompareHtml(legendB || labelB)}">
              <i class="class-compare-bar-dot is-b"></i>
              <span class="compare-side-name">${escapeCompareHtml(labelB)}</span>
              <strong>${valBStr}</strong>
            </span>
          </div>
        `;
      };

      const formatDiff = (pctA, pctB) => {
        const dDiff = (pctA !== null && pctB !== null)
          ? (diffDirection === 'b_minus_a' ? (pctB - pctA) : (pctA - pctB))
          : null;
        const dStr = dDiff === null ? '—' : (dDiff > 0 ? `+${dDiff}%` : (dDiff < 0 ? `${dDiff}%` : '0%'));
        let pillCls = '';
        if (dDiff !== null && dDiff !== 0) {
          if (diffDirection === 'b_minus_a') {
            pillCls = dDiff > 0 ? 'is-teal' : 'is-positive';
          } else {
            pillCls = dDiff > 0 ? 'is-positive' : 'is-teal';
          }
        }
        return { dStr, pillCls };
      };

      const dimsHtml = dimsA.map((dimA, idx) => {
        const dimB = dimsB[idx] || { subSections: [] };
        const cleanTitle = (dimA.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        const pctA = dimA.score !== undefined ? dimA.score : null;
        const pctB = (dimB && dimB.score !== undefined) ? dimB.score : null;
        const { dStr, pillCls } = formatDiff(pctA, pctB);

        const subs = dimA.subSections || [];
        const hasSubs = subs.length > 0;
        const isDimEvoFocused = enableEvoFocus && evoFocus.type === 'dim' && evoFocus.dimIdx === idx;
        const hasSubEvoFocused = enableEvoFocus && evoFocus.type === 'sub' && evoFocus.dimIdx === idx;
        const isOpen = hasSubs && (Boolean(expandedMap[idx]) || isDimEvoFocused || hasSubEvoFocused);
        if (isOpen) openCount++;

        const dimInlineEvoHtml = (isDimEvoFocused && typeof renderInlineEvoCard === 'function')
          ? renderInlineEvoCard('dim', idx, null)
          : '';

        const subRowsHtml = subs.map((subA, sIdx) => {
          const subB = (dimB.subSections && dimB.subSections[sIdx]) ? dimB.subSections[sIdx] : null;
          const cleanSubTitle = (subA.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
          const sPctA = subA.score !== undefined ? subA.score : null;
          const sPctB = (subB && subB.score !== undefined) ? subB.score : null;
          const subDiff = formatDiff(sPctA, sPctB);
          const isSubFocused = enableEvoFocus && evoFocus.type === 'sub' && evoFocus.dimIdx === idx && evoFocus.subIdx === sIdx;
          const subInlineEvoHtml = (isSubFocused && typeof renderInlineEvoCard === 'function')
            ? renderInlineEvoCard('sub', idx, sIdx)
            : '';

          return `
            <div class="compare-subdim-item ${isSubFocused ? 'is-evo-focused' : ''}">
              <div class="class-compare-dim-head">
                <span class="class-compare-subdim-name">${escapeCompareHtml(subA.id)} - ${escapeCompareHtml(cleanSubTitle)}</span>
                <div class="compare-dim-meta">
                  ${enableEvoFocus ? `<button type="button" class="compare-evo-focus-btn ${isSubFocused ? 'is-active' : ''}" onclick="focusClassCompareEvolution('${isSubFocused ? 'dim' : 'sub'}', ${idx}, ${sIdx})">${isSubFocused ? 'Ocultar gráfico' : 'Ver evolução'}</button>` : ''}
                  <span class="class-compare-delta-pill ${subDiff.pillCls}">${subDiff.dStr}</span>
                </div>
              </div>
              ${buildScoreStripHtml(sPctA, sPctB)}
              ${subInlineEvoHtml}
            </div>
          `;
        }).join('');

        return `
          <div class="compare-dim-accordion ${isOpen ? 'is-open' : ''}" data-dim-idx="${idx}">
            <button type="button" class="compare-dim-trigger" onclick="toggleCompareDimAccordion('${scopeKey}', ${idx})" aria-expanded="${isOpen ? 'true' : 'false'}">
              <div class="class-compare-dim-head">
                <div class="compare-dim-title-wrap">
                  <strong class="compare-dim-title">${idx + 1} - ${escapeCompareHtml(cleanTitle)}</strong>
                </div>
                <div class="compare-dim-meta">
                  <span class="class-compare-delta-pill ${pillCls}">${dStr}</span>
                  ${hasSubs ? renderChevronSvg(isOpen) : ''}
                </div>
              </div>
              ${buildScoreStripHtml(pctA, pctB)}
            </button>
            ${hasSubs ? `<div class="compare-subdims-drawer">${dimInlineEvoHtml}${subRowsHtml}</div>` : ''}
          </div>
        `;
      }).join('');

      const allOpen = dimsA.length > 0 && openCount === dimsA.length;

      return `
        <div class="ind-surface-card" id="${escapeCompareHtml(panelId)}" data-compare-scope="${escapeCompareHtml(scopeKey)}">
          <div class="ind-card-head" style="margin-bottom:6px;">
            <div>
              <h3 class="ind-card-title">Por dimensão e subdimensão</h3>
              <div class="compare-dim-hint">Clique em uma dimensão para detalhar suas subdimensões</div>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span class="compare-legend-chip is-a"><span class="class-compare-dot-a"></span> ${escapeCompareHtml(legendA || labelA)}</span>
              <span class="compare-legend-chip is-b"><span class="class-compare-dot-b"></span> ${escapeCompareHtml(legendB || labelB)}</span>
              <button type="button" id="compareExpandAllBtn_${escapeCompareHtml(scopeKey)}" class="ind-inline-link compare-expand-all-btn" onclick="toggleAllCompareDims('${escapeCompareHtml(scopeKey)}', ${dimsA.length})">
                ${allOpen ? 'Recolher todas' : 'Expandir todas'}
              </button>
            </div>
          </div>
          <div class="compare-dims-accordion-list">
            ${dimsHtml}
          </div>
        </div>
      `;
    }

    function buildCompareSubdimensionsCardHtml(statsA, statsB, labelA, labelB, diffDirection = 'a_minus_b', legendA = null, legendB = null) {
      const dimsA = (statsA && statsA.dims) || [];
      const dimsB = (statsB && statsB.dims) || [];
      if (dimsA.length === 0) return '';

      let groupsHtml = '';
      dimsA.forEach((dimA, dIdx) => {
        const dimB = dimsB[dIdx] || { subSections: [] };
        const cleanDimTitle = (dimA.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        const subs = dimA.subSections || [];
        if (subs.length === 0) return;

        const subRowsHtml = subs.map((subA, sIdx) => {
          const subB = (dimB.subSections && dimB.subSections[sIdx]) ? dimB.subSections[sIdx] : null;
          const cleanSubTitle = (subA.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
          const pctA = subA.score !== undefined ? subA.score : null;
          const pctB = (subB && subB.score !== undefined) ? subB.score : null;

          const dDiff = (pctA !== null && pctB !== null)
            ? (diffDirection === 'b_minus_a' ? (pctB - pctA) : (pctA - pctB))
            : null;
          const dStr = dDiff === null ? '—' : (dDiff > 0 ? `+${dDiff}%` : (dDiff < 0 ? `${dDiff}%` : '0%'));
          let pillCls = '';
          if (dDiff !== null && dDiff !== 0) {
            if (diffDirection === 'b_minus_a') {
              pillCls = dDiff > 0 ? 'is-teal' : 'is-positive';
            } else {
              pillCls = dDiff > 0 ? 'is-positive' : 'is-teal';
            }
          }

          return `
            <div class="class-compare-subdim-row">
              <div class="class-compare-dim-head">
                <span class="class-compare-subdim-name">${escapeCompareHtml(subA.id)} ${escapeCompareHtml(cleanSubTitle)}</span>
                <span class="class-compare-delta-pill ${pillCls}">${dStr}</span>
              </div>
              <div class="class-compare-bars">
                <div class="class-compare-bar-line">
                  <span class="class-compare-bar-lbl is-a" title="${escapeCompareHtml(legendA || labelA)}">${escapeCompareHtml(labelA)}</span>
                  <div class="class-compare-bar-track"><div class="class-compare-bar-a" style="width:${pctA !== null ? pctA : 0}%;"></div></div>
                  <strong class="class-compare-bar-val">${pctA !== null ? pctA + '%' : '—'}</strong>
                </div>
                <div class="class-compare-bar-line">
                  <span class="class-compare-bar-lbl is-b" title="${escapeCompareHtml(legendB || labelB)}">${escapeCompareHtml(labelB)}</span>
                  <div class="class-compare-bar-track"><div class="class-compare-bar-b" style="width:${pctB !== null ? pctB : 0}%;"></div></div>
                  <strong class="class-compare-bar-val">${pctB !== null ? pctB + '%' : '—'}</strong>
                </div>
              </div>
            </div>
          `;
        }).join('');

        groupsHtml += `
          <div class="class-compare-subdim-group">
            <div class="class-compare-subdim-group-title">${dIdx + 1}. ${escapeCompareHtml(cleanDimTitle)}</div>
            ${subRowsHtml}
          </div>
        `;
      });

      if (!groupsHtml) return '';

      return `
        <div class="ind-surface-card" id="compareSubdimensionsPanel">
          <div class="ind-card-head" style="margin-bottom:8px;">
            <h3 class="ind-card-title">Por subdimensão</h3>
            <div style="display:flex; align-items:center; gap:10px; font-size:12px; font-weight:600; flex-wrap:wrap;">
              <span style="display:inline-flex; align-items:center; gap:5px; color:#0066CC;"><span class="class-compare-dot-a"></span> ${escapeCompareHtml(legendA || labelA)}</span>
              <span style="display:inline-flex; align-items:center; gap:5px; color:#0D9488;"><span class="class-compare-dot-b"></span> ${escapeCompareHtml(legendB || labelB)}</span>
            </div>
          </div>
          ${groupsHtml}
        </div>
      `;
    }

    function renderBimesterVsBimesterComparison(container, scopedObsAllYear, activeSections, user, scopeMeta) {
      if (!container) return;
      const allBims = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const bimsWithData = allBims.filter(b => (scopedObsAllYear || []).some(o => o.bimester === b));
      const compareScopeSentence = (scopeMeta && scopeMeta.compareScopeSentence)
        ? scopeMeta.compareScopeSentence
        : `Comparação entre períodos · ${scopeMeta && scopeMeta.scopeLabelText ? scopeMeta.scopeLabelText : 'Rede Municipal'}`;

      let bimA = appState.indicatorsCompareBimA;
      let bimB = appState.indicatorsCompareBimB;
      if (!allBims.includes(bimA)) bimA = bimsWithData[0] || '1º Bimestre';
      if (!allBims.includes(bimB) || bimB === bimA) {
        bimB = bimsWithData.find(b => allBims.indexOf(b) > allBims.indexOf(bimA)) || allBims.find(b => allBims.indexOf(b) > allBims.indexOf(bimA)) || '2º Bimestre';
      }
      if (allBims.indexOf(bimA) > allBims.indexOf(bimB)) {
        const tmp = bimA;
        bimA = bimB;
        bimB = tmp;
      }
      if (allBims.indexOf(bimA) >= 3) {
        bimA = '3º Bimestre';
        bimB = '4º Bimestre';
      }
      if (allBims.indexOf(bimB) <= allBims.indexOf(bimA)) {
        bimB = allBims[Math.min(3, allBims.indexOf(bimA) + 1)];
      }
      appState.indicatorsCompareBimA = bimA;
      appState.indicatorsCompareBimB = bimB;

      const idxA = allBims.indexOf(bimA);
      const buildOptionsA = (selected) => allBims.slice(0, 3).map(b => {
        const hasData = (scopedObsAllYear || []).some(o => o.bimester === b);
        const grayStyle = hasData ? '' : 'style="color:#94A3B8;"';
        const suffix = hasData ? '' : ' — não concluído';
        return `<option value="${b}" ${b === selected ? 'selected' : ''} ${grayStyle}>${b}${suffix}</option>`;
      }).join('');

      const buildOptionsB = (selected) => allBims.map((b, idx) => {
        const hasData = (scopedObsAllYear || []).some(o => o.bimester === b);
        const isBeforeOrEqual = idx <= idxA;
        const grayStyle = (!hasData || isBeforeOrEqual) ? 'style="color:#94A3B8;"' : '';
        const suffix = hasData ? '' : ' — não concluído';
        return `<option value="${b}" ${b === selected ? 'selected' : ''} ${isBeforeOrEqual ? 'disabled' : ''} ${grayStyle}>${b}${suffix}</option>`;
      }).join('');

      const selectorBarHtml = `
        <div class="indicators-class-compare-bar" style="margin-bottom:14px;">
          <div class="compare-context-banner">${escapeCompareHtml(compareScopeSentence)}</div>
          <div class="class-compare-controls-grid">
            <div class="class-compare-field">
              <label for="indCompareBimA" class="class-compare-label">
                <span class="class-compare-dot-a"></span>
                <span>Período 1</span>
              </label>
              <select id="indCompareBimA" class="form-select form-control" onchange="onBimesterCompareChange('A')">${buildOptionsA(bimA)}</select>
            </div>
            <div class="class-compare-field">
              <label for="indCompareBimB" class="class-compare-label">
                <span class="class-compare-dot-b"></span>
                <span>Período 2</span>
              </label>
              <select id="indCompareBimB" class="form-select form-control" onchange="onBimesterCompareChange('B')">${buildOptionsB(bimB)}</select>
            </div>
          </div>
        </div>
      `;

      const obsA = (scopedObsAllYear || []).filter(o => o.bimester === bimA);
      const obsB = (scopedObsAllYear || []).filter(o => o.bimester === bimB);

      if (obsA.length === 0 || obsB.length === 0) {
        const missing = [];
        if (obsA.length === 0) missing.push(bimA);
        if (obsB.length === 0) missing.push(bimB);
        container.innerHTML = `
          ${selectorBarHtml}
          <div class="ind-surface-card" style="text-align:center; padding:24px 18px;">
            <div style="font-size:15px; font-weight:700; color:var(--ink-primary); margin-bottom:6px;">Aguardando observações para comparar</div>
            <p style="font-size:13px; color:var(--ink-muted); margin:0;">
              Ainda não há observações finalizadas em <strong>${missing.join(' e ')}</strong>.
            </p>
          </div>
        `;
        return;
      }

      const statsA = calculateHierarchyStats(obsA, activeSections);
      const statsB = calculateHierarchyStats(obsB, activeSections);
      const overallA = statsA.score !== undefined ? statsA.score : null;
      const overallB = statsB.score !== undefined ? statsB.score : null;
      const diffBvsA = (overallA !== null && overallB !== null) ? (overallB - overallA) : null;

      let diffText = '—';
      let diffDesc = 'Sem dados suficientes';
      if (diffBvsA !== null) {
        if (diffBvsA > 0) {
          diffText = `+${diffBvsA}%`;
          diffDesc = `Evolução de ${bimA} para ${bimB}`;
        } else if (diffBvsA < 0) {
          diffText = `${diffBvsA}%`;
          diffDesc = `Queda de ${bimA} para ${bimB}`;
        } else {
          diffText = '0%';
          diffDesc = 'Mesmo índice nos dois períodos';
        }
      }

      const shortA = bimA;
      const shortB = bimB;

      const changes = [];
      (statsA.dims || []).forEach((dimA, dIdx) => {
        const dimB = statsB.dims && statsB.dims[dIdx];
        const cleanDim = (dimA.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        (dimA.subSections || []).forEach((subA, sIdx) => {
          const subB = dimB && dimB.subSections && dimB.subSections[sIdx];
          (subA.criteria || []).forEach((cA, cIdx) => {
            const cB = subB && subB.criteria && subB.criteria[cIdx];
            if (cA && cB && cA.validTotal > 0 && cB.validTotal > 0) {
              const pctA = cA.score !== undefined && cA.score !== null ? cA.score : Math.round((cA.consistent / cA.validTotal) * 100);
              const pctB = cB.score !== undefined && cB.score !== null ? cB.score : Math.round((cB.consistent / cB.validTotal) * 100);
              const gap = Math.abs(pctB - pctA);
              if (gap > 0) {
                changes.push({
                  critId: cA.id,
                  critText: cA.text,
                  dimTitle: `${dIdx + 1}. ${cleanDim}`,
                  pctA,
                  pctB,
                  delta: pctB - pctA,
                  absGap: gap
                });
              }
            }
          });
        });
      });
      changes.sort((a, b) => b.absGap - a.absGap || a.critId.localeCompare(b.critId));
      const showAll = Boolean(appState._showAllAsymmetries);
      const visibleChanges = showAll ? changes : changes.slice(0, 5);

      const changesHtml = visibleChanges.length > 0 ? visibleChanges.map(row => {
        const dStr = row.delta > 0 ? `+${row.delta}%` : `${row.delta}%`;
        const dCls = row.delta > 0 ? 'is-teal' : 'is-positive';
        const safeCritId = escapeCompareHtml(row.critId).replace(/'/g, "\\'");
        return `
          <button type="button" class="ind-asymmetry-item" onclick="openCriterionDetailModal('${safeCritId}')">
            <div class="ind-asymmetry-top">
              <span class="ind-asymmetry-crit-id">[${escapeCompareHtml(row.critId)}] ${escapeCompareHtml(row.dimTitle)}</span>
              <span class="class-compare-delta-pill ${dCls}">${dStr}</span>
            </div>
            <div class="ind-asymmetry-text">${escapeCompareHtml(row.critText)}</div>
            <div class="ind-asymmetry-scores">
              <span><span class="class-compare-dot-a"></span> ${shortA}: <strong>${row.pctA}%</strong></span>
              <span><span class="class-compare-dot-b"></span> ${shortB}: <strong>${row.pctB}%</strong></span>
            </div>
          </button>
        `;
      }).join('') : `<div class="ind-empty-subtle">Os critérios avaliados mantiveram o mesmo resultado entre os dois períodos.</div>`;

      container.innerHTML = `
        ${selectorBarHtml}
        <div id="bimesterCompareContainer">
          <div class="ind-surface-card ind-compare-scoreboard">
            <div class="ind-scoreboard-team is-a">
              <span class="ind-scoreboard-label"><span class="class-compare-dot-a"></span> ${shortA}</span>
              <strong class="ind-scoreboard-pct" style="color:#0066CC;">${overallA !== null ? overallA + '%' : '—'}</strong>
              <span class="ind-scoreboard-sub">${obsA.length} obs.</span>
            </div>
            <div class="ind-scoreboard-mid">
              <span class="ind-scoreboard-delta">${diffText}</span>
              <span class="ind-scoreboard-delta-desc">${diffDesc}</span>
            </div>
            <div class="ind-scoreboard-team is-b">
              <span class="ind-scoreboard-label"><span class="class-compare-dot-b"></span> ${shortB}</span>
              <strong class="ind-scoreboard-pct" style="color:#0D9488;">${overallB !== null ? overallB + '%' : '—'}</strong>
              <span class="ind-scoreboard-sub">${obsB.length} obs.</span>
            </div>
          </div>

          ${buildCompareDimensionsAccordionCardHtml(statsA, statsB, {
            panelId: 'bimesterCompareDimensionsPanel',
            scopeKey: 'bimesters',
            labelA: shortA,
            labelB: shortB,
            legendA: shortA,
            legendB: shortB,
            diffDirection: 'b_minus_a'
          })}

          <div class="ind-surface-card">
            <div class="ind-card-head">
              <h3 class="ind-card-title">Maiores mudanças no período</h3>
              ${changes.length > 5 ? `
                <button type="button" class="ind-inline-link" onclick="toggleAllAsymmetries()">
                  ${showAll ? 'Mostrar menos' : `Ver todas (${changes.length})`}
                </button>
              ` : ''}
            </div>
            <div class="ind-asymmetry-list">${changesHtml}</div>
          </div>
        </div>
      `;
    }

    function syncIndicatorsLensButtonsUI() {
      const lens = appState.indicatorsActiveLens || 'summary';
      const map = {
        summary: 'lensBtnSummary',
        compare: 'lensBtnCompare',
        evolution: 'lensBtnEvolution',
        coverage: 'lensBtnCoverage'
      };
      document.querySelectorAll('#indicatorsLensNav .ind-lens-btn').forEach(b => b.classList.remove('active'));
      const activeEl = document.getElementById(map[lens] || 'lensBtnSummary');
      if (activeEl) activeEl.classList.add('active');
    }

    function syncBimesterPillsUI(activeVal) {
      const val = activeVal || 'ALL';
      document.querySelectorAll('#indicatorsBimesterPills .ind-bim-pill').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-bimester') === val);
      });
    }

    function selectIndicatorsBimesterPill(val) {
      const targetVal = val || 'ALL';
      const deskBim = document.getElementById('indicatorsBimesterFilter');
      const mobBim = document.getElementById('mobileIndBimesterFilter');
      if (deskBim) deskBim.value = targetVal;
      if (mobBim) mobBim.value = targetVal;
      renderIndicatorsScreen();
    }

    function openDimensionInLens(dimIndex) {
      if (!appState.expandedDrilldowns) appState.expandedDrilldowns = {};
      Object.keys(appState.expandedDrilldowns).forEach(k => {
        if (k.startsWith('dim_')) appState.expandedDrilldowns[k] = false;
      });
      appState.expandedDrilldowns[`dim_${dimIndex}`] = true;
      setIndicatorsLens('evolution');
      setTimeout(() => {
        const grp = document.getElementById(`drilldownDimGroup_${dimIndex}`);
        if (grp) grp.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }

    function toggleAllAsymmetries() {
      appState._showAllAsymmetries = !appState._showAllAsymmetries;
      renderIndicatorsScreen();
    }

    function updateIndicatorsContextSummary() {
      const summaryEl = document.getElementById('indicatorsContextSummary');
      if (!summaryEl) return;
      const unitEl = document.getElementById('indicatorsUnitFilter');
      const memEl = document.getElementById('indicatorsMemberFilter');
      const teaEl = document.getElementById('indicatorsTeacherFilter');
      const bimEl = document.getElementById('indicatorsBimesterFilter');
      const targetEl = document.getElementById('indicatorsTargetTypeFilter');
      const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
      const isCoordTarget = targetEl && targetEl.value === 'coordenador';

      const memVal = (memEl && memEl.value) ? memEl.value : 'ALL';
      const teaVal = (!isCoordTarget && teaEl && teaEl.value) ? teaEl.value : 'ALL';
      let memText = '';
      if (isCoordTarget) {
        memText = memVal === 'ALL' ? 'Coordenadoras: Todas' : `Coordenadora: ${memVal}`;
      } else if (memVal.startsWith('CLASS::')) {
        const clsName = memVal.split('::').slice(2).join('::');
        memText = `Turma: ${clsName}`;
      } else if (teaVal !== 'ALL') {
        const personPrefix = (user && user.roleKey === 'formador') ? 'Coordenador(a)' : 'Professor(a)';
        memText = `${personPrefix}: ${teaVal}`;
      } else if (memVal === 'ALL') {
        memText = 'Turmas: Todas';
      } else {
        memText = `Professora: ${memVal}`;
      }

      const bimVal = (bimEl && bimEl.value) ? bimEl.value : 'ALL';
      const bimText = bimVal === 'ALL' ? 'Ano todo' : bimVal;

      if (user && user.roleKey === 'coordenador') {
        summaryEl.innerText = `${memText} · ${bimText}`;
        return;
      }

      let unitText = '';
      if (unitEl && unitEl.value && unitEl.value !== 'ALL') {
        unitText = unitEl.value.replace(/^POLO:/, '').replace(/^(CEI|EMEI|CMEI)\s+/i, '');
      }
      summaryEl.innerText = unitText ? `${unitText} · ${memText} · ${bimText}` : `${memText} · ${bimText}`;
    }

    function setIndicatorsLens(lensKey, compareSubMode = null) {
      const valid = ['summary', 'compare', 'evolution', 'coverage'].includes(lensKey) ? lensKey : 'summary';
      appState.indicatorsActiveLens = valid;
      if (compareSubMode) {
        appState.indicatorsCompareSubMode = compareSubMode;
      }

      if (valid === 'summary') {
        appState.activeIndicatorsSubTab = 'kpis';
        appState.indicatorsCompareMode = 'standard';
      } else if (valid === 'evolution') {
        appState.activeIndicatorsSubTab = 'drilldown';
        appState.indicatorsCompareMode = 'standard';
      } else if (valid === 'coverage') {
        appState.activeIndicatorsSubTab = 'longitudinal';
        appState.indicatorsCompareMode = 'standard';
      } else if (valid === 'compare') {
        const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
        const effective = resolveCompareSubModeForUser(user);
        appState.indicatorsCompareMode = (effective === 'classes' || effective === 'teachers' || (user && user.roleKey === 'formador' && effective === 'coordinators')) ? 'class_vs_class' : 'standard';
      }

      saveState();
      renderIndicatorsScreen();
    }

    function onCoordinatorCompareFilterChange() {
      const dimSel = document.getElementById('coordCompareDimSelect');
      if (dimSel) appState.coordCompareDimKey = dimSel.value || 'ALL';
      saveState();
      renderIndicatorsScreen();
    }

    function toggleCoordinatorCompareSort() {
      appState.coordCompareSort = (appState.coordCompareSort === 'asc') ? 'desc' : 'asc';
      saveState();
      renderIndicatorsScreen();
    }

    function onNetworkCompareGroupChange(mode) {
      appState.networkCompareGroupMode = (mode === 'units') ? 'units' : 'polos';
      saveState();
      renderIndicatorsScreen();
    }

    function computeScoreForDimension(obsList, activeSections, dimKey) {
      if (!Array.isArray(obsList) || obsList.length === 0) return null;
      const stats = calculateHierarchyStats(obsList, activeSections);
      if (!dimKey || dimKey === 'ALL') {
        return stats.score !== undefined ? stats.score : null;
      }
      const dim = (stats.dims || []).find(d => d.key === dimKey);
      if (!dim) return null;
      return dim.score !== undefined ? dim.score : null;
    }

    function setCoordCompareScopeMode(mode) {
      appState.coordCompareScopeMode = (mode === 'all_network') ? 'all_network' : 'my_polo';
      saveState();
      renderIndicatorsScreen();
    }

    function computeScoreForMetricKey(obsList, activeSections, metricKey) {
      if (!Array.isArray(obsList) || obsList.length === 0) return null;
      const stats = calculateHierarchyStats(obsList, activeSections);
      if (!metricKey || metricKey === 'ALL') {
        return stats.score !== undefined ? stats.score : null;
      }
      if (String(metricKey).startsWith('SUB::')) {
        const subId = String(metricKey).slice(5);
        for (const d of (stats.dims || [])) {
          const foundSub = (d.subSections || []).find(s => String(s.id) === subId);
          if (foundSub) return foundSub.score !== undefined ? foundSub.score : null;
        }
        return null;
      }
      const dim = (stats.dims || []).find(d => d.key === metricKey);
      return dim && dim.score !== undefined ? dim.score : null;
    }

    function onFormadorasCompareChange() {
      const selA = document.getElementById('indCompareFormadoraA');
      const selB = document.getElementById('indCompareFormadoraB');
      if (selA) appState.indicatorsFormadoraCompareA = selA.value;
      if (selB) appState.indicatorsFormadoraCompareB = selB.value;
      saveState();
      renderIndicatorsScreen();
    }

    function swapFormadorasCompare() {
      const prevA = appState.indicatorsFormadoraCompareA || '';
      const prevB = appState.indicatorsFormadoraCompareB || '';
      appState.indicatorsFormadoraCompareA = prevB;
      appState.indicatorsFormadoraCompareB = prevA;
      saveState();
      renderIndicatorsScreen();
    }

    function compareWithSpecificPolo(poloName) {
      if (!poloName) return;
      const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
      const ownPolo = (user && user.roleKey === 'formador' && user.school) ? user.school : '';
      if (ownPolo && ownPolo !== poloName) {
        appState.indicatorsFormadoraCompareA = `POLO:${ownPolo}`;
        appState.indicatorsFormadoraCompareB = `POLO:${poloName}`;
      } else {
        appState.indicatorsFormadoraCompareB = `POLO:${poloName}`;
      }
      setIndicatorsLens('compare', 'formadoras');
    }

    function onFormadorasRankMetricChange() {
      const sel = document.getElementById('formadorasRankMetricSelect');
      if (sel) appState.formadorasRankMetricKey = sel.value || 'ALL';
      saveState();
      renderIndicatorsScreen();
    }

    function toggleFormadorasRankSort() {
      appState.coordCompareSort = (appState.coordCompareSort === 'asc') ? 'desc' : 'asc';
      saveState();
      renderIndicatorsScreen();
    }

    function renderFormadorasComparisonView(container, redeObs, activeSections, user, scopeMeta) {
      if (!container) return;
      const polosDir = getFormadorasPolosDirectory(redeObs);
      const userPolo = (user && user.roleKey === 'formador') ? (user.school || '') : '';
      const validKeys = [...polosDir.map(p => `POLO:${p.poloName}`), 'REDE'];

      let keyA = appState.indicatorsFormadoraCompareA;
      let keyB = appState.indicatorsFormadoraCompareB;

      const ownEntry = userPolo ? polosDir.find(p => p.poloName === userPolo) : null;
      const polosWithData = polosDir.filter(p => p.obsCount > 0);

      if (!keyA || !validKeys.includes(keyA)) {
        keyA = ownEntry
          ? `POLO:${ownEntry.poloName}`
          : (polosWithData[0] ? `POLO:${polosWithData[0].poloName}` : (polosDir[0] ? `POLO:${polosDir[0].poloName}` : 'REDE'));
      }
      if (!keyB || !validKeys.includes(keyB) || keyB === keyA) {
        const otherWithData = polosWithData.find(p => `POLO:${p.poloName}` !== keyA);
        const otherAny = polosDir.find(p => `POLO:${p.poloName}` !== keyA);
        keyB = otherWithData
          ? `POLO:${otherWithData.poloName}`
          : (otherAny ? `POLO:${otherAny.poloName}` : 'REDE');
      }

      appState.indicatorsFormadoraCompareA = keyA;
      appState.indicatorsFormadoraCompareB = keyB;

      const buildOptionsHtml = (selectedKey) => {
        const poloOpts = polosDir.map(p => {
          const val = `POLO:${p.poloName}`;
          const ownTag = (userPolo && p.poloName === userPolo) ? ' (Meu polo)' : '';
          const formTag = p.formadoraName ? ` · ${p.formadoraName}` : '';
          return `<option value="${escapeCompareHtml(val)}" ${val === selectedKey ? 'selected' : ''}>${escapeCompareHtml(p.poloName + formTag + ownTag)} (${p.obsCount} obs.)</option>`;
        }).join('');
        const redeOpt = `<option value="REDE" ${selectedKey === 'REDE' ? 'selected' : ''}>Rede Municipal · Agregado (${(redeObs || []).length} obs.)</option>`;
        return poloOpts + redeOpt;
      };

      const resolveSide = (key) => {
        if (key === 'REDE') {
          return {
            key: 'REDE',
            poloName: 'Rede Municipal',
            formadoraName: 'Agregado da rede',
            displayName: 'Rede Municipal',
            shortName: 'Rede',
            unitsCount: (appState.units || []).length,
            obs: redeObs || [],
            isOwn: false
          };
        }
        const pName = String(key || '').replace(/^POLO:/, '');
        const entry = polosDir.find(p => p.poloName === pName) || {
          poloName: pName,
          formadoraName: '',
          units: getUnitsForPolo(pName),
          obs: []
        };
        const displayName = entry.formadoraName
          ? `${entry.formadoraName} (${entry.poloName})`
          : entry.poloName;
        const shortName = entry.formadoraName
          ? `${entry.formadoraName.split(' ')[0]} · P${entry.poloName.replace(/^Polo Regional\s*/i, '').charAt(0) || ''}`
          : entry.poloName;
        return {
          key,
          poloName: entry.poloName,
          formadoraName: entry.formadoraName || 'Formadora não vinculada',
          displayName,
          shortName: shortName.trim(),
          unitsCount: entry.units.length,
          obs: entry.obs,
          isOwn: Boolean(userPolo && entry.poloName === userPolo)
        };
      };

      const sideA = resolveSide(keyA);
      const sideB = resolveSide(keyB);

      const selectorHtml = `
        <div class="indicators-class-compare-bar" style="margin-bottom:14px;">
          <div class="class-compare-controls-grid">
            <div class="class-compare-field class-compare-side-card is-a">
              <label for="indCompareFormadoraA" class="class-compare-label">
                <span class="class-compare-dot-a"></span>
                <span>Formadora / Polo 1</span>
              </label>
              <select id="indCompareFormadoraA" class="form-select form-control" onchange="onFormadorasCompareChange()">${buildOptionsHtml(keyA)}</select>
            </div>
            <div class="class-compare-swap-wrap">
              <button type="button" id="btnSwapFormadorasCompare" class="btn btn-secondary class-compare-swap-btn" onclick="swapFormadorasCompare()" title="Inverter formadoras/polos">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
                <span>Inverter</span>
              </button>
            </div>
            <div class="class-compare-field class-compare-side-card is-b">
              <label for="indCompareFormadoraB" class="class-compare-label">
                <span class="class-compare-dot-b"></span>
                <span>Formadora / Polo 2</span>
              </label>
              <select id="indCompareFormadoraB" class="form-select form-control" onchange="onFormadorasCompareChange()">${buildOptionsHtml(keyB)}</select>
            </div>
          </div>
        </div>
      `;

      let pairedHtml = '';
      if (sideA.obs.length === 0 || sideB.obs.length === 0) {
        const missing = [];
        if (sideA.obs.length === 0) missing.push(sideA.displayName);
        if (sideB.obs.length === 0) missing.push(sideB.displayName);
        pairedHtml = `
          <div class="ind-surface-card" style="text-align:center; padding:22px 18px;">
            <div style="font-size:15px; font-weight:700; color:var(--ink-primary); margin-bottom:6px;">Aguardando observações para comparar pares</div>
            <p style="font-size:13px; color:var(--ink-muted); margin:0;">
              Ainda não há observações finalizadas no período selecionado para: <strong>${escapeCompareHtml(missing.join(' · '))}</strong>.
            </p>
          </div>
        `;
      } else {
        const statsA = calculateHierarchyStats(sideA.obs, activeSections);
        const statsB = calculateHierarchyStats(sideB.obs, activeSections);
        const overallA = statsA.score !== undefined ? statsA.score : null;
        const overallB = statsB.score !== undefined ? statsB.score : null;
        const deltaOverall = (overallA !== null && overallB !== null) ? (overallA - overallB) : null;

        let deltaStr = '—';
        let deltaDesc = 'Sem base válida para comparação';
        if (deltaOverall !== null) {
          if (deltaOverall > 0) {
            deltaStr = `+${deltaOverall}%`;
            deltaDesc = `${sideA.shortName} à frente por ${deltaOverall} pp`;
          } else if (deltaOverall < 0) {
            deltaStr = `${deltaOverall}%`;
            deltaDesc = `${sideB.shortName} à frente por ${Math.abs(deltaOverall)} pp`;
          } else {
            deltaStr = '0%';
            deltaDesc = 'Mesmo índice agregado';
          }
        }

        // Padrões sistêmicos entre pares (desafios comuns, virtudes compartilhadas e troca entre pares)
        const commonChallenges = [];
        const sharedVirtues = [];
        const peerExchangeOpportunities = [];

        (statsA.dims || []).forEach((dimA, dIdx) => {
          const dimB = statsB.dims && statsB.dims[dIdx];
          const cleanDim = (dimA.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
          (dimA.subSections || []).forEach((subA, sIdx) => {
            const subB = dimB && dimB.subSections && dimB.subSections[sIdx];
            const sPctA = subA && subA.score !== undefined ? subA.score : null;
            const sPctB = subB && subB.score !== undefined ? subB.score : null;
            if (sPctA === null || sPctB === null) return;
            const cleanSub = (subA.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
            const row = {
              subId: subA.id,
              subTitle: `${subA.id} ${cleanSub}`,
              dimTitle: `${dIdx + 1}. ${cleanDim}`,
              pctA: sPctA,
              pctB: sPctB,
              avg: Math.round((sPctA + sPctB) / 2),
              absGap: Math.abs(sPctA - sPctB),
              leaderSide: sPctA >= sPctB ? sideA : sideB,
              leaderPct: Math.max(sPctA, sPctB),
              otherSide: sPctA >= sPctB ? sideB : sideA,
              otherPct: Math.min(sPctA, sPctB)
            };
            if (sPctA < 65 && sPctB < 65) commonChallenges.push(row);
            if (sPctA >= 75 && sPctB >= 75) sharedVirtues.push(row);
            if (row.absGap >= 10) peerExchangeOpportunities.push(row);
          });
        });

        commonChallenges.sort((a, b) => a.avg - b.avg);
        sharedVirtues.sort((a, b) => b.avg - a.avg);
        peerExchangeOpportunities.sort((a, b) => b.absGap - a.absGap);

        const buildPeerBox = (title, items, emptyText, mode) => {
          const rowsHtml = items.slice(0, 3).map(it => {
            if (mode === 'exchange') {
              return `
                <div class="formadora-peer-item is-exchange">
                  <div class="formadora-peer-item-top">
                    <span class="formadora-peer-title">${escapeCompareHtml(it.subTitle)}</span>
                    <span class="class-compare-delta-pill is-positive">+${it.absGap} pp</span>
                  </div>
                  <div class="formadora-peer-meta">
                    Referência em <strong>${escapeCompareHtml(it.leaderSide.shortName)}</strong> (${it.leaderPct}%) vs. ${escapeCompareHtml(it.otherSide.shortName)} (${it.otherPct}%)
                  </div>
                </div>
              `;
            }
            const isChal = mode === 'challenge';
            return `
              <div class="formadora-peer-item ${isChal ? 'is-challenge' : 'is-virtue'}">
                <div class="formadora-peer-item-top">
                  <span class="formadora-peer-title">${escapeCompareHtml(it.subTitle)}</span>
                  <span class="formadora-peer-scores">${it.pctA}% / ${it.pctB}%</span>
                </div>
                <div class="formadora-peer-meta">${escapeCompareHtml(it.dimTitle)}</div>
              </div>
            `;
          }).join('');

          return `
            <div class="formadora-peer-box">
              <div class="formadora-peer-box-head">
                <span class="formadora-peer-box-title">${escapeCompareHtml(title)}</span>
                <span class="ind-systemic-col-count">${items.length}</span>
              </div>
              <div class="formadora-peer-list">
                ${rowsHtml || `<div class="ind-empty-subtle">${escapeCompareHtml(emptyText)}</div>`}
              </div>
            </div>
          `;
        };

        pairedHtml = `
          <div class="ind-surface-card ind-compare-scoreboard" id="formadorasCompareScoreboard">
            <div class="ind-scoreboard-team is-a">
              <span class="ind-scoreboard-label"><span class="class-compare-dot-a"></span> ${escapeCompareHtml(sideA.displayName)}</span>
              <strong class="ind-scoreboard-pct" style="color:#0066CC;">${overallA !== null ? overallA + '%' : '—'}</strong>
              <span class="ind-scoreboard-sub">${sideA.unitsCount} escola(s) · ${sideA.obs.length} obs.</span>
            </div>
            <div class="ind-scoreboard-mid">
              <span class="ind-scoreboard-delta">${deltaStr}</span>
              <span class="ind-scoreboard-delta-desc">${escapeCompareHtml(deltaDesc)}</span>
            </div>
            <div class="ind-scoreboard-team is-b">
              <span class="ind-scoreboard-label"><span class="class-compare-dot-b"></span> ${escapeCompareHtml(sideB.displayName)}</span>
              <strong class="ind-scoreboard-pct" style="color:#0D9488;">${overallB !== null ? overallB + '%' : '—'}</strong>
              <span class="ind-scoreboard-sub">${sideB.unitsCount} escola(s) · ${sideB.obs.length} obs.</span>
            </div>
          </div>

          ${buildCompareDimensionsAccordionCardHtml(statsA, statsB, {
            panelId: 'formadorasCompareDimensionsPanel',
            scopeKey: 'formadoras',
            labelA: sideA.shortName,
            labelB: sideB.shortName,
            legendA: sideA.displayName,
            legendB: sideB.displayName,
            diffDirection: 'a_minus_b'
          })}

          <div class="ind-surface-card" id="formadorasPeerInsightsPanel">
            <div class="ind-card-head">
              <div>
                <h3 class="ind-card-title">Padrões sistêmicos e troca entre pares</h3>
                <div class="ind-muted-count">Convergências e oportunidades de aprendizagem mútua por subdimensão</div>
              </div>
            </div>
            <div class="formadora-peer-insights-grid">
              ${buildPeerBox('Oportunidades de troca', peerExchangeOpportunities, 'Nenhuma subdimensão com diferença igual ou superior a 10 pp.', 'exchange')}
              ${buildPeerBox('Desafios sistêmicos comuns', commonChallenges, 'Nenhuma subdimensão abaixo de 65% simultaneamente nos dois recortes.', 'challenge')}
              ${buildPeerBox('Virtudes compartilhadas', sharedVirtues, 'Nenhuma subdimensão igual ou acima de 75% nos dois recortes.', 'virtue')}
            </div>
          </div>
        `;
      }

      // Seção 2: Ranking de todas as Formadoras / Polos por Dimensão ou Subdimensão
      const metricKey = appState.formadorasRankMetricKey || 'ALL';
      const sortDir = appState.coordCompareSort || 'desc';
      const redeAvg = computeScoreForMetricKey(redeObs, activeSections, metricKey);

      let metricOptsHtml = `<option value="ALL" ${metricKey === 'ALL' ? 'selected' : ''}>Média Geral (Todas as dimensões)</option>`;
      metricOptsHtml += `<optgroup label="Dimensões">`;
      (activeSections || []).forEach((sec, dIdx) => {
        const clean = (sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        metricOptsHtml += `<option value="${escapeCompareHtml(sec.key)}" ${metricKey === sec.key ? 'selected' : ''}>${dIdx + 1}. ${escapeCompareHtml(clean)}</option>`;
      });
      metricOptsHtml += `</optgroup>`;
      metricOptsHtml += `<optgroup label="Subdimensões">`;
      (activeSections || []).forEach(sec => {
        (sec.subSections || []).forEach(sub => {
          const cleanSub = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
          const val = `SUB::${sub.id}`;
          metricOptsHtml += `<option value="${escapeCompareHtml(val)}" ${metricKey === val ? 'selected' : ''}>${escapeCompareHtml(sub.id + ' ' + cleanSub)}</option>`;
        });
      });
      metricOptsHtml += `</optgroup>`;

      const rankRows = polosDir.map(p => {
        const score = computeScoreForMetricKey(p.obs, activeSections, metricKey);
        return {
          ...p,
          score,
          isOwn: Boolean(userPolo && p.poloName === userPolo),
          deltaRede: (score !== null && redeAvg !== null) ? (score - redeAvg) : null
        };
      });

      rankRows.sort((a, b) => {
        if (a.score === null && b.score === null) return a.poloName.localeCompare(b.poloName);
        if (a.score === null) return 1;
        if (b.score === null) return -1;
        return sortDir === 'asc' ? (a.score - b.score) : (b.score - a.score);
      });

      const rankCardsHtml = rankRows.map(r => {
        const fillColor = r.score === null ? 'var(--border-rule)' : (r.score >= 75 ? 'var(--green)' : (r.score >= 50 ? 'var(--yellow)' : 'var(--red)'));
        const deltaHtml = r.deltaRede === null
          ? `<span class="benchmark-delta-badge delta-neutral">Sem dados</span>`
          : `<span class="benchmark-delta-badge ${r.deltaRede >= 0 ? 'delta-success' : 'delta-warning'}">${r.deltaRede >= 0 ? '+' : ''}${r.deltaRede}% vs. Rede</span>`;
        const safePoloAttr = escapeCompareHtml(r.poloName).replace(/'/g, "\\'");

        return `
          <div class="coord-compare-card">
            <div class="coord-compare-top">
              <div>
                <div class="coord-compare-school">
                  ${escapeCompareHtml(r.poloName)}
                  ${r.isOwn ? `<span class="formadora-own-badge">Meu polo</span>` : ''}
                </div>
                <div class="coord-compare-person">
                  ${r.formadoraName ? `Formadora: ${escapeCompareHtml(r.formadoraName)}` : 'Sem formadora atribuída'} · ${r.units.length} escola(s) · ${r.obsCount} obs.
                </div>
              </div>
              <div class="coord-compare-score-col">
                <div class="coord-compare-pct">${r.score !== null ? r.score + '%' : '—'}</div>
                ${deltaHtml}
              </div>
            </div>
            <div class="coord-compare-track" title="${redeAvg !== null ? 'Linha tracejada: Média da Rede (' + redeAvg + '%)' : ''}">
              <div class="coord-compare-fill" style="width:${r.score !== null ? r.score : 0}%; background:${fillColor};"></div>
              ${redeAvg !== null ? `<div class="coord-compare-ref-line" style="left:${redeAvg}%;"></div>` : ''}
            </div>
            <div class="coord-compare-actions">
              <button type="button" class="btn btn-secondary" style="font-size:12px; min-height:38px; padding:4px 12px;" onclick="openFormadoraUnitSummary('POLO:${safePoloAttr}')">Ver dados</button>
              <button type="button" class="btn btn-primary" style="font-size:12px; min-height:38px; padding:4px 12px;" onclick="compareWithSpecificPolo('${safePoloAttr}')">Comparar aqui</button>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div id="formadorasCompareContainer">
          ${selectorHtml}
          ${pairedHtml}

          <div class="ind-surface-card" id="formadorasRankingCard" style="margin-top:14px;">
            <div class="ind-card-head">
              <div>
                <h3 class="ind-card-title">Panorama entre formadoras e polos</h3>
                <div class="ind-muted-count">Compare todas as regionais por média geral, dimensão ou subdimensão</div>
              </div>
            </div>
            <div class="coord-compare-toolbar" style="padding:0; border:none; margin-bottom:12px;">
              <div style="flex:1; min-width:220px;">
                <select id="formadorasRankMetricSelect" class="form-select" aria-label="Dimensão ou subdimensão comparada" onchange="onFormadorasRankMetricChange()">${metricOptsHtml}</select>
              </div>
              <button type="button" class="btn btn-secondary" style="min-height:42px;" onclick="toggleFormadorasRankSort()">
                ${sortDir === 'asc' ? 'Menor → maior' : 'Maior → menor'}
              </button>
            </div>
            ${redeAvg !== null ? `
              <div class="coord-compare-ref-legend">
                <span class="coord-compare-legend-line"></span>
                <span>Média da Rede (${redeAvg}%)</span>
              </div>
            ` : ''}
            <div class="coord-compare-list">${rankCardsHtml}</div>
          </div>
        </div>
      `;
    }

    function renderCoordinatorComparisonView(container, redeObs, activeSections, user, scopeMeta) {
      if (!container) return;
      const dimKey = appState.coordCompareDimKey || 'ALL';
      const sortDir = appState.coordCompareSort || 'desc';
      const scopeMode = appState.coordCompareScopeMode === 'all_network' ? 'all_network' : 'my_polo';
      const currentBim = (scopeMeta && scopeMeta.activeBimesterFilter && scopeMeta.activeBimesterFilter !== 'ALL')
        ? scopeMeta.activeBimesterFilter
        : ((typeof getCurrentSchoolBimester === 'function') ? getCurrentSchoolBimester() : '1º Bimestre');

      const poloName = user.school || 'Polo Regional';
      const ownPoloUnits = (appState.units || []).filter(u =>
        (user.poloId && u.poloId && u.poloId === user.poloId) || u.polo === poloName
      );
      const ownUnitNames = new Set(ownPoloUnits.map(u => u.name));
      const targetUnits = scopeMode === 'all_network' ? (appState.units || []) : ownPoloUnits;

      const redeAvg = computeScoreForDimension(redeObs, activeSections, dimKey);

      const rows = targetUnits.map(u => {
        const uObs = (redeObs || []).filter(o => (u.id && o.escolaId === u.id) || o.schoolName === u.name);
        const clsList = (typeof getClassesForSchool === 'function') ? getClassesForSchool(u.name) : [];
        const uBimObs = uObs.filter(o => !scopeMeta || !scopeMeta.activeBimesterFilter || scopeMeta.activeBimesterFilter === 'ALL' ? o.bimester === currentBim : true);
        const observedSet = new Set(uBimObs.map(o => o.classId || o.className).filter(Boolean));
        const coord = (appState.teamMembers || []).find(m =>
          m.roleKey === 'coordenador' && ((u.id && m.escolaId === u.id) || m.school === u.name)
        );
        const uFormadora = u.polo ? getFormadoraForPolo(u.polo) : null;
        const score = computeScoreForDimension(uObs, activeSections, dimKey);
        return {
          unitName: u.name,
          unitPolo: u.polo || 'Sem polo',
          formadoraName: uFormadora ? uFormadora.name : '',
          isOwnPolo: ownUnitNames.has(u.name),
          coordinatorName: coord ? coord.name : 'Coordenação não atribuída',
          score: score,
          obsCount: uObs.length,
          observedClasses: Math.min(clsList.length, observedSet.size),
          totalClasses: clsList.length,
          deltaRede: (score !== null && redeAvg !== null) ? (score - redeAvg) : null
        };
      });

      rows.sort((a, b) => {
        if (a.score === null && b.score === null) return a.unitName.localeCompare(b.unitName);
        if (a.score === null) return 1;
        if (b.score === null) return -1;
        return sortDir === 'asc' ? (a.score - b.score) : (b.score - a.score);
      });

      const dimOptions = [`<option value="ALL" ${dimKey === 'ALL' ? 'selected' : ''}>Média Geral (Todas as dimensões)</option>`].concat(
        (activeSections || []).map(sec => {
          const clean = (sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
          return `<option value="${escapeCompareHtml(sec.key)}" ${dimKey === sec.key ? 'selected' : ''}>${escapeCompareHtml(clean)}</option>`;
        })
      ).join('');

      const cardsHtml = rows.map(r => {
        const safeUnitAttr = escapeCompareHtml(r.unitName).replace(/'/g, "\\'");
        const safeCoordAttr = escapeCompareHtml(r.coordinatorName).replace(/'/g, "\\'");
        const fillColor = r.score === null ? 'var(--border-rule)' : (r.score >= 75 ? 'var(--green)' : (r.score >= 50 ? 'var(--yellow)' : 'var(--red)'));
        const deltaHtml = r.deltaRede === null
          ? `<span class="benchmark-delta-badge delta-neutral">Sem avaliações</span>`
          : `<span class="benchmark-delta-badge ${r.deltaRede >= 0 ? 'delta-success' : 'delta-warning'}">${r.deltaRede >= 0 ? '+' : ''}${r.deltaRede}% vs. Rede</span>`;
        const poloMeta = scopeMode === 'all_network'
          ? ` · ${r.unitPolo}${r.formadoraName ? ` (${r.formadoraName})` : ''}`
          : '';

        return `
          <div class="coord-compare-card">
            <div class="coord-compare-top">
              <div>
                <div class="coord-compare-school">
                  ${escapeCompareHtml(r.unitName)}
                  ${(scopeMode === 'all_network' && r.isOwnPolo) ? `<span class="formadora-own-badge">Meu polo</span>` : ''}
                </div>
                <div class="coord-compare-person">Coord.: ${escapeCompareHtml(r.coordinatorName)} · ${r.observedClasses}/${r.totalClasses} turmas${escapeCompareHtml(poloMeta)}</div>
              </div>
              <div class="coord-compare-score-col">
                <div class="coord-compare-pct">${r.score !== null ? r.score + '%' : '—'}</div>
                ${deltaHtml}
              </div>
            </div>
            <div class="coord-compare-track" title="${redeAvg !== null ? 'Linha tracejada: Média da Rede (' + redeAvg + '%)' : ''}">
              <div class="coord-compare-fill" style="width:${r.score !== null ? r.score : 0}%; background:${fillColor};"></div>
              ${redeAvg !== null ? `<div class="coord-compare-ref-line" style="left:${redeAvg}%;"></div>` : ''}
            </div>
            ${r.score === null ? `<div style="font-size:12px; color:var(--ink-muted); margin-top:6px;">Sem observações concluídas no período selecionado.</div>` : ''}
            <div class="coord-compare-actions">
              <button type="button" class="btn btn-secondary" style="font-size:12px; min-height:38px; padding:4px 12px;" onclick="openFormadoraUnitSummary('${safeUnitAttr}')">Ver escola</button>
              <button type="button" class="btn btn-secondary" style="font-size:12px; min-height:38px; padding:4px 12px;" onclick="compareWithSpecificSchool('${safeUnitAttr}')">Comparar aqui</button>
              ${r.isOwnPolo ? `<button type="button" class="btn btn-primary" style="font-size:12px; min-height:38px; padding:4px 12px;" onclick="openFormadoraNoteForSchool('${safeUnitAttr}', '${safeCoordAttr}')">+ Encaminhamento</button>` : ''}
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div id="coordinatorCompareContainer">
          <div class="coord-compare-toolbar">
            <div class="compare-submode-switcher" style="margin-bottom:0;">
              <button type="button" class="compare-submode-btn ${scopeMode === 'my_polo' ? 'active' : ''}" onclick="setCoordCompareScopeMode('my_polo')">Meu polo</button>
              <button type="button" class="compare-submode-btn ${scopeMode === 'all_network' ? 'active' : ''}" onclick="setCoordCompareScopeMode('all_network')">Todas as escolas da rede</button>
            </div>
            <div style="flex:1; min-width:200px;">
              <select id="coordCompareDimSelect" class="form-select" aria-label="Dimensão comparada" onchange="onCoordinatorCompareFilterChange()">${dimOptions}</select>
            </div>
            <button type="button" class="btn btn-secondary" style="min-height:42px;" onclick="toggleCoordinatorCompareSort()">
              ${sortDir === 'asc' ? 'Menor → maior' : 'Maior → menor'}
            </button>
          </div>
          ${redeAvg !== null ? `
            <div class="coord-compare-ref-legend">
              <span class="coord-compare-legend-line"></span>
              <span>Média da Rede (${redeAvg}%)</span>
            </div>
          ` : ''}
          <div class="coord-compare-list">
            ${cardsHtml || `<div class="ind-surface-card" style="padding:24px; text-align:center; color:var(--ink-muted);">Nenhuma unidade encontrada neste recorte.</div>`}
          </div>
        </div>
      `;
    }

    function renderNetworkUnitsComparisonView(container, redeObs, activeSections, user, scopeMeta) {
      if (!container) return;
      const groupMode = appState.networkCompareGroupMode || 'polos';
      const dimKey = appState.coordCompareDimKey || 'ALL';
      const sortDir = appState.coordCompareSort || 'desc';
      const redeAvg = computeScoreForDimension(redeObs, activeSections, dimKey);

      const entities = groupMode === 'units'
        ? (appState.units || []).map(u => ({
            title: u.name,
            subtitle: u.polo || 'Sem polo',
            obs: (redeObs || []).filter(o => (u.id && o.escolaId === u.id) || o.schoolName === u.name),
            unitFilterValue: u.name
          }))
        : (typeof getAllPolosList === 'function' ? getAllPolosList() : []).map(pName => {
            const pUnits = getUnitsForPolo(pName);
            return {
              title: pName,
              subtitle: `${pUnits.length} unidade(s) escolar(es)`,
              obs: (redeObs || []).filter(o => o.schoolName && pUnits.includes(o.schoolName)),
              unitFilterValue: `POLO:${pName}`
            };
          });

      const rows = entities.map(e => {
        const score = computeScoreForDimension(e.obs, activeSections, dimKey);
        return {
          title: e.title,
          subtitle: e.subtitle,
          score: score,
          obsCount: e.obs.length,
          unitFilterValue: e.unitFilterValue,
          deltaRede: (score !== null && redeAvg !== null) ? (score - redeAvg) : null
        };
      });

      rows.sort((a, b) => {
        if (a.score === null && b.score === null) return a.title.localeCompare(b.title);
        if (a.score === null) return 1;
        if (b.score === null) return -1;
        return sortDir === 'asc' ? (a.score - b.score) : (b.score - a.score);
      });

      const dimOptions = [`<option value="ALL" ${dimKey === 'ALL' ? 'selected' : ''}>Média Geral (Todas as dimensões)</option>`].concat(
        (activeSections || []).map(sec => {
          const clean = (sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
          return `<option value="${escapeCompareHtml(sec.key)}" ${dimKey === sec.key ? 'selected' : ''}>${escapeCompareHtml(clean)}</option>`;
        })
      ).join('');

      const rowsHtml = rows.map(r => {
        const fillColor = r.score === null ? 'var(--border-rule)' : (r.score >= 75 ? 'var(--green)' : (r.score >= 50 ? 'var(--yellow)' : 'var(--red)'));
        const deltaHtml = r.deltaRede === null
          ? `<span class="benchmark-delta-badge delta-neutral">Sem dados</span>`
          : `<span class="benchmark-delta-badge ${r.deltaRede >= 0 ? 'delta-success' : 'delta-warning'}">${r.deltaRede >= 0 ? '+' : ''}${r.deltaRede}% vs. Rede</span>`;
        const safeFilterVal = escapeCompareHtml(r.unitFilterValue).replace(/'/g, "\\'");

        return `
          <div class="coord-compare-card">
            <div class="coord-compare-top">
              <div>
                <div class="coord-compare-school">${escapeCompareHtml(r.title)}</div>
                <div class="coord-compare-person">${escapeCompareHtml(r.subtitle)} · ${r.obsCount} observação(ões)</div>
              </div>
              <div class="coord-compare-score-col">
                <div class="coord-compare-pct">${r.score !== null ? r.score + '%' : '—'}</div>
                ${deltaHtml}
              </div>
            </div>
            <div class="coord-compare-track">
              <div class="coord-compare-fill" style="width:${r.score !== null ? r.score : 0}%; background:${fillColor};"></div>
              ${redeAvg !== null ? `<div class="coord-compare-ref-line" style="left:${redeAvg}%;"></div>` : ''}
            </div>
            <div class="coord-compare-actions">
              <button type="button" class="btn btn-secondary" style="font-size:12px; min-height:38px; padding:4px 12px;" onclick="openFormadoraUnitSummary('${safeFilterVal}')">Detalhar indicadores</button>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div id="networkCompareContainer">
          <div class="coord-compare-toolbar">
            <div class="compare-submode-switcher" style="margin-bottom:0;">
              <button type="button" class="compare-submode-btn ${groupMode === 'polos' ? 'active' : ''}" onclick="onNetworkCompareGroupChange('polos')">Por Polo</button>
              <button type="button" class="compare-submode-btn ${groupMode === 'units' ? 'active' : ''}" onclick="onNetworkCompareGroupChange('units')">Por Unidade</button>
            </div>
            <div style="flex:1; min-width:200px;">
              <select id="coordCompareDimSelect" class="form-select" onchange="onCoordinatorCompareFilterChange()">${dimOptions}</select>
            </div>
            <button type="button" class="btn btn-secondary" style="min-height:42px;" onclick="toggleCoordinatorCompareSort()">
              ${sortDir === 'asc' ? 'Menor → Maior' : 'Maior → Menor'}
            </button>
          </div>
          ${redeAvg !== null ? `
            <div class="coord-compare-ref-legend">
              <span class="coord-compare-legend-line"></span>
              <span>Referência vertical: Média Municipal (${redeAvg}%)</span>
            </div>
          ` : ''}
          <div class="coord-compare-list">${rowsHtml}</div>
        </div>
      `;
    }

    function onIndicatorsCompareClassChange() {
      const selA = document.getElementById('indicatorsCompareClassA');
      const selB = document.getElementById('indicatorsCompareClassB');
      const bimSelA = document.getElementById('indicatorsCompareClassBimA');
      const bimSelB = document.getElementById('indicatorsCompareClassBimB');
      const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
      const effective = resolveCompareSubModeForUser(user);
      if (effective === 'teachers') {
        if (selA) appState.indicatorsCompareTeacherA = selA.value || '';
        if (selB) appState.indicatorsCompareTeacherB = selB.value || '';
        if (bimSelA) appState.indicatorsCompareTeacherBimA = bimSelA.value || 'ALL';
        if (bimSelB) appState.indicatorsCompareTeacherBimB = bimSelB.value || 'ALL';
      } else if (effective === 'coordinators' || effective === 'schools') {
        if (selA) appState.indicatorsCompareSchoolA = selA.value || '';
        if (selB) appState.indicatorsCompareSchoolB = selB.value || '';
        if (bimSelA) appState.indicatorsCompareSchoolBimA = bimSelA.value || 'ALL';
        if (bimSelB) appState.indicatorsCompareSchoolBimB = bimSelB.value || 'ALL';
      } else {
        if (selA) appState.indicatorsCompareClassA = selA.value || '';
        if (selB) appState.indicatorsCompareClassB = selB.value || '';
        if (bimSelA) appState.indicatorsCompareClassBimA = bimSelA.value || 'ALL';
        if (bimSelB) appState.indicatorsCompareClassBimB = bimSelB.value || 'ALL';
      }
      saveState();
      renderIndicatorsScreen();
    }

    function swapIndicatorsCompareClasses() {
      const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
      const effective = resolveCompareSubModeForUser(user);
      if (effective === 'teachers') {
        [appState.indicatorsCompareTeacherA, appState.indicatorsCompareTeacherB] = [appState.indicatorsCompareTeacherB || '', appState.indicatorsCompareTeacherA || ''];
        [appState.indicatorsCompareTeacherBimA, appState.indicatorsCompareTeacherBimB] = [appState.indicatorsCompareTeacherBimB || 'ALL', appState.indicatorsCompareTeacherBimA || 'ALL'];
      } else if (effective === 'coordinators' || effective === 'schools') {
        [appState.indicatorsCompareSchoolA, appState.indicatorsCompareSchoolB] = [appState.indicatorsCompareSchoolB || '', appState.indicatorsCompareSchoolA || ''];
        [appState.indicatorsCompareSchoolBimA, appState.indicatorsCompareSchoolBimB] = [appState.indicatorsCompareSchoolBimB || 'ALL', appState.indicatorsCompareSchoolBimA || 'ALL'];
      } else {
        [appState.indicatorsCompareClassA, appState.indicatorsCompareClassB] = [appState.indicatorsCompareClassB || '', appState.indicatorsCompareClassA || ''];
        [appState.indicatorsCompareClassBimA, appState.indicatorsCompareClassBimB] = [appState.indicatorsCompareClassBimB || 'ALL', appState.indicatorsCompareClassBimA || 'ALL'];
      }
      saveState();
      renderIndicatorsScreen();
    }

    function escapeCompareHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function getComparableClassesForScope(scopedObs, targetSchoolsInFocus) {
      const schools = Array.isArray(targetSchoolsInFocus) ? targetSchoolsInFocus : [];
      const activeYear = (appState && appState.selectedAcademicYear) || '2026';
      const classMap = new Map();

      schools.forEach(schoolName => {
        const clsList = typeof getClassesForSchool === 'function' ? getClassesForSchool(schoolName) : [];
        clsList.forEach(cls => {
          if (cls.academicYear && String(cls.academicYear) !== String(activeYear)) return;
          const cleanName = (cls.name || '').trim();
          if (!cleanName) return;
          const key = `${schoolName}::${cleanName}`;
          if (!classMap.has(key)) {
            classMap.set(key, {
              key,
              id: cls.id || '',
              name: cleanName,
              school: schoolName,
              stage: cls.stage || '',
              shift: cls.shift || '',
              teachers: Array.isArray(cls.teachers) ? cls.teachers : [],
              obsCount: 0
            });
          }
        });
      });

      // Garante presença de turmas oriundas de observações finalizadas que possam não constar no catálogo
      (scopedObs || []).forEach(obs => {
        const sName = (obs.schoolName || '').trim();
        const cName = (obs.className || '').trim();
        if (!sName || !cName) return;
        const key = `${sName}::${cName}`;
        if (!classMap.has(key)) {
          classMap.set(key, {
            key,
            id: obs.classId || '',
            name: cName,
            school: sName,
            stage: obs.classStage || '',
            shift: obs.classShift || '',
            teachers: Array.isArray(obs.teachers) ? obs.teachers : (obs.teacherName ? [obs.teacherName] : []),
            obsCount: 0
          });
        }
      });

      classMap.forEach(item => {
        const targetLower = item.name.toLowerCase();
        item.obsCount = (scopedObs || []).filter(o =>
          (o.schoolName === item.school) &&
          ((item.id && o.classId && o.classId === item.id) || (o.className || '').trim().toLowerCase() === targetLower)
        ).length;
      });

      return Array.from(classMap.values()).sort((a, b) => {
        if (b.obsCount !== a.obsCount) return b.obsCount - a.obsCount;
        const sc = a.school.localeCompare(b.school);
        return sc !== 0 ? sc : a.name.localeCompare(b.name);
      });
    }

    function getObservationsForComparableClass(scopedObs, classItem) {
      if (!classItem) return [];
      const targetLower = (classItem.name || '').trim().toLowerCase();
      return (scopedObs || []).filter(o =>
        o.schoolName === classItem.school &&
        ((classItem.id && o.classId && o.classId === classItem.id) || (o.className || '').trim().toLowerCase() === targetLower)
      );
    }

    function focusClassCompareEvolution(type, dimIdx = null, subIdx = null) {
      appState._classCompareEvoFocus = {
        type: type || 'overall',
        dimIdx: dimIdx !== null && dimIdx !== undefined ? Number(dimIdx) : null,
        subIdx: subIdx !== null && subIdx !== undefined ? Number(subIdx) : null
      };
      saveState();
      renderIndicatorsScreen();
    }

    function renderClassCompareEvolutionChartCard(allObsForA, allObsForB, itemA, itemB, activeSections, focusOverride = null, inline = false) {
      const bimesters = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      let focus = focusOverride || ((appState && appState._classCompareEvoFocus) ? appState._classCompareEvoFocus : { type: 'overall' });
      const secs = Array.isArray(activeSections) ? activeSections : [];
      let focusTitle = 'Evolução anual · Geral';

      if (focus.type === 'dim' && focus.dimIdx !== null && secs[focus.dimIdx]) {
        const cleanD = (secs[focus.dimIdx].title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        focusTitle = `Evolução anual · ${focus.dimIdx + 1} - ${cleanD}`;
      } else if (focus.type === 'sub' && focus.dimIdx !== null && focus.subIdx !== null && secs[focus.dimIdx] && secs[focus.dimIdx].subSections && secs[focus.dimIdx].subSections[focus.subIdx]) {
        const subObj = secs[focus.dimIdx].subSections[focus.subIdx];
        const cleanS = (subObj.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
        focusTitle = `Evolução anual · ${subObj.id} - ${cleanS}`;
      } else {
        focus = { type: 'overall' };
      }

      const extractScore = (obsList) => {
        if (!obsList || obsList.length === 0) return null;
        const st = calculateHierarchyStats(obsList, secs);
        if (focus.type === 'dim' && st.dims && st.dims[focus.dimIdx]) {
          return st.dims[focus.dimIdx].score !== undefined ? st.dims[focus.dimIdx].score : null;
        }
        if (focus.type === 'sub' && st.dims && st.dims[focus.dimIdx] && st.dims[focus.dimIdx].subSections && st.dims[focus.dimIdx].subSections[focus.subIdx]) {
          const subSt = st.dims[focus.dimIdx].subSections[focus.subIdx];
          return subSt.score !== undefined ? subSt.score : null;
        }
        return st.score !== undefined ? st.score : null;
      };

      const series = bimesters.map(bim => {
        const oA = (allObsForA || []).filter(o => o.bimester === bim);
        const oB = (allObsForB || []).filter(o => o.bimester === bim);
        return {
          bim,
          valA: extractScore(oA),
          valB: extractScore(oB)
        };
      });

      const xCoords = [58, 172, 286, 400];
      const yTop = 18;
      const yBottom = 104;
      const mapY = (v) => yBottom - ((Math.max(0, Math.min(100, v)) / 100) * (yBottom - yTop));

      const buildLineAndDots = (vals, color, isA) => {
        const pts = [];
        vals.forEach((v, idx) => {
          if (v !== null && v !== undefined) {
            pts.push({ x: xCoords[idx], y: mapY(v), v, idx });
          }
        });
        if (pts.length === 0) return '';
        const pathD = pts.length >= 2
          ? pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y.toFixed(1)}`).join(' ')
          : '';
        const lineSvg = pathD
          ? `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`
          : '';
        const dotsSvg = pts.map(p => {
          const otherVal = isA ? series[p.idx].valB : series[p.idx].valA;
          const labelDy = (otherVal !== null && Math.abs(p.v - otherVal) < 12 && !isA) ? 14 : -8;
          return `
            <circle cx="${p.x}" cy="${p.y.toFixed(1)}" r="4.2" fill="${color}" stroke="#FFFFFF" stroke-width="1.5"/>
            <text x="${p.x}" y="${(p.y + labelDy).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${color}">${p.v}%</text>
          `;
        }).join('');
        return lineSvg + dotsSvg;
      };

      const gridSvg = [0, 50, 100].map(v => {
        const y = mapY(v).toFixed(1);
        return `
          <line x1="34" y1="${y}" x2="424" y2="${y}" stroke="#E2E8F0" stroke-width="1" ${v === 50 ? 'stroke-dasharray="3 3"' : ''}/>
          <text x="28" y="${(Number(y) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#94A3B8">${v}%</text>
        `;
      }).join('');

      const xLabelsSvg = series.map((s, idx) => {
        const hasAny = s.valA !== null || s.valB !== null;
        return `<text x="${xCoords[idx]}" y="126" text-anchor="middle" font-size="10.5" font-weight="${hasAny ? '700' : '500'}" fill="${hasAny ? '#334155' : '#94A3B8'}">${escapeCompareHtml(s.bim)}</text>`;
      }).join('');

      return `
        <div class="ind-surface-card compare-evo-card ${inline ? 'is-inline' : ''}" id="classCompareEvolutionCard">
          <div class="ind-card-head" style="margin-bottom:4px;">
            <div>
              <h3 class="ind-card-title">${escapeCompareHtml(focusTitle)}</h3>
              ${!inline ? '<div class="compare-dim-hint">Expanda uma dimensão ou clique em “Ver evolução” em uma subdimensão para focar</div>' : ''}
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span class="compare-legend-chip is-a"><span class="class-compare-dot-a"></span> ${escapeCompareHtml(itemA.name)}</span>
              <span class="compare-legend-chip is-b"><span class="class-compare-dot-b"></span> ${escapeCompareHtml(itemB.name)}</span>
              ${focus.type !== 'overall' ? `<button type="button" class="ind-inline-link" onclick="focusClassCompareEvolution('overall')">Voltar ao geral</button>` : ''}
            </div>
          </div>
          <div class="compare-evo-svg-wrap">
            <svg class="compare-evo-svg" viewBox="0 0 440 136" role="img" aria-label="${escapeCompareHtml(focusTitle)}">
              ${gridSvg}
              ${buildLineAndDots(series.map(s => s.valA), '#0066CC', true)}
              ${buildLineAndDots(series.map(s => s.valB), '#0D9488', false)}
              ${xLabelsSvg}
            </svg>
          </div>
        </div>
      `;
    }

    function getComparableTeachersForScope(scopedObs, targetSchoolsInFocus, scopedAvaliandos = []) {
      const schools = Array.isArray(targetSchoolsInFocus) ? targetSchoolsInFocus : [];
      const schoolsSet = new Set(schools);
      const activeYear = (appState && appState.selectedAcademicYear) || '2026';
      const teacherMap = new Map();

      const registerTeacher = (rawName, schoolName = '') => {
        const cleanName = String(rawName || '').trim();
        if (!cleanName) return;
        const key = cleanName.toLowerCase();
        const cleanSchool = String(schoolName || '').trim();
        if (!teacherMap.has(key)) {
          teacherMap.set(key, {
            key,
            name: cleanName,
            school: cleanSchool,
            schools: cleanSchool ? [cleanSchool] : [],
            obsCount: 0
          });
        } else {
          const entry = teacherMap.get(key);
          if (cleanSchool) {
            if (!entry.school) entry.school = cleanSchool;
            if (!entry.schools.includes(cleanSchool)) entry.schools.push(cleanSchool);
          }
        }
      };

      (Array.isArray(scopedAvaliandos) ? scopedAvaliandos : []).forEach(m => {
        if (!m || !m.name) return;
        if (m.roleKey && m.roleKey !== 'professora') return;
        if (schoolsSet.size > 0 && m.school && !schoolsSet.has(m.school)) return;
        registerTeacher(m.name, m.school || '');
      });

      schools.forEach(schoolName => {
        const clsList = typeof getClassesForSchool === 'function' ? getClassesForSchool(schoolName) : [];
        clsList.forEach(cls => {
          if (cls.academicYear && String(cls.academicYear) !== String(activeYear)) return;
          ['teachers', 'teachersMorning', 'teachersAfternoon'].forEach(arrKey => {
            if (Array.isArray(cls[arrKey])) {
              cls[arrKey].forEach(tName => registerTeacher(tName, schoolName));
            }
          });
        });
      });

      (scopedObs || []).forEach(obs => {
        const sName = (obs.schoolName || '').trim();
        if (obs.teacherName) registerTeacher(obs.teacherName, sName);
        ['teachers', 'teachersMorning', 'teachersAfternoon'].forEach(arrKey => {
          if (Array.isArray(obs[arrKey])) {
            obs[arrKey].forEach(tName => registerTeacher(tName, sName));
          }
        });
        if (obs.teacherSynthesis && typeof obs.teacherSynthesis === 'object') {
          Object.keys(obs.teacherSynthesis).forEach(tName => registerTeacher(tName, sName));
        }
      });

      teacherMap.forEach(item => {
        item.obsCount = (scopedObs || []).filter(o => doesObservationMatchTeacher(o, item.name)).length;
      });

      return Array.from(teacherMap.values()).sort((a, b) => {
        if (b.obsCount !== a.obsCount) return b.obsCount - a.obsCount;
        return a.name.localeCompare(b.name);
      });
    }

    function getObservationsForComparableTeacher(scopedObs, teacherItem) {
      if (!teacherItem || !teacherItem.name) return [];
      return (scopedObs || []).filter(o => doesObservationMatchTeacher(o, teacherItem.name));
    }

    function buildCompareBimesterOptionsHtml(entityObsList, selectedBim) {
      let opts = `<option value="ALL" ${selectedBim === 'ALL' ? 'selected' : ''}>Ano todo</option>`;
      ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'].forEach(bName => {
        const hasObs = (entityObsList || []).some(o => o.bimester === bName);
        const grayStyle = hasObs ? '' : 'style="color:#94A3B8;"';
        const suffix = hasObs ? '' : ' — não concluído';
        opts += `<option value="${bName}" ${selectedBim === bName ? 'selected' : ''} ${grayStyle}>${bName}${suffix}</option>`;
      });
      return opts;
    }

    function renderEntityPairComparisonContent({
      container,
      itemA,
      itemB,
      bimA,
      bimB,
      allObsForA,
      allObsForB,
      activeSections,
      scopeKey = 'classes',
      entityKindLabel = 'turma',
      entityKindPlural = 'turmas'
    }) {
      if (!itemA || !itemB || (itemA.key === itemB.key && bimA === bimB)) {
        container.innerHTML = `
          <div id="classCompareContainer" class="card" style="padding:24px; text-align:center;">
            <h3 style="margin:0 0 8px 0; font-size:16px; color:var(--ink-primary);">Selecione ${escapeCompareHtml(entityKindPlural)} ou bimestres distintos</h3>
            <p style="margin:0; font-size:13px; color:var(--ink-muted);">Escolha duas seleções diferentes ou bimestres distintos acima.</p>
          </div>
        `;
        return;
      }

      const obsA = bimA === 'ALL' ? allObsForA : allObsForA.filter(o => o.bimester === bimA);
      const obsB = bimB === 'ALL' ? allObsForB : allObsForB.filter(o => o.bimester === bimB);

      const labelA = bimA === 'ALL' ? itemA.name : `${itemA.name} · ${bimA}`;
      const labelB = bimB === 'ALL' ? itemB.name : `${itemB.name} · ${bimB}`;
      const barLabelA = labelA;
      const barLabelB = labelB;

      if (obsA.length === 0 || obsB.length === 0) {
        const missingList = [];
        if (obsA.length === 0) {
          const expiredA = bimA !== 'ALL' && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(bimA);
          missingList.push(`${labelA}${expiredA ? ' — não realizada' : ''}`);
        }
        if (obsB.length === 0) {
          const expiredB = bimB !== 'ALL' && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(bimB);
          missingList.push(`${labelB}${expiredB ? ' — não realizada' : ''}`);
        }
        container.innerHTML = `
          <div id="classCompareContainer" class="card" style="padding:24px; border-left:4px solid var(--brand-primary);">
            <h3 style="margin:0 0 8px 0; font-size:16px; color:var(--ink-primary);">Observações pendentes para comparação direta</h3>
            <p style="margin:0 0 8px 0; font-size:13px; color:var(--ink-body); line-height:1.5;">
              Não há observação finalizada no recorte selecionado para: <strong>${escapeCompareHtml(missingList.join(' · '))}</strong>.
            </p>
            <p style="margin:0; font-size:12px; color:var(--ink-muted);">
              Ajuste os seletores de ${escapeCompareHtml(entityKindLabel)} ou bimestre acima para visualizar o comparativo por dimensão e subdimensão.
            </p>
          </div>
        `;
        return;
      }

      const statsA = calculateHierarchyStats(obsA, activeSections);
      const statsB = calculateHierarchyStats(obsB, activeSections);

      const overallA = statsA.score !== undefined ? statsA.score : null;
      const overallB = statsB.score !== undefined ? statsB.score : null;
      const overallDelta = (overallA !== null && overallB !== null) ? (overallA - overallB) : null;

      let deltaText = '—';
      let deltaDesc = 'Aguardando base válida nas duas seleções';
      if (overallDelta !== null) {
        if (overallDelta > 0) {
          deltaText = `+${overallDelta}%`;
          deltaDesc = `${labelA} à frente por ${overallDelta}%`;
        } else if (overallDelta < 0) {
          deltaText = `${overallDelta}%`;
          deltaDesc = `${labelB} à frente por ${Math.abs(overallDelta)}%`;
        } else {
          deltaText = '0%';
          deltaDesc = 'Equivalência exata de consistência geral';
        }
      }

      const asymmetries = [];
      (statsA.dims || []).forEach((dimA, dIdx) => {
        const dimB = statsB.dims && statsB.dims[dIdx];
        const cleanDim = (dimA.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        (dimA.subSections || []).forEach((subA, sIdx) => {
          const subB = dimB && dimB.subSections && dimB.subSections[sIdx];
          (subA.criteria || []).forEach((cA, cIdx) => {
            const cB = subB && subB.criteria && subB.criteria[cIdx];
            if (cA && cB && cA.validTotal > 0 && cB.validTotal > 0) {
              const pctA = cA.score !== undefined && cA.score !== null ? cA.score : Math.round((cA.consistent / cA.validTotal) * 100);
              const pctB = cB.score !== undefined && cB.score !== null ? cB.score : Math.round((cB.consistent / cB.validTotal) * 100);
              const gap = Math.abs(pctA - pctB);
              if (gap > 0) {
                asymmetries.push({
                  critId: cA.id,
                  critText: cA.text,
                  dimTitle: `${dIdx + 1}. ${cleanDim}`,
                  pctA,
                  pctB,
                  delta: pctA - pctB,
                  absGap: gap
                });
              }
            }
          });
        });
      });

      asymmetries.sort((a, b) => b.absGap - a.absGap || a.critId.localeCompare(b.critId));
      const showAllAsym = Boolean(appState._showAllAsymmetries);
      const visibleAsymmetries = showAllAsym ? asymmetries : asymmetries.slice(0, 5);

      const asymmetryListHtml = visibleAsymmetries.length > 0 ? visibleAsymmetries.map(row => {
        const dStr = row.delta > 0 ? `+${row.delta}%` : `${row.delta}%`;
        const dCls = row.delta > 0 ? 'is-positive' : 'is-teal';
        const safeCritId = escapeCompareHtml(row.critId).replace(/'/g, "\\'");
        return `
          <button type="button" class="ind-asymmetry-item" onclick="openCriterionDetailModal('${safeCritId}')">
            <div class="ind-asymmetry-top">
              <span class="ind-asymmetry-crit-id">[${escapeCompareHtml(row.critId)}] ${escapeCompareHtml(row.dimTitle)}</span>
              <span class="class-compare-delta-pill ${dCls}">${dStr}</span>
            </div>
            <div class="ind-asymmetry-text">${escapeCompareHtml(row.critText)}</div>
            <div class="ind-asymmetry-scores">
              <span><span class="class-compare-dot-a"></span> ${escapeCompareHtml(labelA)}: <strong>${row.pctA}%</strong></span>
              <span><span class="class-compare-dot-b"></span> ${escapeCompareHtml(labelB)}: <strong>${row.pctB}%</strong></span>
            </div>
          </button>
        `;
      }).join('') : `
        <div class="ind-empty-subtle">
          As duas seleções obtiveram o mesmo percentual nos critérios avaliados em comum.
        </div>
      `;

      const isFullYearCompare = (bimA === 'ALL' && bimB === 'ALL' && itemA.key !== itemB.key);
      const currentEvoFocus = (appState && appState._classCompareEvoFocus) || { type: 'overall' };
      const topEvolutionChartHtml = (isFullYearCompare && currentEvoFocus.type === 'overall')
        ? renderClassCompareEvolutionChartCard(allObsForA, allObsForB, itemA, itemB, activeSections, { type: 'overall' }, false)
        : '';
      const renderInlineEvoCard = isFullYearCompare
        ? (t, dIdx, sIdx) => renderClassCompareEvolutionChartCard(
            allObsForA,
            allObsForB,
            itemA,
            itemB,
            activeSections,
            { type: t, dimIdx: dIdx, subIdx: sIdx },
            true
          )
        : null;

      container.innerHTML = `
        <div id="classCompareContainer">
          <div class="ind-surface-card ind-compare-scoreboard" id="classCompareSummaryCards">
            <div class="ind-scoreboard-team is-a">
              <span class="ind-scoreboard-label"><span class="class-compare-dot-a"></span> ${escapeCompareHtml(labelA)}</span>
              <strong class="ind-scoreboard-pct" style="color:#0066CC;">${overallA !== null ? overallA + '%' : '—'}</strong>
              <span class="ind-scoreboard-sub">${obsA.length} obs.</span>
            </div>

            <div class="ind-scoreboard-mid">
              <span id="classCompareOverallDeltaValue" class="ind-scoreboard-delta">${deltaText}</span>
              <span class="ind-scoreboard-delta-desc">${escapeCompareHtml(deltaDesc)}</span>
            </div>

            <div class="ind-scoreboard-team is-b">
              <span class="ind-scoreboard-label"><span class="class-compare-dot-b"></span> ${escapeCompareHtml(labelB)}</span>
              <strong class="ind-scoreboard-pct" style="color:#0D9488;">${overallB !== null ? overallB + '%' : '—'}</strong>
              <span class="ind-scoreboard-sub">${obsB.length} obs.</span>
            </div>
          </div>

          ${topEvolutionChartHtml}

          ${buildCompareDimensionsAccordionCardHtml(statsA, statsB, {
            panelId: 'classCompareDimensionsPanel',
            scopeKey,
            labelA: barLabelA,
            labelB: barLabelB,
            legendA: labelA,
            legendB: labelB,
            diffDirection: 'a_minus_b',
            enableEvoFocus: isFullYearCompare,
            renderInlineEvoCard
          })}

          <div class="ind-surface-card" id="classCompareAsymmetryPanel">
            <div class="ind-card-head">
              <h3 class="ind-card-title">Maiores diferenças</h3>
              ${asymmetries.length > 5 ? `
                <button type="button" class="ind-inline-link" onclick="toggleAllAsymmetries()">
                  ${showAllAsym ? 'Mostrar menos' : `Ver todas (${asymmetries.length})`}
                </button>
              ` : ''}
            </div>
            <div class="ind-asymmetry-list">
              ${asymmetryListHtml}
            </div>
          </div>
        </div>
      `;
    }

    function getComparableSchoolsForScope(redeObs, user, scopeMode = 'my_polo') {
      const units = Array.isArray(appState.units) ? appState.units : [];
      const ownUnits = (user && user.roleKey === 'formador') ? getPoloUnitsForUser(user) : [];
      const ownSet = new Set(ownUnits);
      const filteredUnits = (scopeMode === 'my_polo' && ownUnits.length > 0)
        ? units.filter(u => ownSet.has(u.name))
        : units;

      return filteredUnits.map(u => {
        const obs = (redeObs || []).filter(o => (u.id && o.escolaId === u.id) || o.schoolName === u.name);
        const coord = (appState.teamMembers || []).find(m =>
          m.roleKey === 'coordenador' && ((u.id && m.escolaId === u.id) || m.school === u.name)
        );
        return {
          key: u.name,
          id: u.id || '',
          name: u.name,
          school: u.name,
          polo: u.polo || 'Sem polo',
          coordinatorName: coord ? coord.name : 'Coordenação não atribuída',
          isOwnPolo: ownSet.has(u.name),
          obsCount: obs.length
        };
      }).sort((a, b) => {
        if (a.isOwnPolo !== b.isOwnPolo) return a.isOwnPolo ? -1 : 1;
        if (b.obsCount !== a.obsCount) return b.obsCount - a.obsCount;
        return a.name.localeCompare(b.name);
      });
    }

    function getObservationsForComparableSchool(obsList, schoolItem) {
      if (!schoolItem) return [];
      return (obsList || []).filter(o =>
        (schoolItem.id && o.escolaId === schoolItem.id) || o.schoolName === schoolItem.name
      );
    }

    function compareWithSpecificSchool(schoolName) {
      if (!schoolName) return;
      appState.indicatorsCompareSchoolA = schoolName;
      setIndicatorsLens('compare', 'coordinators');
    }

    function renderSchoolVsSchoolComparison(container, redeObs, activeSections, user, scopeMeta) {
      if (!container) return;
      const selA = document.getElementById('indicatorsCompareClassA');
      const selB = document.getElementById('indicatorsCompareClassB');
      const bimSelA = document.getElementById('indicatorsCompareClassBimA');
      const bimSelB = document.getElementById('indicatorsCompareClassBimB');
      const scopeMode = appState.coordCompareScopeMode === 'all_network' ? 'all_network' : 'my_polo';
      const comparableSchools = getComparableSchoolsForScope(redeObs, user, scopeMode);

      if (comparableSchools.length === 0) {
        if (selA) selA.innerHTML = '<option value="">Nenhuma escola disponível no escopo</option>';
        if (selB) selB.innerHTML = '<option value="">Nenhuma escola disponível no escopo</option>';
        if (bimSelA) bimSelA.innerHTML = '<option value="ALL">Ano todo</option>';
        if (bimSelB) bimSelB.innerHTML = '<option value="ALL">Ano todo</option>';
        container.innerHTML = `
          <div id="classCompareContainer" class="card" style="padding:24px; text-align:center;">
            <h3 style="margin:0 0 8px 0; font-size:16px; color:var(--ink-primary);">Comparativo entre Escolas indisponível</h3>
            <p style="margin:0; font-size:13px; color:var(--ink-muted); max-width:520px; margin-left:auto; margin-right:auto;">
              Nenhuma unidade escolar encontrada no escopo selecionado (${escapeCompareHtml((scopeMeta && scopeMeta.scopeLabelText) || 'Polo')}).
            </p>
          </div>
        `;
        return;
      }

      const validKeys = comparableSchools.map(s => s.key);
      let keyA = appState.indicatorsCompareSchoolA;
      let keyB = appState.indicatorsCompareSchoolB;

      if (!keyA || !validKeys.includes(keyA)) {
        keyA = comparableSchools[0].key;
      }
      if (!keyB || !validKeys.includes(keyB)) {
        const second = comparableSchools.find(s => s.key !== keyA) || comparableSchools[0];
        keyB = second.key;
      }

      const allBims = ['ALL', '1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      let bimA = appState.indicatorsCompareSchoolBimA || 'ALL';
      let bimB = appState.indicatorsCompareSchoolBimB || 'ALL';
      if (!allBims.includes(bimA)) bimA = 'ALL';
      if (!allBims.includes(bimB)) bimB = 'ALL';

      if (keyA === keyB && comparableSchools.length >= 2 && bimA === bimB) {
        keyB = (comparableSchools.find(s => s.key !== keyA) || comparableSchools[0]).key;
      } else if (keyA === keyB && comparableSchools.length === 1 && bimA === bimB) {
        bimA = '1º Bimestre';
        bimB = '2º Bimestre';
      }

      appState.indicatorsCompareSchoolA = keyA;
      appState.indicatorsCompareSchoolB = keyB;
      appState.indicatorsCompareSchoolBimA = bimA;
      appState.indicatorsCompareSchoolBimB = bimB;

      const buildOptionsHtml = (selectedKey) => {
        return comparableSchools.map(s => {
          const selected = s.key === selectedKey ? 'selected' : '';
          const suffix = s.coordinatorName ? ` · Coord.: ${s.coordinatorName}` : '';
          return `<option value="${escapeCompareHtml(s.key)}" ${selected}>${escapeCompareHtml(s.name + suffix)}</option>`;
        }).join('');
      };

      if (selA) {
        selA.innerHTML = buildOptionsHtml(keyA);
        selA.value = keyA;
      }
      if (selB) {
        selB.innerHTML = buildOptionsHtml(keyB);
        selB.value = keyB;
      }

      const itemA = comparableSchools.find(s => s.key === keyA);
      const itemB = comparableSchools.find(s => s.key === keyB);

      const allObsForA = getObservationsForComparableSchool(redeObs, itemA);
      const allObsForB = getObservationsForComparableSchool(redeObs, itemB);

      if (bimSelA) {
        bimSelA.innerHTML = buildCompareBimesterOptionsHtml(allObsForA, bimA);
        bimSelA.value = bimA;
      }
      if (bimSelB) {
        bimSelB.innerHTML = buildCompareBimesterOptionsHtml(allObsForB, bimB);
        bimSelB.value = bimB;
      }

      renderEntityPairComparisonContent({
        container,
        itemA,
        itemB,
        bimA,
        bimB,
        allObsForA,
        allObsForB,
        activeSections,
        scopeKey: 'schools',
        entityKindLabel: 'escola',
        entityKindPlural: 'escolas'
      });
    }

    function renderClassVsClassComparison(container, scopedObsAllYear, activeSections, user, scopeMeta) {
      const selA = document.getElementById('indicatorsCompareClassA');
      const selB = document.getElementById('indicatorsCompareClassB');
      const bimSelA = document.getElementById('indicatorsCompareClassBimA');
      const bimSelB = document.getElementById('indicatorsCompareClassBimB');
      const comparableClasses = getComparableClassesForScope(scopedObsAllYear, scopeMeta.targetSchoolsInFocus);

      if (comparableClasses.length === 0) {
        if (selA) selA.innerHTML = '<option value="">Nenhuma turma disponível no escopo</option>';
        if (selB) selB.innerHTML = '<option value="">Nenhuma turma disponível no escopo</option>';
        if (bimSelA) bimSelA.innerHTML = '<option value="ALL">Ano todo</option>';
        if (bimSelB) bimSelB.innerHTML = '<option value="ALL">Ano todo</option>';
        container.innerHTML = `
          <div id="classCompareContainer" class="card" style="padding:24px; text-align:center;">
            <h3 style="margin:0 0 8px 0; font-size:16px; color:var(--ink-primary);">Comparativo Turma contra Turma indisponível</h3>
            <p style="margin:0; font-size:13px; color:var(--ink-muted); max-width:520px; margin-left:auto; margin-right:auto;">
              Nenhuma turma cadastrada ou avaliada no escopo selecionado (${escapeCompareHtml(scopeMeta.scopeLabelText || 'Rede')}).
            </p>
          </div>
        `;
        return;
      }

      const validKeys = comparableClasses.map(c => c.key);
      let keyA = appState.indicatorsCompareClassA;
      let keyB = appState.indicatorsCompareClassB;

      if (!keyA || !validKeys.includes(keyA)) {
        keyA = comparableClasses[0].key;
      }
      if (!keyB || !validKeys.includes(keyB)) {
        const second = comparableClasses.find(c => c.key !== keyA) || comparableClasses[0];
        keyB = second.key;
      }

      const allBims = ['ALL', '1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      let bimA = appState.indicatorsCompareClassBimA || 'ALL';
      let bimB = appState.indicatorsCompareClassBimB || 'ALL';
      if (!allBims.includes(bimA)) bimA = 'ALL';
      if (!allBims.includes(bimB)) bimB = 'ALL';

      if (keyA === keyB && comparableClasses.length >= 2 && bimA === bimB) {
        keyB = (comparableClasses.find(c => c.key !== keyA) || comparableClasses[0]).key;
      } else if (keyA === keyB && comparableClasses.length === 1 && bimA === bimB) {
        bimA = '1º Bimestre';
        bimB = '2º Bimestre';
      }

      appState.indicatorsCompareClassA = keyA;
      appState.indicatorsCompareClassB = keyB;
      appState.indicatorsCompareClassBimA = bimA;
      appState.indicatorsCompareClassBimB = bimB;

      const buildOptionsHtml = (selectedKey) => {
        const multipleSchools = new Set(comparableClasses.map(c => c.school)).size > 1;
        return comparableClasses.map(c => {
          const schoolPrefix = multipleSchools ? `${c.school} · ` : '';
          const stageShort = c.stage ? ` · ${c.stage.split('(')[0].trim()}` : '';
          const selected = c.key === selectedKey ? 'selected' : '';
          return `<option value="${escapeCompareHtml(c.key)}" ${selected}>${escapeCompareHtml(schoolPrefix + c.name + stageShort)}</option>`;
        }).join('');
      };

      if (selA) {
        selA.innerHTML = buildOptionsHtml(keyA);
        selA.value = keyA;
      }
      if (selB) {
        selB.innerHTML = buildOptionsHtml(keyB);
        selB.value = keyB;
      }

      const itemA = comparableClasses.find(c => c.key === keyA);
      const itemB = comparableClasses.find(c => c.key === keyB);

      const allObsForA = getObservationsForComparableClass(scopedObsAllYear, itemA);
      const allObsForB = getObservationsForComparableClass(scopedObsAllYear, itemB);

      if (bimSelA) {
        bimSelA.innerHTML = buildCompareBimesterOptionsHtml(allObsForA, bimA);
        bimSelA.value = bimA;
      }
      if (bimSelB) {
        bimSelB.innerHTML = buildCompareBimesterOptionsHtml(allObsForB, bimB);
        bimSelB.value = bimB;
      }

      renderEntityPairComparisonContent({
        container,
        itemA,
        itemB,
        bimA,
        bimB,
        allObsForA,
        allObsForB,
        activeSections,
        scopeKey: 'classes',
        entityKindLabel: 'turma',
        entityKindPlural: 'turmas'
      });
    }

    function renderTeacherVsTeacherComparison(container, scopedObsAllYear, activeSections, user, scopeMeta, scopedAvaliandos = []) {
      const selA = document.getElementById('indicatorsCompareClassA');
      const selB = document.getElementById('indicatorsCompareClassB');
      const bimSelA = document.getElementById('indicatorsCompareClassBimA');
      const bimSelB = document.getElementById('indicatorsCompareClassBimB');
      const comparableTeachers = getComparableTeachersForScope(scopedObsAllYear, scopeMeta.targetSchoolsInFocus, scopedAvaliandos);

      if (comparableTeachers.length === 0) {
        if (selA) selA.innerHTML = '<option value="">Nenhum(a) professor(a) disponível no escopo</option>';
        if (selB) selB.innerHTML = '<option value="">Nenhum(a) professor(a) disponível no escopo</option>';
        if (bimSelA) bimSelA.innerHTML = '<option value="ALL">Ano todo</option>';
        if (bimSelB) bimSelB.innerHTML = '<option value="ALL">Ano todo</option>';
        container.innerHTML = `
          <div id="classCompareContainer" class="card" style="padding:24px; text-align:center;">
            <h3 style="margin:0 0 8px 0; font-size:16px; color:var(--ink-primary);">Comparativo entre Professores indisponível</h3>
            <p style="margin:0; font-size:13px; color:var(--ink-muted); max-width:520px; margin-left:auto; margin-right:auto;">
              Nenhum(a) professor(a) cadastrado(a) ou avaliado(a) no escopo selecionado (${escapeCompareHtml(scopeMeta.scopeLabelText || 'Rede')}).
            </p>
          </div>
        `;
        return;
      }

      const validKeys = comparableTeachers.map(t => t.key);
      let keyA = appState.indicatorsCompareTeacherA;
      let keyB = appState.indicatorsCompareTeacherB;

      if (!keyA || !validKeys.includes(keyA)) {
        keyA = comparableTeachers[0].key;
      }
      if (!keyB || !validKeys.includes(keyB)) {
        const second = comparableTeachers.find(t => t.key !== keyA) || comparableTeachers[0];
        keyB = second.key;
      }

      const allBims = ['ALL', '1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      let bimA = appState.indicatorsCompareTeacherBimA || 'ALL';
      let bimB = appState.indicatorsCompareTeacherBimB || 'ALL';
      if (!allBims.includes(bimA)) bimA = 'ALL';
      if (!allBims.includes(bimB)) bimB = 'ALL';

      if (keyA === keyB && comparableTeachers.length >= 2 && bimA === bimB) {
        keyB = (comparableTeachers.find(t => t.key !== keyA) || comparableTeachers[0]).key;
      } else if (keyA === keyB && comparableTeachers.length === 1 && bimA === bimB) {
        bimA = '1º Bimestre';
        bimB = '2º Bimestre';
      }

      appState.indicatorsCompareTeacherA = keyA;
      appState.indicatorsCompareTeacherB = keyB;
      appState.indicatorsCompareTeacherBimA = bimA;
      appState.indicatorsCompareTeacherBimB = bimB;

      const multipleSchools = new Set(comparableTeachers.map(t => t.school).filter(Boolean)).size > 1;
      const buildOptionsHtml = (selectedKey) => {
        return comparableTeachers.slice().sort((a, b) => a.name.localeCompare(b.name)).map(t => {
          const schoolPrefix = (multipleSchools && t.school) ? `${t.school} · ` : '';
          const selected = t.key === selectedKey ? 'selected' : '';
          return `<option value="${escapeCompareHtml(t.key)}" ${selected}>${escapeCompareHtml(schoolPrefix + t.name)}</option>`;
        }).join('');
      };

      if (selA) {
        selA.innerHTML = buildOptionsHtml(keyA);
        selA.value = keyA;
      }
      if (selB) {
        selB.innerHTML = buildOptionsHtml(keyB);
        selB.value = keyB;
      }

      const itemA = comparableTeachers.find(t => t.key === keyA);
      const itemB = comparableTeachers.find(t => t.key === keyB);

      const allObsForA = getObservationsForComparableTeacher(scopedObsAllYear, itemA);
      const allObsForB = getObservationsForComparableTeacher(scopedObsAllYear, itemB);

      if (bimSelA) {
        bimSelA.innerHTML = buildCompareBimesterOptionsHtml(allObsForA, bimA);
        bimSelA.value = bimA;
      }
      if (bimSelB) {
        bimSelB.innerHTML = buildCompareBimesterOptionsHtml(allObsForB, bimB);
        bimSelB.value = bimB;
      }

      renderEntityPairComparisonContent({
        container,
        itemA,
        itemB,
        bimA,
        bimB,
        allObsForA,
        allObsForB,
        activeSections,
        scopeKey: 'teachers',
        entityKindLabel: 'professor(a)',
        entityKindPlural: 'professores'
      });
    }

