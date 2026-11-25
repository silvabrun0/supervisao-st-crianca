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
      const items = document.querySelectorAll('.drilldown-sub-item');
      items.forEach(item => {
        const scoreAttr = item.getAttribute('data-score');
        const score = scoreAttr !== null && scoreAttr !== '' ? parseInt(scoreAttr, 10) : null;
        if (range === 'all' || score === null) {
          item.style.display = '';
        } else if (range === 'low' && score < 60) {
          item.style.display = '';
        } else if (range === 'med' && score >= 60 && score < 80) {
          item.style.display = '';
        } else if (range === 'high' && score >= 80) {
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
     * @param {Object} redeHierarchy Estatísticas consolidadas da Rede de Patos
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
              const pts = crit.consistent * 1.0 + crit.partial * 0.5;
              const score = Math.round((pts / crit.validTotal) * 100);

              let benchScore = null;
              if (benchmarkHierarchy && benchmarkHierarchy.dims && benchmarkHierarchy.dims[dIdx]) {
                const rDim = benchmarkHierarchy.dims[dIdx];
                if (rDim.subSections && rDim.subSections[sIdx] && rDim.subSections[sIdx].criteria && rDim.subSections[sIdx].criteria[cIdx]) {
                  const rCrit = rDim.subSections[sIdx].criteria[cIdx];
                  if (rCrit.validTotal > 0) {
                    benchScore = Math.round(((rCrit.consistent * 1.0 + rCrit.partial * 0.5) / rCrit.validTotal) * 100);
                  }
                }
              }

              const delta = (benchScore !== null) ? (score - benchScore) : 0;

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
                severity: score < 60 ? 'critical' : (score < 80 ? 'warning' : 'stable')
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
      renderIndicatorsScreen();
    }

    function onIndicatorsUnitChange() {
      const memberSelect = document.getElementById('indicatorsMemberFilter');
      if (memberSelect) memberSelect.value = 'ALL';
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
      const memberSelect = document.getElementById('indicatorsMemberFilter');
      if (memberSelect) {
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

    function calculateCriterionTrend(responsesByBimester) {
      // responsesByBimester: { '1º Bimestre': 'partial', '2º Bimestre': 'consistent', ... }
      const bimesters = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const scoreMap = { 'consistent': 2, 'partial': 1, 'not_done': 0 };

      const validBims = [];
      bimesters.forEach(bim => {
        const r = responsesByBimester[bim];
        if (r && r !== 'na' && scoreMap[r] !== undefined) {
          validBims.push({ bimester: bim, val: scoreMap[r], raw: r });
        }
      });

      if (validBims.length === 0) {
        const hasNA = bimesters.some(bim => responsesByBimester[bim] === 'na');
        if (hasNA) return { text: 'Não se Aplica', cssClass: 'badge-trend-diag', icon: renderTrendIconSvg('badge-trend-diag') };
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
          return { text: 'Consolidado (100%)', cssClass: 'badge-trend-stable', icon: renderTrendIconSvg('badge-trend-stable') };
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
    // PILAR 3: FUNÇÕES AUXILIARES DE BENCHMARK E AFUNILAMENTO (UE VS. REDE)
    // =========================================================================

    /**
     * Calcula as métricas consolidadas em 3 níveis (Dimensão, Subdimensão e Critério)
     * a partir de um conjunto de observações e da matriz curricular ativa.
     */
    function calculateHierarchyStats(observations, activeSections) {
      let totalValid = 0;
      let totalPts = 0;
      let totalNA = 0;

      const dims = (activeSections || []).map(sec => ({
        key: sec.key,
        title: sec.title,
        consistent: 0,
        partial: 0,
        notDone: 0,
        na: 0,
        validTotal: 0,
        subSections: (sec.subSections || []).map(sub => ({
          id: sub.id,
          title: sub.title,
          consistent: 0,
          partial: 0,
          notDone: 0,
          na: 0,
          validTotal: 0,
          criteria: (sub.criteria || []).map(crit => ({
            id: crit.id,
            text: crit.text,
            consistent: 0,
            partial: 0,
            notDone: 0,
            na: 0,
            validTotal: 0
          }))
        }))
      }));

      (observations || []).forEach(obs => {
        (activeSections || []).forEach((sec, sIdx) => {
          (sec.subSections || []).forEach((sub, subIdx) => {
            (sub.criteria || []).forEach((crit, cIdx) => {
              const r = obs.responses ? obs.responses[crit.id] : null;
              if (!r) return;

              const dStat = dims[sIdx];
              const sStat = dStat.subSections[subIdx];
              const cStat = sStat.criteria[cIdx];

              if (r === 'na') {
                dStat.na++;
                sStat.na++;
                cStat.na++;
                totalNA++;
              } else {
                dStat.validTotal++;
                sStat.validTotal++;
                cStat.validTotal++;
                totalValid++;

                if (r === 'consistent') {
                  dStat.consistent++;
                  sStat.consistent++;
                  cStat.consistent++;
                  totalPts += 1.0;
                } else if (r === 'partial') {
                  dStat.partial++;
                  sStat.partial++;
                  cStat.partial++;
                  totalPts += 0.5;
                } else if (r === 'not_done') {
                  dStat.notDone++;
                  sStat.notDone++;
                  cStat.notDone++;
                }
              }
            });
          });
        });
      });

      return { dims, totalValid, totalPts, totalNA };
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
              const pts = crit.consistent * 1.0 + crit.partial * 0.5;
              const score = Math.round((pts / crit.validTotal) * 100);

              let redeScore = null;
              let delta = null;
              if (redeCrit && redeCrit.validTotal > 0) {
                const redePts = redeCrit.consistent * 1.0 + redeCrit.partial * 0.5;
                redeScore = Math.round((redePts / redeCrit.validTotal) * 100);
                delta = score - redeScore;
              }

              const dimTitle = (dim.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
              const subTitle = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();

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
                severity: score < 60 ? 'critical' : (score < 80 ? 'warning' : 'stable')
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
          const scoreColor = b.score >= 80 ? 'var(--green)' : (b.score >= 60 ? 'var(--yellow)' : 'var(--red)');
          const safeCritId = String(b.critId || '').replace(/'/g, "\\'");
          const safeSubKey = String(b.subKey || '').replace(/'/g, "\\'");
          const scopeShort = isConsolidatedRede ? 'Rede' : 'Escola';
          const showRefCompare = (sortMode === 'delta') && !isConsolidatedRede && b.redeScore !== null;

          return `
            <button type="button" class="ind-priority-row" id="cardBottleneckRank_${rank}" onclick="locateBottleneckCriterionInDrilldown('${safeCritId}', ${b.dimIndex}, '${safeSubKey}')">
              <span class="ind-priority-rank ${b.severity === 'critical' ? 'is-critical' : (b.severity === 'warning' ? 'is-warning' : 'is-stable')}">${rank}</span>
              <div class="ind-priority-body">
                <div class="ind-priority-crit"><strong>[${b.critId}]</strong> ${b.critText}</div>
                <div class="ind-priority-meta">${b.dimTitle} · ${b.subTitle}</div>
                ${showRefCompare ? `<div class="ind-priority-compare-line">${scopeShort}: <strong>${b.score}%</strong> · Média da rede: <strong>${b.redeScore}%</strong></div>` : ''}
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

      return `
        <div class="ind-surface-card bottlenecks-priority-block" id="indicatorsSectionBottlenecks">
          <div class="ind-card-head">
            <h3 class="ind-card-title">Prioridades formativas</h3>
            <div class="bottlenecks-toggle-pill ind-segmented-mini">
              <button type="button" class="bottlenecks-toggle-btn ${sortMode === 'absolute' ? 'active' : ''}" onclick="toggleBottlenecksSortMode('absolute')" title="Menores índices no escopo">Atenção</button>
              <button type="button" class="bottlenecks-toggle-btn ${sortMode === 'delta' ? 'active' : ''}" onclick="toggleBottlenecksSortMode('delta')" title="Maior defasagem em relação ao referencial">vs. Rede</button>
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
    // PILAR 9: CONTROLADORES DA GAVETA DESLIZANTE E GATILHO FLUTUANTE MOBILE
    // =========================================================================

    function openMobileIndicatorsFiltersModal() {
      const modal = document.getElementById('modalIndicatorsFiltersMobile');
      if (!modal) return;

      const user = getCurrentUser();
      const deskTarget = document.getElementById('indicatorsTargetTypeFilter');
      const deskUnit = document.getElementById('indicatorsUnitFilter');
      const deskMember = document.getElementById('indicatorsMemberFilter');
      const deskBim = document.getElementById('indicatorsBimesterFilter');

      const mobTargetGroup = document.getElementById('mobileIndTargetTypeGroup');
      const mobTarget = document.getElementById('mobileIndTargetTypeFilter');
      const mobUnit = document.getElementById('mobileIndUnitFilter');
      const mobMember = document.getElementById('mobileIndMemberFilter');
      const mobMemberLabel = document.getElementById('mobileIndMemberLabel');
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

      // 3. Clona opções e sincroniza valor de Docente/Turma
      if (mobMember && deskMember) {
        mobMember.innerHTML = deskMember.innerHTML;
        mobMember.value = deskMember.value;
        const currentMember = mobMember.value;
        if (mobClearBtn) {
          mobClearBtn.style.display = (currentMember && currentMember !== 'ALL') ? 'inline' : 'none';
        }
      }
      if (mobMemberLabel && deskMember) {
        const targetType = (deskTarget && deskTarget.value) || 'professora';
        mobMemberLabel.innerText = targetType === 'coordenador' ? 'Coordenador(a)' : 'Turma';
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
      const deskBim = document.getElementById('indicatorsBimesterFilter');

      const mobTarget = document.getElementById('mobileIndTargetTypeFilter');
      const mobUnit = document.getElementById('mobileIndUnitFilter');
      const mobMember = document.getElementById('mobileIndMemberFilter');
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
      } else if (field === 'unit' && deskUnit && mobUnit) {
        deskUnit.value = mobUnit.value;
        onIndicatorsUnitChange();
        // Repopula o seletor móvel de membros após mudança de unidade
        if (deskMember && mobMember) {
          mobMember.innerHTML = deskMember.innerHTML;
          mobMember.value = deskMember.value;
        }
      } else if (field === 'member' && deskMember && mobMember) {
        deskMember.value = mobMember.value;
        if (mobClearBtn) {
          mobClearBtn.style.display = (mobMember.value !== 'ALL') ? 'inline' : 'none';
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
      }
    }

    function clearMobileIndicatorsMemberFilter() {
      const mobMember = document.getElementById('mobileIndMemberFilter');
      const deskMember = document.getElementById('indicatorsMemberFilter');
      if (mobMember) mobMember.value = 'ALL';
      if (deskMember) deskMember.value = 'ALL';
      const mobClearBtn = document.getElementById('btnMobileIndClearMember');
      if (mobClearBtn) mobClearBtn.style.display = 'none';
    }

    function resetMobileIndicatorsFilters() {
      const user = getCurrentUser();
      const deskTarget = document.getElementById('indicatorsTargetTypeFilter');
      const deskUnit = document.getElementById('indicatorsUnitFilter');
      const deskMember = document.getElementById('indicatorsMemberFilter');
      const deskBim = document.getElementById('indicatorsBimesterFilter');

      if (deskTarget) deskTarget.value = 'professora';
      if (deskUnit) deskUnit.value = (user.roleKey === 'coordenador' && user.school) ? user.school : 'ALL';
      if (deskMember) deskMember.value = 'ALL';
      if (deskBim) deskBim.value = 'ALL';

      // Re-executa os handlers para repopular dependências
      if (typeof onIndicatorsUnitChange === 'function') onIndicatorsUnitChange();
      else renderIndicatorsScreen();

      // Atualiza os seletores móveis espelhados
      openMobileIndicatorsFiltersModal();
      showToast('Filtros restaurados para o padrão.');
    }

    function applyAndCloseMobileIndicatorsFilters() {
      const mobTarget = document.getElementById('mobileIndTargetTypeFilter');
      const mobUnit = document.getElementById('mobileIndUnitFilter');
      const mobMember = document.getElementById('mobileIndMemberFilter');
      const mobBim = document.getElementById('mobileIndBimesterFilter');

      const deskTarget = document.getElementById('indicatorsTargetTypeFilter');
      const deskUnit = document.getElementById('indicatorsUnitFilter');
      const deskMember = document.getElementById('indicatorsMemberFilter');
      const deskBim = document.getElementById('indicatorsBimesterFilter');

      if (deskTarget && mobTarget && mobTarget.value) deskTarget.value = mobTarget.value;
      if (deskUnit && mobUnit && mobUnit.value) deskUnit.value = mobUnit.value;
      if (deskMember && mobMember && mobMember.value) deskMember.value = mobMember.value;
      if (deskBim && mobBim && mobBim.value) deskBim.value = mobBim.value;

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
      const bimesterSelect = document.getElementById('indicatorsBimesterFilter');

      const activeUnit = (unitSelect && unitSelect.value) ? unitSelect.value : (user.school || 'Todas UEs');
      const activeMember = (memberSelect && memberSelect.value) ? memberSelect.value : 'ALL';
      const activeBim = (bimesterSelect && bimesterSelect.value) ? bimesterSelect.value : 'ALL';

      const targetTypeSelect = document.getElementById('indicatorsTargetTypeFilter');
      const targetType = targetTypeSelect ? targetTypeSelect.value : 'professora';

      let unitLabel = activeUnit === 'ALL' 
        ? (targetType === 'coordenador' ? 'Todos Polos' : 'Todas UEs') 
        : activeUnit.replace(/^(CEI|EMEI|CMEI)\s+/i, '');
      let memberLabel = activeMember === 'ALL' ? 'Visão Geral' : activeMember.split(' ')[0];
      let bimLabel = activeBim === 'ALL' ? 'Ano Todo' : activeBim.replace('º Bimestre', 'º Bim');

      badgeEl.innerText = `${unitLabel} · ${memberLabel} · ${bimLabel}`;
      badgeEl.title = `${targetType === 'coordenador' ? 'Polo' : 'Unidade'}: ${activeUnit} | Avaliando: ${activeMember} | Período: ${activeBim}`;

      const triggerBtn = document.getElementById('btnMobileIndicatorsFilters');
      if (triggerBtn) {
        triggerBtn.title = `Filtrar Indicadores (${unitLabel} · ${memberLabel} · ${bimLabel})`;
      }

      const dotEl = document.getElementById('mobileIndFilterDot');
      if (dotEl) {
        const isFiltered = (activeUnit !== 'ALL' && activeUnit !== (user.school || '')) || activeMember !== 'ALL' || activeBim !== 'ALL';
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
        // Calcula consistência da observação
        let pts = 0;
        let valid = 0;
        const resp = finalizedObs.responses || {};
        Object.keys(resp).forEach(k => {
          const r = resp[k];
          if (r && r !== 'na') {
            valid++;
            if (r === 'consistent') pts += 1.0;
            else if (r === 'partial') pts += 0.5;
          }
        });
        const score = valid > 0 ? Math.round((pts / valid) * 100) : 100;
        const dateFormatted = finalizedObs.date ? finalizedObs.date.split('-').reverse().slice(0, 2).join('/') : '';

        return {
          status: 'completed',
          colorKey: 'green',
          label: `Concluída (${score}%)`,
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

      // 2. Busca se há observação em Rascunho (draft)
      const draftObs = (appState.observations || []).find(o => {
        if ((o.academicYear || '2026') !== activeYear) return false;
        if (o.status !== 'draft') return false;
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
        if (s.archived || s.status === 'realizado') return false;
        const sTarget = (s.className || s.targetName || '').trim().toLowerCase();
        if (!sTarget) return false;
        const matchesClass = sTarget === cleanClass || cleanClass.includes(sTarget) || sTarget.includes(cleanClass);
        if (!matchesClass) return false;
        if (cleanSchool && s.schoolName && s.schoolName.trim().toLowerCase() !== cleanSchool) return false;
        const sBimMatch = (s.bimester || '').match(/([1-4])/);
        return sBimMatch && parseInt(sBimMatch[1], 10) === bimesterNum;
      });

      const schedDateFormatted = (sched && (sched.date || sched.plannedDate)) ? (sched.date || sched.plannedDate).split('-').reverse().slice(0, 2).join('/') : '';

      // 4. Se o bimestre já passou no calendário letivo (bimesterNum < currentBimNum) ➔ 🔴 VERMELHO (ATRASADO)
      if (bimesterNum < currentBimNum) {
        const bimPeriod = ((appState && appState.bimesterPeriods) ? appState.bimesterPeriods : DEFAULT_BIMESTER_PERIODS)[bimesterName];
        const deadlineStr = bimPeriod && bimPeriod.endDate ? bimPeriod.endDate.split('-').reverse().slice(0, 2).join('/') : '';
        let sub = deadlineStr ? `Prazo expirado em ${deadlineStr}` : 'Prazo expirado sem observação';
        if (draftObs) sub = 'Rascunho não finalizado (Expirado)';
        else if (sched) sub = `Agendamento pendente (${schedDateFormatted})`;

        return {
          status: 'overdue',
          colorKey: 'red',
          label: draftObs ? 'Rascunho Atrasado' : sched ? 'Agend. Atrasada' : 'Atrasado',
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

      // 5. Se o bimestre é o atual (bimesterNum === currentBimNum) ➔ ⚪ CINZA / AZUL (NO PRAZO)
      if (bimesterNum === currentBimNum) {
        const bimPeriod = ((appState && appState.bimesterPeriods) ? appState.bimesterPeriods : DEFAULT_BIMESTER_PERIODS)[bimesterName];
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

      // 6. Se o bimestre é futuro (bimesterNum > currentBimNum) ➔ ⚪ CINZA NEUTRO (CICLO FUTURO)
      return {
        status: 'future',
        colorKey: 'gray',
        label: sched ? `Agendada (${schedDateFormatted})` : 'Ciclo Futuro',
        subLabel: sched ? `Planejada antecipadamente` : 'Aguardando período letivo',
        score: null,
        date: null,
        obsId: null,
        hasSchedule: !!sched,
        scheduleDate: sched ? (sched.date || sched.plannedDate) : null,
        isDraft: false,
        bimesterNum,
        currentBimNum
      };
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
      openAddScheduleModal();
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
      const bimSelect = document.getElementById('scheduleBimester');
      if (bimSelect && bimesterName) {
        bimSelect.value = bimesterName;
      }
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
      if (statusObj.status === 'completed' && statusObj.obsId) {
        openReadOnlyObsModal(statusObj.obsId, 'indicators');
      } else if (statusObj.isDraft && statusObj.obsId) {
        resumeObservation(statusObj.obsId);
      } else if (statusObj.status === 'overdue' || statusObj.status === 'in_progress') {
        quickScheduleForClass(className, schoolName, bimesterName);
      }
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
        let pts = 0;
        let valid = 0;
        const resp = finalizedObs.responses || {};
        Object.keys(resp).forEach(k => {
          const r = resp[k];
          if (r && r !== 'na') {
            valid++;
            if (r === 'consistent') pts += 1.0;
            else if (r === 'partial') pts += 0.5;
          }
        });
        const score = valid > 0 ? Math.round((pts / valid) * 100) : 100;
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

      // 4. Regra temporal do Semáforo contra o bimestre letivo de referência
      if (bimesterNum < currentBimNum) {
        const schedDate = formatDateBR(sched ? (sched.date || sched.plannedDate || '') : '');
        return {
          status: 'overdue',
          colorKey: 'red',
          label: draftObs ? 'Rascunho Atrasado' : sched ? 'Agend. Atrasada' : 'Atrasada (Expirado)',
          score: null,
          obsId: draftObs ? draftObs.id : null,
          scheduleId: sched ? sched.id : null,
          scheduleDate: sched ? (sched.date || sched.plannedDate) : null,
          className: defaultClassName,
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

      if (bimesterNum === currentBimNum) {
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
        if (st.status === 'overdue' || (st.status === 'in_progress' && !st.obsId && !st.scheduleId)) {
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

      if (typeof isReportEmbargoedForUser === 'function' && isReportEmbargoedForUser(user, activeYear, selectedBim)) {
        if (btnExportView) btnExportView.style.display = 'none';
        if (subTabsNav) subTabsNav.style.display = 'none';
        if (modeSwitcher) modeSwitcher.style.display = 'none';
        if (classCompareBar) classCompareBar.style.display = 'none';
        if (lensNav) lensNav.style.display = 'none';
        if (contextBar) contextBar.style.display = 'none';
        if (bimPillsEl) bimPillsEl.style.display = 'none';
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
      if (bimPillsEl) bimPillsEl.style.display = '';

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
            const poloUnits = getUnitsForPolo(formadorPolo);
            const supervisedCoords = (appState.teamMembers || []).filter(m => 
              m.roleKey === 'coordenador' && (m.supervisor === user.name || (m.school && poloUnits.includes(m.school)))
            );
            availableUnits = Array.from(new Set([...poloUnits, ...supervisedCoords.map(c => c.school)])).filter(Boolean);
            if (availableUnits.length === 0) availableUnits = (appState.units || []).map(u => u.name);

            // Opção 1: Seu Polo vs. Rede
            unitOptionsHtml += `<option value="ALL">Meu Polo: ${formadorPolo} [vs. Rede Municipal]</option>`;

            // Grupo: Unidades do Polo (UE vs. Respectivo Polo)
            unitOptionsHtml += `<optgroup label="── UNIDADES DO MEU POLO (UE vs. ${formadorPolo}) ──">`;
            availableUnits.sort().forEach(uName => {
              unitOptionsHtml += `<option value="${uName}">${uName}</option>`;
            });
            unitOptionsHtml += `</optgroup>`;

            unitSelect.innerHTML = unitOptionsHtml;
            unitSelect.disabled = false;
            if (availableUnits.includes(currentSelectedUnit) || currentSelectedUnit === 'ALL') {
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
      const isFocusedOnUnit = Boolean(rawUnitFilter && rawUnitFilter !== 'ALL' && !rawUnitFilter.startsWith('POLO:'));
      let activeBenchmarkChoice = appState.indicatorsBenchmark || 'polo';

      if (benchSelect) {
        if (user.roleKey === 'coordenador') {
          // 1. COORDENADOR: SÓ PODERÁ COMPARAR COM A REDE
          benchSelect.innerHTML = `<option value="rede">Rede Municipal (Patos/PB)</option>`;
          benchSelect.value = 'rede';
          benchSelect.disabled = true;
          activeBenchmarkChoice = 'rede';
        } else if (user.roleKey === 'formador') {
          const formadorPolo = user.school || 'Meu Polo Regional';
          if (!isFocusedOnUnit) {
            // Formador em Polo vs. Rede
            benchSelect.innerHTML = `<option value="rede">Rede Municipal (Patos/PB)</option>`;
            benchSelect.value = 'rede';
            benchSelect.disabled = true;
            activeBenchmarkChoice = 'rede';
          } else {
            // Formador com Unidade em foco: unidade vs seu polo OU unidade vs rede
            benchSelect.innerHTML = `
              <option value="polo">Meu Polo (${formadorPolo})</option>
              <option value="rede">Rede Municipal (Patos/PB)</option>
            `;
            benchSelect.disabled = false;
            if (appState.indicatorsBenchmark === 'rede') {
              benchSelect.value = 'rede';
              activeBenchmarkChoice = 'rede';
            } else {
              benchSelect.value = 'polo';
              activeBenchmarkChoice = 'polo';
            }
          }
        } else if (isNucleoEI(user)) {
          // 3. COORDENADOR NO NÚCLEO: TUDO ABERTO
          if (!isFocusedOnUnit) {
            // Visão geral de Rede ou Polo
            benchSelect.innerHTML = `<option value="rede">Rede Municipal (Patos/PB)</option>`;
            benchSelect.value = 'rede';
            benchSelect.disabled = true;
            activeBenchmarkChoice = 'rede';
          } else {
            const uPolo = getPoloForSchool(rawUnitFilter) || 'Polo Regional';
            benchSelect.innerHTML = `
              <option value="polo">Polo Regional (${uPolo})</option>
              <option value="rede">Rede Municipal (Patos/PB)</option>
            `;
            benchSelect.disabled = false;
            if (appState.indicatorsBenchmark === 'rede') {
              benchSelect.value = 'rede';
              activeBenchmarkChoice = 'rede';
            } else {
              benchSelect.value = 'polo';
              activeBenchmarkChoice = 'polo';
            }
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
          if (rawUnitFilter === 'ALL') {
            isRedeConsolidated = true;
          } else {
            isPoloFocus = true;
            focusedPoloName = rawUnitFilter;
          }
        }
      } else {
        if (rawUnitFilter.startsWith('POLO:')) {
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

      let scopedAvaliandos = getScopedAvaliandos(targetType);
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
      } else if (isPoloFocus) {
        // POLO VS. REDE
        scopeLabelText = (user.roleKey === 'formador') ? `Meu Polo (${focusedPoloName})` : focusedPoloName;
        benchmarkLabelText = 'Rede Municipal';
        benchmarkObs = redeObs;
        benchmarkBadgeHtml = `
          <div class="benchmark-info-bar ind-benchmark-strip">
            <span><strong>Referencial da Rede Municipal:</strong> ${focusedPoloName} vs. Média de Patos/PB.</span>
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
              <span><strong>Referencial da Rede Municipal:</strong> ${focusedUnitName} vs. Média de Patos/PB.</span>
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
              <span><strong>Referencial do Polo Regional:</strong> ${focusedUnitName} vs. ${focusedPoloName || 'Polo Regional'}.</span>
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
      if (unitWrapperEl && unitSelect) {
        unitWrapperEl.style.display = unitSelect.disabled ? 'none' : '';
      }
      if (benchWrapperEl && benchSelect) {
        benchWrapperEl.style.display = benchSelect.disabled ? 'none' : '';
      }
      const headerScopeSubEl = document.getElementById('indicatorsHeaderScopeSub');
      const showNetworkRef = (appState.indicatorsShowNetworkRef !== false) && !isRedeConsolidated;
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
              </div>
            `;
          }
          const firstLabel = user.roleKey === 'formador' ? 'Escolas do Polo' : 'Polos e Unidades';
          const firstMode = user.roleKey === 'formador' ? 'coordinators' : 'polos';
          return `
            <div class="compare-submode-switcher">
              <button type="button" class="compare-submode-btn ${activeKey === firstMode ? 'active' : ''}" onclick="setIndicatorsLens('compare', '${firstMode}')">${firstLabel}</button>
              <button type="button" class="compare-submode-btn ${activeKey === 'bimesters' ? 'active' : ''}" onclick="setIndicatorsLens('compare', 'bimesters')">Entre bimestres</button>
              <button type="button" class="compare-submode-btn ${activeKey === 'classes' ? 'active' : ''}" onclick="setIndicatorsLens('compare', 'classes')">Entre turmas</button>
            </div>
          `;
        };

        if (effectiveSubMode === 'bimesters') {
          if (classCompareBar) classCompareBar.style.display = 'none';
          container.innerHTML = `
            ${buildCompareSubSwitcher('bimesters')}
            <div id="compareContentInner"></div>
          `;
          const innerEl = document.getElementById('compareContentInner');
          renderBimesterVsBimesterComparison(innerEl, scopedObsAllYear, activeSections, user, {
            targetSchoolsInFocus,
            scopeLabelText
          });
        } else if (effectiveSubMode === 'classes') {
          if (classCompareBar) classCompareBar.style.display = 'block';
          container.innerHTML = `
            ${buildCompareSubSwitcher('classes')}
            <div id="compareContentInner"></div>
          `;
          const innerEl = document.getElementById('compareContentInner');
          renderClassVsClassComparison(innerEl, scopedObs, activeSections, user, {
            targetSchoolsInFocus,
            scopeLabelText,
            activeBimesterFilter
          });
        } else if (user.roleKey === 'formador') {
          if (classCompareBar) classCompareBar.style.display = 'none';
          container.innerHTML = `
            ${buildCompareSubSwitcher('coordinators')}
            <div id="compareContentInner"></div>
          `;
          const innerEl = document.getElementById('compareContentInner');
          renderCoordinatorComparisonView(innerEl, redeObs, activeSections, user, {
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

      // 3. Popula ou sincroniza opções do Seletor de Turma (ou Coordenador)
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

          // Preserva acesso ao Raio-X individual de docente se acionado pela aba Cobertura
          const isTeacherRayX = currentSelectedMember !== 'ALL' && !currentSelectedMember.startsWith('CLASS::') &&
            (scopedAvaliandos.some(m => m.name === currentSelectedMember) || (appState.teamMembers || []).some(m => m.name === currentSelectedMember));
          if (isTeacherRayX) {
            memberOptionsHtml += `<option value="${escapeCompareHtml(currentSelectedMember)}">Professora: ${escapeCompareHtml(currentSelectedMember)}</option>`;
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

      const activeMemberFilter = (memberSelect && memberSelect.value) ? memberSelect.value : 'ALL';

      // Se uma TURMA específica foi selecionada, filtra diretamente as coleções do escopo
      let effectiveScopedObs = scopedObs;
      let effectiveScopedObsAllYear = scopedObsAllYear;
      if (selectedClassFilterObj) {
        const targetClsLower = selectedClassFilterObj.name.trim().toLowerCase();
        const matchClassObs = (o) =>
          o.schoolName === selectedClassFilterObj.school &&
          (o.className || '').trim().toLowerCase() === targetClsLower;
        effectiveScopedObs = scopedObs.filter(matchClassObs);
        effectiveScopedObsAllYear = scopedObsAllYear.filter(matchClassObs);
      }

      // 5. Computação Hierárquica Dupla: Escopo em Foco (ou Turma selecionada) vs. Benchmark Ativo
      const scopeHierarchy = calculateHierarchyStats(effectiveScopedObs, activeSections);
      const benchmarkHierarchy = calculateHierarchyStats(benchmarkObs, activeSections);

      // Atualiza o rótulo, resumo mobile e botão de limpar do seletor
      const memberLabelEl = document.getElementById('indicatorsMemberLabel');
      if (memberLabelEl) {
        memberLabelEl.innerText = targetType === 'coordenador' ? 'Coordenador(a)' : 'Turma';
      }
      const btnClearMember = document.getElementById('btnIndicatorsClearMember');
      if (btnClearMember) {
        btnClearMember.style.display = (activeMemberFilter !== 'ALL') ? 'inline' : 'none';
        btnClearMember.innerText = targetType === 'coordenador' ? 'Ver todos' : 'Ver todas';
      }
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
            <polyline points="10 9 9 9 8 9"></polyline>
          </svg>
          <span>Exportar PDF</span>
        `;
        btnExportHeader.className = 'btn btn-secondary indicators-filter-btn';
        btnExportHeader.title = activeMemberFilter !== 'ALL' ? 'Exportar Ficha Individual em PDF' : 'Exportar Relatório Geral em PDF';
      }

      const bimesters = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];

      const currentSubTab = appState.activeIndicatorsSubTab || 'kpis';
      appState.activeIndicatorsSubTab = currentSubTab;

      // Sincroniza rótulos das sub-abas conforme contexto geral vs individual (preservando rótulos responsivos duplos)
      const pillKpisLabel = document.getElementById('pillIndKpisLabel');
      const pillDrilldownLabel = document.getElementById('pillIndDrilldownLabel');
      const pillLongitudinalLabel = document.getElementById('pillIndLongitudinalLabel');

      if (activeMemberFilter !== 'ALL') {
        const shortName = activeMemberFilter.split(' ')[0];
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
      // CASO B: PROFESSOR/COORDENADOR ESPECÍFICO SELECIONADO (RAIO-X INDIVIDUAL)
      // =========================================================================
      if (activeMemberFilter !== 'ALL' && !selectedClassFilterObj) {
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

        // Cálculos bimestrais do profissional
        const bimData = {};
        bimesters.forEach(bim => {
          const obs = memberObs.find(o => o.bimester === bim);
          if (obs) {
            let pts = 0;
            let valid = 0;
            activeSections.forEach(sec => {
              sec.subSections.forEach(sub => {
                sub.criteria.forEach(crit => {
                  const r = obs.responses ? obs.responses[crit.id] : null;
                  if (r && r !== 'na') {
                    valid++;
                    if (r === 'consistent') pts += 1.0;
                    else if (r === 'partial') pts += 0.5;
                  }
                });
              });
            });
            const pct = valid > 0 ? Math.round((pts / valid) * 100) : 0;
            bimData[bim] = {
              pct: pct,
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
              countTotalCriteria++;
              const responsesByBim = {};
              bimesters.forEach(bim => {
                const obs = memberObs.find(o => o.bimester === bim);
                if (obs && obs.responses && obs.responses[crit.id]) {
                  responsesByBim[bim] = obs.responses[crit.id];
                }
              });
              const trend = calculateCriterionTrend(responsesByBim);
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
                  const color = !hasData ? 'var(--ink-subtle)' : (pct >= 80 ? 'var(--green)' : pct >= 60 ? 'var(--yellow)' : 'var(--red)');
                  const bg = !hasData ? 'var(--bg-ground)' : (pct >= 80 ? 'var(--sem-green-bg)' : pct >= 60 ? 'var(--sem-amber-bg)' : 'var(--sem-red-bg)');
                  const border = !hasData ? 'var(--border-rule)' : (pct >= 80 ? 'var(--sem-green-border)' : pct >= 60 ? 'var(--sem-amber-border)' : 'var(--sem-red-border)');
                  return `
                    <div class="ind-dossier-bim-cell" style="background:${bg}; border-color:${border};" title="${bim}: ${hasData ? pct + '%' : 'Sem registro'}">
                      <span class="ind-dossier-bim-label">${idx + 1}º Bim</span>
                      <span class="ind-dossier-bim-val" style="color:${color};">${hasData ? pct + '%' : '—'}</span>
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
              const obs = memberObs.find(o => o.bimester === bim);
              if (!obs) return;
              let pts = 0;
              let valid = 0;
              sec.subSections.forEach(sub => {
                sub.criteria.forEach(crit => {
                  const r = obs.responses ? obs.responses[crit.id] : null;
                  if (r && r !== 'na') {
                    valid++;
                    if (r === 'consistent') pts += 1.0;
                    else if (r === 'partial') pts += 0.5;
                  }
                });
              });
              if (valid > 0) dimBimScores[bim] = Math.round((pts / valid) * 100);
            });

            const dimBimPills = bimesters.map(b => {
              const shortName = b.replace(/º? Bimestre$/, 'º').replace(/ºº/g, 'º');
              const val = dimBimScores[b];
              if (val !== undefined) {
                const col = val >= 80 ? 'var(--sem-green-ink)' : val >= 60 ? 'var(--sem-amber-ink)' : 'var(--sem-red-ink)';
                const bg = val >= 80 ? 'var(--sem-green-bg)' : val >= 60 ? 'var(--sem-amber-bg)' : 'var(--sem-red-bg)';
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
                const obs = memberObs.find(o => o.bimester === bim);
                if (!obs) return;
                let pts = 0;
                let valid = 0;
                sub.criteria.forEach(crit => {
                  const r = obs.responses ? obs.responses[crit.id] : null;
                  if (r && r !== 'na') {
                    valid++;
                    if (r === 'consistent') pts += 1.0;
                    else if (r === 'partial') pts += 0.5;
                  }
                });
                if (valid > 0) subBimScores[bim] = Math.round((pts / valid) * 100);
              });

              const subBimPills = bimesters.map(b => {
                const shortName = b.replace(/º? Bimestre$/, 'º').replace(/ºº/g, 'º');
                const val = subBimScores[b];
                if (val !== undefined) {
                  const col = val >= 80 ? 'var(--sem-green-ink)' : val >= 60 ? 'var(--sem-amber-ink)' : 'var(--sem-red-ink)';
                  const bg = val >= 80 ? 'var(--sem-green-bg)' : val >= 60 ? 'var(--sem-amber-bg)' : 'var(--sem-red-bg)';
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

                const trend = calculateCriterionTrend(responsesByBim);

                const renderBimCell = (bimName) => {
                  const r = responsesByBim[bimName];
                  if (!r) return `<td style="text-align:center; color:var(--ink-subtle);">—</td>`;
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
                  if (r === 'consistent') { bg = 'var(--sem-green-bg)'; text = 'Consist.'; col = 'var(--sem-green-ink)'; }
                  else if (r === 'partial') { bg = 'var(--sem-amber-bg)'; text = 'Parcial'; col = 'var(--sem-amber-ink)'; }
                  else if (r === 'not_done') { bg = 'var(--sem-red-bg)'; text = 'Não realiz.'; col = 'var(--sem-red-ink)'; }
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

      // 1. KPI 1: ÍNDICE DE CONSISTÊNCIA GERAL (Média Ponderada Formativa)
      const overallPercent = totalValidResp > 0 ? Math.round((totalPts / totalValidResp) * 100) : null;
      const overallColor = overallPercent === null ? 'var(--text-secondary)' : (overallPercent >= 80 ? 'var(--green)' : overallPercent >= 60 ? 'var(--yellow)' : 'var(--red)');
      const overallLabel = overallPercent === null ? 'Sem Observações Finalizadas' : (overallPercent >= 80 ? 'Consistência Forte' : overallPercent >= 60 ? 'Atenção Necessária' : 'Alerta de Fragilidade');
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
          if (d.validTotal > 0) {
            const score = Math.round(((d.consistent * 1.0 + d.partial * 0.5) / d.validTotal) * 100);
            if (score < minScore) {
              minScore = score;
              candidateDim = d;
              candidateIdx = idx;
            }
          }
        });

        if (candidateDim) {
          lowestDimPct = minScore;
          lowestDimColor = lowestDimPct >= 80 ? 'var(--green)' : (lowestDimPct >= 60 ? 'var(--yellow)' : 'var(--red)');
          
          const cleanDimTitle = (candidateDim.title || '')
            .replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '')
            .trim();
          lowestDimTitle = `${candidateIdx + 1}. ${cleanDimTitle}`;

          // Delta em relação ao benchmark ativo (Rede ou Respectivo Polo)
          const benchCandidate = (benchmarkHierarchy.dims && benchmarkHierarchy.dims[candidateIdx]) ? benchmarkHierarchy.dims[candidateIdx] : null;
          if (benchCandidate && benchCandidate.validTotal > 0) {
            const benchScore = Math.round(((benchCandidate.consistent * 1.0 + benchCandidate.partial * 0.5) / benchCandidate.validTotal) * 100);
            lowestDimDelta = lowestDimPct - benchScore;
          }

          if (lowestDimPct >= 80) {
            lowestDimSubtitle = 'Todas as dimensões consistentes';
          } else {
            lowestDimSubtitle = lowestDimDelta !== null 
              ? `${lowestDimDelta > 0 ? '+' : ''}${lowestDimDelta}% vs. ${benchmarkLabelText}`
              : 'Pauta prioritária para formação';
          }
        }
      }

      // Renderiza Tabela Executiva de UEs quando escopo consolidado para Núcleo ou Formadora
      let executiveUETableHtml = '';
      if ((rawUnitFilter === 'ALL' || isRedeConsolidated) && (isNucleoEI(user) || user.roleKey === 'formador')) {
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
            const pScore = pHierarchy.totalValid > 0 ? Math.round((pHierarchy.totalPts / pHierarchy.totalValid) * 100) : null;
            const pScoreColor = pScore === null ? 'var(--text-secondary)' : (pScore >= 80 ? 'var(--green)' : pScore >= 60 ? 'var(--yellow)' : 'var(--red)');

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
          // Lógica anterior preservada para docentes
          const uesList = (user.roleKey === 'formador')
            ? availableUnits
            : (appState.units || []).map(u => u.name);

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
            const uScore = uHierarchy.totalValid > 0 ? Math.round((uHierarchy.totalPts / uHierarchy.totalValid) * 100) : null;
            const uScoreColor = uScore === null ? 'var(--text-secondary)' : (uScore >= 80 ? 'var(--green)' : uScore >= 60 ? 'var(--yellow)' : 'var(--red)');

            const uObj = (appState.units || []).find(u => u.name === uName);
            const uPolo = uObj?.polo || '—';

            rowsHtml += `
              <tr>
                <td>
                  <strong style="color:var(--primary-dark); font-size:13px;">${uName}</strong>
                  <div style="font-size:11px; color:var(--text-secondary);">Polo: ${uPolo}</div>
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
                  <strong style="color:${uScoreColor}; font-size:13px;">${uScore !== null ? uScore + '%' : '—'}</strong>
                  <span style="font-size:11px; color:var(--text-secondary);">(${uObs.length} obs.)</span>
                </td>
                <td style="text-align:right;">
                  <button type="button" class="btn btn-secondary" style="font-size:11px; padding:4px 8px; font-weight:700;" onclick="focusUnitFilter('${uName.replace(/'/g, "\\'")}')">
                    Focar UE ➔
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
      const evoPoints = evoBimesters.map((bim, idx) => {
        const bObs = effectiveScopedObsAllYear.filter(o => o.bimester === bim);
        if (bObs.length === 0) return { bim, short: `${idx + 1}º Bim`, pct: null, count: 0 };
        const st = calculateHierarchyStats(bObs, activeSections);
        const pct = st.totalValid > 0 ? Math.round((st.totalPts / st.totalValid) * 100) : null;
        return { bim, short: `${idx + 1}º Bim`, pct, count: bObs.length };
      });
      const validEvoPoints = evoPoints.filter(p => p.pct !== null);
      let evoSummaryText = 'Sem observações finalizadas';
      let evoSummaryCls = 'is-neutral';
      if (validEvoPoints.length === 1) {
        evoSummaryText = `Apenas ${validEvoPoints[0].short} registrado`;
      } else if (validEvoPoints.length >= 2) {
        const firstP = validEvoPoints[0];
        const lastP = validEvoPoints[validEvoPoints.length - 1];
        const diff = lastP.pct - firstP.pct;
        if (diff > 0) {
          evoSummaryText = `+${diff}% do ${firstP.short} para o ${lastP.short}`;
          evoSummaryCls = 'is-pos';
        } else if (diff < 0) {
          evoSummaryText = `${diff}% do ${firstP.short} para o ${lastP.short}`;
          evoSummaryCls = 'is-neg';
        } else {
          evoSummaryText = `Estável do ${firstP.short} para o ${lastP.short}`;
        }
      }

      const schoolEvolutionHtml = `
        <div class="ind-surface-card ind-evolution-card">
          <div class="ind-card-head">
            <h3 class="ind-card-title">Evolução ao longo do ano</h3>
            <span class="ind-evo-summary ${evoSummaryCls}">${evoSummaryText}</span>
          </div>
          <div class="ind-evo-grid">
            ${evoPoints.map(p => {
              const isSelected = activeBimesterFilter === p.bim;
              const barColor = p.pct === null ? 'var(--border-rule)' : (p.pct >= 80 ? 'var(--green)' : (p.pct >= 60 ? 'var(--yellow)' : 'var(--red)'));
              const nextVal = isSelected ? 'ALL' : p.bim;
              return `
                <button type="button" class="ind-evo-col ${isSelected ? 'is-selected' : ''}" onclick="selectIndicatorsBimesterPill('${nextVal}')" title="${p.bim}: ${p.pct !== null ? p.pct + '%' : 'Sem dados'}">
                  <strong class="ind-evo-pct" style="color:${p.pct === null ? 'var(--ink-subtle)' : 'var(--ink-primary)'};">${p.pct !== null ? p.pct + '%' : '—'}</strong>
                  <div class="ind-evo-bar-wrap">
                    <div class="ind-evo-bar-fill" style="height:${p.pct !== null ? Math.max(8, p.pct) : 4}%; background:${barColor};"></div>
                  </div>
                  <span class="ind-evo-label">${p.short}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;

      const benchRefShortName = (benchmarkLabelText === 'Rede Municipal') ? 'rede' : benchmarkLabelText;
      const scopeEntityShort = selectedClassFilterObj ? 'Turma' : (isRedeConsolidated ? 'Rede' : (isPoloFocus ? 'Polo' : 'Escola'));
      const networkToggleHtml = !isRedeConsolidated ? `
        <button type="button" class="ind-net-toggle-btn ${showNetworkRef ? 'is-on' : ''}" onclick="toggleIndicatorsNetworkRef()" aria-pressed="${showNetworkRef ? 'true' : 'false'}">
          <span class="ind-net-toggle-dot"></span>
          <span>Comparar com a ${benchRefShortName}</span>
        </button>
      ` : '';

      // Montagem do Painel Síntese das Dimensões (Lista limpa em card único)
      let dimensionsSummaryHtml = '';
      if (scopeHierarchy.dims && scopeHierarchy.dims.length > 0) {
        let dimRowsHtml = '';
        scopeHierarchy.dims.forEach((d, idx) => {
          const dPts = d.consistent * 1.0 + d.partial * 0.5;
          const dScore = d.validTotal > 0 ? Math.round((dPts / d.validTotal) * 100) : null;
          const dColor = dScore === null ? 'var(--ink-muted)' : (dScore >= 80 ? 'var(--green)' : dScore >= 60 ? 'var(--yellow)' : 'var(--red)');

          const benchD = (benchmarkHierarchy.dims && benchmarkHierarchy.dims[idx]) ? benchmarkHierarchy.dims[idx] : null;
          const benchPts = benchD ? (benchD.consistent * 1.0 + benchD.partial * 0.5) : 0;
          const benchScore = (benchD && benchD.validTotal > 0) ? Math.round((benchPts / benchD.validTotal) * 100) : null;

          const cleanTitle = (d.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();

          dimRowsHtml += `
            <button type="button" class="ind-dim-row dim-summary-card" onclick="openDimensionInLens(${idx})">
              <div class="ind-dim-row-top">
                <span class="ind-dim-title">${idx + 1}. ${cleanTitle}</span>
                <span class="ind-dim-right">
                  <strong class="ind-dim-score" style="color:${dColor};">${dScore !== null ? dScore + '%' : '—'}</strong>
                  ${renderChevronSvg(false)}
                </span>
              </div>
              <div class="ind-dim-track" title="${(showNetworkRef && benchScore !== null) ? 'Traço: média da ' + benchRefShortName + ' (' + benchScore + '%)' : ''}">
                <div class="ind-dim-fill" style="width:${dScore || 0}%; background:${dColor};"></div>
                ${(showNetworkRef && benchScore !== null) ? `<span class="ind-dim-bench-tick" style="left:${benchScore}%;"></span>` : ''}
              </div>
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
          return `
            <div class="pending-class-item">
              <div>
                <strong>${cls.name}</strong>
                <span style="font-size:11px; color:var(--ink-muted); margin-left:6px;">${schLabel}</span>
              </div>
              <button type="button" class="btn btn-primary" style="font-size:11px; padding:4px 10px; min-height:32px;" onclick="quickScheduleForClass('${cls.name.replace(/'/g, "\\'")}', '${schLabel.replace(/'/g, "\\'")}', '${currentBimester}')">
                Agendar
              </button>
            </div>
          `;
        }).join('');
      }

      const benchOverallPercent = benchmarkHierarchy.totalValid > 0
        ? Math.round((benchmarkHierarchy.totalPts / benchmarkHierarchy.totalValid) * 100)
        : null;
      const overallDelta = (overallPercent !== null && benchOverallPercent !== null && !isRedeConsolidated)
        ? (overallPercent - benchOverallPercent)
        : null;
      const overallPillCls = overallPercent === null
        ? 'pill-neutral'
        : (overallPercent >= 80 ? 'pill-green' : (overallPercent >= 60 ? 'pill-amber' : 'pill-red'));
      const entityUnitWord = targetType === 'coordenador' ? 'coord.' : 'turmas';
      const classObservedBimsCount = selectedClassFilterObj
        ? ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'].filter(bim =>
            effectiveScopedObsAllYear.some(o => o.bimester === bim)
          ).length
        : 0;
      const heroCovEyebrow = selectedClassFilterObj
        ? 'Cobertura anual'
        : `Cobertura · ${currentBimester}`;
      const heroCovNum = selectedClassFilterObj ? classObservedBimsCount : evaluatedEntitiesCurrentBim;
      const heroCovDenom = selectedClassFilterObj ? 4 : totalEntitiesCount;
      const heroCovUnit = selectedClassFilterObj ? 'bimestres' : entityUnitWord;
      const heroCovPct = selectedClassFilterObj
        ? Math.round((classObservedBimsCount / 4) * 100)
        : coverageCurrentBimPct;

      let heroCompareMetaHtml = `${scopedObs.length} ${scopedObs.length === 1 ? 'observação' : 'observações'}`;
      if (showNetworkRef && overallDelta !== null && benchOverallPercent !== null) {
        if (overallDelta > 0) {
          heroCompareMetaHtml = `<span class="ind-hero-delta is-pos">${overallDelta}% acima</span> da média da ${benchRefShortName} (${benchOverallPercent}%)`;
        } else if (overallDelta < 0) {
          heroCompareMetaHtml = `<span class="ind-hero-delta is-neg">${Math.abs(overallDelta)}% abaixo</span> da média da ${benchRefShortName} (${benchOverallPercent}%)`;
        } else {
          heroCompareMetaHtml = `<strong>Na média</strong> da ${benchRefShortName} (${benchOverallPercent}%)`;
        }
      }

      // 1. Lente Resumo: Hero Único + Evolução da Escola + Dimensões + (UEs/Polos para Formadora/Núcleo) + Prioridades + Materiais
      let html = `
        <div id="indicatorsSectionKPIs" style="display:${currentSubTab === 'kpis' ? 'block' : 'none'};">
          <div class="ind-surface-card ind-hero-summary-card">
            <div class="ind-hero-grid">
              <div class="ind-hero-col">
                <div class="ind-hero-eyebrow">Consistência geral</div>
                <div class="ind-hero-value-row">
                  <span class="ind-hero-value" style="color:${overallColor};">${overallDisplay}</span>
                  <span class="status-pill-subtle ${overallPillCls}">${overallLabel}</span>
                </div>
                <div class="ind-hero-meta">${heroCompareMetaHtml}</div>
              </div>

              <div class="ind-hero-col ind-hero-col-sep">
                <div class="ind-hero-eyebrow">${heroCovEyebrow}</div>
                <div class="ind-hero-value-row">
                  <span class="ind-hero-value">${heroCovNum}<span class="ind-hero-denom">/${heroCovDenom}</span></span>
                  <span class="ind-hero-unit">${heroCovUnit}</span>
                </div>
                <div class="ind-hero-bar-track">
                  <div class="ind-hero-bar-fill" style="width:${heroCovPct}%; background:${heroCovPct >= 80 ? 'var(--green)' : (heroCovPct >= 50 ? 'var(--yellow)' : 'var(--red)')};"></div>
                </div>
                <div class="ind-hero-actions">
                  <button type="button" class="ind-inline-link" onclick="setIndicatorsLens('coverage')">Ver cobertura →</button>
                  ${(!selectedClassFilterObj && pendingEntitiesCurrentBim > 0 && targetType === 'professora') ? `
                    <button type="button" class="ind-inline-link is-amber" onclick="togglePendingClassesDrawer()">${pendingEntitiesCurrentBim} pendente(s)</button>
                  ` : ''}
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

          ${dimensionsSummaryHtml}

          ${executiveUETableHtml}

          ${renderBottlenecksPrioritySection(scopeHierarchy, benchmarkHierarchy, scopeLabelText, targetType, benchmarkLabelText)}

          ${materialsDistributionHtml}
        </div>
      `;

      // 2. Lente Dimensões (Árvore de Critérios limpa)
      html += `
        <div id="indicatorsSectionDrilldown" style="display:${currentSubTab === 'drilldown' ? 'block' : 'none'};">
          ${benchmarkBadgeHtml}

          <div class="ind-drilldown-toolbar">
            <input type="search" id="drilldownSearchInput" class="form-control ind-drilldown-search" placeholder="Buscar critério..." oninput="onDrilldownSearch(this.value)">

            <div class="ind-drilldown-chips-row">
              <button type="button" class="btn btn-secondary drilldown-chip-btn active" data-range="all" onclick="filterDrilldownByScore('all')">Todos</button>
              <button type="button" class="btn btn-secondary drilldown-chip-btn" data-range="low" onclick="filterDrilldownByScore('low')">
                <span class="score-chip-dot dot-red"></span> &lt; 60%
              </button>
              <button type="button" class="btn btn-secondary drilldown-chip-btn" data-range="med" onclick="filterDrilldownByScore('med')">
                <span class="score-chip-dot dot-yellow"></span> 60–79%
              </button>
              <button type="button" class="btn btn-secondary drilldown-chip-btn" data-range="high" onclick="filterDrilldownByScore('high')">
                <span class="score-chip-dot dot-green"></span> ≥ 80%
              </button>
            </div>

            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding-top:4px; border-top:1px solid var(--border-subtle);">
              ${networkToggleHtml || '<span></span>'}
              <span class="ind-drilldown-expand-actions" style="margin-left:auto;">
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
        scopeHierarchy.dims.forEach((dim, sIdx) => {
          const benchDim = (benchmarkHierarchy.dims && benchmarkHierarchy.dims[sIdx]) ? benchmarkHierarchy.dims[sIdx] : { validTotal: 0, consistent: 0, partial: 0 };

          const dimPts = dim.consistent * 1.0 + dim.partial * 0.5;
          const dimPct = dim.validTotal > 0 ? Math.round((dimPts / dim.validTotal) * 100) : null;
          const dimCol = dimPct === null ? 'var(--ink-muted)' : (dimPct >= 80 ? 'var(--green)' : dimPct >= 60 ? 'var(--yellow)' : 'var(--red)');

          const benchDimPts = benchDim.consistent * 1.0 + benchDim.partial * 0.5;
          const benchDimPct = benchDim.validTotal > 0 ? Math.round((benchDimPts / benchDim.validTotal) * 100) : null;
          const dimDelta = (dimPct !== null && benchDimPct !== null && !isRedeConsolidated) ? (dimPct - benchDimPct) : null;
          const isDimOpen = Boolean(appState.expandedDrilldowns[`dim_${sIdx}`]);

          html += `
            <div class="drilldown-group" id="drilldownDimGroup_${sIdx}">
              <div class="drilldown-header ${isDimOpen ? 'expanded' : ''}" onclick="toggleDrilldown('dim_${sIdx}')">
                <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:0;">
                  ${renderChevronSvg(isDimOpen)}
                  <div style="min-width:0; flex:1;">
                    <div class="ind-dd-dim-title">
                      ${sIdx + 1}. ${(dim.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim()}
                    </div>
                    <div class="ind-dim-track" style="margin-top:6px;">
                      <div class="ind-dim-fill" style="width:${dimPct || 0}%; background:${dimCol};"></div>
                      ${(showNetworkRef && benchDimPct !== null) ? `<span class="ind-dim-bench-tick" style="left:${benchDimPct}%;"></span>` : ''}
                    </div>
                    ${(showNetworkRef && benchDimPct !== null) ? `<div class="ind-dim-ref-sub">Média da ${benchRefShortName}: ${benchDimPct}%</div>` : ''}
                  </div>
                </div>
                <div class="ind-dd-score-col">
                  <strong style="color:${dimCol}; font-size:15px; font-variant-numeric:tabular-nums;">${dimPct !== null ? dimPct + '%' : '—'}</strong>
                </div>
              </div>

              <div class="drilldown-content ${isDimOpen ? 'show' : ''}">
          `;

          dim.subSections.forEach((sub, subIdx) => {
            const benchSub = (benchDim.subSections && benchDim.subSections[subIdx]) ? benchDim.subSections[subIdx] : { criteria: [] };
            const subKey = `sub_${sIdx}_${subIdx}`;
            const isSubOpen = Boolean(appState.expandedDrilldowns[subKey]);

            const subPts = sub.criteria.reduce((acc, c) => acc + (c.consistent * 1.0 + c.partial * 0.5), 0);
            const subValid = sub.criteria.reduce((acc, c) => acc + c.validTotal, 0);
            const subPct = subValid > 0 ? Math.round((subPts / subValid) * 100) : null;
            const subCol = subPct === null ? 'var(--ink-muted)' : (subPct >= 80 ? 'var(--green)' : subPct >= 60 ? 'var(--yellow)' : 'var(--red)');

            const benchSubPts = benchSub.criteria.reduce((acc, c) => acc + (c.consistent * 1.0 + c.partial * 0.5), 0);
            const benchSubValid = benchSub.criteria.reduce((acc, c) => acc + c.validTotal, 0);
            const benchSubPct = benchSubValid > 0 ? Math.round((benchSubPts / benchSubValid) * 100) : null;

            html += `
              <div class="drilldown-subgroup">
                <div class="drilldown-subheader ${isSubOpen ? 'expanded' : ''}" onclick="toggleDrilldown('${subKey}')">
                  <div style="display:flex; align-items:center; gap:8px; flex:1; min-width:0;">
                    ${renderChevronSvg(isSubOpen)}
                    <div style="min-width:0; flex:1;">
                      <div style="font-size:13px; font-weight:700; color:var(--ink-primary); line-height:1.3;">
                        ${sub.id} ${(sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim()}
                      </div>
                      ${(showNetworkRef && benchSubPct !== null) ? `<div class="ind-dim-ref-sub">Média da ${benchRefShortName}: ${benchSubPct}%</div>` : ''}
                    </div>
                  </div>
                  <div class="ind-dd-score-col">
                    <strong style="color:${subCol}; font-size:13px; font-variant-numeric:tabular-nums;">${subPct !== null ? subPct + '%' : '—'}</strong>
                  </div>
                </div>

                <div class="drilldown-subcontent ${isSubOpen ? 'show' : ''}">
            `;

            sub.criteria.forEach((crit, cIdx) => {
              const benchCrit = (benchSub.criteria && benchSub.criteria[cIdx]) ? benchSub.criteria[cIdx] : { validTotal: 0, consistent: 0, partial: 0 };

              const critPts = crit.consistent * 1.0 + crit.partial * 0.5;
              const critPct = crit.validTotal > 0 ? Math.round((critPts / crit.validTotal) * 100) : null;
              const critCol = critPct === null ? 'var(--ink-muted)' : (critPct >= 80 ? 'var(--green)' : critPct >= 60 ? 'var(--yellow)' : 'var(--red)');

              const benchCritPts = benchCrit.consistent * 1.0 + benchCrit.partial * 0.5;
              const benchCritPct = benchCrit.validTotal > 0 ? Math.round((benchCritPts / benchCrit.validTotal) * 100) : null;

              const critDomId = `drilldownCrit_${crit.id.replace(/\./g, '_')}`;
              const safeCritId = String(crit.id || '').replace(/'/g, "\\'");

              html += `
                <div class="drilldown-sub-item ind-dd-crit-row" id="${critDomId}" data-score="${critPct !== null ? critPct : ''}">
                  <div class="ind-dd-crit-top">
                    <div class="ind-dd-crit-text">
                      <strong>[${crit.id}]</strong> ${crit.text}
                    </div>
                    <button type="button" class="ind-crit-info-btn" onclick="openCriterionDetailModal('${safeCritId}')" title="O que observar" aria-label="Detalhes do critério ${crit.id}">?</button>
                  </div>
                  <div class="ind-dd-crit-meta">
                    <span>${scopeEntityShort}: <strong style="color:${critCol}; font-variant-numeric:tabular-nums;">${critPct !== null ? critPct + '%' : '—'}</strong></span>
                    ${(showNetworkRef && benchCritPct !== null) ? `<span>· Média da ${benchRefShortName}: <strong style="color:var(--ink-primary); font-variant-numeric:tabular-nums;">${benchCritPct}%</strong></span>` : ''}
                    <div class="ind-dd-counts-row">Consistente: ${crit.consistent} · Parcial: ${crit.partial} · Não realizado: ${crit.notDone}</div>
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
      }

      // =======================================================================
      // PILAR 10: QUADRO DE CONTROLE BIMESTRAL (SEMÁFORO DE PRAZOS POR TURMA)
      // =======================================================================
      const BIMESTERS_CANONICAL = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const curBim = getCurrentSchoolBimester();
      const curBimNum = parseInt(curBim.match(/([1-4])/)[1], 10);
      
      const viewMode = appState.longitudinalViewMode || (targetType === 'coordenador' ? 'teachers' : 'classes');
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
          if (st.status === 'overdue') hasOverdue = true;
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
          if (st.status === 'overdue') hasOverdue = true;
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
            
            <!-- Cabeçalho e Alternador de Visão -->
            <div class="semaphore-header-row">
              <div class="semaphore-title-group">
                <h3 style="margin:0;">Quadro de Controle Bimestral</h3>
              </div>

              <!-- Alternador Turmas vs Docentes -->
              <div class="semaphore-view-toggle">
                <button type="button" class="semaphore-view-btn ${viewMode === 'classes' ? 'active' : ''}" onclick="toggleLongitudinalViewMode('classes')">
                  <span>Turmas (${scopedClasses.length})</span>
                </button>
                <button type="button" class="semaphore-view-btn ${viewMode === 'teachers' ? 'active' : ''}" onclick="toggleLongitudinalViewMode('teachers')">
                  <span>Docentes (${scopedAvaliandos.length})</span>
                </button>
              </div>
            </div>
      `;

      if (viewMode === 'classes') {
        html += `
            <!-- Fita Compacta de Resumo -->
            <div class="semaphore-summary-strip semaphore-stats-grid ind-sem-compact-strip">
              <div class="sem-summary-item sem-stat-card ${semOverdueClassesCount > 0 ? 'alert-card' : ''}">
                <div class="sem-stat-label"><span>Atrasadas</span></div>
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
                <span>Atrasadas (${semOverdueClassesCount})</span>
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
            tableRows += `
              <tr>
                <td>
                  <strong style="color:var(--ink-primary); font-size:13px;">${cls.name}</strong>
                  ${stageLabelHtml}
                  <div style="font-size:11px; color:var(--ink-muted); margin-top:2px;">
                    <span style="font-weight:700; color:var(--primary);">${shiftStr}</span> · ${teachersStr}
                  </div>
                </td>
                ${bimesterCellsHtml}
                <td>${cycleProgressHtml}</td>
                <td style="text-align:center; white-space:nowrap;">
                  <button type="button" class="btn btn-secondary btn-action-sem" style="font-size:11px; padding:5px 9px; display:inline-flex; align-items:center; gap:4px;" onclick="quickScheduleForClass('${cls.name.replace(/'/g, "\\'")}', '${cls.school.replace(/'/g, "\\'")}', '${getNextEligibleBimesterForClass(cls.name, cls.school)}')">
                    <span>Agendar</span>
                  </button>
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

                ${item.completedCount < 4 ? `
                  <div class="ind-sem-mobile-action">
                    <button type="button" class="btn btn-secondary btn-action-sem" style="font-size:12px; min-height:38px; padding:4px 12px; width:100%; justify-content:center;" onclick="quickScheduleForClass('${cls.name.replace(/'/g, "\\'")}', '${cls.school.replace(/'/g, "\\'")}', '${getNextEligibleBimesterForClass(cls.name, cls.school)}')">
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
              <div class="sem-stat-label"><span>Docentes em Atraso</span></div>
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
              <span>Com Atraso (${semOverdueTeachersCount})</span>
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
                    <button type="button" class="btn btn-secondary btn-action-sem" style="font-size:11px; padding:5px 9px;" onclick="quickScheduleForClass('${targetPrimaryClass.replace(/'/g, "\\'")}', '${memberSchool.replace(/'/g, "\\'")}', '${nextBim}')">Agendar</button>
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
                  ${item.completedCount < 4 ? `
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
        window.print();
        return;
      }

      const memberSelect = document.getElementById('indicatorsMemberFilter');
      const activeMember = (memberSelect && memberSelect.value) ? memberSelect.value : 'ALL';

      if (activeMember !== 'ALL') {
        exportTeacherLongitudinalPDF(activeMember);
      } else {
        window.print();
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
        <div style="border-bottom: 2px solid #004C99; padding-bottom: 12px; margin-bottom: 20px;">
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
        <div style="border:1px solid #CBD5E1; border-radius:6px; padding:12px; margin-bottom:20px; background:#F8FAFC;">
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

        <h3 style="font-size:13pt; font-weight:800; color:#1E293B; margin-bottom:10px; text-transform:uppercase;">
          Matriz de Evolução Pedagógica Item a Item
        </h3>
      `;

      activeSections.forEach((sec, sIdx) => {
        printHtml += `
          <div style="margin-bottom:18px; page-break-inside:avoid;">
            <div style="font-size:11pt; font-weight:800; color:#004C99; border-bottom:1.5px solid #CBD5E1; padding-bottom:4px; margin-bottom:8px;">
              ${sIdx + 1}. ${(sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim()}
            </div>
        `;

        sec.subSections.forEach((sub) => {
          printHtml += `
            <div style="margin-bottom:12px; page-break-inside:avoid;">
              <div style="font-size:10pt; font-weight:700; color:#334155; margin-bottom:6px; background:#F1F5F9; padding:4px 8px;">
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

            const trend = calculateCriterionTrend(responsesByBim);

            const formatPrintStatus = (r) => {
              if (!r) return '—';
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

      // Dispara Impressão Isolada
      document.body.classList.add('printing-teacher-longitudinal');
      setTimeout(() => {
        window.print();
        setTimeout(() => {
          document.body.classList.remove('printing-teacher-longitudinal');
        }, 1000);
      }, 150);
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

            const trend = calculateCriterionTrend(responsesByBim);

            const translateStatus = (st) => {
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
      if (user && (user.roleKey === 'coordenador' || user.roleKey === 'professora')) {
        return 'bimesters';
      }
      if (user && user.roleKey === 'formador') return 'coordinators';
      return 'polos';
    }

    function toggleIndicatorsNetworkRef() {
      appState.indicatorsShowNetworkRef = (appState.indicatorsShowNetworkRef === false);
      saveState();
      renderIndicatorsScreen();
    }

    function onBimesterCompareChange() {
      const selA = document.getElementById('indCompareBimA');
      const selB = document.getElementById('indCompareBimB');
      if (selA) appState.indicatorsCompareBimA = selA.value;
      if (selB) appState.indicatorsCompareBimB = selB.value;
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

    function renderBimesterVsBimesterComparison(container, scopedObsAllYear, activeSections, user, scopeMeta) {
      if (!container) return;
      const allBims = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const bimsWithData = allBims.filter(b => (scopedObsAllYear || []).some(o => o.bimester === b));

      let bimA = appState.indicatorsCompareBimA;
      let bimB = appState.indicatorsCompareBimB;
      if (!allBims.includes(bimA)) bimA = bimsWithData[0] || '1º Bimestre';
      if (!allBims.includes(bimB) || bimB === bimA) {
        bimB = bimsWithData.find(b => b !== bimA) || allBims.find(b => b !== bimA) || '2º Bimestre';
      }
      appState.indicatorsCompareBimA = bimA;
      appState.indicatorsCompareBimB = bimB;

      const buildOptions = (selected) => allBims.map(b => {
        const cnt = (scopedObsAllYear || []).filter(o => o.bimester === b).length;
        return `<option value="${b}" ${b === selected ? 'selected' : ''}>${b} (${cnt} obs.)</option>`;
      }).join('');

      const selectorBarHtml = `
        <div class="indicators-class-compare-bar" style="margin-bottom:14px;">
          <div class="class-compare-controls-grid">
            <div class="class-compare-field">
              <label for="indCompareBimA" class="class-compare-label">
                <span class="class-compare-dot-a"></span>
                <span>Período 1</span>
              </label>
              <select id="indCompareBimA" class="form-select form-control" onchange="onBimesterCompareChange()">${buildOptions(bimA)}</select>
            </div>
            <div style="display:flex; align-items:flex-end; justify-content:center;">
              <button type="button" class="btn btn-secondary class-compare-swap-btn" onclick="swapBimesterCompare()" title="Inverter bimestres">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
                <span>Inverter</span>
              </button>
            </div>
            <div class="class-compare-field">
              <label for="indCompareBimB" class="class-compare-label">
                <span class="class-compare-dot-b"></span>
                <span>Período 2</span>
              </label>
              <select id="indCompareBimB" class="form-select form-control" onchange="onBimesterCompareChange()">${buildOptions(bimB)}</select>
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
      const overallA = statsA.totalValid > 0 ? Math.round((statsA.totalPts / statsA.totalValid) * 100) : null;
      const overallB = statsB.totalValid > 0 ? Math.round((statsB.totalPts / statsB.totalValid) * 100) : null;
      const diffBvsA = (overallA !== null && overallB !== null) ? (overallB - overallA) : null;

      let diffText = '—';
      let diffDesc = 'Sem dados suficientes';
      if (diffBvsA !== null) {
        if (diffBvsA > 0) {
          diffText = `+${diffBvsA}%`;
          diffDesc = `Evolução de ${bimA.replace(' Bimestre', '')} para ${bimB.replace(' Bimestre', '')}`;
        } else if (diffBvsA < 0) {
          diffText = `${diffBvsA}%`;
          diffDesc = `Queda de ${bimA.replace(' Bimestre', '')} para ${bimB.replace(' Bimestre', '')}`;
        } else {
          diffText = '0%';
          diffDesc = 'Mesmo índice nos dois períodos';
        }
      }

      const shortA = bimA.replace(' Bimestre', ' Bim');
      const shortB = bimB.replace(' Bimestre', ' Bim');

      const dimsRows = (statsA.dims || []).map((dimA, idx) => {
        const dimB = statsB.dims && statsB.dims[idx];
        const cleanTitle = (dimA.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        const pctA = dimA.validTotal > 0 ? Math.round(((dimA.consistent * 1.0 + dimA.partial * 0.5) / dimA.validTotal) * 100) : null;
        const pctB = (dimB && dimB.validTotal > 0) ? Math.round(((dimB.consistent * 1.0 + dimB.partial * 0.5) / dimB.validTotal) * 100) : null;
        const dDiff = (pctA !== null && pctB !== null) ? (pctB - pctA) : null;
        const dStr = dDiff === null ? '—' : (dDiff > 0 ? `+${dDiff}%` : (dDiff < 0 ? `${dDiff}%` : '0%'));
        const pillCls = dDiff === null ? '' : (dDiff > 0 ? 'is-teal' : (dDiff < 0 ? 'is-positive' : ''));
        return `
          <div class="class-compare-dim-row">
            <div class="class-compare-dim-head">
              <strong style="font-size:13px; color:var(--ink-primary);">${idx + 1}. ${escapeCompareHtml(cleanTitle)}</strong>
              <span class="class-compare-delta-pill ${pillCls}">${dStr}</span>
            </div>
            <div class="class-compare-bars">
              <div class="class-compare-bar-line">
                <span style="font-weight:600; color:#0066CC;">${shortA}</span>
                <div class="class-compare-bar-track"><div class="class-compare-bar-a" style="width:${pctA !== null ? pctA : 0}%;"></div></div>
                <strong style="text-align:right; font-variant-numeric:tabular-nums; color:var(--ink-primary);">${pctA !== null ? pctA + '%' : '—'}</strong>
              </div>
              <div class="class-compare-bar-line">
                <span style="font-weight:600; color:#0D9488;">${shortB}</span>
                <div class="class-compare-bar-track"><div class="class-compare-bar-b" style="width:${pctB !== null ? pctB : 0}%;"></div></div>
                <strong style="text-align:right; font-variant-numeric:tabular-nums; color:var(--ink-primary);">${pctB !== null ? pctB + '%' : '—'}</strong>
              </div>
            </div>
          </div>
        `;
      }).join('');

      const changes = [];
      (statsA.dims || []).forEach((dimA, dIdx) => {
        const dimB = statsB.dims && statsB.dims[dIdx];
        const cleanDim = (dimA.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        (dimA.subSections || []).forEach((subA, sIdx) => {
          const subB = dimB && dimB.subSections && dimB.subSections[sIdx];
          (subA.criteria || []).forEach((cA, cIdx) => {
            const cB = subB && subB.criteria && subB.criteria[cIdx];
            if (cA && cB && cA.validTotal > 0 && cB.validTotal > 0) {
              const pctA = Math.round(((cA.consistent * 1.0 + cA.partial * 0.5) / cA.validTotal) * 100);
              const pctB = Math.round(((cB.consistent * 1.0 + cB.partial * 0.5) / cB.validTotal) * 100);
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

          <div class="ind-surface-card">
            <div class="ind-card-head" style="margin-bottom:8px;">
              <h3 class="ind-card-title">Por dimensão</h3>
              <div style="display:flex; align-items:center; gap:10px; font-size:12px; font-weight:600;">
                <span style="display:inline-flex; align-items:center; gap:5px; color:#0066CC;"><span class="class-compare-dot-a"></span> ${shortA}</span>
                <span style="display:inline-flex; align-items:center; gap:5px; color:#0D9488;"><span class="class-compare-dot-b"></span> ${shortB}</span>
              </div>
            </div>
            ${dimsRows}
          </div>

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
      const targetEl = document.getElementById('indicatorsTargetTypeFilter');
      const user = (typeof getCurrentUser === 'function') ? getCurrentUser() : null;
      const isCoordTarget = targetEl && targetEl.value === 'coordenador';

      const memVal = (memEl && memEl.value) ? memEl.value : 'ALL';
      let memText = '';
      if (isCoordTarget) {
        memText = memVal === 'ALL' ? 'Coordenadoras: Todas' : `Coordenadora: ${memVal}`;
      } else if (memVal === 'ALL') {
        memText = 'Turmas: Todas';
      } else if (memVal.startsWith('CLASS::')) {
        const clsName = memVal.split('::').slice(2).join('::');
        memText = `Turma: ${clsName}`;
      } else {
        memText = `Professora: ${memVal}`;
      }

      if (user && user.roleKey === 'coordenador') {
        summaryEl.innerText = memText;
        return;
      }

      let unitText = '';
      if (unitEl && unitEl.value && unitEl.value !== 'ALL') {
        unitText = unitEl.value.replace(/^POLO:/, '').replace(/^(CEI|EMEI|CMEI)\s+/i, '');
      }
      summaryEl.innerText = unitText ? `${unitText} · ${memText}` : memText;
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
        appState.indicatorsCompareMode = (effective === 'classes') ? 'class_vs_class' : 'standard';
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
        return stats.totalValid > 0 ? Math.round((stats.totalPts / stats.totalValid) * 100) : null;
      }
      const dim = (stats.dims || []).find(d => d.key === dimKey);
      if (!dim || dim.validTotal === 0) return null;
      const pts = dim.consistent + (dim.partial * 0.5);
      return Math.round((pts / dim.validTotal) * 100);
    }

    function renderCoordinatorComparisonView(container, redeObs, activeSections, user, scopeMeta) {
      if (!container) return;
      const dimKey = appState.coordCompareDimKey || 'ALL';
      const sortDir = appState.coordCompareSort || 'desc';
      const currentBim = (scopeMeta && scopeMeta.activeBimesterFilter && scopeMeta.activeBimesterFilter !== 'ALL')
        ? scopeMeta.activeBimesterFilter
        : ((typeof getCurrentSchoolBimester === 'function') ? getCurrentSchoolBimester() : '1º Bimestre');

      const poloName = user.school || 'Polo Regional';
      const poloUnits = (appState.units || []).filter(u =>
        (user.poloId && u.poloId && u.poloId === user.poloId) || u.polo === poloName
      );

      const redeAvg = computeScoreForDimension(redeObs, activeSections, dimKey);

      const rows = poloUnits.map(u => {
        const uObs = (redeObs || []).filter(o => (u.id && o.escolaId === u.id) || o.schoolName === u.name);
        const clsList = (typeof getClassesForSchool === 'function') ? getClassesForSchool(u.name) : [];
        const uBimObs = uObs.filter(o => !scopeMeta || !scopeMeta.activeBimesterFilter || scopeMeta.activeBimesterFilter === 'ALL' ? o.bimester === currentBim : true);
        const observedSet = new Set(uBimObs.map(o => o.classId || o.className).filter(Boolean));
        const coord = (appState.teamMembers || []).find(m =>
          m.roleKey === 'coordenador' && ((u.id && m.escolaId === u.id) || m.school === u.name)
        );
        const score = computeScoreForDimension(uObs, activeSections, dimKey);
        return {
          unitName: u.name,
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

        return `
          <div class="coord-compare-card">
            <div class="coord-compare-top">
              <div>
                <div class="coord-compare-school">${escapeCompareHtml(r.unitName)}</div>
                <div class="coord-compare-person">Coord.: ${escapeCompareHtml(r.coordinatorName)} · ${r.observedClasses}/${r.totalClasses} turmas</div>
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
              <button type="button" class="btn btn-primary" style="font-size:12px; min-height:38px; padding:4px 12px;" onclick="openFormadoraNoteForSchool('${safeUnitAttr}', '${safeCoordAttr}')">+ Encaminhamento</button>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div id="coordinatorCompareContainer">
          <div class="coord-compare-toolbar">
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
            ${cardsHtml || `<div class="ind-surface-card" style="padding:24px; text-align:center; color:var(--ink-muted);">Nenhuma unidade encontrada neste polo.</div>`}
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
      if (selA) appState.indicatorsCompareClassA = selA.value || '';
      if (selB) appState.indicatorsCompareClassB = selB.value || '';
      saveState();
      renderIndicatorsScreen();
    }

    function swapIndicatorsCompareClasses() {
      const prevA = appState.indicatorsCompareClassA || '';
      const prevB = appState.indicatorsCompareClassB || '';
      appState.indicatorsCompareClassA = prevB;
      appState.indicatorsCompareClassB = prevA;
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

    function renderClassVsClassComparison(container, scopedObs, activeSections, user, scopeMeta) {
      const selA = document.getElementById('indicatorsCompareClassA');
      const selB = document.getElementById('indicatorsCompareClassB');
      const comparableClasses = getComparableClassesForScope(scopedObs, scopeMeta.targetSchoolsInFocus);

      if (comparableClasses.length < 2) {
        if (selA) selA.innerHTML = '<option value="">Turmas insuficientes no escopo</option>';
        if (selB) selB.innerHTML = '<option value="">Turmas insuficientes no escopo</option>';
        container.innerHTML = `
          <div id="classCompareContainer" class="card" style="padding:24px; text-align:center;">
            <h3 style="margin:0 0 8px 0; font-size:16px; color:var(--ink-primary);">Comparativo Turma contra Turma indisponível</h3>
            <p style="margin:0; font-size:13px; color:var(--ink-muted); max-width:520px; margin-left:auto; margin-right:auto;">
              São necessárias ao menos 2 turmas no escopo selecionado (${escapeCompareHtml(scopeMeta.scopeLabelText || 'Rede')}) para realizar o confronto comparativo.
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
      if (!keyB || !validKeys.includes(keyB) || keyB === keyA) {
        const second = comparableClasses.find(c => c.key !== keyA) || comparableClasses[1] || comparableClasses[0];
        keyB = second.key;
      }

      appState.indicatorsCompareClassA = keyA;
      appState.indicatorsCompareClassB = keyB;

      const buildOptionsHtml = (selectedKey) => {
        const multipleSchools = new Set(comparableClasses.map(c => c.school)).size > 1;
        return comparableClasses.map(c => {
          const obsTag = c.obsCount === 1 ? '1 observação' : `${c.obsCount} observações`;
          const schoolPrefix = multipleSchools ? `${c.school} · ` : '';
          const stageShort = c.stage ? ` · ${c.stage.split('(')[0].trim()}` : '';
          const selected = c.key === selectedKey ? 'selected' : '';
          return `<option value="${escapeCompareHtml(c.key)}" ${selected}>${escapeCompareHtml(schoolPrefix + c.name + stageShort)} (${obsTag})</option>`;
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

      if (!itemA || !itemB || itemA.key === itemB.key) {
        container.innerHTML = `
          <div id="classCompareContainer" class="card" style="padding:24px; text-align:center;">
            <h3 style="margin:0 0 8px 0; font-size:16px; color:var(--ink-primary);">Selecione duas turmas distintas</h3>
            <p style="margin:0; font-size:13px; color:var(--ink-muted);">Escolha uma Turma 1 e uma Turma 2 diferentes acima para gerar o comparativo.</p>
          </div>
        `;
        return;
      }

      const obsA = getObservationsForComparableClass(scopedObs, itemA);
      const obsB = getObservationsForComparableClass(scopedObs, itemB);

      if (obsA.length === 0 || obsB.length === 0) {
        const missingList = [];
        if (obsA.length === 0) missingList.push(itemA.name);
        if (obsB.length === 0) missingList.push(itemB.name);
        container.innerHTML = `
          <div id="classCompareContainer" class="card" style="padding:24px; border-left:4px solid var(--brand-primary);">
            <h3 style="margin:0 0 8px 0; font-size:16px; color:var(--ink-primary);">Observações pendentes para comparação direta</h3>
            <p style="margin:0 0 8px 0; font-size:13px; color:var(--ink-body); line-height:1.5;">
              Ainda não há observações finalizadas no recorte selecionado (<strong>${escapeCompareHtml(scopeMeta.activeBimesterFilter === 'ALL' ? 'Ano Completo' : scopeMeta.activeBimesterFilter)}</strong>) para: <strong>${escapeCompareHtml(missingList.join(' e '))}</strong>.
            </p>
            <p style="margin:0; font-size:12px; color:var(--ink-muted);">
              Altere o bimestre acima ou selecione outras turmas com observações concluídas para visualizar o comparativo nas 5 dimensões.
            </p>
          </div>
        `;
        return;
      }

      const statsA = calculateHierarchyStats(obsA, activeSections);
      const statsB = calculateHierarchyStats(obsB, activeSections);

      const overallA = statsA.totalValid > 0 ? Math.round((statsA.totalPts / statsA.totalValid) * 100) : null;
      const overallB = statsB.totalValid > 0 ? Math.round((statsB.totalPts / statsB.totalValid) * 100) : null;
      const overallDelta = (overallA !== null && overallB !== null) ? (overallA - overallB) : null;

      let deltaText = '—';
      let deltaDesc = 'Aguardando base válida nas duas turmas';
      let deltaClass = '';
      if (overallDelta !== null) {
        if (overallDelta > 0) {
          deltaText = `+${overallDelta}%`;
          deltaDesc = `${itemA.name} à frente por ${overallDelta}%`;
          deltaClass = 'is-positive';
        } else if (overallDelta < 0) {
          deltaText = `${overallDelta}%`;
          deltaDesc = `${itemB.name} à frente por ${Math.abs(overallDelta)}%`;
          deltaClass = 'is-teal';
        } else {
          deltaText = '0%';
          deltaDesc = 'Equivalência exata de consistência geral';
        }
      }

      const dimsRows = (statsA.dims || []).map((dimA, idx) => {
        const dimB = statsB.dims && statsB.dims[idx];
        const cleanTitle = (dimA.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        const pctA = dimA.validTotal > 0 ? Math.round(((dimA.consistent * 1.0 + dimA.partial * 0.5) / dimA.validTotal) * 100) : null;
        const pctB = (dimB && dimB.validTotal > 0) ? Math.round(((dimB.consistent * 1.0 + dimB.partial * 0.5) / dimB.validTotal) * 100) : null;
        const dDiff = (pctA !== null && pctB !== null) ? (pctA - pctB) : null;
        const dStr = dDiff === null ? '—' : (dDiff > 0 ? `+${dDiff}%` : (dDiff < 0 ? `${dDiff}%` : '0%'));
        const pillCls = dDiff === null ? '' : (dDiff > 0 ? 'is-positive' : (dDiff < 0 ? 'is-teal' : ''));

        return `
          <div class="class-compare-dim-row">
            <div class="class-compare-dim-head">
              <strong style="font-size:13px; color:var(--ink-primary);">${idx + 1}. ${escapeCompareHtml(cleanTitle)}</strong>
              <span class="class-compare-delta-pill ${pillCls}">Diferença: ${dStr}</span>
            </div>
            <div class="class-compare-bars">
              <div class="class-compare-bar-line">
                <span style="font-weight:600; color:#0066CC;">Turma 1</span>
                <div class="class-compare-bar-track"><div class="class-compare-bar-a" style="width:${pctA !== null ? pctA : 0}%;"></div></div>
                <strong style="text-align:right; font-variant-numeric:tabular-nums; color:var(--ink-primary);">${pctA !== null ? pctA + '%' : '—'}</strong>
              </div>
              <div class="class-compare-bar-line">
                <span style="font-weight:600; color:#0D9488;">Turma 2</span>
                <div class="class-compare-bar-track"><div class="class-compare-bar-b" style="width:${pctB !== null ? pctB : 0}%;"></div></div>
                <strong style="text-align:right; font-variant-numeric:tabular-nums; color:var(--ink-primary);">${pctB !== null ? pctB + '%' : '—'}</strong>
              </div>
            </div>
          </div>
        `;
      }).join('');

      // Extração dos critérios com maior assimetria pedagógica (Pilar 20)
      const asymmetries = [];
      (statsA.dims || []).forEach((dimA, dIdx) => {
        const dimB = statsB.dims && statsB.dims[dIdx];
        const cleanDim = (dimA.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        (dimA.subSections || []).forEach((subA, sIdx) => {
          const subB = dimB && dimB.subSections && dimB.subSections[sIdx];
          (subA.criteria || []).forEach((cA, cIdx) => {
            const cB = subB && subB.criteria && subB.criteria[cIdx];
            if (cA && cB && cA.validTotal > 0 && cB.validTotal > 0) {
              const pctA = Math.round(((cA.consistent * 1.0 + cA.partial * 0.5) / cA.validTotal) * 100);
              const pctB = Math.round(((cB.consistent * 1.0 + cB.partial * 0.5) / cB.validTotal) * 100);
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
              <span><span class="class-compare-dot-a"></span> ${escapeCompareHtml(itemA.name)}: <strong>${row.pctA}%</strong></span>
              <span><span class="class-compare-dot-b"></span> ${escapeCompareHtml(itemB.name)}: <strong>${row.pctB}%</strong></span>
            </div>
          </button>
        `;
      }).join('') : `
        <div class="ind-empty-subtle">
          As duas turmas obtiveram o mesmo percentual nos critérios avaliados em comum.
        </div>
      `;

      container.innerHTML = `
        <div id="classCompareContainer">
          <div class="ind-surface-card ind-compare-scoreboard" id="classCompareSummaryCards">
            <div class="ind-scoreboard-team is-a">
              <span class="ind-scoreboard-label"><span class="class-compare-dot-a"></span> ${escapeCompareHtml(itemA.name)}</span>
              <strong class="ind-scoreboard-pct" style="color:#0066CC;">${overallA !== null ? overallA + '%' : '—'}</strong>
              <span class="ind-scoreboard-sub">${obsA.length} obs.</span>
            </div>

            <div class="ind-scoreboard-mid">
              <span id="classCompareOverallDeltaValue" class="ind-scoreboard-delta">${deltaText}</span>
              <span class="ind-scoreboard-delta-desc">${escapeCompareHtml(deltaDesc)}</span>
            </div>

            <div class="ind-scoreboard-team is-b">
              <span class="ind-scoreboard-label"><span class="class-compare-dot-b"></span> ${escapeCompareHtml(itemB.name)}</span>
              <strong class="ind-scoreboard-pct" style="color:#0D9488;">${overallB !== null ? overallB + '%' : '—'}</strong>
              <span class="ind-scoreboard-sub">${obsB.length} obs.</span>
            </div>
          </div>

          <div class="ind-surface-card" id="classCompareDimensionsPanel">
            <div class="ind-card-head" style="margin-bottom:8px;">
              <h3 class="ind-card-title">Por dimensão</h3>
              <div style="display:flex; align-items:center; gap:10px; font-size:12px; font-weight:600;">
                <span style="display:inline-flex; align-items:center; gap:5px; color:#0066CC;"><span class="class-compare-dot-a"></span> ${escapeCompareHtml(itemA.name)}</span>
                <span style="display:inline-flex; align-items:center; gap:5px; color:#0D9488;"><span class="class-compare-dot-b"></span> ${escapeCompareHtml(itemB.name)}</span>
              </div>
            </div>
            ${dimsRows}
          </div>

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

