    // --- 11. UNITS & TEAM MANAGEMENT WITH SPREADSHEET IMPORT ---
    // =========================================================================
    // MOTOR DE CARACTERIZAÇÃO QUANTITATIVA E AGREGAÇÃO SSOT
    // =========================================================================

    // Retorna agregados de uma unidade escolar a partir do somatório de suas turmas
    function getSchoolClassesAggregates(schoolName, targetYear = null) {
      const resolvedYear = targetYear || (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const classes = (appState.classes || []).filter(c => c.school === schoolName && (c.academicYear || '2026') === resolvedYear);
      let totalStudents = 0;
      let inclusiveStudents = 0;

      classes.forEach(c => {
        const tot = typeof c.totalStudents === 'number' && !isNaN(c.totalStudents) ? c.totalStudents : 20;
        const inc = typeof c.inclusiveStudents === 'number' && !isNaN(c.inclusiveStudents) ? c.inclusiveStudents : 0;
        totalStudents += tot;
        inclusiveStudents += inc;
      });

      const regularStudents = Math.max(0, totalStudents - inclusiveStudents);
      const inclusionRate = totalStudents > 0 ? ((inclusiveStudents / totalStudents) * 100).toFixed(1) : '0.0';
      const teachersCount = (appState.teamMembers || []).filter(m => m.school === schoolName && m.roleKey === 'professora').length;

      return {
        schoolName,
        totalClasses: classes.length,
        totalStudents,
        inclusiveStudents,
        regularStudents,
        inclusionRate,
        teachersCount,
        classes
      };
    }

    // Retorna agregados de um polo regional somando as turmas de todas as suas UEs
    function getPoloClassesAggregates(poloName, targetYear = null) {
      const poloUnits = (appState.units || []).filter(u => u.polo === poloName || u.name === poloName).map(u => u.name);
      let totalClasses = 0;
      let totalStudents = 0;
      let inclusiveStudents = 0;
      let teachersCount = 0;
      const classes = [];

      poloUnits.forEach(uName => {
        const agg = getSchoolClassesAggregates(uName, targetYear);
        totalClasses += agg.totalClasses;
        totalStudents += agg.totalStudents;
        inclusiveStudents += agg.inclusiveStudents;
        teachersCount += agg.teachersCount;
        if (Array.isArray(agg.classes)) {
          classes.push(...agg.classes);
        }
      });

      const regularStudents = Math.max(0, totalStudents - inclusiveStudents);
      const inclusionRate = totalStudents > 0 ? ((inclusiveStudents / totalStudents) * 100).toFixed(1) : '0.0';

      return {
        poloName,
        totalUnits: poloUnits.length,
        totalClasses,
        totalStudents,
        inclusiveStudents,
        regularStudents,
        inclusionRate,
        teachersCount,
        classes
      };
    }

    // Retorna o agregado global da Rede Municipal (soma de todas as turmas)
    function getNetworkClassesAggregates(targetYear = null) {
      let totalClasses = 0;
      let totalStudents = 0;
      let inclusiveStudents = 0;

      const sourceClasses = appState.classes || [];
      const allClasses = targetYear
        ? sourceClasses.filter(c => (c.academicYear || '2026') === targetYear)
        : sourceClasses;

      allClasses.forEach(c => {
        const tot = typeof c.totalStudents === 'number' && !isNaN(c.totalStudents) ? c.totalStudents : 20;
        const inc = typeof c.inclusiveStudents === 'number' && !isNaN(c.inclusiveStudents) ? c.inclusiveStudents : 0;
        totalStudents += tot;
        inclusiveStudents += inc;
        totalClasses++;
      });

      const regularStudents = Math.max(0, totalStudents - inclusiveStudents);
      const inclusionRate = totalStudents > 0 ? ((inclusiveStudents / totalStudents) * 100).toFixed(1) : '0.0';
      const totalUnits = (appState.units || []).length;
      const totalPolos = typeof getAllPolosList === 'function'
        ? getAllPolosList().length
        : new Set((appState.units || []).map(u => u.polo).filter(Boolean)).length;
      const teachersCount = (appState.teamMembers || []).filter(m => m.roleKey === 'professora').length;

      return {
        totalUnits,
        totalPolos,
        totalClasses,
        totalStudents,
        inclusiveStudents,
        regularStudents,
        inclusionRate,
        teachersCount,
        classes: allClasses
      };
    }

    // Sincroniza dinamicamente appState.units com o somatório de suas turmas
    function syncUnitCharacterizationFromClasses() {
      if (!Array.isArray(appState.units)) return;
      appState.units.forEach(u => {
        const agg = getSchoolClassesAggregates(u.name);
        u.totalClasses = agg.totalClasses;
        u.totalStudents = agg.totalStudents;
        u.inclusiveStudents = agg.inclusiveStudents;
      });
    }

    function getUnitCharacterizationDeadline(year = null) {
      const y = year || (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      return (appState && appState.unitCharacterizationDeadlineByYear && appState.unitCharacterizationDeadlineByYear[y]) || `${y}-03-15`;
    }

    function isUnitCharacterizationPending(unit, year = null) {
      if (!unit) return false;
      const y = year || (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const record = unit.characterizedByYear && unit.characterizedByYear[y];
      const agg = getSchoolClassesAggregates(unit.name, y);
      if (!record) return true;
      if (agg.totalClasses === 0 || agg.totalStudents === 0) return true;
      return false;
    }

    function getCoordinatorCharacterizationStatus(user = null) {
      const activeUser = user || (typeof getCurrentUser === 'function' ? getCurrentUser() : null);
      if (!activeUser || activeUser.roleKey !== 'coordenador') return null;
      const year = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const unit = (appState.units || []).find(u => u.name === activeUser.school) || null;
      if (!unit) return null;

      const agg = getSchoolClassesAggregates(unit.name, year);
      const pending = isUnitCharacterizationPending(unit, year);
      const deadline = getUnitCharacterizationDeadline(year);
      const todayIso = typeof getTodayDateString === 'function' ? getTodayDateString() : new Date().toISOString().slice(0, 10);
      const isOverdue = pending && Boolean(deadline) && todayIso > deadline;
      const record = (unit.characterizedByYear && unit.characterizedByYear[year]) || null;

      return {
        unit,
        year,
        agg,
        pending,
        deadline,
        isOverdue,
        record
      };
    }

    function confirmUnitCharacterization(unitId = null, year = null) {
      const user = getCurrentUser();
      if (!user || user.roleKey !== 'coordenador') {
        showToast('Apenas a Coordenadora Pedagógica da UE pode confirmar a caracterização.');
        return false;
      }
      const targetYear = year || (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      const unit = unitId
        ? (appState.units || []).find(u => u.id === unitId)
        : (appState.units || []).find(u => u.name === user.school);
      if (!unit || unit.name !== user.school) {
        showToast('Unidade escolar não encontrada para confirmação.');
        return false;
      }

      const agg = getSchoolClassesAggregates(unit.name, targetYear);
      if (agg.totalClasses === 0 || agg.totalStudents === 0) {
        showToast('Cadastre ao menos 1 turma com total de alunos e diversidade funcional antes de confirmar.');
        if (typeof openAddClassModal === 'function') openAddClassModal();
        return false;
      }

      if (!unit.characterizedByYear || typeof unit.characterizedByYear !== 'object') {
        unit.characterizedByYear = {};
      }
      unit.characterizedByYear[targetYear] = {
        completedAt: new Date().toISOString(),
        completedBy: user.name,
        totalClasses: agg.totalClasses,
        totalStudents: agg.totalStudents,
        inclusiveStudents: agg.inclusiveStudents
      };
      unit.totalClasses = agg.totalClasses;
      unit.totalStudents = agg.totalStudents;
      unit.inclusiveStudents = agg.inclusiveStudents;

      saveState();
      renderCoordinatorCharacterizationBanner();
      if (typeof renderUnitsScreen === 'function') renderUnitsScreen();
      showToast(`Caracterização de ${unit.name} (${targetYear}) confirmada com sucesso!`);
      return true;
    }

    function renderCoordinatorCharacterizationBanner() {
      const container = document.getElementById('coordCharacterizationBanner');
      if (!container) return;
      const status = getCoordinatorCharacterizationStatus();
      if (!status || !status.pending) {
        container.style.display = 'none';
        container.innerHTML = '';
        return;
      }

      const deadlineBr = typeof formatDateBR === 'function' ? formatDateBR(status.deadline) : status.deadline;
      const headline = status.agg.totalClasses === 0
        ? `Caracterização inicial pendente (${status.year})`
        : `Recaracterização anual pendente (${status.year})`;
      const desc = status.agg.totalClasses === 0
        ? `Adicione as turmas, o total de alunos e os dados de diversidade funcional de ${status.unit.name} até ${deadlineBr}.`
        : `Revise os quantitativos de turmas (${status.agg.totalClasses}), alunos (${status.agg.totalStudents}) e diversidade funcional (${status.agg.inclusiveStudents}) para o ciclo ${status.year} até ${deadlineBr}.`;

      const primaryBtnHtml = status.agg.totalClasses === 0
        ? `<button type="button" class="btn btn-primary" onclick="navigateToTab('opManagement'); setTimeout(() => { if(typeof openAddClassModal==='function') openAddClassModal(); }, 60);">Cadastrar primeira turma</button>`
        : `<button type="button" class="btn btn-secondary" onclick="navigateToTab('opManagement')">Revisar turmas</button>
           <button type="button" class="btn btn-primary" onclick="confirmUnitCharacterization('${status.unit.id}', '${status.year}')">Confirmar caracterização ${status.year}</button>`;

      container.className = `coord-char-banner ${status.isOverdue ? 'is-overdue' : 'is-pending'}`;
      container.style.display = 'flex';
      container.innerHTML = `
        <div class="coord-char-banner-body">
          <div class="coord-char-banner-title">${headline}</div>
          <p class="coord-char-banner-desc">${desc}</p>
        </div>
        <div class="coord-char-banner-actions">
          ${primaryBtnHtml}
        </div>
      `;
    }

    // Helpers de controle de visualização da caracterização na Coordenadora
    function setCoordinatorCharView(mode) {
      const coordContainer = document.getElementById('coordinatorUnitCardContainer');
      if (coordContainer) {
        coordContainer.dataset.viewMode = mode;
        renderUnitsScreen();
      }
    }

    function setCoordinatorCharClass(classId) {
      const coordContainer = document.getElementById('coordinatorUnitCardContainer');
      if (coordContainer) {
        coordContainer.dataset.viewMode = 'class';
        coordContainer.dataset.selectedClassId = classId;
        renderUnitsScreen();
      }
    }

    // Helpers de controle de visualização da caracterização no Meu Polo (Formador)
    function setFormadorPoloCharView(mode) {
      const poloContainer = document.getElementById('formadorPoloCardContainer');
      if (poloContainer) {
        poloContainer.dataset.viewMode = mode;
        renderUnitsScreen();
      }
    }

    function setFormadorPoloCharClass(classId) {
      const poloContainer = document.getElementById('formadorPoloCardContainer');
      if (poloContainer) {
        poloContainer.dataset.viewMode = 'class';
        poloContainer.dataset.selectedClassId = classId;
        renderUnitsScreen();
      }
    }

    // Helpers de controle de visualização da caracterização em Gestão da Rede (Coordenadora da EI)
    function setNucleoEiNetworkCharView(mode) {
      const networkContainer = document.getElementById('nucleoEiNetworkCardContainer');
      if (networkContainer) {
        networkContainer.dataset.viewMode = mode;
        renderUnitsScreen();
      }
    }

    function setNucleoEiNetworkCharClass(classId) {
      const networkContainer = document.getElementById('nucleoEiNetworkCardContainer');
      if (networkContainer) {
        networkContainer.dataset.viewMode = 'class';
        networkContainer.dataset.selectedClassId = classId;
        renderUnitsScreen();
      }
    }

    // Renderizador compartilhado do quadro de caracterização (Índices gerais / Por turma) para Polo e Rede
    function renderScopedCharacterizationCard(container, config) {
      if (!container || !config) return;
      const {
        agg,
        classes,
        selectId,
        switchAriaLabel,
        selectAriaLabel,
        onViewFnName,
        onClassFnName,
        thirdCardSub,
        emptyMessage,
        includePoloInMeta = false
      } = config;

      const listClasses = Array.isArray(classes) ? classes : [];
      const activeViewMode = container.dataset.viewMode || 'aggregated';
      const selectedClassId = container.dataset.selectedClassId || (listClasses[0] ? listClasses[0].id : '');
      const currentClass = listClasses.find(c => c.id === selectedClassId) || listClasses[0];

      const escapeOpt = typeof escapeHtml === 'function'
        ? escapeHtml
        : (v => String(v || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

      const unitPoloByName = {};
      (appState.units || []).forEach(u => {
        if (u && u.name) unitPoloByName[u.name] = u.polo || '';
      });

      let detailHtml = '';
      if (activeViewMode === 'class') {
        if (currentClass) {
          const clsTot = typeof currentClass.totalStudents === 'number' ? currentClass.totalStudents : 20;
          const clsInc = typeof currentClass.inclusiveStudents === 'number' ? currentClass.inclusiveStudents : 0;
          const clsReg = Math.max(0, clsTot - clsInc);
          const clsTeachers = Array.isArray(currentClass.teachers) && currentClass.teachers.length > 0 ? currentClass.teachers.join(', ') : 'Aguardando atribuição';
          const clsPolo = includePoloInMeta ? unitPoloByName[currentClass.school] : '';
          const schoolLabel = clsPolo ? `${currentClass.school} — ${clsPolo}` : (currentClass.school || 'Unidade não informada');

          detailHtml = `
            <div class="school-class-summary-head">
              <h4 class="school-class-summary-title">${escapeOpt(currentClass.name)}</h4>
              <span class="school-class-summary-meta">${escapeOpt(schoolLabel)} (${escapeOpt(currentClass.stage || 'Educação Infantil')}, ${escapeOpt(currentClass.shift || 'Parcial')})</span>
            </div>
            <div class="school-metrics-grid">
              <div class="stat-box-hallmark school-metric-card">
                <div class="stat-label-hallmark school-metric-label">Total de alunos</div>
                <div class="stat-value-hallmark school-metric-value accent">${clsTot}</div>
                <div class="school-metric-sub">Matriculados</div>
              </div>
              <div class="stat-box-hallmark school-metric-card">
                <div class="stat-label-hallmark school-metric-label">Diversidade Funcional</div>
                <div class="stat-value-hallmark school-metric-value active">${clsInc}</div>
                <div class="school-metric-sub">${clsInc > 0 ? 'Diversidade Funcional' : 'Sem Diversidade Funcional'}</div>
              </div>
              <div class="stat-box-hallmark school-metric-card">
                <div class="stat-label-hallmark school-metric-label">Alunos regulares</div>
                <div class="stat-value-hallmark school-metric-value" style="color:var(--text-secondary);">${clsReg}</div>
                <div class="school-metric-sub">Sem Diversidade Funcional</div>
              </div>
              <div class="stat-box-hallmark school-metric-card">
                <div class="stat-label-hallmark school-metric-label">Docentes regentes</div>
                <div class="school-metric-text">${escapeOpt(clsTeachers)}</div>
                <div class="school-metric-sub">${escapeOpt(currentClass.shift || 'Parcial')}</div>
              </div>
            </div>
          `;
        } else {
          detailHtml = `<div class="school-empty-state">${escapeOpt(emptyMessage)}</div>`;
        }
      } else {
        detailHtml = `
          <div class="school-metrics-grid">
            <div class="stat-box-hallmark school-metric-card">
              <div class="stat-label-hallmark school-metric-label">Alunos matriculados</div>
              <div class="stat-value-hallmark school-metric-value accent">${agg.totalStudents}</div>
              <div class="school-metric-sub">Em ${agg.totalClasses} ${agg.totalClasses === 1 ? 'turma' : 'turmas'} (${agg.totalUnits} ${agg.totalUnits === 1 ? 'UE' : 'UEs'})</div>
            </div>
            <div class="stat-box-hallmark school-metric-card">
              <div class="stat-label-hallmark school-metric-label">Diversidade Funcional</div>
              <div class="stat-value-hallmark school-metric-value active">${agg.inclusiveStudents} <span class="school-metric-pct">(${agg.inclusionRate}%)</span></div>
              <div class="school-metric-sub">Diversidade Funcional</div>
            </div>
            <div class="stat-box-hallmark school-metric-card">
              <div class="stat-label-hallmark school-metric-label">Turmas ativas</div>
              <div class="stat-value-hallmark school-metric-value purple">${agg.totalClasses}</div>
              <div class="school-metric-sub">${escapeOpt(thirdCardSub)}</div>
            </div>
            <div class="stat-box-hallmark school-metric-card">
              <div class="stat-label-hallmark school-metric-label">Docentes</div>
              <div class="stat-value-hallmark school-metric-value amber">${agg.teachersCount}</div>
              <div class="school-metric-sub">Regentes titulares</div>
            </div>
          </div>
        `;
      }

      const classesBySchool = {};
      listClasses.forEach(c => {
        const sName = c.school || 'Unidade não informada';
        if (!classesBySchool[sName]) classesBySchool[sName] = [];
        classesBySchool[sName].push(c);
      });
      const classOptionsHtml = Object.keys(classesBySchool).map(sName => {
        const poloTag = includePoloInMeta && unitPoloByName[sName] ? ` (${unitPoloByName[sName]})` : '';
        return `
          <optgroup label="${escapeOpt(sName + poloTag)}">
            ${classesBySchool[sName].map(c => `<option value="${escapeOpt(c.id)}" ${c.id === (currentClass ? currentClass.id : '') ? 'selected' : ''}>${escapeOpt(c.name)}</option>`).join('')}
          </optgroup>
        `;
      }).join('');

      container.innerHTML = `
        <div class="card school-coord-card" style="border-top: 3px solid var(--primary); padding: 20px;">
          <div class="school-mode-toolbar">
            <div class="school-mode-switch" role="tablist" aria-label="${escapeOpt(switchAriaLabel)}">
              <button type="button" role="tab" aria-selected="${activeViewMode !== 'class'}" class="school-mode-switch-btn ${activeViewMode !== 'class' ? 'active' : ''}" onclick="${onViewFnName}('aggregated')">
                Índices gerais
              </button>
              <button type="button" role="tab" aria-selected="${activeViewMode === 'class'}" class="school-mode-switch-btn ${activeViewMode === 'class' ? 'active' : ''}" onclick="${onViewFnName}('class')">
                Por turma
              </button>
            </div>
            ${activeViewMode === 'class' && listClasses.length > 0 ? `
              <select id="${escapeOpt(selectId)}" class="form-select school-class-select" style="width:auto;" aria-label="${escapeOpt(selectAriaLabel)}" onchange="${onClassFnName}(this.value)">
                ${classOptionsHtml}
              </select>
            ` : ''}
          </div>

          ${detailHtml}
        </div>
      `;
    }

    function saveSchoolAddressOnly() {
      const user = getCurrentUser();
      const schoolName = user.school;
      const unit = (appState.units || []).find(u => u.name === schoolName);
      if (!unit) {
        showToast('Unidade escolar não encontrada.');
        return;
      }
      const address = document.getElementById('coordUnitAddress')?.value.trim();
      if (address !== undefined) {
        unit.address = address;
        saveState();
        showToast('Endereço da unidade escolar salvo com sucesso!');
      }
    }

    function renderUnitsScreen() {
      const user = getCurrentUser();
      const coordContainer = document.getElementById('coordinatorUnitCardContainer');
      const formadorPoloContainer = document.getElementById('formadorPoloCardContainer');
      const nucleoEiNetworkContainer = document.getElementById('nucleoEiNetworkCardContainer');
      const unitsMgmtContainer = document.getElementById('unitsManagementContainer');
      const addUnitBtn = document.getElementById('btnAddUnitMain');

      if (user.roleKey === 'coordenador') {
        if (formadorPoloContainer) formadorPoloContainer.style.display = 'none';
        if (nucleoEiNetworkContainer) nucleoEiNetworkContainer.style.display = 'none';
        if (coordContainer) {
          coordContainer.style.display = 'block';
          const myUnit = (appState.units || []).find(u => u.name === user.school) || {
            name: user.school,
            polo: 'Polo Municipal',
            address: ''
          };
          const agg = getSchoolClassesAggregates(user.school);
          const schoolClasses = agg.classes;

          // Recupera modo de visualização ativo (consolidado ou turma específica)
          const activeViewMode = coordContainer.dataset.viewMode || 'aggregated';
          const selectedClassId = coordContainer.dataset.selectedClassId || (schoolClasses[0] ? schoolClasses[0].id : '');
          const currentClass = schoolClasses.find(c => c.id === selectedClassId) || schoolClasses[0];

          let detailHtml = '';
          if (activeViewMode === 'class') {
            if (currentClass) {
              const clsTot = typeof currentClass.totalStudents === 'number' ? currentClass.totalStudents : 20;
              const clsInc = typeof currentClass.inclusiveStudents === 'number' ? currentClass.inclusiveStudents : 0;
              const clsReg = Math.max(0, clsTot - clsInc);
              const clsTeachers = Array.isArray(currentClass.teachers) && currentClass.teachers.length > 0 ? currentClass.teachers.join(', ') : 'Aguardando atribuição';

              detailHtml = `
                <div class="school-class-summary-head">
                  <h4 class="school-class-summary-title">${currentClass.name}</h4>
                  <span class="school-class-summary-meta">${currentClass.stage || 'Educação Infantil'} · ${currentClass.shift || 'Parcial'}</span>
                </div>
                <div class="school-metrics-grid">
                  <div class="stat-box-hallmark school-metric-card">
                    <div class="stat-label-hallmark school-metric-label">Total de alunos</div>
                    <div class="stat-value-hallmark school-metric-value accent">${clsTot}</div>
                    <div class="school-metric-sub">Matriculados</div>
                  </div>
                  <div class="stat-box-hallmark school-metric-card">
                    <div class="stat-label-hallmark school-metric-label">Diversidade Funcional</div>
                    <div class="stat-value-hallmark school-metric-value active">${clsInc}</div>
                    <div class="school-metric-sub">${clsInc > 0 ? 'Diversidade Funcional' : 'Sem Diversidade Funcional'}</div>
                  </div>
                  <div class="stat-box-hallmark school-metric-card">
                    <div class="stat-label-hallmark school-metric-label">Alunos regulares</div>
                    <div class="stat-value-hallmark school-metric-value" style="color:var(--text-secondary);">${clsReg}</div>
                    <div class="school-metric-sub">Sem Diversidade Funcional</div>
                  </div>
                  <div class="stat-box-hallmark school-metric-card">
                    <div class="stat-label-hallmark school-metric-label">Docentes regentes</div>
                    <div class="school-metric-text">${clsTeachers}</div>
                    <div class="school-metric-sub">${currentClass.shift || 'Parcial'}</div>
                  </div>
                </div>
              `;
            } else {
              detailHtml = `<div class="school-empty-state">Nenhuma turma cadastrada nesta unidade escolar.</div>`;
            }
          } else {
            detailHtml = `
              <div class="school-metrics-grid">
                <div class="stat-box-hallmark school-metric-card">
                  <div class="stat-label-hallmark school-metric-label">Alunos matriculados</div>
                  <div class="stat-value-hallmark school-metric-value accent">${agg.totalStudents}</div>
                  <div class="school-metric-sub">Em ${agg.totalClasses} ${agg.totalClasses === 1 ? 'turma' : 'turmas'}</div>
                </div>
                <div class="stat-box-hallmark school-metric-card">
                  <div class="stat-label-hallmark school-metric-label">Diversidade Funcional</div>
                  <div class="stat-value-hallmark school-metric-value active">${agg.inclusiveStudents} <span class="school-metric-pct">(${agg.inclusionRate}%)</span></div>
                  <div class="school-metric-sub">Diversidade Funcional</div>
                </div>
                <div class="stat-box-hallmark school-metric-card">
                  <div class="stat-label-hallmark school-metric-label">Turmas ativas</div>
                  <div class="stat-value-hallmark school-metric-value purple">${agg.totalClasses}</div>
                  <div class="school-metric-sub">Sob sua gestão</div>
                </div>
                <div class="stat-box-hallmark school-metric-card">
                  <div class="stat-label-hallmark school-metric-label">Docentes</div>
                  <div class="stat-value-hallmark school-metric-value" style="color:#D97706;">${agg.teachersCount}</div>
                  <div class="school-metric-sub">Regentes titulares</div>
                </div>
              </div>
            `;
          }

          const charStatus = getCoordinatorCharacterizationStatus(user);
          const deadlineBr = charStatus && typeof formatDateBR === 'function' ? formatDateBR(charStatus.deadline) : (charStatus ? charStatus.deadline : '');
          const charStatusHtml = charStatus ? `
            <div class="coord-char-status-bar ${charStatus.pending ? (charStatus.isOverdue ? 'is-overdue' : 'is-pending') : 'is-done'}">
              <div class="coord-char-status-text">
                <strong>${charStatus.pending ? `Caracterização ${charStatus.year} pendente` : `Unidade caracterizada (${charStatus.year})`}</strong>
                <span>${charStatus.pending ? `Prazo máximo pactuado: ${deadlineBr}` : `Atualizada em ${formatDateBR(charStatus.record.completedAt.slice(0, 10))}`}</span>
              </div>
              <div class="coord-char-status-actions">
                ${charStatus.agg.totalClasses > 0 && charStatus.pending ? `<button type="button" class="btn btn-primary" onclick="confirmUnitCharacterization('${charStatus.unit.id}', '${charStatus.year}')">Confirmar caracterização ${charStatus.year}</button>` : ''}
                ${!charStatus.pending ? `<button type="button" class="btn btn-secondary" onclick="confirmUnitCharacterization('${charStatus.unit.id}', '${charStatus.year}')">Reconfirmar dados</button>` : ''}
              </div>
            </div>
          ` : '';

          coordContainer.innerHTML = `
            <div class="card school-coord-card" style="border-top: 3px solid var(--primary); padding: 20px;">
              ${charStatusHtml}
              <div class="school-mode-toolbar">
                <div class="school-mode-switch" role="tablist" aria-label="Modo de visualização dos índices">
                  <button type="button" role="tab" aria-selected="${activeViewMode !== 'class'}" class="school-mode-switch-btn ${activeViewMode !== 'class' ? 'active' : ''}" onclick="setCoordinatorCharView('aggregated')">
                    Índices gerais
                  </button>
                  <button type="button" role="tab" aria-selected="${activeViewMode === 'class'}" class="school-mode-switch-btn ${activeViewMode === 'class' ? 'active' : ''}" onclick="setCoordinatorCharView('class')">
                    Por turma
                  </button>
                </div>
                ${activeViewMode === 'class' && schoolClasses.length > 0 ? `
                  <select id="coordCharClassSelect" class="form-select school-class-select" style="width:auto;" onchange="setCoordinatorCharClass(this.value)">
                    ${schoolClasses.map(c => `<option value="${c.id}" ${c.id === (currentClass ? currentClass.id : '') ? 'selected' : ''}>${c.name}</option>`).join('')}
                  </select>
                ` : ''}
              </div>

              ${detailHtml}
            </div>
          `;
        }
        if (unitsMgmtContainer) unitsMgmtContainer.style.display = 'none';
        return;
      }

      if (coordContainer) coordContainer.style.display = 'none';
      if (formadorPoloContainer) {
        if (user.roleKey === 'formador') {
          formadorPoloContainer.style.display = 'block';
          const poloAgg = getPoloClassesAggregates(user.school);
          renderScopedCharacterizationCard(formadorPoloContainer, {
            agg: poloAgg,
            classes: poloAgg.classes || [],
            selectId: 'formadorPoloClassSelect',
            switchAriaLabel: 'Modo de visualização dos índices do polo',
            selectAriaLabel: 'Selecionar turma do polo',
            onViewFnName: 'setFormadorPoloCharView',
            onClassFnName: 'setFormadorPoloCharClass',
            thirdCardSub: 'Sob sua gestão',
            emptyMessage: 'Nenhuma turma cadastrada nas unidades escolares deste polo.',
            includePoloInMeta: false
          });
        } else {
          formadorPoloContainer.innerHTML = '';
          formadorPoloContainer.style.display = 'none';
        }
      }
      if (nucleoEiNetworkContainer) {
        if (isNucleoEI(user)) {
          nucleoEiNetworkContainer.style.display = 'block';
          const resolvedYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
          const netAgg = getNetworkClassesAggregates(resolvedYear);
          renderScopedCharacterizationCard(nucleoEiNetworkContainer, {
            agg: netAgg,
            classes: netAgg.classes || [],
            selectId: 'nucleoEiNetworkClassSelect',
            switchAriaLabel: 'Modo de visualização dos índices da rede',
            selectAriaLabel: 'Selecionar turma da rede',
            onViewFnName: 'setNucleoEiNetworkCharView',
            onClassFnName: 'setNucleoEiNetworkCharClass',
            thirdCardSub: `Em ${netAgg.totalPolos} ${netAgg.totalPolos === 1 ? 'polo regional' : 'polos regionais'}`,
            emptyMessage: 'Nenhuma turma cadastrada na rede municipal.',
            includePoloInMeta: true
          });
        } else {
          nucleoEiNetworkContainer.innerHTML = '';
          nucleoEiNetworkContainer.style.display = 'none';
        }
      }
      if (unitsMgmtContainer) unitsMgmtContainer.style.display = 'block';
      if (addUnitBtn) addUnitBtn.style.display = isNucleoEI(user) ? 'inline-flex' : 'none';

      // 1. Matriz de Cobertura da Rede por Polo Regional (Requisito 7)
      const covTbody = document.getElementById('networkCoverageTableBody');
      const addPoloBtn = document.getElementById('btnAddPoloMain');
      if (addPoloBtn) {
        addPoloBtn.style.display = isNucleoEI(user) ? 'inline-flex' : 'none';
      }

      if (covTbody) {
        covTbody.innerHTML = '';
        
        let polos = getAllPolosList();

        if (user.roleKey === 'formador') {
          polos = polos.filter(p => p === user.school || p.toLowerCase().includes(user.school.toLowerCase()));
        }

        polos.forEach(poloName => {
          const unitsInPolo = appState.units.filter(u => u.polo === poloName);
          const unitNames = unitsInPolo.map(u => u.name);
          
          const formadora = appState.teamMembers.find(m => m.roleKey === 'formador' && m.school === poloName);
          const formadoraName = formadora ? formadora.name : '<span style="color:var(--text-secondary); font-style:italic;">A definir / Secretaria</span>';

          const cpsInPolo = appState.teamMembers.filter(m => m.roleKey === 'coordenador' && unitNames.includes(m.school));
          
          // Renderização estruturada de Coordenadoras em container empilhado
          const cpContent = cpsInPolo.length > 0 
            ? `<div class="coverage-cps-stack">${cpsInPolo.map(c => `<div class="coverage-cp-item"><strong>${c.name}</strong> <span class="coverage-cp-school">(${c.school})</span></div>`).join('')}</div>`
            : '<span style="color:var(--text-secondary); font-style:italic;">Nenhuma CP alocada</span>';

          // Renderização estruturada de Unidades Escolares em container empilhado
          const unitsContent = unitsInPolo.length > 0
            ? `<div class="coverage-units-stack">${unitsInPolo.map(u => `
                <div class="coverage-unit-item" onclick="openViewUnitClassesModal('${u.id}')" title="Clique para visualizar turmas e docentes atribuídos em ${u.name}">
                  ${u.name}
                </div>
              `).join('')}</div>`
            : '<span style="color:var(--text-secondary); font-style:italic;">Nenhuma UE alocada</span>';

          const teachersCount = appState.teamMembers.filter(m => m.roleKey === 'professora' && unitNames.includes(m.school)).length;

          const canEditPolo = isNucleoEI(user) || (user.roleKey === 'formador' && user.school === poloName);
          const canDeletePolo = isNucleoEI(user) && unitsInPolo.length === 0;

          const tr = document.createElement('tr');
          tr.className = 'coverage-polo-row';
          tr.innerHTML = `
            <td data-label="Polo Regional" class="coverage-cell-polo">
              <div class="coverage-polo-title">${poloName}</div>
            </td>
            <td data-label="Formadora" class="coverage-cell-formadora">
              <div class="coverage-cell-value"><span style="font-weight:700; color:var(--text-primary);">${formadoraName}</span></div>
            </td>
            <td data-label="Unidades Vinculadas" class="coverage-cell-units">
              <div class="coverage-cell-value">${unitsContent}</div>
            </td>
            <td data-label="Coordenadoras" class="coverage-cell-cps">
              <div class="coverage-cell-value">${cpContent}</div>
            </td>
            <td data-label="Docentes Atendidos" class="coverage-cell-teachers">
              <div class="coverage-cell-value"><span class="badge-hallmark-accent">${teachersCount} Docentes</span></div>
            </td>
            <td data-label="Status" class="coverage-cell-status">
              <div class="coverage-cell-value"><span class="badge-hallmark-active">Ativo</span></div>
            </td>
            <td data-label="Ações" class="coverage-cell-actions">
              <div class="coverage-actions-group">
                ${canEditPolo ? `<button class="btn btn-secondary coverage-btn-action" onclick="openEditPoloModal('${encodeURIComponent(poloName)}')">Editar</button>` : '<span style="color:var(--text-secondary); font-size:11px;">Somente Leitura</span>'}
                ${canDeletePolo ? `<button class="btn btn-secondary coverage-btn-action btn-action-delete" style="color:var(--red);" onclick="removePolo('${encodeURIComponent(poloName)}')">Excluir</button>` : ''}
              </div>
            </td>
          `;
          covTbody.appendChild(tr);
        });
      }

      // 2. Popular Dropdown de Filtro por Polo (Requisito 3)
      const filterPoloSelect = document.getElementById('unitsFilterPolo');
      if (filterPoloSelect) {
        const curVal = filterPoloSelect.value;
        filterPoloSelect.innerHTML = '<option value="ALL">Todos os Polos Regionais</option>';
        let uniquePolos = getAllPolosList();
        if (user.roleKey === 'formador') {
          uniquePolos = uniquePolos.filter(p => p === user.school);
        }
        uniquePolos.forEach(p => {
          const opt = document.createElement('option');
          opt.value = p;
          opt.text = p;
          if (p === curVal) opt.selected = true;
          filterPoloSelect.appendChild(opt);
        });
      }

      // 3. Tabela de Unidades Escolares Cadastradas com Filtros
      const tbody = document.getElementById('unitsTableBody');
      if (!tbody) return;
      tbody.innerHTML = '';

      const poloFilter = document.getElementById('unitsFilterPolo')?.value || 'ALL';
      const searchFilter = (document.getElementById('unitsFilterSearch')?.value || '').trim().toLowerCase();

      let filteredUnits = appState.units;
      if (user.roleKey === 'formador') {
        filteredUnits = filteredUnits.filter(u => u.polo === user.school || u.name === user.school);
      } else if (poloFilter !== 'ALL') {
        filteredUnits = filteredUnits.filter(u => u.polo === poloFilter);
      }
      if (searchFilter) {
        filteredUnits = filteredUnits.filter(u => u.name.toLowerCase().includes(searchFilter) || (u.address && u.address.toLowerCase().includes(searchFilter)));
      }

      if (filteredUnits.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-secondary); padding:20px;">Nenhuma unidade escolar encontrada com os filtros selecionados.</td></tr>`;
        return;
      }

      filteredUnits.forEach(u => {
        const teachersCount = appState.teamMembers.filter(m => m.school === u.name).length;
        const canDelete = isNucleoEI(user);
        const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
        const charPending = isUnitCharacterizationPending(u, activeYear);
        const charBadgeHtml = charPending
          ? `<span class="badge-hallmark-accent" style="margin-left:6px; background:var(--sem-amber-bg); color:var(--ink-primary); border:1px solid var(--sem-amber-border);">Pendente ${activeYear}</span>`
          : `<span class="badge-hallmark-active" style="margin-left:6px;">Caracterizada ${activeYear}</span>`;
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td data-label="Unidade Escolar">
            <span style="cursor:pointer; color:var(--primary); font-weight:700;" onclick="openViewUnitClassesModal('${u.id}')" title="Clique para visualizar turmas e docentes atribuídos">
              ${u.name}
            </span>
            ${charBadgeHtml}
          </td>
          <td data-label="Polo Regional"><span class="badge-hallmark-active">${u.polo}</span></td>
          <td data-label="Endereço / Bairro">${u.address || 'Não informado'}</td>
          <td data-label="Docentes na Unidade"><span class="badge-hallmark-accent">${teachersCount} Profissionais</span></td>
          <td data-label="Ações" style="text-align:center; white-space:nowrap;">
            <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px; margin-right:4px;" onclick="openViewUnitClassesModal('${u.id}')" title="Visualizar turmas e regentes titulares desta UE">
              <svg class="btn-icon-sm" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:inline-block; vertical-align:middle; margin-right:3px;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              Ver Turmas
            </button>
            <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px; margin-right:4px;" onclick="openEditUnitModal('${u.id}')">Editar</button>
            ${canDelete ? `<button class="btn btn-secondary" style="padding:4px 8px; font-size:11px; color:var(--red);" onclick="removeUnit('${u.id}')">Excluir</button>` : ''}
          </td>
        `;
        tbody.appendChild(tr);
      });
    }

    // --- VISUALIZAÇÃO DE TURMAS E DOCENTES DA UE (SOMENTE LEITURA SSOT) ---
    function openViewUnitClassesModal(unitId) {
      const unit = (appState.units || []).find(u => u.id === unitId || u.name === unitId);
      if (!unit) {
        showToast('Unidade Escolar não localizada.');
        return;
      }

      // Preenchimento de Metadados
      const titleEl = document.getElementById('viewUnitModalTitle');
      const poloEl = document.getElementById('viewUnitModalPolo');
      const addrEl = document.getElementById('viewUnitModalAddress');
      const coordEl = document.getElementById('viewUnitModalCoord');
      const classesCountEl = document.getElementById('viewUnitModalClassesCount');
      const teachersCountEl = document.getElementById('viewUnitModalTeachersCount');
      const studentsEl = document.getElementById('viewUnitModalStudents');

      if (titleEl) titleEl.innerText = unit.name;
      if (poloEl) poloEl.innerText = unit.polo || 'Polo Regional';
      if (addrEl) addrEl.innerText = unit.address || 'Endereço não informado';

      const cp = (appState.teamMembers || []).find(m => m.roleKey === 'coordenador' && m.school === unit.name);
      if (coordEl) coordEl.innerText = cp ? cp.name : 'A definir / Sem CP';

      const unitClasses = getClassesForSchool(unit.name);
      const unitTeachers = (appState.teamMembers || []).filter(m => m.school === unit.name && m.roleKey === 'professora');
      const unitAgg = getSchoolClassesAggregates(unit.name);

      if (classesCountEl) classesCountEl.innerText = `${unitClasses.length} turma(s)`;
      if (teachersCountEl) teachersCountEl.innerText = `${unitTeachers.length} docente(s)`;
      if (studentsEl) {
        studentsEl.innerText = `${unitAgg.totalStudents} (${unitAgg.inclusiveStudents} Diversidade Funcional)`;
      }

      // Renderização da Tabela de Turmas & Docentes Atribuídos
      const tbody = document.getElementById('viewUnitClassesTableBody');
      if (tbody) {
        tbody.innerHTML = '';

        if (unitClasses.length === 0) {
          tbody.innerHTML = `
            <tr>
              <td colspan="5" style="text-align:center; padding:24px; color:var(--text-secondary); font-style:italic;">
                Nenhuma turma cadastrada no momento pela Coordenação Pedagógica desta Unidade Escolar.
              </td>
            </tr>
          `;
        } else {
          unitClasses.forEach(cls => {
            const isIntegral = (cls.shift || '').toLowerCase().includes('integral');
            const jornadaBadge = isIntegral 
              ? `<span class="badge-hallmark-purple">Tempo Integral</span>`
              : `<span class="badge-hallmark-accent">Tempo Parcial</span>`;

            let turnoBadge = `<span class="badge-hallmark-neutral">${cls.shift || 'Parcial'}</span>`;
            if (isIntegral) {
              turnoBadge = `<span class="badge-hallmark-active">Manhã + Tarde</span>`;
            }

            const clsTot = typeof cls.totalStudents === 'number' ? cls.totalStudents : 20;
            const clsInc = typeof cls.inclusiveStudents === 'number' ? cls.inclusiveStudents : 0;

            let teachersDisplay = '';
            if (isIntegral && (cls.teachersMorning || cls.teachersAfternoon)) {
              const mList = (Array.isArray(cls.teachersMorning) && cls.teachersMorning.length > 0) ? cls.teachersMorning.join(', ') : 'A definir';
              const aList = (Array.isArray(cls.teachersAfternoon) && cls.teachersAfternoon.length > 0) ? cls.teachersAfternoon.join(', ') : 'A definir';
              teachersDisplay = `
                <div style="font-size:11px; line-height:1.4;">
                  <div><strong style="color:var(--text-primary);">Manhã:</strong> ${mList}</div>
                  <div><strong style="color:var(--text-primary);">Tarde:</strong> ${aList}</div>
                </div>
              `;
            } else {
              const tList = (Array.isArray(cls.teachers) && cls.teachers.length > 0) ? cls.teachers.join(', ') : '<span style="color:var(--text-secondary); font-style:italic;">Aguardando atribuição de regente</span>';
              teachersDisplay = `<div style="font-size:12px; font-weight:600; color:var(--text-primary);">${tList}</div>`;
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
              <td>
                <strong style="color:var(--primary-dark); font-size:13px;">${cls.name}</strong><br>
                ${formatStageBadge(cls)}
              </td>
              <td>
                <strong style="color:var(--badge-accent-ink);">${clsTot} alunos</strong>
                ${clsInc > 0 ? `<br><span class="badge-hallmark-active">${clsInc} Diversidade Funcional</span>` : ''}
              </td>
              <td>${jornadaBadge}</td>
              <td>${turnoBadge}</td>
              <td>${teachersDisplay}</td>
            `;
            tbody.appendChild(tr);
          });
        }
      }

      document.getElementById('modalViewUnitClasses').classList.add('active');
    }

    function closeViewUnitClassesModal() {
      const modal = document.getElementById('modalViewUnitClasses');
      if (modal) modal.classList.remove('active');
    }

    // --- GESTÃO E EDIÇÃO DE POLOS REGIONAIS (SSOT) ---
    function openEditPoloModal(encodedPoloName) {
      const poloName = decodeURIComponent(encodedPoloName);
      const poloObj = (appState.polos || []).find(p => (typeof p === 'object' ? p.name : p) === poloName) || { name: poloName, region: '' };

      document.getElementById('editPoloOriginalName').value = poloName;
      document.getElementById('editPoloName').value = poloName;
      document.getElementById('editPoloRegion').value = poloObj.region || '';
      document.getElementById('modalEditPoloTitle').innerText = `Editar ${poloName}`;

      // Formadora responsável atual
      const formadoraSelect = document.getElementById('editPoloFormadora');
      formadoraSelect.innerHTML = '<option value="">Nenhuma formadora vinculada / A definir</option>';
      const currentFormadora = (appState.teamMembers || []).find(m => m.roleKey === 'formador' && m.school === poloName);

      const allFormadoras = (appState.teamMembers || []).filter(m => m.roleKey === 'formador');
      allFormadoras.forEach(f => {
        const opt = document.createElement('option');
        opt.value = f.name;
        opt.text = `${f.name} (${f.school || 'Sem Polo'})`;
        if (currentFormadora && currentFormadora.name === f.name) opt.selected = true;
        formadoraSelect.appendChild(opt);
      });

      // Lista de UEs vinculadas com checkboxes
      const unitsListContainer = document.getElementById('editPoloUnitsList');
      unitsListContainer.innerHTML = '';
      (appState.units || []).forEach(u => {
        const isBelonging = u.polo === poloName;
        const row = document.createElement('div');
        row.style.cssText = 'display:flex; align-items:center; gap:8px; margin-bottom:6px; font-size:12px;';
        row.innerHTML = `
          <input type="checkbox" id="chkPoloUnit_${u.id}" class="edit-polo-unit-chk" value="${u.id}" ${isBelonging ? 'checked' : ''} style="cursor:pointer;">
          <label for="chkPoloUnit_${u.id}" style="cursor:pointer; color:var(--text-primary); margin:0;">
            <strong>${u.name}</strong> ${!isBelonging && u.polo ? `<span style="color:var(--text-secondary); font-size:11px;">(${u.polo})</span>` : ''}
          </label>
        `;
        unitsListContainer.appendChild(row);
      });

      document.getElementById('modalEditPolo').classList.add('active');
    }

    function closeEditPoloModal() {
      document.getElementById('modalEditPolo').classList.remove('active');
    }

    function saveEditPolo() {
      const oldName = document.getElementById('editPoloOriginalName').value.trim();
      const newName = document.getElementById('editPoloName').value.trim();
      const selectedFormadoraName = document.getElementById('editPoloFormadora').value;
      const region = document.getElementById('editPoloRegion').value.trim();

      if (!newName) {
        showToast('Informe o nome do Polo Regional.');
        return;
      }

      const allPolos = getAllPolosList();
      if (newName !== oldName && allPolos.includes(newName)) {
        showToast('Já existe um Polo cadastrado com este nome.');
        return;
      }

      if (!confirm(`Deseja salvar as alterações no Polo Regional "${newName}"?`)) {
        return;
      }

      // 1. Atualiza na coleção de polos
      if (!Array.isArray(appState.polos)) appState.polos = [];
      const poloIndex = appState.polos.findIndex(p => (typeof p === 'object' ? p.name : p) === oldName);
      if (poloIndex !== -1) {
        appState.polos[poloIndex] = {
          id: appState.polos[poloIndex].id || ('polo-' + Date.now()),
          name: newName,
          region: region
        };
      } else {
        appState.polos.push({ id: 'polo-' + Date.now(), name: newName, region: region });
      }

      // 2. Propagação de renomeação em unidades existentes
      if (oldName !== newName) {
        (appState.units || []).forEach(u => {
          if (u.polo === oldName) u.polo = newName;
        });
      }

      // 3. Atualização das UEs selecionadas no checklist
      const chks = document.querySelectorAll('.edit-polo-unit-chk');
      chks.forEach(chk => {
        const u = (appState.units || []).find(unit => unit.id === chk.value);
        if (u) {
          if (chk.checked) {
            u.polo = newName;
          } else if (u.polo === newName || u.polo === oldName) {
            u.polo = 'Sede Central'; // Destino padrão seguro se desmarcada
          }
        }
      });

      // 4. Propagação da Formadora Responsável e Supervisão de Coordenadoras
      const currentPoloUnits = (appState.units || []).filter(u => u.polo === newName).map(u => u.name);

      // Desvincula formadora anterior caso uma nova tenha sido selecionada ou caso o polo fique sem formadora
      (appState.teamMembers || []).forEach(m => {
        if (m.roleKey === 'formador' && (m.school === oldName || m.school === newName) && m.name !== selectedFormadoraName) {
          m.school = 'A definir / Secretaria';
          syncUserToAuthDb(m);
        }
      });

      if (selectedFormadoraName) {
        (appState.teamMembers || []).forEach(m => {
          // Se for a formadora escolhida, atualiza sua escola/polo
          if (m.roleKey === 'formador' && m.name === selectedFormadoraName) {
            m.school = newName;
            syncUserToAuthDb(m);
          }
          // Coordenadoras das unidades do polo passam a ter esta formadora como supervisora
          if (m.roleKey === 'coordenador' && currentPoloUnits.includes(m.school)) {
            m.supervisor = selectedFormadoraName;
            syncUserToAuthDb(m);
          }
        });
      }

      // Se renomeou o polo, atualiza a formadora que estava vinculada a ele anteriormente
      if (oldName !== newName) {
        (appState.teamMembers || []).forEach(m => {
          if (m.roleKey === 'formador' && m.school === oldName) {
            m.school = newName;
            syncUserToAuthDb(m);
          }
        });
      }

      // Reatividade imediata de sessão se o usuário ativo for afetado
      const curr = getCurrentUser();
      if (curr && (curr.school === oldName || curr.name === selectedFormadoraName)) {
        curr.school = newName;
        applyUserRoleUI();
      }

      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      saveState();
      closeEditPoloModal();
      renderUnitsScreen();
      showToast(`Polo Regional "${newName}" atualizado com sucesso!`);
    }

    function openAddPoloModal() {
      document.getElementById('newPoloName').value = '';
      document.getElementById('newPoloRegion').value = '';
      const formadoraSelect = document.getElementById('newPoloFormadora');
      formadoraSelect.innerHTML = '<option value="">Nenhuma formadora vinculada / A definir</option>';
      const allFormadoras = (appState.teamMembers || []).filter(m => m.roleKey === 'formador');
      allFormadoras.forEach(f => {
        const opt = document.createElement('option');
        opt.value = f.name;
        opt.text = `${f.name} (${f.school || 'Sem Polo'})`;
        formadoraSelect.appendChild(opt);
      });
      document.getElementById('modalAddPolo').classList.add('active');
    }

    function closeAddPoloModal() {
      document.getElementById('modalAddPolo').classList.remove('active');
    }

    function saveNewPolo() {
      const name = document.getElementById('newPoloName').value.trim();
      const region = document.getElementById('newPoloRegion').value.trim();
      const formadoraName = document.getElementById('newPoloFormadora').value;

      if (!name) {
        showToast('Informe o nome do Polo Regional.');
        return;
      }

      const allPolos = getAllPolosList();
      if (allPolos.includes(name)) {
        showToast('Já existe um Polo cadastrado com este nome.');
        return;
      }

      if (!confirm(`Deseja cadastrar o novo Polo Regional "${name}"?`)) {
        return;
      }

      if (!Array.isArray(appState.polos)) appState.polos = [];
      appState.polos.push({
        id: 'polo-' + Date.now(),
        name: name,
        region: region
      });

      if (formadoraName) {
        const fMember = (appState.teamMembers || []).find(m => m.roleKey === 'formador' && m.name === formadoraName);
        if (fMember) {
          fMember.school = name;
          syncUserToAuthDb(fMember);
        }
      }

      saveState();
      closeAddPoloModal();
      renderUnitsScreen();
      showToast(`Polo Regional "${name}" cadastrado com sucesso!`);
    }

    function removePolo(encodedPoloName) {
      const poloName = decodeURIComponent(encodedPoloName);
      const unitsInPolo = (appState.units || []).filter(u => u.polo === poloName);
      if (unitsInPolo.length > 0) {
        alert(`Não é possível excluir o "${poloName}" pois existem ${unitsInPolo.length} Unidade(s) Escolar(es) vinculada(s) a ele. Reatribua as escolas antes de excluir.`);
        return;
      }

      if (!confirm(`Tem certeza que deseja remover o Polo Regional "${poloName}"?`)) {
        return;
      }

      appState.polos = (appState.polos || []).filter(p => (typeof p === 'object' ? p.name : p) !== poloName);
      // Desvincula formadoras que tinham este polo
      (appState.teamMembers || []).forEach(m => {
        if (m.roleKey === 'formador' && m.school === poloName) {
          m.school = 'A definir / Secretaria';
          syncUserToAuthDb(m);
        }
      });

      saveState();
      renderUnitsScreen();
      showToast(`Polo Regional "${poloName}" removido com sucesso.`);
    }

    function openAddUnitModal() {
      document.getElementById('newUnitName').value = '';
      document.getElementById('newUnitAddress').value = '';
      const poloSelect = document.getElementById('newUnitPolo');
      if (poloSelect) {
        poloSelect.innerHTML = '';
        getAllPolosList().forEach(p => {
          const opt = document.createElement('option');
          opt.value = p;
          opt.text = p;
          poloSelect.appendChild(opt);
        });
      }
      document.getElementById('modalAddUnit').classList.add('active');
    }
    function closeAddUnitModal() {
      document.getElementById('modalAddUnit').classList.remove('active');
    }

    function saveNewUnit() {
      const name = document.getElementById('newUnitName').value.trim();
      const polo = document.getElementById('newUnitPolo').value;
      const address = document.getElementById('newUnitAddress').value.trim();

      if (!name) {
        showToast('Informe o nome da Unidade Escolar.');
        return;
      }

      if (!confirm('Tem certeza que deseja cadastrar esta nova Unidade Escolar?')) {
        return;
      }

      const newUnit = {
        id: typeof generateCanonicalId === 'function' ? generateCanonicalId('ue') : ('ue-' + Date.now()),
        name,
        polo,
        poloId: typeof resolvePoloId === 'function' ? resolvePoloId(polo) : null,
        address,
        totalStudents: 120,
        inclusiveStudents: 5,
        totalClasses: 4
      };

      appState.units.push(newUnit);
      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      saveState();
      closeAddUnitModal();
      renderUnitsScreen();
      showToast(`Unidade ${name} cadastrada com sucesso!`);
    }

    function openEditUnitModal(id) {
      const unit = (appState.units || []).find(u => u.id === id);
      if (!unit) {
        showToast('Unidade não encontrada.');
        return;
      }

      document.getElementById('editUnitId').value = unit.id;
      document.getElementById('editUnitName').value = unit.name || '';
      document.getElementById('editUnitAddress').value = unit.address || '';
      const unitAgg = getSchoolClassesAggregates(unit.name);
      if (document.getElementById('editUnitStudents')) {
        document.getElementById('editUnitStudents').value = unitAgg.totalStudents;
      }
      if (document.getElementById('editUnitInclusive')) {
        document.getElementById('editUnitInclusive').value = unitAgg.inclusiveStudents;
      }

      // Popula opções de polo com base nos polos via getAllPolosList()
      const poloSelect = document.getElementById('editUnitPolo');
      if (poloSelect) {
        poloSelect.innerHTML = '';
        getAllPolosList().forEach(p => {
          const opt = document.createElement('option');
          opt.value = p;
          opt.text = p;
          if (p === unit.polo) opt.selected = true;
          poloSelect.appendChild(opt);
        });
      }

      document.getElementById('modalEditUnit').classList.add('active');
    }

    function closeEditUnitModal() {
      document.getElementById('modalEditUnit').classList.remove('active');
    }

    function saveEditUnit() {
      const id = document.getElementById('editUnitId').value;
      const name = document.getElementById('editUnitName').value.trim();
      const polo = document.getElementById('editUnitPolo').value;
      const address = document.getElementById('editUnitAddress').value.trim();
      const totStudents = parseInt(document.getElementById('editUnitStudents')?.value, 10);
      const incStudents = parseInt(document.getElementById('editUnitInclusive')?.value, 10);

      if (!name) {
        showToast('Informe o nome da Unidade Escolar.');
        return;
      }

      const unitIndex = (appState.units || []).findIndex(u => u.id === id);
      if (unitIndex === -1) {
        showToast('Unidade não encontrada.');
        return;
      }

      if (!confirm('Tem certeza que deseja salvar as alterações nesta Unidade Escolar?')) {
        return;
      }

      const oldName = appState.units[unitIndex].name;

      // Atualiza a unidade escolar preservando id e vinculando poloId imutável
      const curAgg = getSchoolClassesAggregates(oldName);
      const nextPoloId = (typeof resolvePoloId === 'function' ? resolvePoloId(polo) : null) || appState.units[unitIndex].poloId || null;
      appState.units[unitIndex] = {
        ...appState.units[unitIndex],
        name,
        polo,
        poloId: nextPoloId,
        address: address || '',
        totalStudents: curAgg.totalStudents,
        inclusiveStudents: curAgg.inclusiveStudents,
        totalClasses: curAgg.totalClasses
      };

      // Propagação de integridade relacional (por escolaId e nome anterior) se o nome da unidade mudou
      if (oldName && oldName !== name) {
        propagateUnitRename(id, oldName, name, nextPoloId);
      }

      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      saveState();
      closeEditUnitModal();
      renderUnitsScreen();
      showToast(`Unidade "${name}" atualizada com sucesso!`);
    }

    function removeUnit(id) {
      if (!confirm('Tem certeza que deseja remover esta Unidade Escolar?')) {
        return;
      }
      appState.units = appState.units.filter(u => u.id !== id);
      saveState();
      renderUnitsScreen();
      showToast('Unidade removida do SerTão Criança.');
    }

    function propagateUnitRename(unitId, oldName, newName, nextPoloId) {
      if (!unitId || !oldName || oldName === newName) return;
      if (appState.teamMembers) {
        appState.teamMembers.forEach(m => {
          if (m.escolaId === unitId || m.school === oldName) {
            m.school = newName;
            m.escolaId = unitId;
            if (nextPoloId) m.poloId = nextPoloId;
          }
        });
      }
      if (appState.customUsers) {
        Object.values(appState.customUsers).forEach(u => {
          if (u.escolaId === unitId || u.school === oldName) {
            u.school = newName;
            u.escolaId = unitId;
            if (nextPoloId) u.poloId = nextPoloId;
          }
        });
      }
      if (typeof USERS_DB !== 'undefined') {
        Object.values(USERS_DB).forEach(u => {
          if (u.escolaId === unitId || u.school === oldName) {
            u.school = newName;
            u.escolaId = unitId;
            if (nextPoloId) u.poloId = nextPoloId;
          }
        });
      }
      if (appState.classes) {
        appState.classes.forEach(c => {
          if (c.escolaId === unitId || c.school === oldName) {
            c.school = newName;
            c.escolaId = unitId;
            if (nextPoloId) c.poloId = nextPoloId;
          }
        });
      }
      if (appState.notes) {
        appState.notes.forEach(n => {
          if (n.escolaId === unitId || n.schoolName === oldName) {
            n.schoolName = newName;
            n.escolaId = unitId;
            if (nextPoloId) n.poloId = nextPoloId;
          }
        });
      }
      if (appState.schedules) {
        appState.schedules.forEach(s => {
          if (s.escolaId === unitId || s.schoolName === oldName) {
            s.schoolName = newName;
            s.escolaId = unitId;
            if (nextPoloId) s.poloId = nextPoloId;
          }
        });
      }
      if (appState.observations) {
        appState.observations.forEach(o => {
          if (o.escolaId === unitId || o.schoolName === oldName) {
            o.schoolName = newName;
            o.escolaId = unitId;
            if (nextPoloId) o.poloId = nextPoloId;
          }
        });
      }
      if (appState.supportFeedbackRecords) {
        appState.supportFeedbackRecords.forEach(r => {
          if (r.escolaId === unitId || r.schoolName === oldName) {
            r.schoolName = newName;
            r.escolaId = unitId;
            if (nextPoloId) r.poloId = nextPoloId;
          }
        });
      }
    }

    function escapeUnitsCsvValue(val) {
      return `"${String(val ?? '').replace(/"/g, '""')}"`;
    }

    function buildUnitsCsvTemplateContent() {
      const polos = (typeof getAllPolosList === 'function' ? getAllPolosList() : [])
        .map(p => (typeof p === 'string' ? p : p && p.name))
        .filter(Boolean);
      const polo1 = polos[0] || 'Polo Regional 1 (Norte)';
      const polo2 = polos[1] || polos[0] || 'Polo Regional 2 (Sul)';
      const headers = ['Nome_Unidade', 'Polo_Regional', 'Endereco'];
      const sampleRows = [
        ['CEI Professora Maria de Lourdes', polo1, 'Rua da Conceição, 120 - Centro'],
        ['EMEI Pequeno Príncipe', polo2, 'Avenida Solon de Lucena, 45 - Jatobá']
      ];
      return '\uFEFF' + [
        headers.map(escapeUnitsCsvValue).join(';'),
        ...sampleRows.map(row => row.map(escapeUnitsCsvValue).join(';'))
      ].join('\r\n');
    }

    function downloadUnitsCsvTemplate() {
      const csvContent = buildUnitsCsvTemplateContent();
      downloadFile(csvContent, 'modelo_unidades_sertao_crianca.csv', 'text/csv;charset=utf-8;');
      showToast('Planilha modelo de UEs baixada!');
    }

    function triggerUnitsCsvImport() {
      document.getElementById('unitsCsvFileInput').click();
    }

    function normalizeUnitNameBasic(name) {
      return String(name || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[-–—_.,/\\]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    function normalizeUnitNameCore(name) {
      let s = normalizeUnitNameBasic(name);
      if (!s) return '';
      s = s.replace(/\b(cei|emei|emeif|emef|creche|pre escola|escola municipal|unidade escolar)\b/g, ' ');
      const abbrMap = {
        prof: 'professora',
        profa: 'professora',
        dra: 'doutora',
        dr: 'doutor',
        sta: 'santa',
        sto: 'santo'
      };
      s = s
        .split(/\s+/)
        .filter(Boolean)
        .map(tok => abbrMap[tok] || tok)
        .join(' ');
      return s.replace(/\s+/g, ' ').trim();
    }

    function computeLevenshteinDistance(a, b) {
      const s1 = String(a || '');
      const s2 = String(b || '');
      if (s1 === s2) return 0;
      if (!s1.length) return s2.length;
      if (!s2.length) return s1.length;
      const dp = Array.from({ length: s1.length + 1 }, () => new Array(s2.length + 1).fill(0));
      for (let i = 0; i <= s1.length; i++) dp[i][0] = i;
      for (let j = 0; j <= s2.length; j++) dp[0][j] = j;
      for (let i = 1; i <= s1.length; i++) {
        for (let j = 1; j <= s2.length; j++) {
          const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
          dp[i][j] = Math.min(
            dp[i - 1][j] + 1,
            dp[i][j - 1] + 1,
            dp[i - 1][j - 1] + cost
          );
        }
      }
      return dp[s1.length][s2.length];
    }

    function computeUnitNameSimilarity(a, b) {
      const basicA = normalizeUnitNameBasic(a);
      const basicB = normalizeUnitNameBasic(b);
      if (!basicA || !basicB) return 0;
      if (basicA === basicB) return 0.98;

      const coreA = normalizeUnitNameCore(a);
      const coreB = normalizeUnitNameCore(b);
      if (coreA && coreB && coreA === coreB) return 0.95;

      const simBasic = 1 - computeLevenshteinDistance(basicA, basicB) / Math.max(basicA.length, basicB.length);
      const simCore = (coreA && coreB)
        ? 1 - computeLevenshteinDistance(coreA, coreB) / Math.max(coreA.length, coreB.length)
        : 0;

      const tokensA = new Set((coreA || basicA).split(' ').filter(t => t.length > 1));
      const tokensB = new Set((coreB || basicB).split(' ').filter(t => t.length > 1));
      let tokenOverlap = 0;
      if (tokensA.size > 0 && tokensB.size > 0) {
        let inter = 0;
        tokensA.forEach(t => { if (tokensB.has(t)) inter++; });
        tokenOverlap = inter / Math.min(tokensA.size, tokensB.size);
      }

      return Math.max(simBasic, simCore, tokenOverlap * 0.9);
    }

    function countUnitHistoricalLinks(unitId, unitName) {
      const observations = (appState.observations || []).filter(o => o.escolaId === unitId || (unitName && o.schoolName === unitName)).length;
      const classes = (appState.classes || []).filter(c => c.escolaId === unitId || (unitName && c.school === unitName)).length;
      const teamMembers = (appState.teamMembers || []).filter(m => m.escolaId === unitId || (unitName && m.school === unitName)).length;
      const notes = (appState.notes || []).filter(n => n.escolaId === unitId || (unitName && n.schoolName === unitName)).length;
      return {
        observations,
        classes,
        teamMembers,
        notes,
        total: observations + classes + teamMembers + notes
      };
    }

    function parseUnitsCsvContent(text) {
      const cleanText = String(text || '').replace(/^\uFEFF/, '');
      const rawLines = cleanText.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
      if (rawLines.length < 2) {
        return { rows: [], error: 'A planilha precisa ter cabeçalho e ao menos 1 linha de unidade.' };
      }

      const headerLine = rawLines[0];
      const semiCount = (headerLine.match(/;/g) || []).length;
      const commaCount = (headerLine.match(/,/g) || []).length;
      const delimiter = semiCount >= commaCount ? ';' : ',';

      const splitLine = (line) => {
        if (typeof parseCsvLineCustom === 'function') {
          return parseCsvLineCustom(line, delimiter);
        }
        return line.split(delimiter).map(v => v.trim().replace(/^"|"$/g, ''));
      };

      const rawHeaders = splitLine(headerLine).map(h => normalizeUnitNameBasic(h).replace(/\s+/g, '_'));
      const findCol = (aliases) => rawHeaders.findIndex(h => aliases.includes(h));

      const idIdx = findCol(['id', 'ue_id', 'escolaid']);
      const nameIdx = findCol(['nome_unidade', 'unidade_escolar', 'unidade', 'escola', 'nome', 'nome_da_unidade']);
      const poloIdx = findCol(['polo_regional', 'polo', 'regional']);
      const addrIdx = findCol(['endereco', 'logradouro']);

      if (nameIdx === -1) {
        return { rows: [], error: 'Coluna obrigatória "Nome_Unidade" não encontrada no cabeçalho.' };
      }

      const rows = [];
      for (let i = 1; i < rawLines.length; i++) {
        const cols = splitLine(rawLines[i]);
        const name = String(cols[nameIdx] || '').trim();
        if (!name) continue;
        rows.push({
          rowIndex: i + 1,
          rawId: idIdx >= 0 ? String(cols[idIdx] || '').trim() : '',
          name,
          polo: poloIdx >= 0 ? String(cols[poloIdx] || '').trim() : '',
          address: addrIdx >= 0 ? String(cols[addrIdx] || '').trim() : ''
        });
      }

      if (rows.length === 0) {
        return { rows: [], error: 'Nenhuma unidade válida foi encontrada nas linhas da planilha.' };
      }
      return { rows, error: null };
    }

    function classifyUnitsCsvRows(parsedRows, existingUnits) {
      const units = Array.isArray(existingUnits) ? existingUnits : [];
      const pairedIds = new Set();
      const items = [];

      parsedRows.forEach((row, idx) => {
        let exactUnit = null;
        if (row.rawId) {
          exactUnit = units.find(u => u.id === row.rawId && !pairedIds.has(u.id)) || null;
        }
        if (!exactUnit) {
          const targetLower = row.name.trim().toLowerCase();
          exactUnit = units.find(u => !pairedIds.has(u.id) && String(u.name || '').trim().toLowerCase() === targetLower) || null;
        }

        if (exactUnit) {
          pairedIds.add(exactUnit.id);
          items.push({
            index: idx,
            row,
            status: 'exact',
            matchedUnitId: exactUnit.id,
            candidates: [{ unit: exactUnit, score: 1 }],
            decisionMode: 'link',
            selectedUnitId: exactUnit.id,
            confirmNew: false
          });
          return;
        }

        const candidates = units
          .filter(u => !pairedIds.has(u.id))
          .map(u => {
            const sameBasic = normalizeUnitNameBasic(u.name) === normalizeUnitNameBasic(row.name);
            const sameCore = normalizeUnitNameCore(u.name) && normalizeUnitNameCore(u.name) === normalizeUnitNameCore(row.name);
            const score = computeUnitNameSimilarity(row.name, u.name);
            return { unit: u, score, sameBasic, sameCore };
          })
          .filter(c => c.sameBasic || c.sameCore || c.score >= 0.68)
          .sort((a, b) => b.score - a.score);

        if (candidates.length > 0) {
          const best = candidates[0];
          items.push({
            index: idx,
            row,
            status: 'needs_typo_confirm',
            matchedUnitId: null,
            candidates,
            decisionMode: 'link',
            selectedUnitId: best.unit.id,
            confirmNew: false
          });
        } else {
          items.push({
            index: idx,
            row,
            status: 'needs_new_check',
            matchedUnitId: null,
            candidates: [],
            decisionMode: 'pending',
            selectedUnitId: '',
            confirmNew: false
          });
        }
      });

      const missingExistingUnits = units.filter(u => !pairedIds.has(u.id));
      return {
        items,
        missingExistingUnits,
        exactCount: items.filter(i => i.status === 'exact').length,
        typoCount: items.filter(i => i.status === 'needs_typo_confirm').length,
        newCheckCount: items.filter(i => i.status === 'needs_new_check').length
      };
    }

    let pendingUnitsCsvPlan = null;

    function handleUnitsCsvUpload(e) {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = function(evt) {
        try {
          const text = evt.target.result || '';
          if (text.includes('\uFFFD') && !file._retriedLatin1) {
            file._retriedLatin1 = true;
            const latinReader = new FileReader();
            latinReader.onload = reader.onload;
            latinReader.readAsText(file, 'ISO-8859-1');
            return;
          }

          const parsed = parseUnitsCsvContent(text);
          if (parsed.error) {
            showToast(parsed.error, 'error');
            return;
          }

          const plan = classifyUnitsCsvRows(parsed.rows, appState.units || []);
          const needsModal = plan.typoCount > 0 || plan.newCheckCount > 0 || plan.missingExistingUnits.length > 0;

          if (!needsModal) {
            if (!confirm(`Confirmar sobrescrita da base com ${plan.items.length} unidade(s)? Todos os IDs e históricos serão preservados.`)) {
              return;
            }
            const result = applyUnitsCsvReconcile(plan);
            if (result.ok) {
              showToast(`Base sobrescrita: ${result.total} unidade(s) (${result.preserved} com histórico preservado).`);
            } else if (result.error) {
              showToast(result.error, 'error');
            }
            return;
          }

          openUnitsCsvReconcileModal(plan);
        } catch (err) {
          console.error('Erro ao processar CSV de UEs:', err);
          showToast('Erro ao processar o arquivo CSV: ' + (err.message || 'verifique o formato.'), 'error');
        }
      };
      reader.readAsText(file, 'UTF-8');
      e.target.value = '';
    }

    function openUnitsCsvReconcileModal(plan) {
      pendingUnitsCsvPlan = plan;
      renderUnitsCsvReconcileModal();
      const modal = document.getElementById('modalUnitsCsvReconcile');
      if (modal) modal.classList.add('active');
    }

    function closeUnitsCsvReconcileModal() {
      pendingUnitsCsvPlan = null;
      const modal = document.getElementById('modalUnitsCsvReconcile');
      if (modal) modal.classList.remove('active');
    }

    function updateUnitsCsvReconcileItem(index, field, value) {
      if (!pendingUnitsCsvPlan || !pendingUnitsCsvPlan.items[index]) return;
      const item = pendingUnitsCsvPlan.items[index];
      if (field === 'decisionMode') {
        item.decisionMode = value;
        if (value === 'new') {
          item.confirmNew = true;
          item.selectedUnitId = '';
        } else if (value === 'link') {
          item.confirmNew = false;
          if (!item.selectedUnitId && item.candidates[0]) {
            item.selectedUnitId = item.candidates[0].unit.id;
          }
        }
      } else if (field === 'selectedUnitId') {
        item.selectedUnitId = value;
        item.decisionMode = value ? 'link' : 'pending';
        item.confirmNew = false;
      } else if (field === 'confirmNew') {
        item.confirmNew = Boolean(value);
        if (item.confirmNew) {
          item.decisionMode = 'new';
          item.selectedUnitId = '';
        } else {
          item.decisionMode = item.selectedUnitId ? 'link' : 'pending';
        }
      }
      renderUnitsCsvReconcileModal();
    }

    function escapeHTML(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function renderUnitsCsvReconcileModal() {
      if (!pendingUnitsCsvPlan) return;
      const summaryEl = document.getElementById('unitsCsvReconcileSummary');
      const bodyEl = document.getElementById('unitsCsvReconcileBody');
      const confirmBtn = document.getElementById('btnConfirmUnitsCsvReconcile');
      if (!summaryEl || !bodyEl) return;

      const plan = pendingUnitsCsvPlan;
      const allUnits = appState.units || [];
      const linkedIds = new Set(plan.items.filter(i => i.decisionMode === 'link' && i.selectedUnitId).map(i => i.selectedUnitId));

      const formatLinks = (unit) => {
        const counts = countUnitHistoricalLinks(unit.id, unit.name);
        if (counts.total === 0) return 'Sem vínculos históricos';
        return `${counts.observations} avaliação(ões), ${counts.classes} turma(s), ${counts.teamMembers} servidor(es)`;
      };

      const renderUnitOptions = (selectedId) => {
        const sorted = [...allUnits].sort((a, b) => {
          const aUsed = linkedIds.has(a.id) && a.id !== selectedId ? 1 : 0;
          const bUsed = linkedIds.has(b.id) && b.id !== selectedId ? 1 : 0;
          if (aUsed !== bUsed) return aUsed - bUsed;
          return String(a.name || '').localeCompare(String(b.name || ''));
        });
        return '<option value="">Selecione uma unidade existente...</option>' + sorted.map(u => {
          const sel = u.id === selectedId ? ' selected' : '';
          return `<option value="${escapeHTML(u.id)}"${sel}>${escapeHTML(u.name)} (${escapeHTML(u.polo || 'Sem polo')})</option>`;
        }).join('');
      };

      summaryEl.innerHTML = `
        <span class="reconcile-stat">Correspondência exata: <strong>${plan.exactCount}</strong></span>
        <span class="reconcile-stat">Revisão de digitação: <strong>${plan.typoCount}</strong></span>
        <span class="reconcile-stat">Sem correspondência: <strong>${plan.newCheckCount}</strong></span>
      `;

      const typoItems = plan.items.filter(i => i.status === 'needs_typo_confirm');
      const newItems = plan.items.filter(i => i.status === 'needs_new_check');

      let html = '';

      if (typoItems.length > 0) {
        html += `<div class="reconcile-section">
          <h4 class="reconcile-section-title">Possíveis erros de digitação (${typoItems.length})</h4>
          <p class="reconcile-section-desc">Confirme se a linha da planilha corresponde à mesma unidade já cadastrada para manter o ID e o histórico.</p>`;
        typoItems.forEach(item => {
          const suggested = allUnits.find(u => u.id === item.selectedUnitId) || (item.candidates[0] && item.candidates[0].unit);
          html += `
            <div class="reconcile-card">
              <div class="reconcile-card-head">
                <div>
                  <div class="reconcile-row-name">${escapeHTML(item.row.name)}</div>
                  <div class="reconcile-row-meta">Planilha (linha ${item.row.rowIndex}) · ${escapeHTML(item.row.polo || 'Polo não informado')}</div>
                </div>
                <span class="reconcile-badge reconcile-badge-warn">São a mesma unidade?</span>
              </div>
              ${suggested ? `<div class="reconcile-suggestion">Sugestão na base: <strong>${escapeHTML(suggested.name)}</strong> · ${escapeHTML(formatLinks(suggested))}</div>` : ''}
              <div class="reconcile-controls">
                <label class="reconcile-radio">
                  <input type="radio" name="reconcile_typo_${item.index}" ${item.decisionMode === 'link' ? 'checked' : ''} onchange="updateUnitsCsvReconcileItem(${item.index}, 'decisionMode', 'link')">
                  <span>Sim, é a mesma unidade (manter ID e histórico)</span>
                </label>
                ${item.decisionMode === 'link' ? `
                  <select class="reconcile-select" onchange="updateUnitsCsvReconcileItem(${item.index}, 'selectedUnitId', this.value)">
                    ${renderUnitOptions(item.selectedUnitId)}
                  </select>
                ` : ''}
                <label class="reconcile-radio">
                  <input type="radio" name="reconcile_typo_${item.index}" ${item.decisionMode === 'new' ? 'checked' : ''} onchange="updateUnitsCsvReconcileItem(${item.index}, 'decisionMode', 'new')">
                  <span>Não, é uma nova unidade (criar novo ID)</span>
                </label>
              </div>
            </div>`;
        });
        html += `</div>`;
      }

      if (newItems.length > 0) {
        html += `<div class="reconcile-section">
          <h4 class="reconcile-section-title">Unidades sem correspondência automática (${newItems.length})</h4>
          <p class="reconcile-section-desc">Marque o check caso seja realmente uma nova unidade da rede, ou vincule a uma unidade existente.</p>`;
        newItems.forEach(item => {
          const isResolved = item.confirmNew || Boolean(item.selectedUnitId);
          html += `
            <div class="reconcile-card ${!isResolved ? 'reconcile-card-pending' : ''}">
              <div class="reconcile-card-head">
                <div>
                  <div class="reconcile-row-name">${escapeHTML(item.row.name)}</div>
                  <div class="reconcile-row-meta">Planilha (linha ${item.row.rowIndex}) · ${escapeHTML(item.row.polo || 'Polo não informado')}</div>
                </div>
                <span class="reconcile-badge ${isResolved ? 'reconcile-badge-ok' : 'reconcile-badge-pending'}">${isResolved ? 'Definido' : 'Confirmação pendente'}</span>
              </div>
              <div class="reconcile-controls">
                <label class="reconcile-checkbox">
                  <input type="checkbox" ${item.confirmNew ? 'checked' : ''} onchange="updateUnitsCsvReconcileItem(${item.index}, 'confirmNew', this.checked)">
                  <span>Essa unidade é nova?</span>
                </label>
                ${!item.confirmNew ? `
                  <label class="reconcile-select-label">Ou vincular à unidade existente:
                    <select class="reconcile-select" onchange="updateUnitsCsvReconcileItem(${item.index}, 'selectedUnitId', this.value)">
                      ${renderUnitOptions(item.selectedUnitId)}
                    </select>
                  </label>
                ` : '<div class="reconcile-new-hint">Será criada como nova unidade com novo ID.</div>'}
              </div>
            </div>`;
        });
        html += `</div>`;
      }

      if (plan.missingExistingUnits.length > 0) {
        const unlinkedMissing = plan.missingExistingUnits.filter(u => !linkedIds.has(u.id));
        if (unlinkedMissing.length > 0) {
          html += `<div class="reconcile-section">
            <h4 class="reconcile-section-title">Unidades atuais ausentes na planilha (${unlinkedMissing.length})</h4>
            <p class="reconcile-section-desc">A sobrescrita removerá da lista ativa as unidades abaixo que não constam na planilha enviada:</p>
            <ul class="reconcile-missing-list">
              ${unlinkedMissing.map(u => `<li><strong>${escapeHTML(u.name)}</strong> · ${escapeHTML(formatLinks(u))}</li>`).join('')}
            </ul>
          </div>`;
        }
      }

      bodyEl.innerHTML = html;

      if (confirmBtn) {
        const allResolved = plan.items.every(item => item.status === 'exact' || item.confirmNew || (item.decisionMode === 'link' && Boolean(item.selectedUnitId)));
        confirmBtn.disabled = !allResolved;
      }
    }

    function applyUnitsCsvReconcile(plan) {
      if (!plan || !Array.isArray(plan.items)) return { ok: false, error: 'Plano de conciliação inválido.' };

      const existingUnits = appState.units || [];
      const usedExistingIds = new Set();

      for (const item of plan.items) {
        if (item.status !== 'exact' && !item.confirmNew && !(item.decisionMode === 'link' && item.selectedUnitId)) {
          return { ok: false, error: `Confirme se "${item.row.name}" é uma nova unidade ou vincule a uma existente.` };
        }
        if ((item.status === 'exact' || item.decisionMode === 'link') && item.selectedUnitId) {
          if (usedExistingIds.has(item.selectedUnitId)) {
            return { ok: false, error: 'Uma mesma unidade existente foi vinculada a mais de uma linha da planilha.' };
          }
          usedExistingIds.add(item.selectedUnitId);
        }
      }

      let preserved = 0;
      let created = 0;
      const nextUnits = [];

      plan.items.forEach((item, idx) => {
        const row = item.row;
        const resolvedPolo = row.polo || 'Polo Regional 1 (Norte)';
        const resolvedPoloId = typeof resolvePoloId === 'function' ? resolvePoloId(resolvedPolo) : '';

        if ((item.status === 'exact' || item.decisionMode === 'link') && item.selectedUnitId) {
          const existing = existingUnits.find(u => u.id === item.selectedUnitId);
          if (existing) {
            const nextPoloId = resolvedPoloId || existing.poloId || '';
            const aggr = typeof getSchoolClassesAggregates === 'function' ? getSchoolClassesAggregates(row.name, existing.id) : null;
            if (existing.name !== row.name) {
              propagateUnitRename(existing.id, existing.name, row.name, nextPoloId);
            }
            nextUnits.push({
              ...existing,
              name: row.name,
              polo: resolvedPolo || existing.polo,
              poloId: nextPoloId,
              address: row.address || existing.address || '',
              totalStudents: aggr ? aggr.totalStudents : (existing.totalStudents || 0),
              inclusiveStudents: aggr ? aggr.inclusiveStudents : (existing.inclusiveStudents || 0),
              totalClasses: aggr ? aggr.totalClasses : (existing.totalClasses || 0)
            });
            preserved++;
            return;
          }
        }

        const newId = typeof generateCanonicalId === 'function'
          ? generateCanonicalId('ue')
          : `ue-${Date.now()}-${idx}`;
        nextUnits.push({
          id: newId,
          name: row.name,
          polo: resolvedPolo,
          poloId: resolvedPoloId,
          address: row.address || 'Importado via planilha',
          totalStudents: 0,
          inclusiveStudents: 0,
          totalClasses: 0,
          characterizedByYear: {}
        });
        created++;
      });

      appState.units = nextUnits;
      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      saveState();
      if (typeof renderUnitsScreen === 'function') {
        renderUnitsScreen();
      }
      return { ok: true, total: nextUnits.length, preserved, created };
    }

    function confirmUnitsCsvReconcile() {
      if (!pendingUnitsCsvPlan) return;
      const result = applyUnitsCsvReconcile(pendingUnitsCsvPlan);
      if (!result.ok) {
        showToast(result.error, 'error');
        return;
      }
      closeUnitsCsvReconcileModal();
      showToast(`Base sobrescrita: ${result.total} UE(s) (${result.preserved} preservada(s), ${result.created} nova(s)).`);
    }

    // --- CARACTERIZAÇÃO DA ESCOLA (PILAR 14) ---
    function saveSchoolCharacterization() {
      const user = getCurrentUser();
      const schoolName = user.school;
      const unit = (appState.units || []).find(u => u.name === schoolName);
      if (!unit) {
        showToast('Unidade escolar não encontrada.');
        return;
      }

      const totalStud = parseInt(document.getElementById('coordUnitTotalStudents')?.value, 10);
      const inclStud = parseInt(document.getElementById('coordUnitInclusiveStudents')?.value, 10);
      const totClasses = parseInt(document.getElementById('coordUnitTotalClasses')?.value, 10);
      const address = document.getElementById('coordUnitAddress')?.value.trim();

      if (!isNaN(totalStud)) unit.totalStudents = totalStud;
      if (!isNaN(inclStud)) unit.inclusiveStudents = inclStud;
      if (!isNaN(totClasses)) unit.totalClasses = totClasses;
      if (address !== undefined) unit.address = address;

      saveState();
      renderUnitsScreen();
      showToast(`Caracterização do ${schoolName} salva com sucesso!`);
    }

    // --- GESTÃO DESCENTRALIZADA DE TURMAS (PILAR 14) ---
    // Helpers de controle de modo do painel analítico de turmas
    function setClassesCharView(mode) {
      const panel = document.getElementById('characterizationFilterPanel');
      if (panel) {
        panel.dataset.viewMode = mode;
        renderClassesScreen();
      }
    }

    function setClassesCharPolo(poloName) {
      const panel = document.getElementById('characterizationFilterPanel');
      if (panel) {
        panel.dataset.selectedPolo = poloName;
        renderClassesScreen();
      }
    }

    function setClassesCharSchool(schoolName) {
      const panel = document.getElementById('characterizationFilterPanel');
      if (panel) {
        panel.dataset.selectedSchool = schoolName;
        renderClassesScreen();
      }
    }

    function setClassesCharClass(classId) {
      const panel = document.getElementById('characterizationFilterPanel');
      if (panel) {
        panel.dataset.viewMode = 'class';
        panel.dataset.selectedClassId = classId;
        renderClassesScreen();
      }
    }

    function renderClassesScreen() {
      const user = getCurrentUser();
      const tbody = document.getElementById('classesTableBody');
      if (!tbody) return;
      tbody.innerHTML = '';

      const filterCard = document.getElementById('classesFilterCard');
      const schoolFilterSelect = document.getElementById('classesFilterSchool');
      const searchInput = document.getElementById('classesFilterSearch');
      const filterSearch = (searchInput ? searchInput.value : '').trim().toLowerCase();
      const charPanel = document.getElementById('characterizationFilterPanel');

      let targetSchool = 'ALL';

      if (user.roleKey === 'coordenador') {
        if (filterCard) filterCard.style.display = 'none';
        targetSchool = user.school;
        const title = document.getElementById('classesViewTitle');
        const subtitle = document.getElementById('classesViewSubtitle');
        if (title) title.innerText = `Turmas & Regência · ${user.school}`;
        if (subtitle) {
          subtitle.innerText = '';
          subtitle.style.display = 'none';
        }
      } else if (user.roleKey === 'formador') {
        if (filterCard) filterCard.style.display = 'block';
        const formadorUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school).map(u => u.name);
        if (schoolFilterSelect) {
          const userCacheKey = `${user.name}|${user.school}`;
          if (schoolFilterSelect.dataset.populatedFor !== userCacheKey) {
            schoolFilterSelect.innerHTML = '<option value="ALL">Todas as UEs do Polo</option>';
            formadorUnits.forEach(uName => {
              const opt = document.createElement('option');
              opt.value = uName;
              opt.text = uName;
              schoolFilterSelect.appendChild(opt);
            });
            schoolFilterSelect.dataset.populatedFor = userCacheKey;
          }
          targetSchool = schoolFilterSelect.value;
        }
      } else if (isNucleoEI(user)) {
        if (filterCard) filterCard.style.display = 'block';
        if (schoolFilterSelect) {
          if (schoolFilterSelect.dataset.populatedFor !== 'nucleo') {
            schoolFilterSelect.innerHTML = '<option value="ALL">Todas as Unidades Escolares da Rede</option>';
            (appState.units || []).forEach(u => {
              const opt = document.createElement('option');
              opt.value = u.name;
              opt.text = u.name;
              schoolFilterSelect.appendChild(opt);
            });
            schoolFilterSelect.dataset.populatedFor = 'nucleo';
          }
          targetSchool = schoolFilterSelect.value;
        }
      }

      // --- RENDERIZAÇÃO DO PAINEL ANALÍTICO DE CARACTERIZAÇÃO MULTINÍVEL ---
      if (charPanel) {
        const activeViewMode = charPanel.dataset.viewMode || 'aggregated';

        if (user.roleKey === 'coordenador') {
          charPanel.innerHTML = '';
          charPanel.style.display = 'none';
        } else if (user.roleKey === 'formador') {
          charPanel.style.display = '';
          const poloName = user.school;
          const poloUnits = (appState.units || []).filter(u => u.polo === poloName || u.name === poloName).map(u => u.name);
          const poloAgg = getPoloClassesAggregates(poloName);

          const selectedSchoolName = charPanel.dataset.selectedSchool || (poloUnits[0] || '');
          const schoolAgg = getSchoolClassesAggregates(selectedSchoolName);
          const poloClasses = (appState.classes || []).filter(c => poloUnits.includes(c.school));
          const selectedClassId = charPanel.dataset.selectedClassId || (poloClasses[0] ? poloClasses[0].id : '');
          const currentClass = poloClasses.find(c => c.id === selectedClassId) || poloClasses[0];

          let kpiContent = '';
          if (activeViewMode === 'class' && currentClass) {
            const clsTot = typeof currentClass.totalStudents === 'number' ? currentClass.totalStudents : 20;
            const clsInc = typeof currentClass.inclusiveStudents === 'number' ? currentClass.inclusiveStudents : 0;
            const clsReg = Math.max(0, clsTot - clsInc);

            kpiContent = `
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(0, 1fr)); gap:10px; margin-top:12px;">
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos na turma</div>
                  <div class="stat-value-hallmark accent">${clsTot}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">${currentClass.school}</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Diversidade Funcional</div>
                  <div class="stat-value-hallmark active">${clsInc}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">${clsInc > 0 ? 'Diversidade Funcional' : 'Sem Diversidade Funcional'}</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos regulares</div>
                  <div class="stat-value-hallmark" style="color:var(--text-secondary);">${clsReg}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Sem necessidades especiais</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Regência / turno</div>
                  <div style="font-size:12px; font-weight:700; color:var(--primary-dark); margin-top:6px;">${currentClass.shift || 'Parcial'}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">${currentClass.stage || 'Educação Infantil'}</div>
                </div>
              </div>
            `;
          } else if (activeViewMode === 'school') {
            kpiContent = `
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(0, 1fr)); gap:10px; margin-top:12px;">
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos na UE</div>
                  <div class="stat-value-hallmark accent">${schoolAgg.totalStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Soma de ${schoolAgg.totalClasses} turmas</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Diversidade Funcional</div>
                  <div class="stat-value-hallmark active">${schoolAgg.inclusiveStudents} <span style="font-size:11px; font-weight:600; color:var(--text-secondary);">(${schoolAgg.inclusionRate}%)</span></div>
                  <div style="font-size:10px; color:var(--text-secondary);">Alunos com Diversidade Funcional na UE</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos regulares</div>
                  <div class="stat-value-hallmark" style="color:var(--text-secondary);">${schoolAgg.regularStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Sem necessidades especiais</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Turmas / docentes</div>
                  <div class="stat-value-hallmark purple">${schoolAgg.totalClasses}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">${schoolAgg.teachersCount} docente(s)</div>
                </div>
              </div>
            `;
          } else {
            // Consolidado do Polo
            kpiContent = `
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(0, 1fr)); gap:10px; margin-top:12px;">
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Total de alunos (polo)</div>
                  <div class="stat-value-hallmark accent">${poloAgg.totalStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Soma das turmas do polo</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Diversidade Funcional</div>
                  <div class="stat-value-hallmark active">${poloAgg.inclusiveStudents} <span style="font-size:11px; font-weight:600; color:var(--text-secondary);">(${poloAgg.inclusionRate}%)</span></div>
                  <div style="font-size:10px; color:var(--text-secondary);">Total Diversidade Funcional no Polo</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos regulares</div>
                  <div class="stat-value-hallmark" style="color:var(--text-secondary);">${poloAgg.regularStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Sem necessidades especiais</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">UEs / turmas</div>
                  <div class="stat-value-hallmark purple">${poloAgg.totalUnits} <span style="font-size:11px; font-weight:600; color:var(--text-secondary);">(${poloAgg.totalClasses} turmas)</span></div>
                  <div style="font-size:10px; color:var(--text-secondary);">Estrutura do Polo</div>
                </div>
              </div>
            `;
          }

          charPanel.innerHTML = `
            <div class="card" style="padding:14px; background:#F8FAFC; border:1px solid var(--border);">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div>
                  <strong style="font-size:13px; color:var(--primary-dark);">Caracterização Multinível · ${poloName}</strong>
                </div>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <div class="btn-group" style="display:inline-flex; border:1px solid var(--border); border-radius:8px; overflow:hidden;">
                    <button class="btn btn-secondary ${activeViewMode === 'aggregated' ? 'active' : ''}" style="font-size:11px; padding:4px 10px; border:none; ${activeViewMode === 'aggregated' ? 'background:var(--primary); color:#FFF;' : ''}" onclick="setClassesCharView('aggregated')">
                      Consolidado do Polo
                    </button>
                    <button class="btn btn-secondary ${activeViewMode === 'school' ? 'active' : ''}" style="font-size:11px; padding:4px 10px; border:none; ${activeViewMode === 'school' ? 'background:var(--primary); color:#FFF;' : ''}" onclick="setClassesCharView('school')">
                      Por Unidade Escolar
                    </button>
                    <button class="btn btn-secondary ${activeViewMode === 'class' ? 'active' : ''}" style="font-size:11px; padding:4px 10px; border:none; ${activeViewMode === 'class' ? 'background:var(--primary); color:#FFF;' : ''}" onclick="setClassesCharView('class')">
                      Especificar por Turma
                    </button>
                  </div>
                  ${activeViewMode === 'school' ? `
                    <select class="form-select" style="font-size:11px; padding:4px 8px; width:auto;" onchange="setClassesCharSchool(this.value)">
                      ${poloUnits.map(u => `<option value="${u}" ${u === selectedSchoolName ? 'selected' : ''}>${u}</option>`).join('')}
                    </select>
                  ` : ''}
                  ${activeViewMode === 'class' ? `
                    <select class="form-select" style="font-size:11px; padding:4px 8px; width:auto;" onchange="setClassesCharClass(this.value)">
                      ${poloClasses.map(c => `<option value="${c.id}" ${c.id === (currentClass ? currentClass.id : '') ? 'selected' : ''}>${c.name} (${c.school})</option>`).join('')}
                    </select>
                  ` : ''}
                </div>
              </div>
              ${kpiContent}
            </div>
          `;
        } else if (isNucleoEI(user)) {
          charPanel.style.display = '';
          // Núcleo de EI: Agregado da Rede Municipal / Polo / UE / Turma
          const netAgg = getNetworkClassesAggregates();
          const allPolos = getAllPolosList();
          const selectedPolo = charPanel.dataset.selectedPolo || (allPolos[0] || 'Polo Regional 1 (Norte)');
          const poloAgg = getPoloClassesAggregates(selectedPolo);

          const allUnits = (appState.units || []).map(u => u.name);
          const selectedSchoolName = charPanel.dataset.selectedSchool || (allUnits[0] || '');
          const schoolAgg = getSchoolClassesAggregates(selectedSchoolName);

          const allClasses = appState.classes || [];
          const selectedClassId = charPanel.dataset.selectedClassId || (allClasses[0] ? allClasses[0].id : '');
          const currentClass = allClasses.find(c => c.id === selectedClassId) || allClasses[0];

          let kpiContent = '';
          if (activeViewMode === 'class' && currentClass) {
            const clsTot = typeof currentClass.totalStudents === 'number' ? currentClass.totalStudents : 20;
            const clsInc = typeof currentClass.inclusiveStudents === 'number' ? currentClass.inclusiveStudents : 0;
            const clsReg = Math.max(0, clsTot - clsInc);

            kpiContent = `
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(0, 1fr)); gap:10px; margin-top:12px;">
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos na turma</div>
                  <div class="stat-value-hallmark accent">${clsTot}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">${currentClass.school}</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Diversidade Funcional</div>
                  <div class="stat-value-hallmark active">${clsInc}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">${clsInc > 0 ? 'Diversidade Funcional' : 'Sem Diversidade Funcional'}</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos regulares</div>
                  <div class="stat-value-hallmark" style="color:var(--text-secondary);">${clsReg}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Sem necessidades especiais</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Regência / turno</div>
                  <div style="font-size:12px; font-weight:700; color:var(--primary-dark); margin-top:6px;">${currentClass.shift || 'Parcial'}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">${currentClass.stage || 'Educação Infantil'}</div>
                </div>
              </div>
            `;
          } else if (activeViewMode === 'school') {
            kpiContent = `
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(0, 1fr)); gap:10px; margin-top:12px;">
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos na UE</div>
                  <div class="stat-value-hallmark accent">${schoolAgg.totalStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Soma de ${schoolAgg.totalClasses} turmas</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Diversidade Funcional</div>
                  <div class="stat-value-hallmark active">${schoolAgg.inclusiveStudents} <span style="font-size:11px; font-weight:600; color:var(--text-secondary);">(${schoolAgg.inclusionRate}%)</span></div>
                  <div style="font-size:10px; color:var(--text-secondary);">Total Diversidade Funcional na escola</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos regulares</div>
                  <div class="stat-value-hallmark" style="color:var(--text-secondary);">${schoolAgg.regularStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Sem necessidades especiais</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Turmas / docentes</div>
                  <div class="stat-value-hallmark purple">${schoolAgg.totalClasses}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">${schoolAgg.teachersCount} docente(s)</div>
                </div>
              </div>
            `;
          } else if (activeViewMode === 'polo') {
            kpiContent = `
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(0, 1fr)); gap:10px; margin-top:12px;">
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos no polo</div>
                  <div class="stat-value-hallmark accent">${poloAgg.totalStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Soma das turmas</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Diversidade Funcional</div>
                  <div class="stat-value-hallmark active">${poloAgg.inclusiveStudents} <span style="font-size:11px; font-weight:600; color:var(--text-secondary);">(${poloAgg.inclusionRate}%)</span></div>
                  <div style="font-size:10px; color:var(--text-secondary);">Total Diversidade Funcional no Polo</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos regulares</div>
                  <div class="stat-value-hallmark" style="color:var(--text-secondary);">${poloAgg.regularStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Sem necessidades especiais</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">UEs / turmas</div>
                  <div class="stat-value-hallmark purple">${poloAgg.totalUnits} <span style="font-size:11px; font-weight:600; color:var(--text-secondary);">(${poloAgg.totalClasses} turmas)</span></div>
                  <div style="font-size:10px; color:var(--text-secondary);">Estrutura do Polo</div>
                </div>
              </div>
            `;
          } else {
            // Agregado da Rede Municipal
            kpiContent = `
              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(0, 1fr)); gap:10px; margin-top:12px;">
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Total geral da rede</div>
                  <div class="stat-value-hallmark accent">${netAgg.totalStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Crianças matriculadas</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Diversidade Funcional</div>
                  <div class="stat-value-hallmark active">${netAgg.inclusiveStudents} <span style="font-size:11px; font-weight:600; color:var(--text-secondary);">(${netAgg.inclusionRate}%)</span></div>
                  <div style="font-size:10px; color:var(--text-secondary);">Crianças com Diversidade Funcional</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Alunos regulares</div>
                  <div class="stat-value-hallmark" style="color:var(--text-secondary);">${netAgg.regularStudents}</div>
                  <div style="font-size:10px; color:var(--text-secondary);">Sem necessidades especiais</div>
                </div>
                <div class="stat-box-hallmark">
                  <div class="stat-label-hallmark">Estrutura da rede</div>
                  <div class="stat-value-hallmark purple">${netAgg.totalUnits} UEs <span style="font-size:11px; font-weight:600; color:var(--text-secondary);">(${netAgg.totalClasses} turmas)</span></div>
                  <div style="font-size:10px; color:var(--text-secondary);">Rede Municipal de Patos</div>
                </div>
              </div>
            `;
          }

          charPanel.innerHTML = `
            <div class="card" style="padding:14px; background:#F8FAFC; border:1px solid var(--border);">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div>
                  <strong style="font-size:13px; color:var(--primary-dark);">Caracterização da Educação Infantil · Visão Agregada da Rede</strong>
                </div>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <div class="btn-group" style="display:inline-flex; border:1px solid var(--border); border-radius:8px; overflow:hidden;">
                    <button class="btn btn-secondary ${activeViewMode === 'aggregated' ? 'active' : ''}" style="font-size:11px; padding:4px 10px; border:none; ${activeViewMode === 'aggregated' ? 'background:var(--primary); color:#FFF;' : ''}" onclick="setClassesCharView('aggregated')">
                      Agregado da Rede
                    </button>
                    <button class="btn btn-secondary ${activeViewMode === 'polo' ? 'active' : ''}" style="font-size:11px; padding:4px 10px; border:none; ${activeViewMode === 'polo' ? 'background:var(--primary); color:#FFF;' : ''}" onclick="setClassesCharView('polo')">
                      Por Polo
                    </button>
                    <button class="btn btn-secondary ${activeViewMode === 'school' ? 'active' : ''}" style="font-size:11px; padding:4px 10px; border:none; ${activeViewMode === 'school' ? 'background:var(--primary); color:#FFF;' : ''}" onclick="setClassesCharView('school')">
                      Por UE
                    </button>
                    <button class="btn btn-secondary ${activeViewMode === 'class' ? 'active' : ''}" style="font-size:11px; padding:4px 10px; border:none; ${activeViewMode === 'class' ? 'background:var(--primary); color:#FFF;' : ''}" onclick="setClassesCharView('class')">
                      Especificar por Turma
                    </button>
                  </div>
                  ${activeViewMode === 'polo' ? `
                    <select class="form-select" style="font-size:11px; padding:4px 8px; width:auto;" onchange="setClassesCharPolo(this.value)">
                      ${allPolos.map(p => `<option value="${p}" ${p === selectedPolo ? 'selected' : ''}>${p}</option>`).join('')}
                    </select>
                  ` : ''}
                  ${activeViewMode === 'school' ? `
                    <select class="form-select" style="font-size:11px; padding:4px 8px; width:auto;" onchange="setClassesCharSchool(this.value)">
                      ${allUnits.map(u => `<option value="${u}" ${u === selectedSchoolName ? 'selected' : ''}>${u}</option>`).join('')}
                    </select>
                  ` : ''}
                  ${activeViewMode === 'class' ? `
                    <select class="form-select" style="font-size:11px; padding:4px 8px; width:auto;" onchange="setClassesCharClass(this.value)">
                      ${allClasses.map(c => `<option value="${c.id}" ${c.id === (currentClass ? currentClass.id : '') ? 'selected' : ''}>${c.name} (${c.school})</option>`).join('')}
                    </select>
                  ` : ''}
                </div>
              </div>
              ${kpiContent}
            </div>
          `;
        }
      }

      // Obter turmas
      let classesToRender = [];
      if (user.roleKey === 'coordenador') {
        classesToRender = getClassesForSchool(user.school);
      } else if (user.roleKey === 'formador') {
        const formadorUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school).map(u => u.name);
        if (targetSchool === 'ALL') {
          formadorUnits.forEach(uName => {
            classesToRender = classesToRender.concat(getClassesForSchool(uName));
          });
        } else {
          classesToRender = getClassesForSchool(targetSchool);
        }
      } else {
        if (targetSchool === 'ALL') {
          (appState.units || []).forEach(u => {
            classesToRender = classesToRender.concat(getClassesForSchool(u.name));
          });
        } else {
          classesToRender = getClassesForSchool(targetSchool);
        }
      }

      // Deduplicar por id
      const seenIds = new Set();
      classesToRender = classesToRender.filter(c => {
        if (seenIds.has(c.id)) return false;
        seenIds.add(c.id);
        return true;
      });

      if (filterSearch) {
        classesToRender = classesToRender.filter(c => 
          c.name.toLowerCase().includes(filterSearch) || 
          (c.stage && c.stage.toLowerCase().includes(filterSearch)) ||
          (c.school && c.school.toLowerCase().includes(filterSearch)) ||
          (Array.isArray(c.teachers) && c.teachers.some(t => t.toLowerCase().includes(filterSearch)))
        );
      }

      if (classesToRender.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-secondary); padding:24px;">Nenhuma turma encontrada. Clique em "+ Cadastrar Nova Turma" para adicionar.</td></tr>`;
        return;
      }

      classesToRender.forEach(cls => {
        const isIntegral = (cls.shift || '').toLowerCase().includes('integral');
        const jornadaBadge = isIntegral 
          ? `<span class="badge-hallmark-purple">Tempo Integral</span>`
          : `<span class="badge-hallmark-accent">Tempo Parcial</span>`;

        let turnoBadge = `<span class="badge-hallmark-neutral">${cls.shift || 'Não definido'}</span>`;
        if (isIntegral) {
          turnoBadge = `<span class="badge-hallmark-active">Manhã + Tarde</span>`;
        }

        const totStudents = typeof cls.totalStudents === 'number' ? cls.totalStudents : 20;
        const incStudents = typeof cls.inclusiveStudents === 'number' ? cls.inclusiveStudents : 0;
        const incBadge = incStudents > 0 
          ? `<span class="badge-hallmark-active">${incStudents} Diversidade Funcional</span>`
          : `<span style="color:var(--text-secondary); font-size:12px;">0</span>`;

        let teachersDisplay = '';
        if (isIntegral && (cls.teachersMorning || cls.teachersAfternoon)) {
          const mList = (cls.teachersMorning && cls.teachersMorning.length > 0) ? cls.teachersMorning.join(', ') : 'A definir';
          const aList = (cls.teachersAfternoon && cls.teachersAfternoon.length > 0) ? cls.teachersAfternoon.join(', ') : 'A definir';
          teachersDisplay = `
            <div style="font-size:11px; line-height:1.4;">
              <div><strong style="color:var(--text-primary);">Manhã:</strong> ${mList}</div>
              <div><strong style="color:var(--text-primary);">Tarde:</strong> ${aList}</div>
            </div>
          `;
        } else {
          const tList = (Array.isArray(cls.teachers) && cls.teachers.length > 0) ? cls.teachers.join(', ') : '<span style="color:var(--text-secondary); font-style:italic;">Nenhum regente alocado</span>';
          teachersDisplay = `<div style="font-size:12px; font-weight:600; color:var(--text-primary);">${tList}</div>`;
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td data-label="Turma / Etapa">
            <strong style="color:var(--primary-dark); font-size:13px;">${cls.name}</strong><br>
            ${formatStageBadge(cls)}
          </td>
          <td data-label="Unidade Escolar" style="font-size:12px;">${cls.school}</td>
          <td data-label="Alunos (Total)" style="font-size:13px; font-weight:700; color:var(--badge-accent-ink);">${totStudents} alunos</td>
          <td data-label="Necessidades Especiais">${incBadge}</td>
          <td data-label="Jornada Escolar">${jornadaBadge}</td>
          <td data-label="Turno">${turnoBadge}</td>
          <td data-label="Docentes Regentes">${teachersDisplay}</td>
          <td data-label="Ações" style="text-align:center; white-space:nowrap;">
            <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px; margin-right:4px;" onclick="openEditClassModal('${cls.id}')">Editar</button>
            <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px; color:var(--red);" onclick="deleteClass('${cls.id}')">Excluir</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }

    function onClassStageChange() {
      const stageSelect = document.getElementById('classEditorStage');
      const multiGroup = document.getElementById('groupClassMultiStageDetails');
      if (!stageSelect || !multiGroup) return;

      const isMulti = stageSelect.value === 'Turma Multietapa (Multiada)';
      multiGroup.style.display = isMulti ? 'block' : 'none';
    }

    function openAddClassModal() {
      const user = getCurrentUser();
      if (isNucleoEI(user)) {
        showToast('Acesso restrito: A coordenadora do Núcleo de EI não gerencia turmas de UEs diretamente. A gestão de turmas é descentralizada na Coordenadora Pedagógica da unidade.');
        return;
      }
      document.getElementById('modalClassEditorTitle').innerText = 'Cadastrar Nova Turma';
      document.getElementById('editClassId').value = '';
      document.getElementById('classEditorName').value = '';
      document.getElementById('classEditorStage').value = '4 anos a 4 anos e 11 meses (Pré-escola 1)';
      
      // Limpa checkboxes de multietapa
      document.querySelectorAll('input[name="classMultiStage"]').forEach(cb => cb.checked = false);
      onClassStageChange();

      document.getElementById('classEditorShiftType').value = 'parcial';
      document.getElementById('classEditorShiftPeriod').value = 'Tempo Parcial (Matutino)';
      const totInput = document.getElementById('classEditorTotalStudents');
      const incInput = document.getElementById('classEditorInclusiveStudents');
      if (totInput) totInput.value = '25';
      if (incInput) incInput.value = '0';
      document.getElementById('btnDeleteClassEditor').style.display = 'none';

      const schoolSelect = document.getElementById('classEditorSchool');
      const groupSchool = document.getElementById('groupClassSchool');
      schoolSelect.innerHTML = '';

      if (user.roleKey === 'coordenador') {
        if (groupSchool) groupSchool.style.display = 'none';
        const opt = document.createElement('option');
        opt.value = user.school;
        opt.text = user.school;
        schoolSelect.appendChild(opt);
        schoolSelect.value = user.school;
      } else if (user.roleKey === 'formador') {
        if (groupSchool) groupSchool.style.display = 'block';
        const formadorUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school);
        formadorUnits.forEach(u => {
          const opt = document.createElement('option');
          opt.value = u.name;
          opt.text = u.name;
          schoolSelect.appendChild(opt);
        });
      } else {
        if (groupSchool) groupSchool.style.display = 'block';
        (appState.units || []).forEach(u => {
          const opt = document.createElement('option');
          opt.value = u.name;
          opt.text = u.name;
          schoolSelect.appendChild(opt);
        });
      }

      onClassShiftTypeChange();
      populateClassEditorTeachers();
      document.getElementById('modalClassEditor').classList.add('active');
    }

    function openEditClassModal(classId) {
      const user = getCurrentUser();
      if (isNucleoEI(user)) {
        showToast('Acesso restrito: A coordenadora do Núcleo de EI não gerencia turmas de UEs diretamente. A gestão de turmas é descentralizada na Coordenadora Pedagógica da unidade.');
        return;
      }
      const cls = (appState.classes || []).find(c => c.id === classId);
      if (!cls) {
        showToast('Turma não encontrada.');
        return;
      }

      // Restrição estrita de escopo
      if (user.roleKey === 'coordenador' && cls.school !== user.school) {
        showToast('Acesso negado: você só pode gerenciar turmas da sua escola.');
        return;
      }

      document.getElementById('modalClassEditorTitle').innerText = `Editar Turma: ${cls.name}`;
      document.getElementById('editClassId').value = cls.id;
      document.getElementById('classEditorName').value = cls.name;
      
      // Normalização e atribuição da etapa canônica
      const normalizedStage = normalizeStageName(cls.stage);
      document.getElementById('classEditorStage').value = normalizedStage;

      // Preenchimento de checkboxes multietapa
      const isMulti = normalizedStage === 'Turma Multietapa (Multiada)';
      const multiStages = Array.isArray(cls.multiStages) ? cls.multiStages : [];
      document.querySelectorAll('input[name="classMultiStage"]').forEach(cb => {
        cb.checked = isMulti && multiStages.includes(cb.value);
      });
      onClassStageChange();
      
      const isIntegral = (cls.shift || '').toLowerCase().includes('integral');
      document.getElementById('classEditorShiftType').value = isIntegral ? 'integral' : 'parcial';
      if (!isIntegral && cls.shift) {
        document.getElementById('classEditorShiftPeriod').value = cls.shift;
      }

      const totInput = document.getElementById('classEditorTotalStudents');
      const incInput = document.getElementById('classEditorInclusiveStudents');
      if (totInput) totInput.value = typeof cls.totalStudents === 'number' ? cls.totalStudents : 20;
      if (incInput) incInput.value = typeof cls.inclusiveStudents === 'number' ? cls.inclusiveStudents : 0;

      const schoolSelect = document.getElementById('classEditorSchool');
      const groupSchool = document.getElementById('groupClassSchool');
      schoolSelect.innerHTML = '';

      if (user.roleKey === 'coordenador') {
        if (groupSchool) groupSchool.style.display = 'none';
        const opt = document.createElement('option');
        opt.value = user.school;
        opt.text = user.school;
        schoolSelect.appendChild(opt);
        schoolSelect.value = user.school;
      } else if (user.roleKey === 'formador') {
        if (groupSchool) groupSchool.style.display = 'block';
        const formadorUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school);
        formadorUnits.forEach(u => {
          const opt = document.createElement('option');
          opt.value = u.name;
          opt.text = u.name;
          if (u.name === cls.school) opt.selected = true;
          schoolSelect.appendChild(opt);
        });
      } else {
        if (groupSchool) groupSchool.style.display = 'block';
        (appState.units || []).forEach(u => {
          const opt = document.createElement('option');
          opt.value = u.name;
          opt.text = u.name;
          if (u.name === cls.school) opt.selected = true;
          schoolSelect.appendChild(opt);
        });
      }

      onClassShiftTypeChange();
      populateClassEditorTeachers(cls);
      document.getElementById('btnDeleteClassEditor').style.display = 'inline-block';
      document.getElementById('modalClassEditor').classList.add('active');
    }

    function closeClassEditorModal() {
      document.getElementById('modalClassEditor').classList.remove('active');
    }

    function onClassShiftTypeChange() {
      const shiftType = document.getElementById('classEditorShiftType').value;
      const groupShiftDetail = document.getElementById('groupClassShiftDetail');
      const groupTeachersSingle = document.getElementById('groupTeachersSingle');
      const groupTeachersIntegral = document.getElementById('groupTeachersIntegral');

      if (shiftType === 'integral') {
        if (groupShiftDetail) groupShiftDetail.style.display = 'none';
        if (groupTeachersSingle) groupTeachersSingle.style.display = 'none';
        if (groupTeachersIntegral) groupTeachersIntegral.style.display = 'block';
      } else {
        if (groupShiftDetail) groupShiftDetail.style.display = 'block';
        if (groupTeachersSingle) groupTeachersSingle.style.display = 'block';
        if (groupTeachersIntegral) groupTeachersIntegral.style.display = 'none';
      }
    }

    function onClassEditorSchoolChange() {
      populateClassEditorTeachers();
    }

    function populateClassEditorTeachers(existingClass = null) {
      const school = document.getElementById('classEditorSchool').value;
      const teachers = (appState.teamMembers || []).filter(m => m.school === school && m.roleKey === 'professora');

      const singleContainer = document.getElementById('classEditorTeachersList');
      const morningContainer = document.getElementById('classEditorTeachersMorningList');
      const afternoonContainer = document.getElementById('classEditorTeachersAfternoonList');

      if (!singleContainer || !morningContainer || !afternoonContainer) return;

      if (teachers.length === 0) {
        const emptyMsg = '<div style="font-size:12px; color:var(--text-secondary); font-style:italic;">Nenhuma professora cadastrada nesta unidade escolar.</div>';
        singleContainer.innerHTML = emptyMsg;
        morningContainer.innerHTML = emptyMsg;
        afternoonContainer.innerHTML = emptyMsg;
        return;
      }

      // 1. Single Shift Checkboxes
      singleContainer.innerHTML = teachers.map(t => {
        const checked = existingClass && Array.isArray(existingClass.teachers) && existingClass.teachers.includes(t.name) ? 'checked' : '';
        return `
          <label style="display:flex; align-items:center; gap:8px; font-size:13px; cursor:pointer;">
            <input type="checkbox" name="classTeacherSingle" value="${t.name}" ${checked}>
            <span>${t.name}</span>
          </label>
        `;
      }).join('');

      // 2. Morning Shift Checkboxes
      morningContainer.innerHTML = teachers.map(t => {
        const checked = existingClass && Array.isArray(existingClass.teachersMorning) && existingClass.teachersMorning.includes(t.name) ? 'checked' : '';
        return `
          <label style="display:flex; align-items:center; gap:8px; font-size:13px; cursor:pointer;">
            <input type="checkbox" name="classTeacherMorning" value="${t.name}" ${checked}>
            <span>${t.name}</span>
          </label>
        `;
      }).join('');

      // 3. Afternoon Shift Checkboxes
      afternoonContainer.innerHTML = teachers.map(t => {
        const checked = existingClass && Array.isArray(existingClass.teachersAfternoon) && existingClass.teachersAfternoon.includes(t.name) ? 'checked' : '';
        return `
          <label style="display:flex; align-items:center; gap:8px; font-size:13px; cursor:pointer;">
            <input type="checkbox" name="classTeacherAfternoon" value="${t.name}" ${checked}>
            <span>${t.name}</span>
          </label>
        `;
      }).join('');
    }

    function saveClassEditor() {
      const user = getCurrentUser();
      if (isNucleoEI(user)) {
        showToast('Acesso restrito: Apenas a Coordenadora Pedagógica da Unidade Escolar pode cadastrar ou alterar turmas.');
        return;
      }
      const id = document.getElementById('editClassId').value;
      const school = document.getElementById('classEditorSchool').value;
      const name = document.getElementById('classEditorName').value.trim();
      const stage = document.getElementById('classEditorStage').value;
      const isMultiStage = stage === 'Turma Multietapa (Multiada)';
      let finalMultiStages = [];

      if (isMultiStage) {
        document.querySelectorAll('input[name="classMultiStage"]:checked').forEach(cb => {
          finalMultiStages.push(cb.value);
        });
        if (finalMultiStages.length === 0) {
          showToast('Atenção: Para turmas multietapa, selecione ao menos uma faixa etária atendida.');
          return;
        }
      }

      const shiftType = document.getElementById('classEditorShiftType').value;
      const shiftPeriod = document.getElementById('classEditorShiftPeriod').value;
      const totalStudents = parseInt(document.getElementById('classEditorTotalStudents')?.value, 10);
      const inclusiveStudents = parseInt(document.getElementById('classEditorInclusiveStudents')?.value, 10);

      if (!name) {
        showToast('Por favor, informe o nome da turma.');
        return;
      }
      if (isNaN(totalStudents) || totalStudents < 1) {
        showToast('Informe o total de alunos matriculados na turma (mínimo 1).');
        return;
      }
      if (isNaN(inclusiveStudents) || inclusiveStudents < 0) {
        showToast('O número de alunos com necessidades especiais deve ser 0 ou superior.');
        return;
      }
      if (inclusiveStudents > totalStudents) {
        showToast(`Inconsistência: O número de alunos com necessidades especiais (${inclusiveStudents}) não pode ser maior que o total de alunos da turma (${totalStudents}).`);
        return;
      }

      let finalShift = 'Tempo Parcial (Matutino)';
      let finalTeachers = [];
      let finalMorning = [];
      let finalAfternoon = [];

      if (shiftType === 'integral') {
        finalShift = 'Tempo Integral';
        document.querySelectorAll('input[name="classTeacherMorning"]:checked').forEach(cb => finalMorning.push(cb.value));
        document.querySelectorAll('input[name="classTeacherAfternoon"]:checked').forEach(cb => finalAfternoon.push(cb.value));
        finalTeachers = Array.from(new Set([...finalMorning, ...finalAfternoon]));
      } else {
        finalShift = shiftPeriod;
        document.querySelectorAll('input[name="classTeacherSingle"]:checked').forEach(cb => finalTeachers.push(cb.value));
      }

      // =========================================================================
      // PILAR 17: VALIDAÇÃO INTELIGENTE ANTI-COLISÃO DE TURNOS DOCENTES
      // Permite múltiplas matrículas, dobra e contratos duplos em turnos opostos.
      // Bloqueia unicamente a colisão no MESMO turno (ex: Matutino + Matutino).
      // =========================================================================
      const currentYear = appState.selectedAcademicYear || '2026';
      const otherClasses = (appState.classes || []).filter(c => 
        c.id !== id && 
        (c.academicYear || '2026') === currentYear
      );

      // Helper para identificar o turno normalizado de uma turma
      function getClassShifts(clsObj) {
        const s = (clsObj.shift || '').toLowerCase();
        if (s.includes('integral')) {
          return { isIntegral: true, morning: true, afternoon: true };
        }
        if (s.includes('vespertino') || s.includes('tarde')) {
          return { isIntegral: false, morning: false, afternoon: true };
        }
        return { isIntegral: false, morning: true, afternoon: false };
      }

      const targetShifts = getClassShifts({ shift: finalShift });

      // Validação para cada docente selecionado na turma em edição
      for (const tName of finalTeachers) {
        // Se a turma sendo salva possui turno matutino, verifica se a docente já leciona na manhã
        const isSelectedInMorning = targetShifts.isIntegral 
          ? (Array.isArray(finalMorning) && finalMorning.includes(tName))
          : targetShifts.morning;

        const isSelectedInAfternoon = targetShifts.isIntegral 
          ? (Array.isArray(finalAfternoon) && finalAfternoon.includes(tName))
          : targetShifts.afternoon;

        for (const oc of otherClasses) {
          const ocShifts = getClassShifts(oc);
          const inOcMorning = ocShifts.isIntegral 
            ? (Array.isArray(oc.teachersMorning) && oc.teachersMorning.includes(tName))
            : (ocShifts.morning && Array.isArray(oc.teachers) && oc.teachers.includes(tName));

          const inOcAfternoon = ocShifts.isIntegral 
            ? (Array.isArray(oc.teachersAfternoon) && oc.teachersAfternoon.includes(tName))
            : (ocShifts.afternoon && Array.isArray(oc.teachers) && oc.teachers.includes(tName));

          if (isSelectedInMorning && inOcMorning) {
            showToast(`Colisão de horário: A docente "${tName}" já está alocada no turno Matutino na turma "${oc.name}" (${oc.school}). Não é permitida alocação simultânea no mesmo turno.`);
            return;
          }

          if (isSelectedInAfternoon && inOcAfternoon) {
            showToast(`Colisão de horário: A docente "${tName}" já está alocada no turno Vespertino na turma "${oc.name}" (${oc.school}). Não é permitida alocação simultânea no mesmo turno.`);
            return;
          }
        }
      }

      const resolvedClsEscolaId = typeof resolveUnitId === 'function' ? resolveUnitId(school) : null;
      const resolvedClsUnit = typeof findUnitByIdOrName === 'function' ? findUnitByIdOrName(school) : null;
      const resolvedClsPoloId = (resolvedClsUnit && resolvedClsUnit.poloId) || null;
      const resolvedClsTeacherIds = (Array.isArray(finalTeachers) && typeof findMemberByIdOrEmailOrName === 'function')
        ? finalTeachers.map(tn => findMemberByIdOrEmailOrName(tn, resolvedClsEscolaId || school)?.id).filter(Boolean)
        : [];

      if (id) {
        // Modo Edição
        const idx = (appState.classes || []).findIndex(c => c.id === id);
        if (idx === -1) {
          showToast('Turma não encontrada para edição.');
          return;
        }
        const oldName = appState.classes[idx].name;
        appState.classes[idx] = {
          ...appState.classes[idx],
          name,
          school,
          escolaId: resolvedClsEscolaId || appState.classes[idx].escolaId || null,
          poloId: resolvedClsPoloId || appState.classes[idx].poloId || null,
          stage,
          multiStages: finalMultiStages,
          shift: finalShift,
          teachers: finalTeachers,
          teacherIds: resolvedClsTeacherIds,
          teachersMorning: finalMorning,
          teachersAfternoon: finalAfternoon,
          totalStudents,
          inclusiveStudents
        };

        // Propagação de integridade relacional SSOT (por turmaId/classId e nome anterior) se o nome da turma mudou
        if (oldName && oldName !== name) {
          if (Array.isArray(appState.schedules)) {
            appState.schedules.forEach(s => {
              if (s.turmaId === id || s.classId === id || (s.className === oldName && s.schoolName === school)) {
                s.className = name;
                s.targetName = name;
                s.turmaId = id;
                s.classId = id;
              }
            });
          }
          if (Array.isArray(appState.notes)) {
            appState.notes.forEach(n => {
              if (n.turmaId === id || n.classId === id || (n.className === oldName && n.schoolName === school)) {
                n.className = name;
                n.turmaId = id;
                n.classId = id;
              }
            });
          }
          if (Array.isArray(appState.observations)) {
            appState.observations.forEach(o => {
              if (o.turmaId === id || o.classId === id || (o.className === oldName && o.schoolName === school)) {
                o.className = name;
                o.turmaId = id;
                o.classId = id;
              }
            });
          }
        }
        showToast(`Turma "${name}" atualizada com sucesso!`);
      } else {
        // Modo Criação
        const newId = typeof generateCanonicalId === 'function' ? generateCanonicalId('cls') : ('cls-' + Date.now());
        const newClass = {
          id: newId,
          name,
          school,
          escolaId: resolvedClsEscolaId,
          poloId: resolvedClsPoloId,
          academicYear: appState.selectedAcademicYear || '2026',
          stage,
          multiStages: finalMultiStages,
          shift: finalShift,
          teachers: finalTeachers,
          teacherIds: resolvedClsTeacherIds,
          teachersMorning: finalMorning,
          teachersAfternoon: finalAfternoon,
          totalStudents,
          inclusiveStudents
        };
        if (!appState.classes) appState.classes = [];
        appState.classes.push(newClass);
        showToast(`Turma "${name}" cadastrada com sucesso!`);
      }

      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      syncUnitCharacterizationFromClasses();
      saveState();
      closeClassEditorModal();
      renderClassesScreen();
      if (typeof renderCoordinatorCharacterizationBanner === 'function') renderCoordinatorCharacterizationBanner();
    }

    function deleteClass(classId) {
      const cls = (appState.classes || []).find(c => c.id === classId);
      if (!cls) return;

      const user = getCurrentUser();
      if (isNucleoEI(user)) {
        showToast('Acesso restrito: Apenas a Coordenadora Pedagógica da Unidade Escolar pode excluir turmas.');
        return;
      }
      if (user.roleKey === 'coordenador' && cls.school !== user.school) {
        showToast('Acesso negado: você só pode excluir turmas da sua escola.');
        return;
      }

      if (!confirm(`Tem certeza que deseja excluir a turma "${cls.name}"? Esta ação removerá a turma do catálogo da unidade.`)) {
        return;
      }

      appState.classes = (appState.classes || []).filter(c => c.id !== classId);
      if (!appState.deletedClassIds) appState.deletedClassIds = [];
      if (!appState.deletedClassIds.includes(classId)) {
        appState.deletedClassIds.push(classId);
      }

      syncUnitCharacterizationFromClasses();
      saveState();
      closeClassEditorModal();
      renderClassesScreen();
      if (typeof renderCoordinatorCharacterizationBanner === 'function') renderCoordinatorCharacterizationBanner();
      showToast(`Turma "${cls.name}" excluída com sucesso!`);
    }

    function deleteClassFromEditor() {
      const id = document.getElementById('editClassId').value;
      if (id) deleteClass(id);
    }

    // Team Management
    function renderTeamScreen() {
      const user = getCurrentUser();
      const btnExpCsv = document.getElementById('btnExportTeamCsv');
      const btnExpJson = document.getElementById('btnExportTeamJson');
      const canExportTeam = isNucleoEI(user);
      if (btnExpCsv) btnExpCsv.style.display = canExportTeam ? 'inline-flex' : 'none';
      if (btnExpJson) btnExpJson.style.display = canExportTeam ? 'inline-flex' : 'none';

      const roleSelect = document.getElementById('teamFilterRole');
      const supSelect = document.getElementById('teamFilterSupervisor');
      const schoolOrPoloSelect = document.getElementById('teamFilterSchoolOrPolo');
      const classSelect = document.getElementById('teamFilterClass');
      const searchInput = document.getElementById('teamFilterSearch');

      const normText = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      const activeYear = appState.selectedAcademicYear || '2026';
      const getTeacherAssignedClasses = (memberName) => (appState.classes || []).filter(c =>
        (c.academicYear || '2026') === activeYear &&
        (
          (Array.isArray(c.teachers) && c.teachers.includes(memberName)) ||
          (Array.isArray(c.teachersMorning) && c.teachersMorning.includes(memberName)) ||
          (Array.isArray(c.teachersAfternoon) && c.teachersAfternoon.includes(memberName))
        )
      );

      let members = appState.teamMembers || [];

      if (user.roleKey === 'coordenador') {
        if (roleSelect) {
          roleSelect.style.display = 'none';
          roleSelect.value = 'ALL';
        }
        if (supSelect) {
          supSelect.style.display = 'none';
          supSelect.value = 'ALL';
        }
        if (schoolOrPoloSelect) {
          schoolOrPoloSelect.style.display = 'none';
          schoolOrPoloSelect.value = 'ALL';
        }
        if (classSelect) {
          classSelect.style.display = '';
          const prevClassVal = classSelect.value || 'ALL';
          const schoolClasses = getClassesForSchool(user.school);
          classSelect.innerHTML = '<option value="ALL">Todas as turmas</option>';
          schoolClasses.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.text = c.name;
            classSelect.appendChild(opt);
          });
          const noClassOpt = document.createElement('option');
          noClassOpt.value = '__NO_CLASS__';
          noClassOpt.text = 'Sem turma vinculada';
          classSelect.appendChild(noClassOpt);
          const validValues = new Set(['ALL', '__NO_CLASS__', ...schoolClasses.map(c => c.id)]);
          classSelect.value = validValues.has(prevClassVal) ? prevClassVal : 'ALL';
        }
        if (searchInput) searchInput.placeholder = 'Buscar docente por nome…';

        members = members.filter(m => m.school === user.school && m.roleKey === 'professora');

        const classFilter = classSelect?.value || 'ALL';
        if (classFilter === '__NO_CLASS__') {
          members = members.filter(m => getTeacherAssignedClasses(m.name).length === 0);
        } else if (classFilter !== 'ALL') {
          members = members.filter(m => getTeacherAssignedClasses(m.name).some(c => c.id === classFilter));
        }
      } else if (user.roleKey === 'formador') {
        if (roleSelect) {
          roleSelect.style.display = 'none';
          roleSelect.value = 'ALL';
        }
        if (supSelect) {
          supSelect.style.display = 'none';
          supSelect.value = 'ALL';
        }
        if (classSelect) {
          classSelect.style.display = 'none';
          classSelect.value = 'ALL';
        }
        const formadorUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school).map(u => u.name);
        if (schoolOrPoloSelect) {
          schoolOrPoloSelect.style.display = '';
          const prevSchoolVal = schoolOrPoloSelect.value || 'ALL';
          schoolOrPoloSelect.innerHTML = '<option value="ALL">Todas as UEs do Polo</option>';
          formadorUnits.forEach(uName => {
            const opt = document.createElement('option');
            opt.value = uName;
            opt.text = uName;
            schoolOrPoloSelect.appendChild(opt);
          });
          const validValues = new Set(['ALL', ...formadorUnits]);
          schoolOrPoloSelect.value = validValues.has(prevSchoolVal) ? prevSchoolVal : 'ALL';
        }
        if (searchInput) searchInput.placeholder = 'Buscar por nome…';

        members = members.filter(m => m.roleKey === 'coordenador' && formadorUnits.includes(m.school));
        const schoolFilter = schoolOrPoloSelect?.value || 'ALL';
        if (schoolFilter !== 'ALL') {
          members = members.filter(m => m.school === schoolFilter);
        }
      } else {
        if (roleSelect) roleSelect.style.display = '';
        if (supSelect) {
          supSelect.style.display = '';
          const prevSup = supSelect.value || 'ALL';
          const allSups = Array.from(new Set(
            (appState.teamMembers || []).map(m => {
              if (m.roleKey === 'professora') {
                const cp = (appState.teamMembers || []).find(c => c.roleKey === 'coordenador' && c.school === m.school);
                if (cp) return cp.name;
              }
              return m.supervisor;
            }).filter(Boolean)
          ));
          supSelect.innerHTML = '<option value="ALL">Todos os Superiores/Vinculação</option>';
          allSups.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s;
            opt.text = s;
            supSelect.appendChild(opt);
          });
          supSelect.value = (prevSup === 'ALL' || allSups.includes(prevSup)) ? prevSup : 'ALL';
        }
        if (schoolOrPoloSelect) {
          schoolOrPoloSelect.style.display = '';
          const prevLoc = schoolOrPoloSelect.value || 'ALL';
          const distinctLocations = Array.from(new Set(
            (appState.units || []).map(u => u.name).concat((appState.units || []).map(u => u.polo)).filter(Boolean)
          ));
          schoolOrPoloSelect.innerHTML = '<option value="ALL">Todas as UEs / Polos</option>';
          distinctLocations.forEach(loc => {
            const opt = document.createElement('option');
            opt.value = loc;
            opt.text = loc;
            schoolOrPoloSelect.appendChild(opt);
          });
          schoolOrPoloSelect.value = (prevLoc === 'ALL' || distinctLocations.includes(prevLoc)) ? prevLoc : 'ALL';
        }
        if (classSelect) {
          classSelect.style.display = 'none';
          classSelect.value = 'ALL';
        }
        if (searchInput) searchInput.placeholder = 'Buscar por nome…';

        const roleFilter = roleSelect?.value || 'ALL';
        const supervisorFilter = supSelect?.value || 'ALL';
        const schoolOrPoloFilter = schoolOrPoloSelect?.value || 'ALL';

        if (roleFilter !== 'ALL') {
          if (roleFilter === 'nucleo_ei' || roleFilter === 'tecnico') {
            members = members.filter(m => isNucleoEI(m));
          } else {
            members = members.filter(m => m.roleKey === roleFilter);
          }
        }

        if (supervisorFilter !== 'ALL') {
          members = members.filter(m => {
            let sup = m.supervisor;
            if (m.roleKey === 'professora') {
              const cp = (appState.teamMembers || []).find(c => c.roleKey === 'coordenador' && c.school === m.school);
              if (cp) sup = cp.name;
            }
            return sup === supervisorFilter;
          });
        }

        if (schoolOrPoloFilter !== 'ALL') {
          members = members.filter(m => {
            if (m.roleKey === 'pendente') return true; // Sempre exibe pendentes para facilitar a atribuição pelo admin
            const ue = (appState.units || []).find(u => u.name === m.school);
            const polo = ue ? ue.polo : m.school;
            return m.school === schoolOrPoloFilter || polo === schoolOrPoloFilter;
          });
        }
      }

      const tbody = document.getElementById('teamTableBody');
      if (!tbody) return;
      tbody.innerHTML = '';

      const searchQuery = normText(searchInput?.value || '');
      if (searchQuery) {
        members = members.filter(m => {
          if (normText(m.name).includes(searchQuery)) return true;
          if (m.school && normText(m.school).includes(searchQuery)) return true;
          if (m.roleKey === 'professora') {
            return getTeacherAssignedClasses(m.name).some(c => normText(c.name).includes(searchQuery));
          }
          return false;
        });
      }

      if (members.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-secondary); padding:20px;">Nenhum profissional encontrado com os filtros selecionados.</td></tr>`;
        return;
      }

      members.forEach((m) => {
        const ue = appState.units.find(u => u.name === m.school);
        const poloName = ue ? ue.polo : (m.roleKey === 'formador' ? m.school : 'Polo Municipal');

        let supervisorDisplay = m.supervisor || 'Gestão Geral';
        if (m.roleKey === 'professora') {
          const cp = appState.teamMembers.find(c => c.roleKey === 'coordenador' && c.school === m.school);
          if (cp) {
            supervisorDisplay = cp.name;
          }
        }

        const tr = document.createElement('tr');
        let memberEmail = m.email;
        if (!memberEmail && m.roleKey !== 'professora') {
          const dbKey = Object.keys(USERS_DB).find(k => k === m.id || USERS_DB[k].id === m.id || (USERS_DB[k].name && USERS_DB[k].name.toLowerCase() === m.name.toLowerCase()));
          if (dbKey && USERS_DB[dbKey] && USERS_DB[dbKey].email) {
            memberEmail = USERS_DB[dbKey].email;
            m.email = memberEmail;
          }
        }
        const emailSubtitle = (m.roleKey === 'professora')
          ? ''
          : `<br><span style="font-size:11px; color:var(--text-secondary);">${memberEmail ? memberEmail : 'Sem e-mail vinculado'}</span>`;

        // PILAR 17: Resolução de turmas atribuídas e regime de dobra do docente
        let classesDisplay = '';
        if (m.roleKey === 'professora') {
          const assignedClasses = getTeacherAssignedClasses(m.name);

          if (assignedClasses.length > 1) {
            const classLabels = assignedClasses.map(c => {
              const shiftShort = (c.shift || '').toLowerCase().includes('vespertino') ? 'Tarde' : 'Manhã';
              return `${c.name} (${shiftShort})`;
            }).join(' · ');
            classesDisplay = `
              <div style="margin-top:3px; font-size:11px; color:var(--text-secondary); line-height:1.3;">
                <span class="badge-hallmark-accent" style="margin-right:4px;">Dobra de Turno</span>
                <span>${classLabels}</span>
              </div>
            `;
          } else if (assignedClasses.length === 1) {
            const c = assignedClasses[0];
            const shiftShort = (c.shift || '').toLowerCase().includes('vespertino') ? 'Tarde' : 'Manhã';
            classesDisplay = `
              <div style="margin-top:2px; font-size:11px; color:var(--text-secondary);">
                <span>${c.name} (${shiftShort})</span>
              </div>
            `;
          } else {
            classesDisplay = `
              <div style="margin-top:2px; font-size:11px; color:var(--text-secondary); font-style:italic;">
                Sem turma vinculada
              </div>
            `;
          }
        }
        
        tr.innerHTML = `
          <td data-label="Nome do Servidor">
            <strong>${m.name}</strong>${emailSubtitle}${classesDisplay}
          </td>
          <td data-label="Cargo / Função"><span style="font-size:12px; font-weight:700; color:var(--primary);">${m.roleTitle}</span></td>
          <td data-label="Unidade de Lotação">${m.school || 'Rede Municipal'}</td>
          <td data-label="Polo Vinculado"><span class="badge-hallmark-neutral">${poloName}</span></td>
          <td data-label="Superior / Vinculação">${supervisorDisplay}</td>
          <td data-label="Ações" style="text-align:center;">
            <button class="btn btn-secondary" style="color:var(--primary); padding:4px 8px; font-size:11px;" onclick="openEditMemberModal('${m.id}')">
              Editar
            </button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }

    // =========================================================================
    // SINCRONIZADOR UNIVERSAL DE AUTENTICAÇÃO E SSOT (USERS_DB & customUsers)
    // =========================================================================
    // Sincronizador Bidirecional entre SSOT (teamMembers) e Autenticação (USERS_DB / customUsers)
    function syncUserToAuthDb(member) {
      if (!member || member.roleKey === 'professora') return; // Docentes não acessam o sistema
      const dbKey = (typeof findUserDbKey === 'function' ? findUserDbKey(member.id) || findUserDbKey(member.name) || findUserDbKey(member.email) : null) || member.id;

      // Mantém chaves relacionais imutáveis coerentes com member.school quando atualizado via SSOT
      if (member.roleKey === 'formador' && member.school && typeof resolvePoloId === 'function') {
        const resolvedPoloId = resolvePoloId(member.school);
        if (resolvedPoloId) member.poloId = resolvedPoloId;
      } else if ((member.roleKey === 'coordenador' || member.roleKey === 'gestor') && member.school && typeof findUnitByIdOrName === 'function') {
        const resolvedUnit = findUnitByIdOrName(member.school);
        if (resolvedUnit) {
          member.escolaId = resolvedUnit.id;
          if (resolvedUnit.poloId) member.poloId = resolvedUnit.poloId;
        }
      }
      
      if (!USERS_DB[dbKey]) {
        USERS_DB[dbKey] = {
          id: dbKey,
          name: member.name,
          roleKey: member.roleKey,
          roleTitle: member.roleTitle,
          school: member.school,
          escolaId: member.escolaId || null,
          poloId: member.poloId || null,
          supervisor: member.supervisor,
          email: member.email || `${dbKey}@teste.com`,
          password: '123456',
          avatarText: member.name.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase()
        };
      } else {
        USERS_DB[dbKey].name = member.name;
        USERS_DB[dbKey].roleKey = member.roleKey;
        USERS_DB[dbKey].roleTitle = member.roleTitle;
        USERS_DB[dbKey].school = member.school;
        if (member.escolaId) USERS_DB[dbKey].escolaId = member.escolaId;
        if (member.poloId) USERS_DB[dbKey].poloId = member.poloId;
        USERS_DB[dbKey].supervisor = member.supervisor;
        if (member.email) USERS_DB[dbKey].email = member.email;
      }

      if (!appState.customUsers) appState.customUsers = {};
      appState.customUsers[dbKey] = { ...USERS_DB[dbKey] };
    }

    // =========================================================================
    // GESTÃO DE PROFESSORES (SEM LOGIN, SEM COLETA DE E-MAIL, ESCRITA NA SSOT)
    // =========================================================================
    function normalizePersonNameForMatch(name) {
      return String(name || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    function getCanonicalNameTokens(name) {
      const stopWords = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
      const norm = normalizePersonNameForMatch(name);
      if (!norm) return [];
      return norm.split(' ').filter(t => t && !stopWords.has(t));
    }

    function computeLevenshteinDistance(a, b) {
      const s1 = String(a || '');
      const s2 = String(b || '');
      if (s1 === s2) return 0;
      if (!s1.length) return s2.length;
      if (!s2.length) return s1.length;

      const dp = Array.from({ length: s1.length + 1 }, (_, i) => {
        const row = new Array(s2.length + 1);
        row[0] = i;
        return row;
      });
      for (let j = 0; j <= s2.length; j++) dp[0][j] = j;

      for (let i = 1; i <= s1.length; i++) {
        for (let j = 1; j <= s2.length; j++) {
          const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
          dp[i][j] = Math.min(
            dp[i - 1][j] + 1,
            dp[i][j - 1] + 1,
            dp[i - 1][j - 1] + cost
          );
        }
      }
      return dp[s1.length][s2.length];
    }

    function findSimilarTeachersInBase(rawName, preferredSchool = '') {
      const normInput = normalizePersonNameForMatch(rawName);
      if (!normInput || normInput.length < 3) return [];

      const inputTokens = getCanonicalNameTokens(rawName);
      const inputCanonStr = inputTokens.join(' ');
      if (!inputCanonStr) return [];

      const cleanPrefSchool = normalizePersonNameForMatch(preferredSchool);
      const members = Array.isArray(appState?.teamMembers) ? appState.teamMembers : [];
      const matches = [];

      members.forEach(m => {
        if (!m || !m.name) return;
        const normCand = normalizePersonNameForMatch(m.name);
        if (!normCand) return;
        const candTokens = getCanonicalNameTokens(m.name);
        const candCanonStr = candTokens.join(' ');
        if (!candCanonStr) return;

        let matchLevel = null;
        let matchLabel = '';
        let score = 0;

        if (normInput === normCand) {
          matchLevel = 'exact';
          matchLabel = 'Nome idêntico';
          score = 100;
        } else if (inputCanonStr === candCanonStr) {
          matchLevel = 'very_similar';
          matchLabel = 'Muito parecido';
          score = 95;
        } else {
          const shorter = inputTokens.length <= candTokens.length ? inputTokens : candTokens;
          const longer = inputTokens.length <= candTokens.length ? candTokens : inputTokens;

          if (shorter.length >= 2) {
            const longerSet = new Set(longer);
            const allContained = shorter.every(t => longerSet.has(t));
            if (allContained) {
              matchLevel = 'very_similar';
              matchLabel = 'Muito parecido';
              score = 88;
            }
          }

          if (!matchLevel) {
            const maxLen = Math.max(inputCanonStr.length, candCanonStr.length);
            const fullDist = computeLevenshteinDistance(inputCanonStr, candCanonStr);
            const fullSim = maxLen > 0 ? (1 - fullDist / maxLen) : 0;

            let matchedTokenCount = 0;
            shorter.forEach(st => {
              const hasCloseToken = longer.some(lt => {
                if (st === lt) return true;
                const tMax = Math.max(st.length, lt.length);
                if (tMax < 3) return false;
                const d = computeLevenshteinDistance(st, lt);
                return d <= 1 || (1 - d / tMax) >= 0.82;
              });
              if (hasCloseToken) matchedTokenCount++;
            });

            const tokenCoverage = shorter.length > 0 ? (matchedTokenCount / shorter.length) : 0;

            if (fullSim >= 0.80) {
              matchLevel = 'similar';
              matchLabel = 'Parecido';
              score = Math.round(fullSim * 100);
            } else if (shorter.length >= 2 && matchedTokenCount >= 2 && tokenCoverage >= 0.75) {
              matchLevel = 'similar';
              matchLabel = 'Parecido';
              score = Math.round(75 + tokenCoverage * 10);
            }
          }
        }

        if (matchLevel) {
          const sameSchool = Boolean(cleanPrefSchool && normalizePersonNameForMatch(m.school) === cleanPrefSchool);
          matches.push({
            id: m.id,
            name: m.name,
            school: m.school || 'Unidade não informada',
            roleKey: m.roleKey || 'professora',
            roleTitle: m.roleTitle || 'Docente',
            matchLevel,
            matchLabel,
            score,
            sameSchool
          });
        }
      });

      matches.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.sameSchool !== b.sameSchool) return a.sameSchool ? -1 : 1;
        if ((a.roleKey === 'professora') !== (b.roleKey === 'professora')) {
          return a.roleKey === 'professora' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });

      return matches.slice(0, 5);
    }

    function escapeMgmtHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function checkSimilarTeachersUI() {
      const nameInput = document.getElementById('newTeacherName');
      const schoolSelect = document.getElementById('newTeacherSchool');
      const warningEl = document.getElementById('newTeacherDuplicateWarning');
      if (!nameInput || !warningEl) return [];

      const rawName = (nameInput.value || '').trim();
      const user = typeof getCurrentUser === 'function' ? getCurrentUser() : {};
      const selectedSchool = (user.roleKey === 'coordenador') ? user.school : (schoolSelect ? schoolSelect.value : '');

      const matches = findSimilarTeachersInBase(rawName, selectedSchool);
      if (matches.length === 0) {
        warningEl.style.display = 'none';
        warningEl.className = 'teacher-duplicate-warning';
        warningEl.innerHTML = '';
        return [];
      }

      const hasExact = matches.some(m => m.matchLevel === 'exact');
      warningEl.className = `teacher-duplicate-warning ${hasExact ? 'is-exact' : 'is-similar'}`;
      warningEl.style.display = 'block';

      const titleText = hasExact
        ? 'Nome já cadastrado na base'
        : 'Possível duplicidade · Nomes parecidos encontrados na base';

      const itemsHtml = matches.map(m => {
        const roleTag = m.roleKey !== 'professora' ? ` · ${escapeMgmtHtml(m.roleTitle)}` : '';
        const schoolTag = m.sameSchool ? `${escapeMgmtHtml(m.school)} (mesma unidade)` : escapeMgmtHtml(m.school);
        const badgeCls = m.matchLevel === 'exact' ? 'is-exact' : (m.matchLevel === 'very_similar' ? 'is-very-similar' : 'is-similar');
        return `
          <div class="teacher-dup-item">
            <div class="teacher-dup-info">
              <span class="teacher-dup-name">${escapeMgmtHtml(m.name)}</span>
              <span class="teacher-dup-meta">${schoolTag}${roleTag}</span>
            </div>
            <span class="teacher-dup-badge ${badgeCls}">${escapeMgmtHtml(m.matchLabel)}</span>
          </div>
        `;
      }).join('');

      warningEl.innerHTML = `
        <div class="teacher-dup-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <span>${titleText}</span>
        </div>
        <div class="teacher-dup-list">${itemsHtml}</div>
        <div class="teacher-dup-foot">Verifique se não se trata do mesmo docente antes de salvar.</div>
      `;

      return matches;
    }

    function openAddTeacherModal() {
      const user = getCurrentUser();
      const modalTitle = document.getElementById('modalAddTeacherTitle');
      const grpSchool = document.getElementById('groupNewTeacherSchool');
      const schoolSelect = document.getElementById('newTeacherSchool');
      const grpSup = document.getElementById('groupNewTeacherSupervisor');
      const btnSave = document.getElementById('btnSaveTeacher');

      document.getElementById('newTeacherName').value = '';
      const warningEl = document.getElementById('newTeacherDuplicateWarning');
      if (warningEl) {
        warningEl.style.display = 'none';
        warningEl.className = 'teacher-duplicate-warning';
        warningEl.innerHTML = '';
      }
      schoolSelect.innerHTML = '';

      if (user.roleKey === 'coordenador') {
        if (modalTitle) modalTitle.innerText = `Cadastrar Docente · ${user.school}`;
        if (btnSave) btnSave.innerText = 'Salvar Docente';
        schoolSelect.innerHTML = `<option value="${user.school}">${user.school}</option>`;
        schoolSelect.value = user.school;
        schoolSelect.disabled = true;
        if (grpSchool) grpSchool.style.display = 'none';
        if (grpSup) grpSup.style.display = 'none';
      } else if (user.roleKey === 'formador') {
        if (modalTitle) modalTitle.innerText = 'Cadastrar Novo Professor no Polo';
        if (btnSave) btnSave.innerText = 'Salvar Professor';
        const formadorUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school);
        formadorUnits.forEach(u => {
          const opt = document.createElement('option');
          opt.value = u.name;
          opt.text = u.name;
          schoolSelect.appendChild(opt);
        });
        schoolSelect.disabled = false;
        if (grpSchool) grpSchool.style.display = 'block';
        if (grpSup) grpSup.style.display = 'block';
        onNewTeacherSchoolChange();
      } else {
        // Helena / Núcleo de EI / Admin
        if (modalTitle) modalTitle.innerText = 'Cadastrar Novo Professor na Rede';
        if (btnSave) btnSave.innerText = 'Salvar Professor';
        (appState.units || []).forEach(u => {
          const opt = document.createElement('option');
          opt.value = u.name;
          opt.text = u.name;
          schoolSelect.appendChild(opt);
        });
        schoolSelect.disabled = false;
        if (grpSchool) grpSchool.style.display = 'block';
        if (grpSup) grpSup.style.display = 'block';
        onNewTeacherSchoolChange();
      }

      document.getElementById('modalAddTeacher').classList.add('active');
    }

    function closeAddTeacherModal() {
      const modal = document.getElementById('modalAddTeacher');
      if (modal) modal.classList.remove('active');
    }

    function onNewTeacherSchoolChange() {
      const schoolSelect = document.getElementById('newTeacherSchool');
      const supDisplay = document.getElementById('newTeacherSupervisorDisplay');
      if (!schoolSelect || !supDisplay) return;

      const selSchool = schoolSelect.value;
      const cp = (appState.teamMembers || []).find(m => m.roleKey === 'coordenador' && m.school === selSchool);
      supDisplay.value = cp ? `${cp.name} (Coordenação Pedagógica da Unidade)` : 'Coordenação Pedagógica da Unidade';
    }

    function saveNewTeacher() {
      const user = getCurrentUser();
      const nameInput = document.getElementById('newTeacherName');
      const name = (nameInput ? nameInput.value : '').trim();
      const schoolSelect = document.getElementById('newTeacherSchool');
      
      if (!name) {
        showToast('Por favor, informe o nome completo do professor.');
        return;
      }

      const school = (user.roleKey === 'coordenador') ? user.school : (schoolSelect ? schoolSelect.value : '');
      if (!school) {
        showToast('Por favor, selecione a Unidade Escolar do docente.');
        return;
      }

      const similarMatches = findSimilarTeachersInBase(name, school);
      if (similarMatches.length > 0) {
        checkSimilarTeachersUI();
        const hasExact = similarMatches.some(m => m.matchLevel === 'exact');
        const listPreview = similarMatches.map(m => `• ${m.name} (${m.school}) — ${m.matchLabel}`).join('\n');
        const confirmTitle = hasExact
          ? 'Já existe um profissional com este nome na base:'
          : 'Foram encontrados nomes parecidos na base:';
        if (!window.confirm(`${confirmTitle}\n\n${listPreview}\n\nDeseja cadastrar "${name}" mesmo assim?`)) {
          if (nameInput) nameInput.focus();
          return;
        }
      }

      let supervisor = '';
      if (user.roleKey === 'coordenador') {
        supervisor = user.name;
      } else {
        const cp = (appState.teamMembers || []).find(m => m.roleKey === 'coordenador' && m.school === school);
        supervisor = cp ? cp.name : 'Coordenação Pedagógica da Unidade';
      }

      const newId = typeof generateCanonicalId === 'function' ? generateCanonicalId('usr') : ('usr-' + Date.now());
      const unitObjNewT = typeof findUnitByIdOrName === 'function' ? findUnitByIdOrName(school) : null;
      const newTeacher = {
        id: newId,
        name: name,
        roleKey: 'professora',
        roleTitle: 'Professora',
        school: school,
        escolaId: unitObjNewT ? unitObjNewT.id : null,
        poloId: (unitObjNewT && unitObjNewT.poloId) || null,
        supervisor: supervisor,
        email: '',
        password: '',
        avatarText: name.substring(0, 2).toUpperCase(),
        mustChangePassword: false
      };

      if (!Array.isArray(appState.teamMembers)) appState.teamMembers = [];
      appState.teamMembers.push(newTeacher);

      // Docentes não acessam o sistema: não sincronizar em USERS_DB nem em customUsers
      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      saveState();
      closeAddTeacherModal();
      renderTeamScreen();
      showToast(user.roleKey === 'coordenador' ? 'Docente cadastrada com sucesso!' : 'Professor cadastrado com sucesso!');
    }

    // =========================================================================
    // GESTÃO DE USUÁRIOS DA PLATAFORMA (COM LOGIN, SENHA E BASE DE AUTENTICAÇÃO)
    // =========================================================================
    function openAddUserModal() {
      const user = getCurrentUser();
      const modalTitle = document.getElementById('modalAddUserTitle');
      const roleSelect = document.getElementById('newUserRole');

      document.getElementById('newUserName').value = '';
      document.getElementById('newUserEmail').value = '';
      document.getElementById('newUserPassword').value = '';

      if (user.roleKey === 'formador') {
        if (modalTitle) modalTitle.innerText = `Cadastrar Coordenadora · ${user.school}`;
        roleSelect.value = 'coordenador';
        roleSelect.disabled = true;
      } else {
        if (modalTitle) modalTitle.innerText = 'Cadastrar Novo Usuário da Plataforma';
        roleSelect.disabled = false;
        roleSelect.value = 'coordenador';
      }

      onNewUserRoleChange();
      document.getElementById('modalAddUser').classList.add('active');
    }

    function closeAddUserModal() {
      const modal = document.getElementById('modalAddUser');
      if (modal) modal.classList.remove('active');
    }

    function onNewUserRoleChange() {
      const user = getCurrentUser();
      const role = document.getElementById('newUserRole').value;
      const schoolGroup = document.getElementById('groupNewUserSchool');
      const schoolSelect = document.getElementById('newUserSchool');
      const schoolLabel = document.getElementById('newUserSchoolLabel');
      const supLabel = document.getElementById('newUserSupervisorLabel');
      const supSelect = document.getElementById('newUserSupervisor');

      supSelect.innerHTML = '';
      schoolSelect.innerHTML = '';

      if (role === 'coordenador') {
        if (schoolGroup) schoolGroup.style.display = 'block';
        if (schoolLabel) schoolLabel.innerText = 'Unidade Escolar';
        if (supLabel) supLabel.innerText = 'Formadora Responsável';
        supSelect.disabled = false;

        if (user.roleKey === 'formador') {
          const formadorUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school);
          formadorUnits.forEach(u => {
            const opt = document.createElement('option');
            opt.value = u.name; opt.text = u.name;
            schoolSelect.appendChild(opt);
          });
          supSelect.innerHTML = `<option value="${user.name}">${user.name} (Formadora do Polo)</option>`;
          supSelect.disabled = true;
        } else {
          (appState.units || []).forEach(u => {
            const opt = document.createElement('option');
            opt.value = u.name; opt.text = u.name;
            schoolSelect.appendChild(opt);
          });
          const formadores = (appState.teamMembers || []).filter(m => m.roleKey === 'formador');
          if (formadores.length > 0) {
            formadores.forEach(f => {
              const opt = document.createElement('option');
              opt.value = f.name; opt.text = `${f.name} (${f.school})`;
              supSelect.appendChild(opt);
            });
          } else {
            supSelect.innerHTML = `<option value="Helena Martins">Helena Martins (Núcleo de EI)</option>`;
          }
        }
      } else if (role === 'formador') {
        if (schoolGroup) schoolGroup.style.display = 'block';
        if (schoolLabel) schoolLabel.innerText = 'Polo Regional / Vinculação';
        if (supLabel) supLabel.innerText = 'Supervisão Institucional';
        supSelect.disabled = true;
        supSelect.innerHTML = `<option value="Helena Martins">Helena Martins (Coordenadora do Núcleo de EI)</option>`;

        const polos = getAllPolosList();
        polos.forEach(p => {
          const opt = document.createElement('option');
          opt.value = p; opt.text = p;
          schoolSelect.appendChild(opt);
        });
      } else if (isNucleoEI(role)) {
        if (schoolGroup) schoolGroup.style.display = 'none';
        if (supLabel) supLabel.innerText = 'Supervisão Institucional';
        supSelect.disabled = true;
        supSelect.innerHTML = `<option value="Sede / Gestão Geral">Sede / Gestão Geral</option>`;
      } else if (role === 'pendente') {
        if (schoolGroup) schoolGroup.style.display = 'none';
        if (supLabel) supLabel.innerText = 'Supervisão Institucional';
        supSelect.disabled = true;
        supSelect.innerHTML = `<option value="Aguardando Definição">Aguardando Definição</option>`;
      }
    }

    function onNewUserSchoolChange() {
      const role = document.getElementById('newUserRole').value;
      if (role === 'coordenador') {
        const schoolVal = document.getElementById('newUserSchool').value;
        const unitObj = (appState.units || []).find(u => u.name === schoolVal);
        if (unitObj) {
          const formadora = (appState.teamMembers || []).find(m => m.roleKey === 'formador' && m.school === unitObj.polo);
          const supSelect = document.getElementById('newUserSupervisor');
          if (formadora && supSelect && !supSelect.disabled) {
            supSelect.value = formadora.name;
          }
        }
      }
    }

    function saveNewUser() {
      const user = getCurrentUser();
      const name = (document.getElementById('newUserName')?.value || '').trim();
      const email = (document.getElementById('newUserEmail')?.value || '').trim().toLowerCase();
      const password = document.getElementById('newUserPassword')?.value || '';
      const roleKey = document.getElementById('newUserRole').value;
      const school = document.getElementById('newUserSchool')?.value || '';
      const supervisor = document.getElementById('newUserSupervisor')?.value || '';

      if (!name) {
        showToast('Por favor, informe o nome completo do usuário.');
        return;
      }
      if (!email || !email.includes('@')) {
        showToast('Por favor, informe um e-mail válido para login.');
        return;
      }
      if (!password) {
        showToast('Por favor, informe uma senha provisória.');
        return;
      }

      let roleTitle = 'Coordenadora Pedagógica';
      if (roleKey === 'formador') roleTitle = 'Formadora Pedagógica';
      if (isNucleoEI(roleKey)) roleTitle = 'Coordenadora do Núcleo de EI';
      if (roleKey === 'pendente') roleTitle = 'Acesso Pendente';

      const schoolVal = isNucleoEI(roleKey) ? 'Sede / Gestão Geral' : ((roleKey === 'pendente') ? 'Aguardando Definição' : school);
      const supVal = (roleKey === 'pendente') ? 'Aguardando Definição' : (supervisor || 'Helena Martins');

      const newId = typeof generateCanonicalId === 'function' ? generateCanonicalId('usr') : ('usr-' + Date.now());
      const resolvedUsrUnit = (roleKey === 'coordenador' || roleKey === 'professora' || roleKey === 'gestor') && typeof findUnitByIdOrName === 'function'
        ? findUnitByIdOrName(schoolVal)
        : null;
      const resolvedUsrPoloId = (roleKey === 'formador' && typeof resolvePoloId === 'function')
        ? resolvePoloId(schoolVal)
        : ((resolvedUsrUnit && resolvedUsrUnit.poloId) || null);
      const newUser = {
        id: newId,
        name,
        roleKey,
        roleTitle,
        school: schoolVal,
        escolaId: resolvedUsrUnit ? resolvedUsrUnit.id : null,
        poloId: resolvedUsrPoloId,
        supervisor: supVal,
        email,
        password,
        avatarText: name.substring(0, 2).toUpperCase(),
        mustChangePassword: true
      };

      if (!Array.isArray(appState.teamMembers)) appState.teamMembers = [];
      appState.teamMembers.push(newUser);

      // Sincronização na base de autenticação (SSOT)
      if (!appState.customUsers) appState.customUsers = {};
      appState.customUsers[newId] = newUser;
      USERS_DB[newId] = newUser;

      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      saveState();
      closeAddUserModal();
      renderTeamScreen();
      showToast('Usuário cadastrado com sucesso!');
    }

    // Aliases para retrocompatibilidade
    function openAddMemberModal() { openAddTeacherModal(); }
    function closeAddMemberModal() { closeAddTeacherModal(); closeAddUserModal(); }
    function saveNewTeamMember() { saveNewTeacher(); }

    function openEditMemberModal(id) {
      const user = getCurrentUser();
      const member = appState.teamMembers.find(m => m.id === id);
      if (!member) return;

      // Scoping RBAC check:
      if (user.roleKey === 'coordenador') {
        if (member.roleKey !== 'professora' || member.school !== user.school) {
          showToast('Permissão restrita: você só pode editar docentes da sua própria unidade escolar.');
          return;
        }
      } else if (user.roleKey === 'formador') {
        const poloUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school).map(u => u.name);
        if (member.roleKey !== 'coordenador' || !poloUnits.includes(member.school)) {
          showToast('Permissão restrita: você só pode editar coordenadoras vinculadas ao seu polo regional.');
          return;
        }
      }

      const modalTitle = document.getElementById('modalEditMemberTitle');
      const grpEmail = document.getElementById('groupEditMemberEmail');
      const grpRole = document.getElementById('groupEditMemberRole');
      const grpSchool = document.getElementById('groupEditMemberSchool');
      const grpSup = document.getElementById('groupEditMemberSupervisor');
      const delBtn = document.getElementById('btnDeleteMember');

      document.getElementById('editMemberId').value = member.id;
      document.getElementById('editMemberName').value = member.name;
      if (document.getElementById('editMemberEmail')) {
        let emailVal = member.email || '';
        if (!emailVal) {
          const dbKey = Object.keys(USERS_DB).find(k => k === id || USERS_DB[k].id === id || (USERS_DB[k].name && USERS_DB[k].name.toLowerCase() === member.name.toLowerCase()));
          if (dbKey && USERS_DB[dbKey] && USERS_DB[dbKey].email) {
            emailVal = USERS_DB[dbKey].email;
            member.email = emailVal;
          }
        }
        document.getElementById('editMemberEmail').value = emailVal;
      }
      
      const roleSelect = document.getElementById('editMemberRole');
      roleSelect.value = member.roleKey;

      if (user.roleKey === 'coordenador' || member.roleKey === 'professora') {
        if (modalTitle) modalTitle.innerText = `Editar Docente · ${member.school}`;
        if (delBtn) delBtn.innerText = 'Excluir Docente';
        if (grpEmail) grpEmail.style.display = 'none';
        if (grpRole) grpRole.style.display = 'none';
        if (grpSchool) grpSchool.style.display = 'none';
        if (grpSup) grpSup.style.display = 'none';
        roleSelect.disabled = true;
      } else {
        if (modalTitle) modalTitle.innerText = 'Editar Profissional';
        if (delBtn) delBtn.innerText = 'Excluir Profissional';
        if (grpEmail) grpEmail.style.display = 'block';
        if (grpRole) grpRole.style.display = 'block';
        if (grpSchool) grpSchool.style.display = 'block';
        if (grpSup) grpSup.style.display = 'block';
        if (user.roleKey === 'formador') {
          roleSelect.disabled = true;
        } else {
          roleSelect.disabled = false;
        }
      }
      
      const schoolSelect = document.getElementById('editMemberSchool');
      // Setamos um option temporario para o onRoleChange preservar
      if (!isNucleoEI(member.roleKey) && member.roleKey !== 'pendente') {
        schoolSelect.innerHTML = `<option value="${member.school}">${member.school}</option>`;
        schoolSelect.value = member.school;
      }

      onEditMemberRoleChange(member.supervisor);
      
      document.getElementById('modalEditMember').classList.add('active');
    }

    function closeEditMemberModal() {
      document.getElementById('modalEditMember').classList.remove('active');
    }

    function onEditMemberRoleChange(currentSupervisor) {
      const user = getCurrentUser();
      const role = document.getElementById('editMemberRole').value;
      const schoolGroup = document.getElementById('groupEditMemberSchool');
      const schoolSelect = document.getElementById('editMemberSchool');
      const schoolLabel = document.querySelector('#groupEditMemberSchool .form-label');
      const supLabel = document.getElementById('editMemberSupervisorLabel');
      const supSelect = document.getElementById('editMemberSupervisor');
      
      supSelect.innerHTML = '';
      
      const currentSchoolVal = schoolSelect.value;
      schoolSelect.innerHTML = '';

      if (user.roleKey === 'coordenador') {
        schoolSelect.innerHTML = `<option value="${user.school}">${user.school}</option>`;
        schoolSelect.value = user.school;
        schoolSelect.disabled = true;
        if (schoolGroup) schoolGroup.style.display = 'none';
        if (document.getElementById('groupEditMemberEmail')) document.getElementById('groupEditMemberEmail').style.display = 'none';
        if (document.getElementById('groupEditMemberRole')) document.getElementById('groupEditMemberRole').style.display = 'none';
        if (document.getElementById('groupEditMemberSupervisor')) document.getElementById('groupEditMemberSupervisor').style.display = 'none';
      } else if (user.roleKey === 'formador') {
        const formadorUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school);
        formadorUnits.forEach(u => {
          const opt = document.createElement('option');
          opt.value = u.name; opt.text = u.name;
          schoolSelect.appendChild(opt);
        });
        schoolSelect.disabled = false;
        if (schoolGroup) schoolGroup.style.display = 'block';
      } else {
        schoolSelect.disabled = false;
        if (schoolGroup) schoolGroup.style.display = 'block';
        if (role === 'formador') {
          const polos = getAllPolosList();
          polos.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p; opt.text = p;
            schoolSelect.appendChild(opt);
          });
        } else {
          appState.units.forEach(u => {
            const opt = document.createElement('option');
            opt.value = u.name; opt.text = u.name;
            schoolSelect.appendChild(opt);
          });
        }
      }
      
      // Preserve choice if it still exists
      if(Array.from(schoolSelect.options).some(o => o.value === currentSchoolVal)){
          schoolSelect.value = currentSchoolVal;
      }

      if (role === 'professora') {
        if (user.roleKey !== 'coordenador') {
          if (schoolGroup) schoolGroup.style.display = 'block';
          if(schoolLabel) schoolLabel.innerText = 'Unidade Escolar';
          if (supLabel) supLabel.innerText = 'Coordenadora Pedagógica Vinculada (Automática)';
          supSelect.disabled = true;
          
          const selSchool = schoolSelect.value;
          const cp = appState.teamMembers.find(m => m.roleKey === 'coordenador' && m.school === selSchool);
          if (cp) {
            supSelect.innerHTML = `<option value="${cp.name}">${cp.name} (CP da Unidade)</option>`;
          } else {
            supSelect.innerHTML = `<option value="">Vinculação Automática pela Unidade</option>`;
          }
        }
      } else if (role === 'coordenador') {
        if (schoolGroup) schoolGroup.style.display = 'block';
        if(schoolLabel) schoolLabel.innerText = 'Unidade Escolar';
        if (supLabel) supLabel.innerText = 'Formadora Responsável';
        if (user.roleKey === 'formador') {
          supSelect.disabled = true;
          supSelect.innerHTML = `<option value="${user.name}">${user.name} (${user.school})</option>`;
        } else {
          supSelect.disabled = false;
          const formadores = appState.teamMembers.filter(m => m.roleKey === 'formador');
          if (formadores.length > 0) {
            formadores.forEach(f => {
              const opt = document.createElement('option');
              opt.value = f.name;
              opt.text = `${f.name} (${f.school})`;
              supSelect.appendChild(opt);
            });
          } else {
            supSelect.innerHTML = `<option value="">Sem formadoras cadastradas</option>`;
          }
          if (typeof currentSupervisor === 'string' && currentSupervisor) supSelect.value = currentSupervisor;
        }
      } else if (role === 'formador') {
        if (schoolGroup) schoolGroup.style.display = 'block';
        if(schoolLabel) schoolLabel.innerText = 'Polo Regional / Vinculação';
        if (supLabel) supLabel.innerText = 'Supervisão Institucional';
        supSelect.disabled = false;
        supSelect.innerHTML = `
          <option value="Helena Martins">Helena Martins (Coordenadora do Núcleo de EI / Secretaria)</option>
        `;
        if (typeof currentSupervisor === 'string' && currentSupervisor) supSelect.value = currentSupervisor;
      } else if (isNucleoEI(role)) {
        if (schoolGroup) schoolGroup.style.display = 'none';
        if (supLabel) supLabel.innerText = 'Supervisão Institucional';
        supSelect.disabled = true;
        supSelect.innerHTML = `
          <option value="Sede / Gestão Geral">Sede / Gestão Geral</option>
        `;
      } else if (role === 'pendente') {
        if (schoolGroup) schoolGroup.style.display = 'none';
        if (supLabel) supLabel.innerText = 'Supervisão Institucional';
        supSelect.disabled = true;
        const ruleNote = document.getElementById('groupEditMemberRuleNote');
        if (ruleNote) ruleNote.style.display = 'none';
        supSelect.innerHTML = `
          <option value="Aguardando Definição">Aguardando Definição</option>
        `;
      }
    }

    function saveEditTeamMember() {
      const user = getCurrentUser();
      const id = document.getElementById('editMemberId').value;
      const name = document.getElementById('editMemberName').value.trim();
      const roleKey = document.getElementById('editMemberRole').value;
      let emailVal = '';
      if (document.getElementById('editMemberEmail')) {
        emailVal = document.getElementById('editMemberEmail').value.trim().toLowerCase();
      }
      const school = document.getElementById('editMemberSchool').value;
      let supervisor = document.getElementById('editMemberSupervisor').value;

      if (!name) {
        showToast('Por favor, informe o nome do profissional.');
        return;
      }

      // Validação de Escopo / RBAC
      if (user.roleKey === 'coordenador') {
        if (roleKey !== 'professora' || school !== user.school) {
          showToast('Permissão restrita: você só pode gerenciar docentes da sua própria unidade escolar.');
          return;
        }
      } else if (user.roleKey === 'formador') {
        const poloUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school).map(u => u.name);
        if (roleKey !== 'coordenador' || !poloUnits.includes(school)) {
          showToast('Permissão restrita: você só pode gerenciar coordenadoras do seu polo regional.');
          return;
        }
      }

      if (!confirm('Tem certeza que deseja salvar as alterações neste profissional?')) {
        return;
      }

      let roleTitle = 'Professora';
      if (roleKey === 'coordenador') roleTitle = 'Coordenadora Pedagógica';
      if (roleKey === 'formador') roleTitle = 'Formadora Pedagógica';
      if (isNucleoEI(roleKey)) roleTitle = 'Coordenadora do Núcleo de EI';
      if (roleKey === 'pendente') roleTitle = 'Acesso Pendente';

      const memberIndex = appState.teamMembers.findIndex(m => m.id === id);
      if (memberIndex === -1) {
        showToast('Profissional não encontrado.');
        return;
      }

      const oldMember = { ...appState.teamMembers[memberIndex] };
      const oldSchool = oldMember.school;
      const oldName = oldMember.name;
      const oldRole = oldMember.roleKey;

      // 1. Resolução de Supervisor para o próprio profissional
      if (roleKey === 'professora') {
        const cp = appState.teamMembers.find(m => m.id !== id && m.roleKey === 'coordenador' && m.school === school);
        supervisor = cp ? cp.name : 'Coordenação Pedagógica da Unidade';
      } else if (roleKey === 'coordenador') {
        const unitObj = (appState.units || []).find(u => u.name === school);
        const unitPolo = unitObj ? unitObj.polo : null;
        const formadora = appState.teamMembers.find(m => m.roleKey === 'formador' && m.school === unitPolo);
        if (formadora) {
          supervisor = formadora.name;
        } else if (!supervisor) {
          supervisor = 'Helena Martins';
        }
      }

      const schoolVal = ((isNucleoEI(roleKey)) ? 'Sede / Gestão Geral' : ((roleKey === 'pendente') ? 'Aguardando Definição' : school));
      const supVal = (roleKey === 'pendente') ? 'Aguardando Definição' : (supervisor || 'Helena Martins');

      // Se for docente, ela não acessa o sistema (sem credenciais de login)
      if (roleKey === 'professora') {
        emailVal = '';
      } else if (!emailVal && oldMember.email) {
        emailVal = oldMember.email;
      }

      // 2. Atualiza os dados do próprio profissional preservando ou atualizando chaves relacionais imutáveis
      const nextUnitObj = (roleKey === 'coordenador' || roleKey === 'professora' || roleKey === 'gestor') && typeof findUnitByIdOrName === 'function'
        ? findUnitByIdOrName(schoolVal)
        : null;
      const nextPoloIdMember = (roleKey === 'formador' && typeof resolvePoloId === 'function')
        ? resolvePoloId(schoolVal)
        : ((nextUnitObj && nextUnitObj.poloId) || oldMember.poloId || null);
      appState.teamMembers[memberIndex] = {
        ...appState.teamMembers[memberIndex],
        name,
        roleKey,
        roleTitle,
        school: schoolVal,
        escolaId: nextUnitObj ? nextUnitObj.id : ((roleKey === 'formador' || isNucleoEI(roleKey)) ? null : oldMember.escolaId || null),
        poloId: nextPoloIdMember,
        supervisor: supVal,
        email: emailVal
      };

      // 3. Sincronização com USERS_DB e customUsers apenas para usuários com login (não docentes)
      let dbKey = null;
      if (roleKey !== 'professora') {
        dbKey = (typeof findUserDbKey === 'function' ? findUserDbKey(id) || findUserDbKey(oldName) || findUserDbKey(emailVal) : null) || id;
        syncUserToAuthDb(appState.teamMembers[memberIndex]);
      }

      // 4. PROPAGAÇÃO RELACIONAL AO MUDAR DE UNIDADE ESCOLAR / POLO
      const unitChanged = (oldSchool !== schoolVal);
      const nameChanged = (oldName !== name);

      if (unitChanged || nameChanged) {
        // A. Se for COORDENADORA que mudou de unidade escolar
        if (oldRole === 'coordenador' || roleKey === 'coordenador') {
          if (unitChanged) {
            // Vincula automaticamente à formadora do polo da nova UE
            const targetUnit = (appState.units || []).find(u => u.name === schoolVal);
            if (targetUnit && targetUnit.polo) {
              const targetFormadora = (appState.teamMembers || []).find(m => m.roleKey === 'formador' && m.school === targetUnit.polo);
              if (targetFormadora) {
                appState.teamMembers[memberIndex].supervisor = targetFormadora.name;
                syncUserToAuthDb(appState.teamMembers[memberIndex]);
              }
            }

            // Garante que a nova UE tenha suas turmas catalogadas na SSOT
            getClassesForSchool(schoolVal);

            // Docentes da unidade antiga: desvincula da coordenadora que saiu
            const remainingCpOldSchool = appState.teamMembers.find(m => 
              m.id !== id && m.roleKey === 'coordenador' && m.school === oldSchool
            );
            const fallbackSupOldSchool = remainingCpOldSchool ? remainingCpOldSchool.name : 'Coordenação Pedagógica da Unidade';

            appState.teamMembers.forEach(m => {
              if (m.roleKey === 'professora' && m.school === oldSchool && m.supervisor === oldName) {
                m.supervisor = fallbackSupOldSchool;
              }
            });

            // Docentes da nova unidade: vincula à coordenadora recém-chegada
            appState.teamMembers.forEach(m => {
              if (m.roleKey === 'professora' && m.school === schoolVal) {
                m.supervisor = name;
              }
            });
          } else if (nameChanged) {
            appState.teamMembers.forEach(m => {
              if (m.supervisor === oldName) {
                m.supervisor = name;
              }
            });
          }
        }

        // B. Se for FORMADORA que mudou de polo regional
        if (oldRole === 'formador' || roleKey === 'formador') {
          if (unitChanged) {
            const oldPoloUnits = (appState.units || []).filter(u => u.polo === oldSchool).map(u => u.name);
            const newPoloUnits = (appState.units || []).filter(u => u.polo === schoolVal).map(u => u.name);

            // Coordenadoras do polo antigo são desvinculadas
            appState.teamMembers.forEach(m => {
              if (m.roleKey === 'coordenador' && oldPoloUnits.includes(m.school) && m.supervisor === oldName) {
                m.supervisor = 'Helena Martins';
              }
            });

            // Coordenadoras do novo polo passam a ser supervisionadas por esta formadora
            appState.teamMembers.forEach(m => {
              if (m.roleKey === 'coordenador' && newPoloUnits.includes(m.school)) {
                m.supervisor = name;
              }
            });
          } else if (nameChanged) {
            appState.teamMembers.forEach(m => {
              if (m.supervisor === oldName) {
                m.supervisor = name;
              }
            });
          }
        }

        // C. Se for PROFESSORA que mudou de unidade escolar
        if (oldRole === 'professora' && unitChanged) {
          // Atualiza agendamentos futuros não realizados para a nova unidade
          if (Array.isArray(appState.schedules)) {
            appState.schedules.forEach(s => {
              if (s.targetName === oldName && s.status !== 'realizado' && !s.archived) {
                s.schoolName = schoolVal;
                s.supervisor = supVal;
              }
            });
          }
          // Atualiza rascunhos de observação da docente para a nova unidade
          if (Array.isArray(appState.observations)) {
            appState.observations.forEach(o => {
              if (o.teacherName === oldName && o.status === 'draft') {
                o.schoolName = schoolVal;
              }
            });
          }
          // Atualiza notas formativas não resolvidas
          if (Array.isArray(appState.notes)) {
            appState.notes.forEach(n => {
              if (n.teacherName === oldName && !n.resolved) {
                n.schoolName = schoolVal;
              }
            });
          }
        }
      }

      // 5. Se o usuário editado for o usuário logado ativo, atualiza UI da sessão imediatamente
      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      if (appState.currentUserKey === dbKey || appState.currentUserKey === id) {
        applyUserRoleUI();
      }

      saveState();
      renderTeamScreen();
      
      // 6. Atualização reativa imediata das telas ativas se estiverem visíveis
      if (document.getElementById('screenIndicators')?.classList.contains('active')) {
        renderIndicatorsScreen();
      }
      if (document.getElementById('screenClasses')?.classList.contains('active')) {
        renderClassesScreen();
      }
      if (document.getElementById('screenHome')?.classList.contains('active')) {
        renderHomeScreen();
      }
      if (document.getElementById('screenSchedule')?.classList.contains('active')) {
        renderScheduleScreen();
      }
      if (document.getElementById('screenNotes')?.classList.contains('active')) {
        renderNotesScreen();
      }

      closeEditMemberModal();
      showToast('Profissional atualizado e vínculos revalidados com sucesso.');
    }

    function deleteTeamMember() {
      const user = getCurrentUser();
      const id = document.getElementById('editMemberId').value;
      const member = (appState.teamMembers || []).find(m => m.id === id);
      if (!member) return;

      // Validação de Escopo / RBAC para exclusão
      if (user.roleKey === 'coordenador') {
        if (member.roleKey !== 'professora' || member.school !== user.school) {
          showToast('Permissão restrita: você só pode excluir docentes da sua própria unidade escolar.');
          return;
        }
      } else if (user.roleKey === 'formador') {
        const poloUnits = (appState.units || []).filter(u => u.polo === user.school || u.name === user.school).map(u => u.name);
        if (member.roleKey !== 'coordenador' || !poloUnits.includes(member.school)) {
          showToast('Permissão restrita: você só pode excluir coordenadoras vinculadas ao seu polo regional.');
          return;
        }
      }

      if (id === appState.currentUserKey || member.name === user.name) {
        showToast('Não é permitido excluir o usuário atualmente em sessão.');
        return;
      }

      if(confirm(`Tem certeza que deseja excluir o(a) profissional "${member.name}"? Os agendamentos futuros e rascunhos vinculados serão removidos para preservar a integridade das métricas.`)) {
        const memberName = member.name;
        
        // 1. Remove da lista de servidores e registra chave removida para persistência
        if (!Array.isArray(appState.removedUserKeys)) appState.removedUserKeys = [];
        const dbKeyToRemove = (typeof findUserDbKey === 'function')
          ? (findUserDbKey(id) || findUserDbKey(memberName))
          : null;
        [id, dbKeyToRemove].forEach(k => {
          if (k && k !== appState.currentUserKey && !appState.removedUserKeys.includes(k)) {
            appState.removedUserKeys.push(k);
          }
        });
        appState.teamMembers = appState.teamMembers.filter(m => m.id !== id);
        if (appState.customUsers && appState.customUsers[id]) {
          delete appState.customUsers[id];
        }
        if (dbKeyToRemove && appState.customUsers && appState.customUsers[dbKeyToRemove]) {
          delete appState.customUsers[dbKeyToRemove];
        }
        if (USERS_DB[id]) {
          delete USERS_DB[id];
        }
        if (dbKeyToRemove && dbKeyToRemove !== appState.currentUserKey && USERS_DB[dbKeyToRemove]) {
          delete USERS_DB[dbKeyToRemove];
        }

        // 2. Remove agendamentos e rascunhos vinculados ao profissional excluído
        if (appState.schedules) {
          appState.schedules = appState.schedules.filter(s => s.targetName !== memberName);
        }
        if (appState.observations) {
          appState.observations = appState.observations.filter(o => !(o.status === 'draft' && o.teacherName === memberName));
        }

        // 3. Limpa alocações docentes em turmas da SSOT
        if (Array.isArray(appState.classes)) {
          appState.classes.forEach(c => {
            if (c.teacher === memberName) c.teacher = '';
            if (c.teacherMorning === memberName) c.teacherMorning = '';
            if (c.teacherAfternoon === memberName) c.teacherAfternoon = '';
            if (Array.isArray(c.teachers)) {
              c.teachers = c.teachers.filter(t => t !== memberName);
            }
          });
        }

        saveState();
        renderTeamScreen();
        
        // Atualiza telas ativas se estiverem visíveis
        if (document.getElementById('screenIndicators')?.classList.contains('active')) {
          renderIndicatorsScreen();
        }
        if (document.getElementById('screenHome')?.classList.contains('active')) {
          renderHomeScreen();
        }

        closeEditMemberModal();
        showToast(`Profissional "${memberName}" removido e métricas recalculadas.`);
      }
    }

    function renderTeamTable() {
      renderTeamScreen();
    }

    function downloadTeamCsvTemplate() {
      const headers = ["Nome", "Cargo", "Unidade", "Supervisor", "Turma", "Email"];
      const sampleRows = [
        ["Maria Aparecida dos Santos", "Professora", "CEI Professora Maria de Lourdes", "Mariana Ferreira", "Infantil I", "maria.santos@escola.gov.br"],
        ["Sônia Regina Alcantara", "Coordenadora Pedagógica", "EMEI Pequeno Príncipe", "Clarice Barbosa", "", "sonia.alcantara@escola.gov.br"],
        ["Clarice Barbosa", "Formadora Pedagógica", "Polo Regional 1 (Norte)", "Helena Martins", "", "clarice.barbosa@escola.gov.br"],
        ["Rodrigo Toledo", "Núcleo de EI (Governança & Dados)", "Secretaria Municipal de Educação", "Helena Martins", "", "rodrigo.toledo@escola.gov.br"]
      ];
      const csvContent = '\uFEFF' + [
        headers.map(escapeUnitsCsvValue).join(';'),
        ...sampleRows.map(r => r.map(escapeUnitsCsvValue).join(';'))
      ].join('\n');
      downloadFile(csvContent, 'modelo_servidores_sertao_crianca.csv', 'text/csv;charset=utf-8');
      showToast('Planilha modelo de Servidores baixada com sucesso!');
    }

    function triggerTeamCsvImport() {
      document.getElementById('teamCsvFileInput').click();
    }

    // Parser auxiliar robusto para linhas CSV com suporte a delimitadores dentro de aspas
    function parseCsvLineCustom(line, delimiter = ',') {
      const result = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (c === delimiter && !inQuotes) {
          result.push(cur.trim());
          cur = '';
        } else {
          cur += c;
        }
      }
      result.push(cur.trim());
      return result;
    }

    function normalizeRoleData(rawRole) {
      const r = (rawRole || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (r.includes('coord')) {
        return { roleKey: 'coordenador', roleTitle: 'Coordenadora Pedagógica' };
      } else if (r.includes('formad')) {
        return { roleKey: 'formador', roleTitle: 'Formadora Pedagógica' };
      } else if (r.includes('nucleo') || r.includes('tecnic') || r.includes('admin') || r.includes('gestao') || r.includes('secretaria') || r.includes('ei')) {
        return { roleKey: 'nucleo_ei', roleTitle: 'Coordenadora do Núcleo de EI' };
      } else if (r.includes('pendent') || r.includes('aguard')) {
        return { roleKey: 'pendente', roleTitle: 'Acesso Pendente' };
      } else {
        return { roleKey: 'professora', roleTitle: 'Professora' };
      }
    }

    let pendingTeamCsvReconcilePlan = null;

    function computePersonNameSimilarity(a, b) {
      const na = (typeof normalizePersonNameForMatch === 'function')
        ? normalizePersonNameForMatch(a)
        : String(a || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
      const nb = (typeof normalizePersonNameForMatch === 'function')
        ? normalizePersonNameForMatch(b)
        : String(b || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
      if (!na || !nb) return 0;
      if (na === nb) return 1;
      if (typeof computeUnitNameSimilarity === 'function') {
        return computeUnitNameSimilarity(na, nb);
      }
      return 0;
    }

    function parseTeamCsvText(rawText) {
      const text = String(rawText || '').replace(/^\uFEFF/, '');
      const rawLines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
      if (rawLines.length === 0) return [];

      const firstLine = rawLines[0];
      const delimiter = (firstLine.indexOf(';') !== -1 && firstLine.split(';').length >= firstLine.split(',').length) ? ';' : ',';
      const headerCols = parseCsvLineCustom(firstLine, delimiter).map(h =>
        h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
      );

      let colId = headerCols.findIndex(h => h === 'id' || h === 'codigo' || h === 'identificador');
      let colName = headerCols.findIndex(h => h.includes('nome') || h === 'servidor' || h === 'profissional' || h === 'docente' || h === 'usuario');
      let colRole = headerCols.findIndex(h => h.includes('cargo') || h.includes('funcao') || h.includes('perfil') || h.includes('role'));
      let colSchool = headerCols.findIndex(h => h.includes('unidade') || h.includes('escola') || h === 'ue' || h.includes('polo') || h.includes('lotacao'));
      let colSupervisor = headerCols.findIndex(h => h.includes('supervisor') || h.includes('formadora') || h.includes('coordenadora') || h.includes('superior'));
      let colClass = headerCols.findIndex(h => h.includes('turma') || h.includes('agrupamento') || h.includes('sala') || h.includes('classe'));
      let colEmail = headerCols.findIndex(h => h.includes('email') || h.includes('correio'));

      const hasHeader = (colName !== -1 || colRole !== -1 || colSchool !== -1);
      const startIndex = hasHeader ? 1 : 0;

      if (!hasHeader) {
        const sample = parseCsvLineCustom(rawLines[0], delimiter);
        if (sample.length >= 6) {
          colId = 0; colName = 1; colRole = 2; colSchool = 3; colSupervisor = 4; colClass = 5;
        } else {
          colName = 0; colRole = 1; colSchool = 2; colSupervisor = 3; colClass = 4;
        }
      } else if (colName === -1) {
        colName = (colId === 0) ? 1 : 0;
      }

      const parsedRows = [];
      for (let i = startIndex; i < rawLines.length; i++) {
        const parts = parseCsvLineCustom(rawLines[i], delimiter);
        if (!parts || parts.length === 0 || !parts.some(p => p.length > 0)) continue;

        let rawName = (colName !== -1 && parts[colName]) ? parts[colName] : '';
        const rawId = (colId !== -1 && parts[colId]) ? parts[colId].trim() : '';
        if (!rawName && rawId) rawName = rawId;

        let resolvedName = resolveCanonicalUserName(rawName);
        if (!resolvedName && rawId) resolvedName = resolveCanonicalUserName(rawId);
        if (!resolvedName) continue;

        const rawRole = (colRole !== -1 && parts[colRole]) ? parts[colRole] : 'Professora';
        const { roleKey, roleTitle } = normalizeRoleData(rawRole);
        const school = (colSchool !== -1 && parts[colSchool]) ? parts[colSchool].trim() : 'CEI Professora Maria de Lourdes';
        let supervisor = (colSupervisor !== -1 && parts[colSupervisor]) ? parts[colSupervisor].trim() : '';
        supervisor = resolveCanonicalUserName(supervisor) || (roleKey === 'professora' ? 'Coordenação Pedagógica' : 'Helena Martins');
        const classAssigned = (colClass !== -1 && parts[colClass]) ? parts[colClass].trim() : (roleKey === 'professora' ? 'Infantil I' : '');
        let email = (colEmail !== -1 && parts[colEmail]) ? parts[colEmail].trim().toLowerCase() : '';
        if (roleKey === 'professora') email = '';

        parsedRows.push({
          rowIndex: i + 1,
          rawId,
          name: resolvedName,
          roleKey,
          roleTitle,
          school,
          supervisor,
          classAssigned,
          email
        });
      }
      return parsedRows;
    }

    function classifyTeamCsvRows(parsedRows, existingMembers) {
      const existing = Array.isArray(existingMembers) ? existingMembers : [];
      const matchedExistingIds = new Set();
      const matchedExact = [];
      const unmatchedRows = [];

      parsedRows.forEach(row => {
        let match = null;
        if (row.rawId) {
          match = existing.find(m => m && m.id === row.rawId && !matchedExistingIds.has(m.id));
        }
        if (!match && row.email) {
          match = existing.find(m => m && m.email && m.email.toLowerCase() === row.email && !matchedExistingIds.has(m.id));
        }
        if (!match) {
          const normRowName = normalizePersonNameForMatch(row.name);
          match = existing.find(m => m && !matchedExistingIds.has(m.id) &&
            normalizePersonNameForMatch(m.name) === normRowName && m.roleKey === row.roleKey);
        }
        if (match) {
          matchedExistingIds.add(match.id);
          matchedExact.push({ row, existingMember: match });
        } else {
          unmatchedRows.push(row);
        }
      });

      const needsTypoConfirm = [];
      const needsNewCheck = [];

      unmatchedRows.forEach(row => {
        let bestCandidate = null;
        let bestScore = 0;
        existing.forEach(m => {
          if (!m || matchedExistingIds.has(m.id)) return;
          const score = computePersonNameSimilarity(row.name, m.name);
          if (score >= 0.72 && score > bestScore) {
            bestScore = score;
            bestCandidate = m;
          }
        });
        if (bestCandidate) {
          needsTypoConfirm.push({
            row,
            candidate: bestCandidate,
            similarity: bestScore,
            decision: 'same'
          });
        } else {
          needsNewCheck.push({
            row,
            isConfirmedNew: false,
            linkExistingId: ''
          });
        }
      });

      const missingExistingMembers = existing.filter(m => m && !matchedExistingIds.has(m.id));
      const activeKey = appState.currentUserKey;
      const activeUserMissing = missingExistingMembers.some(m => {
        if (!m) return false;
        if (m.id === activeKey) return true;
        const dbKey = (typeof findUserDbKey === 'function') ? (findUserDbKey(m.id) || findUserDbKey(m.name)) : null;
        return dbKey === activeKey;
      });

      return {
        parsedRows,
        matchedExact,
        needsTypoConfirm,
        needsNewCheck,
        missingExistingMembers,
        activeUserKey: activeKey,
        activeUserMissing
      };
    }

    function countMemberActiveLinks(memberName) {
      const schedulesCount = (appState.schedules || []).filter(s => s && s.targetName === memberName).length;
      const draftsCount = (appState.observations || []).filter(o => o && o.status === 'draft' && o.teacherName === memberName).length;
      let classesCount = 0;
      if (Array.isArray(appState.classes)) {
        appState.classes.forEach(c => {
          if (!c) return;
          if (c.teacher === memberName || c.teacherMorning === memberName || c.teacherAfternoon === memberName ||
              (Array.isArray(c.teachers) && c.teachers.includes(memberName))) {
            classesCount++;
          }
        });
      }
      return { schedulesCount, draftsCount, classesCount };
    }

    function openTeamCsvReconcileModal(plan) {
      pendingTeamCsvReconcilePlan = plan;
      renderTeamCsvReconcileModalBody(plan);
      const modal = document.getElementById('modalTeamCsvReconcile');
      if (modal) modal.classList.add('open');
    }

    function closeTeamCsvReconcileModal() {
      pendingTeamCsvReconcilePlan = null;
      const modal = document.getElementById('modalTeamCsvReconcile');
      if (modal) modal.classList.remove('open');
    }

    function onTeamCsvTypoDecisionChange(idx, value) {
      if (!pendingTeamCsvReconcilePlan || !pendingTeamCsvReconcilePlan.needsTypoConfirm[idx]) return;
      pendingTeamCsvReconcilePlan.needsTypoConfirm[idx].decision = value;
    }

    function onTeamCsvNewCheckChange(idx, checked) {
      if (!pendingTeamCsvReconcilePlan || !pendingTeamCsvReconcilePlan.needsNewCheck[idx]) return;
      pendingTeamCsvReconcilePlan.needsNewCheck[idx].isConfirmedNew = !!checked;
      if (checked) pendingTeamCsvReconcilePlan.needsNewCheck[idx].linkExistingId = '';
    }

    function onTeamCsvLinkExistingChange(idx, existingId) {
      if (!pendingTeamCsvReconcilePlan || !pendingTeamCsvReconcilePlan.needsNewCheck[idx]) return;
      pendingTeamCsvReconcilePlan.needsNewCheck[idx].linkExistingId = existingId || '';
      if (existingId) pendingTeamCsvReconcilePlan.needsNewCheck[idx].isConfirmedNew = false;
    }

    function escapeTeamHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function renderTeamCsvReconcileModalBody(plan) {
      const summaryEl = document.getElementById('teamCsvReconcileSummary');
      const bodyEl = document.getElementById('teamCsvReconcileBody');
      if (!summaryEl || !bodyEl) return;

      summaryEl.innerHTML = `
        <div class="reconcile-summary-grid">
          <div class="reconcile-stat"><strong>${plan.matchedExact.length}</strong><span>Correspondências exatas</span></div>
          <div class="reconcile-stat"><strong>${plan.needsTypoConfirm.length}</strong><span>Suspeitas de digitação</span></div>
          <div class="reconcile-stat"><strong>${plan.needsNewCheck.length}</strong><span>Novos / sem vínculo</span></div>
          <div class="reconcile-stat reconcile-stat-danger"><strong>${plan.missingExistingMembers.length}</strong><span>Serão removidos</span></div>
        </div>
        ${plan.activeUserMissing ? `<div class="reconcile-alert-box">O usuário atualmente logado não consta na planilha e será preservado automaticamente para evitar bloqueio da sessão ativa.</div>` : ''}
      `;

      let html = '';

      if (plan.needsTypoConfirm.length > 0) {
        html += `<div class="reconcile-section"><h4>Possíveis erros de digitação — são a mesma pessoa?</h4>`;
        plan.needsTypoConfirm.forEach((item, idx) => {
          const pct = Math.round(item.similarity * 100);
          html += `
            <div class="reconcile-row-card">
              <div class="reconcile-row-info">
                <div><strong>Planilha:</strong> ${escapeTeamHtml(item.row.name)} (${escapeTeamHtml(item.row.roleTitle)})</div>
                <div><strong>Cadastro atual:</strong> ${escapeTeamHtml(item.candidate.name)} (${escapeTeamHtml(item.candidate.roleTitle)}) — ${pct}% similar</div>
              </div>
              <div class="reconcile-row-actions">
                <select class="form-control" onchange="onTeamCsvTypoDecisionChange(${idx}, this.value)">
                  <option value="same" ${item.decision === 'same' ? 'selected' : ''}>Sim, manter cadastro e histórico</option>
                  <option value="new" ${item.decision === 'new' ? 'selected' : ''}>Não, cadastrar como novo servidor</option>
                </select>
              </div>
            </div>
          `;
        });
        html += `</div>`;
      }

      if (plan.needsNewCheck.length > 0) {
        const linkOptions = plan.missingExistingMembers
          .map(m => `<option value="${escapeTeamHtml(m.id)}">${escapeTeamHtml(m.name)} (${escapeTeamHtml(m.roleTitle || m.roleKey)})</option>`)
          .join('');
        html += `<div class="reconcile-section"><h4>Servidores sem correspondência automática</h4>`;
        plan.needsNewCheck.forEach((item, idx) => {
          html += `
            <div class="reconcile-row-card">
              <div class="reconcile-row-info">
                <div><strong>${escapeTeamHtml(item.row.name)}</strong> — ${escapeTeamHtml(item.row.roleTitle)} (${escapeTeamHtml(item.row.school)})</div>
              </div>
              <div class="reconcile-row-actions">
                <label class="reconcile-checkbox-label">
                  <input type="checkbox" ${item.isConfirmedNew ? 'checked' : ''} onchange="onTeamCsvNewCheckChange(${idx}, this.checked)" />
                  Este(a) servidor(a) é novo(a) na rede?
                </label>
                ${linkOptions ? `
                  <select class="form-control" onchange="onTeamCsvLinkExistingChange(${idx}, this.value)">
                    <option value="">Ou vincular a um servidor existente...</option>
                    ${linkOptions}
                  </select>
                ` : ''}
              </div>
            </div>
          `;
        });
        html += `</div>`;
      }

      if (plan.missingExistingMembers.length > 0) {
        html += `<div class="reconcile-section reconcile-section-danger"><h4>Servidores que não constam na planilha e serão removidos da rede</h4>`;
        plan.missingExistingMembers.forEach(m => {
          const links = countMemberActiveLinks(m.name);
          const isActiveUser = (m.id === plan.activeUserKey) ||
            (typeof findUserDbKey === 'function' && (findUserDbKey(m.id) === plan.activeUserKey || findUserDbKey(m.name) === plan.activeUserKey));
          html += `
            <div class="reconcile-row-card reconcile-row-remove">
              <div class="reconcile-row-info">
                <div><strong>${escapeTeamHtml(m.name)}</strong> — ${escapeTeamHtml(m.roleTitle || m.roleKey)} (${escapeTeamHtml(m.school || 'Sem unidade')})</div>
                <div class="reconcile-row-meta">Vínculos ativos a limpar: ${links.schedulesCount} agendamento(s), ${links.draftsCount} rascunho(s), ${links.classesCount} turma(s)</div>
                ${isActiveUser ? `<div class="reconcile-row-meta">Sessão ativa: será preservado automaticamente.</div>` : ''}
              </div>
            </div>
          `;
        });
        html += `</div>`;
      }

      bodyEl.innerHTML = html;
    }

    function confirmTeamCsvReconcile() {
      if (!pendingTeamCsvReconcilePlan) return;
      const plan = pendingTeamCsvReconcilePlan;
      closeTeamCsvReconcileModal();
      applyTeamCsvReconcile(plan);
    }

    function applyTeamCsvReconcile(plan) {
      if (!appState.customUsers) appState.customUsers = {};
      if (!Array.isArray(appState.removedUserKeys)) appState.removedUserKeys = [];

      const nextTeamMembers = [];
      const preservedIds = new Set();

      const upsertMemberRecord = (row, existingMember) => {
        const memberId = existingMember ? existingMember.id : (row.rawId || ('usr-' + Date.now() + '-' + Math.floor(Math.random() * 10000)));
        const oldName = existingMember ? existingMember.name : null;
        const memberData = {
          ...(existingMember || {}),
          id: memberId,
          name: row.name,
          roleKey: row.roleKey,
          roleTitle: row.roleTitle,
          school: row.school,
          supervisor: row.supervisor,
          classAssigned: row.classAssigned,
          email: row.roleKey === 'professora' ? '' : row.email,
          avatarText: row.name.substring(0, 2).toUpperCase()
        };

        nextTeamMembers.push(memberData);
        preservedIds.add(memberId);

        // Remove da lista de usuários removidos caso esteja retornando
        appState.removedUserKeys = appState.removedUserKeys.filter(k => k !== memberId);

        if (oldName && oldName !== row.name) {
          if (Array.isArray(appState.schedules)) {
            appState.schedules.forEach(s => { if (s && s.targetName === oldName) s.targetName = row.name; });
          }
          if (Array.isArray(appState.observations)) {
            appState.observations.forEach(o => { if (o && o.status === 'draft' && o.teacherName === oldName) o.teacherName = row.name; });
          }
          if (Array.isArray(appState.notes)) {
            appState.notes.forEach(n => { if (n && n.teacherName === oldName) n.teacherName = row.name; });
          }
          if (Array.isArray(appState.classes)) {
            appState.classes.forEach(c => {
              if (!c) return;
              if (c.teacher === oldName) c.teacher = row.name;
              if (c.teacherMorning === oldName) c.teacherMorning = row.name;
              if (c.teacherAfternoon === oldName) c.teacherAfternoon = row.name;
              if (Array.isArray(c.teachers)) c.teachers = c.teachers.map(t => t === oldName ? row.name : t);
            });
          }
        }

        if (row.roleKey !== 'professora' && (memberData.email || memberId.startsWith('usr-') || USERS_DB[memberId])) {
          const authRecord = {
            id: memberId,
            name: row.name,
            email: memberData.email || `${row.name.toLowerCase().replace(/\s+/g, '.')}@sertao.edu`,
            password: (USERS_DB[memberId] && USERS_DB[memberId].password) || '123456',
            roleKey: row.roleKey,
            roleTitle: row.roleTitle,
            school: row.school,
            supervisor: row.supervisor,
            avatarText: memberData.avatarText,
            mustChangePassword: (USERS_DB[memberId] && USERS_DB[memberId].mustChangePassword !== undefined) ? USERS_DB[memberId].mustChangePassword : true
          };
          appState.customUsers[memberId] = authRecord;
          USERS_DB[memberId] = authRecord;
        }
      };

      (plan.matchedExact || []).forEach(item => upsertMemberRecord(item.row, item.existingMember));
      (plan.needsTypoConfirm || []).forEach(item => {
        if (item.decision === 'same' && item.candidate) {
          upsertMemberRecord(item.row, item.candidate);
        } else {
          upsertMemberRecord(item.row, null);
        }
      });
      (plan.needsNewCheck || []).forEach(item => {
        if (item.linkExistingId) {
          const linked = (plan.missingExistingMembers || []).find(m => m && m.id === item.linkExistingId);
          upsertMemberRecord(item.row, linked || null);
        } else if (item.isConfirmedNew) {
          upsertMemberRecord(item.row, null);
        }
      });

      const removedMembers = [];
      (plan.missingExistingMembers || []).forEach(m => {
        if (!m || preservedIds.has(m.id)) return;
        const dbKey = (typeof findUserDbKey === 'function') ? (findUserDbKey(m.id) || findUserDbKey(m.name) || findUserDbKey(m.email)) : null;
        const isActiveSession = (m.id === appState.currentUserKey) || (dbKey && dbKey === appState.currentUserKey);
        if (isActiveSession) {
          nextTeamMembers.push(m);
          preservedIds.add(m.id);
          return;
        }
        removedMembers.push({ member: m, dbKey });
      });

      removedMembers.forEach(({ member, dbKey }) => {
        [member.id, dbKey].forEach(k => {
          if (k && k !== appState.currentUserKey) {
            if (!appState.removedUserKeys.includes(k)) appState.removedUserKeys.push(k);
            if (appState.customUsers[k]) delete appState.customUsers[k];
            if (USERS_DB[k]) delete USERS_DB[k];
          }
        });
        const memberName = member.name;
        if (Array.isArray(appState.schedules)) {
          appState.schedules = appState.schedules.filter(s => s && s.targetName !== memberName);
        }
        if (Array.isArray(appState.observations)) {
          appState.observations = appState.observations.filter(o => !(o && o.status === 'draft' && o.teacherName === memberName));
        }
        if (Array.isArray(appState.classes)) {
          appState.classes.forEach(c => {
            if (!c) return;
            if (c.teacher === memberName) c.teacher = '';
            if (c.teacherMorning === memberName) c.teacherMorning = '';
            if (c.teacherAfternoon === memberName) c.teacherAfternoon = '';
            if (Array.isArray(c.teachers)) c.teachers = c.teachers.filter(t => t !== memberName);
          });
        }
      });

      appState.teamMembers = nextTeamMembers;
      appState.teamManagedByCsv = true;

      if (typeof ensureRelationalIdsIntegrity === 'function') ensureRelationalIdsIntegrity();
      saveState();
      renderTeamScreen();
      if (typeof renderClassesScreen === 'function' && document.getElementById('screenClasses')?.classList.contains('active')) renderClassesScreen();
      if (typeof renderScheduleScreen === 'function' && document.getElementById('screenSchedule')?.classList.contains('active')) renderScheduleScreen();
      if (typeof renderIndicatorsScreen === 'function' && document.getElementById('screenIndicators')?.classList.contains('active')) renderIndicatorsScreen();
      if (typeof renderHomeScreen === 'function' && document.getElementById('screenHome')?.classList.contains('active')) renderHomeScreen();

      showToast(`Base de servidores atualizada: ${nextTeamMembers.length} ativo(s), ${removedMembers.length} removido(s).`);
    }

    function handleTeamCsvUpload(e) {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = function(evt) {
        try {
          const rawText = String(evt.target.result || '');
          if (rawText.includes('\uFFFD') && !file._retriedLatin1) {
            file._retriedLatin1 = true;
            const latinReader = new FileReader();
            latinReader.onload = reader.onload;
            latinReader.readAsText(file, 'ISO-8859-1');
            return;
          }
          const parsedRows = parseTeamCsvText(rawText);
          if (parsedRows.length === 0) {
            showToast('A planilha selecionada está vazia ou sem linhas válidas.');
            return;
          }

          const plan = classifyTeamCsvRows(parsedRows, appState.teamMembers || []);
          const needsModal = plan.needsTypoConfirm.length > 0 || plan.needsNewCheck.length > 0 || plan.missingExistingMembers.length > 0;
          if (needsModal) {
            openTeamCsvReconcileModal(plan);
          } else if (confirm(`Confirmar atualização de ${plan.matchedExact.length} servidor(es) a partir da planilha?`)) {
            applyTeamCsvReconcile(plan);
          }
        } catch (err) {
          console.error('Erro ao importar CSV de Servidores:', err);
          showToast('Erro ao processar o arquivo CSV de Servidores: ' + (err.message || 'verifique o formato.'));
        }
      };
      reader.readAsText(file, 'UTF-8');
      e.target.value = '';
    }

    function downloadFile(content, fileName, contentType) {
      const a = document.createElement("a");
      const file = new Blob([content], { type: contentType });
      a.href = URL.createObjectURL(file);
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(a.href);
    }

