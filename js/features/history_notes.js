    // --- 8. HOME & HISTORY SCREENS ---
    let homeScheduledVisibleLimit = 3;
    let homeScheduledModalVisibleLimit = 5;
    let homeDraftsVisibleLimit = 3;

    function showMoreHomeScheduled() {
      homeScheduledVisibleLimit += 3;
      renderHomeScreen();
    }

    function resetHomeScheduledLimit() {
      homeScheduledVisibleLimit = 3;
      renderHomeScreen();
    }

    function showMoreHomeDrafts() {
      homeDraftsVisibleLimit += 3;
      renderHomeScreen();
    }

    function resetHomeDraftsLimit() {
      homeDraftsVisibleLimit = 3;
      renderHomeScreen();
    }

    function switchPedagSubTab(tabName) {
      const user = getCurrentUser();
      // Se for referenciada sub-aba legada 'rubrics', direciona para 'units'
      if (tabName === 'rubrics') tabName = 'units';
      // Núcleo de EI não possui a tela de turmas da rede municipal: direciona suavemente para 'units'
      if (isNucleoEI(user) && tabName === 'classes') {
        tabName = 'units';
      }
      // Blindagem RBAC: Coordenadores e Formadores NÃO podem acessar a tela de gestão da base SSOT / Extrações
      if (!isNucleoEI(user) && tabName === 'exports') {
        tabName = (user.roleKey === 'coordenador') ? 'classes' : 'units';
      }
      appState.currentPedagSubTab = tabName;
      document.querySelectorAll('.pedag-subtab-btn').forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById('pedagTab' + tabName.charAt(0).toUpperCase() + tabName.slice(1));
      if(activeBtn) activeBtn.classList.add('active');

      document.querySelectorAll('.pedag-subview').forEach(view => view.style.display = 'none');
      const activeView = document.getElementById('pedagView' + tabName.charAt(0).toUpperCase() + tabName.slice(1));
      if(activeView) activeView.style.display = 'block';

      if (tabName === 'units') renderUnitsScreen();
      if (tabName === 'classes') renderClassesScreen();
      if (tabName === 'team') renderTeamScreen();
    }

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

    function renderHomeScreen() {
      checkAndAutoArchive(true);
      const scopedObs = getScopedObservations();
      const user = getCurrentUser();
      const secondaryOn = (typeof areSecondaryModulesActive === 'function') ? areSecondaryModulesActive() : false;

      // Only creator's drafts
      const drafts = scopedObs.filter(o => o.status === 'draft' && o.evaluatedBy === user.name);
      const finalized = scopedObs.filter(o => o.status === 'finalized');
      const notes = getScopedNotes();
      const activeNotes = notes.filter(n => !n.archived);
      const activeFinalized = finalized.filter(f => !f.archived);

      const draftsHeader = document.getElementById('homeDraftsHeader');
      if (draftsHeader) draftsHeader.innerText = `Meus rascunhos (${drafts.length})`;
      const finCount = document.getElementById('homeFinalizedCount');
      if (finCount) finCount.innerText = `${activeFinalized.length} Observações Ativas`;
      const notesCount = document.getElementById('homeNotesCountText');
      if (notesCount) notesCount.innerText = `${activeNotes.length} Ocorrências Ativas`;

      const isGestao = isNucleoEI(user);
      const isCoord = user.roleKey === 'coordenador';
      const coordHomeHub = document.getElementById('coordinatorHomeHub');
      const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
      const coordHintEl = document.getElementById('homeCoordWelcomeHint');
      const homeStandardView = document.getElementById('homeStandardView');
      const homeGestaoView = document.getElementById('homeGestaoView');
      const formadoraDashEl = document.getElementById('formadoraHomeDashboard');
      const nucleoEiDashEl = document.getElementById('nucleoEiHomeDashboard');
      const draftsSection = document.getElementById('homeDraftsSection');
      const homeOpCard = document.getElementById('homeOpManagementCard');
      const quickSchedBtn = document.getElementById('btnQuickScheduleFromHome');
      const homeCalBtn = document.getElementById('btnOpenHomeCalendarModal');
      const heroBtnEl = document.getElementById('btnNewObsHero');

      if (heroBtnEl && isGestao) {
        heroBtnEl.style.display = 'none';
      }
      if (homeStandardView) {
        homeStandardView.style.display = 'block';
        homeStandardView.classList.toggle('is-coordinator-home', isCoord);
      }
      if (coordHomeHub) coordHomeHub.style.display = isCoord ? 'block' : 'none';
      if (coordSchedBtn) coordSchedBtn.style.display = isCoord ? 'inline-flex' : 'none';
      if (coordHintEl) coordHintEl.style.display = isCoord ? 'block' : 'none';
      if (homeGestaoView) {
        homeGestaoView.style.display = 'none';
      }

      if (quickSchedBtn) {
        quickSchedBtn.style.display = (!isGestao && !isHistoricalAcademicYear() && (user.roleKey === 'coordenador' || (user.roleKey === 'formador' && secondaryOn))) ? 'inline-flex' : 'none';
      }
      if (homeCalBtn) {
        homeCalBtn.style.display = (!isGestao && (user.roleKey === 'coordenador' || (user.roleKey === 'formador' && secondaryOn))) ? 'inline-flex' : 'none';
      }

      // Dashboard Executivo do Polo para Formadora
      if (formadoraDashEl) {
        if (!isGestao && user.roleKey === 'formador') {
          formadoraDashEl.style.display = 'block';
          renderFormadoraHomeDashboard(user, formadoraDashEl);
        } else {
          formadoraDashEl.style.display = 'none';
          formadoraDashEl.innerHTML = '';
        }
      }

      // Dashboard Executivo da Rede para Coordenadora do Núcleo de EI
      if (nucleoEiDashEl) {
        if (isGestao) {
          nucleoEiDashEl.style.display = 'block';
          renderNucleoEiHomeDashboard(user, nucleoEiDashEl);
        } else {
          nucleoEiDashEl.style.display = 'none';
          nucleoEiDashEl.innerHTML = '';
        }
      }

      // Visibilidade de Rascunhos e Card de Gestão Operacional
      // Na visão do coordenador, rascunhos só ocupam tela quando houver rascunho ativo (zero caixas vazias)
      if (draftsSection) {
        if (isGestao || (user.roleKey === 'formador' && !secondaryOn) || user.roleKey === 'pendente' || user.roleKey === 'professora' || (isCoord && drafts.length === 0)) {
          draftsSection.style.display = 'none';
        } else {
          draftsSection.style.display = 'block';
        }
      }
      if (homeOpCard && (user.roleKey === 'coordenador' || (user.roleKey === 'formador' && !secondaryOn))) {
        homeOpCard.style.display = 'none';
      }

      const escHtmlHome = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const parseIsoDate = (iso) => {
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
        const p = iso.split('-').map(Number);
        return new Date(p[0], p[1] - 1, p[2]);
      };
      const todayIso = getTodayDateString();
      const todayDt = parseIsoDate(todayIso);
      const SHORT_MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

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

      const container = document.getElementById('homeDraftsContainer');
      if (container) {
        container.innerHTML = '';

        if (drafts.length === 0) {
          container.innerHTML = `<div class="card" style="padding:12px 16px; color:var(--text-secondary); font-size:13px;">Nenhum rascunho em andamento.</div>`;
        } else {
        const visibleDrafts = drafts.slice(0, homeDraftsVisibleLimit);
        visibleDrafts.forEach(d => {
          const item = document.createElement('div');
          item.className = 'draft-card';

          let typeIcon = '';
          let titleText = '';
          if (d.evaluatedType === 'turma') {
            typeIcon = `<svg class="btn-icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
            titleText = d.className;
          } else if (d.evaluatedType === 'coordenador') {
            typeIcon = `<svg class="btn-icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/></svg>`;
            titleText = `Coordenadora: ${d.teacherName}`;
          } else {
            typeIcon = `<svg class="btn-icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="7" r="4"/><path d="M5.5 21v-2a6.5 6.5 0 0 1 13 0v2"/></svg>`;
            titleText = d.teacherName;
          }

          let stageBadge = '';
          let actionBtnText = 'Continuar';
          let actionBtnStyle = 'padding:8px 14px;';

          if (d.isIntegral) {
            if (d.integralStage === 'vespertino') {
              stageBadge = `<span class="badge-stage-vespertino"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>Aguardando tarde · Etapa 2/2</span>`;
              actionBtnText = 'Retomar à tarde →';
              actionBtnStyle = 'padding:8px 14px; background:#7C3AED; border-color:#6D28D9; font-weight:700;';
            } else {
              stageBadge = `<span class="badge-stage-matutino"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>Etapa 1 · Matutino</span>`;
            }
          }

          // Contagem de progresso de preenchimento
          let filledCount = 0;
          let totalCount = 0;
          if (typeof getActiveSections === 'function') {
            const secs = getActiveSections(d) || [];
            secs.forEach(sec => (sec.subSections || []).forEach(sub => (sub.criteria || []).forEach(c => {
              totalCount++;
              const isDone = typeof isCriterionComplete === 'function'
                ? isCriterionComplete(d, c.id)
                : Boolean(d.responses && d.responses[c.id]);
              if (isDone) filledCount++;
            })));
          }
          const progressBadge = totalCount > 0
            ? `<span class="draft-progress-pill">${filledCount}/${totalCount}</span>`
            : '';

          const pedagText = d.evaluatedType === 'turma'
            ? (d.teachers && d.teachers.length > 0 ? d.teachers.join(', ') : (d.teacherName || 'Equipe docente'))
            : (d.className || 'Coordenação Pedagógica');

          const startRaw = d.startDate || d.date || '';
          const startBR = (typeof formatDateBR === 'function' ? formatDateBR(startRaw) : startRaw) || startRaw;
          const startDt = parseIsoDate(startRaw);
          const draftAgeDays = (startDt && todayDt) ? Math.round((todayDt - startDt) / (1000 * 60 * 60 * 24)) : null;

          let startLabel = startBR ? `Iniciado em ${startBR}` : 'Data de início não informada';
          let isMultiDay = false;
          if (draftAgeDays === 0 && startBR) {
            startLabel = `Iniciado hoje (${startBR})`;
          } else if (draftAgeDays === 1 && startBR) {
            startLabel = `Iniciado ontem (${startBR})`;
            isMultiDay = true;
          } else if (draftAgeDays !== null && draftAgeDays > 1 && startBR) {
            startLabel = `Iniciado em ${startBR} · há ${draftAgeDays} dias`;
            isMultiDay = true;
          }

          const morningInfoHtml = (d.isIntegral && d.morningObs && d.morningObs.completed)
            ? `<span class="draft-morning-done">Manhã: ${escHtmlHome(d.morningObs.startTime || '08:00')}–${escHtmlHome(d.morningObs.endTime || '11:30')} (${d.morningObs.durationMinutes || '--'}m)</span>`
            : '';

          item.innerHTML = `
            <div class="draft-card-body">
              <div class="draft-card-top">
                <div class="draft-teacher" style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
                  <span class="draft-type-tag">
                    <span class="draft-type-icon">${typeIcon}</span>
                    <span>${escHtmlHome(titleText)}</span>
                  </span>
                  ${stageBadge}
                </div>
                ${progressBadge}
              </div>

              <div class="draft-pedag-row">
                <span class="draft-pedag-teachers">${escHtmlHome(pedagText)}</span>
                <span class="draft-bimester-pill">${escHtmlHome(d.bimester || 'Bimestre')}</span>
                ${(d.bimester && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(d.bimester, todayIso, d.academicYear))
                  ? `<span class="draft-expired-pill">Período encerrado</span>`
                  : ''}
              </div>

              <div class="draft-date-row ${isMultiDay ? 'is-multiday' : ''}">
                <span class="draft-date-pill">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  <span>${escHtmlHome(startLabel)}</span>
                </span>
                ${morningInfoHtml}
              </div>
            </div>

            <div class="draft-actions-row">
              <button type="button" class="btn btn-secondary draft-btn-delete-icon" onclick="confirmDeleteObservation('${d.id}')" aria-label="Excluir rascunho" title="Excluir rascunho">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
              </button>
              <button class="btn btn-primary draft-btn-continue" style="${actionBtnStyle}" onclick="resumeObservation('${d.id}', ${isHistoricalAcademicYear(d.academicYear) ? 'true' : 'false'})">${isHistoricalAcademicYear(d.academicYear) ? 'Visualizar' : actionBtnText}</button>
            </div>
          `;
          container.appendChild(item);
        });

        if (drafts.length > visibleDrafts.length) {
          const remainingDrafts = drafts.length - visibleDrafts.length;
          const moreDraftsBtn = document.createElement('button');
          moreDraftsBtn.type = 'button';
          moreDraftsBtn.className = 'btn btn-secondary timeline-see-all-btn';
          moreDraftsBtn.onclick = () => showMoreHomeDrafts();
          moreDraftsBtn.innerText = `Mostrar mais (${remainingDrafts} restante${remainingDrafts > 1 ? 's' : ''})`;
          container.appendChild(moreDraftsBtn);
        } else if (homeDraftsVisibleLimit > 3 && drafts.length > 3) {
          const lessDraftsBtn = document.createElement('button');
          lessDraftsBtn.type = 'button';
          lessDraftsBtn.className = 'btn btn-secondary timeline-see-all-btn';
          lessDraftsBtn.onclick = () => resetHomeDraftsLimit();
          lessDraftsBtn.innerText = 'Mostrar menos';
          container.appendChild(lessDraftsBtn);
        }
        }
      }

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
    }

    function computeSimpleObsPct(obsList, activeSections) {
      if (!Array.isArray(obsList) || obsList.length === 0) return null;
      if (typeof calculateHierarchyStats === 'function') {
        const stats = calculateHierarchyStats(obsList, activeSections);
        return stats.score !== undefined ? stats.score : (stats.totalValid > 0 ? Math.round((stats.totalPts / stats.totalValid) * 100) : null);
      }
      return null;
    }

    function renderFormadoraHomeDashboard(user, container) {
      if (!container || !user) return;
      const activeYear = (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      const poloName = user.school || 'Polo Regional 1 (Norte)';
      const activeSections = (appState && appState.activeSectionsTeacher) || DEFAULT_SECTIONS_TEACHER;
      const currentBim = (typeof getCurrentSchoolBimester === 'function') ? getCurrentSchoolBimester() : '1º Bimestre';

      const poloUnits = (appState.units || []).filter(u =>
        (user.poloId && u.poloId && u.poloId === user.poloId) || u.polo === poloName
      );
      const poloUnitNames = poloUnits.map(u => u.name);

      const redeFinalized = (appState.observations || []).filter(o =>
        (o.status === 'finalized' || o.status === 'concluida') &&
        (o.evaluatedType === 'professora' || o.evaluatedType === 'turma') &&
        String(o.academicYear || activeYear) === String(activeYear)
      );
      const poloFinalized = redeFinalized.filter(o =>
        (o.poloId && user.poloId && o.poloId === user.poloId) ||
        (o.schoolName && poloUnitNames.includes(o.schoolName))
      );

      const redePct = computeSimpleObsPct(redeFinalized, activeSections);
      const poloPct = computeSimpleObsPct(poloFinalized, activeSections);
      const deltaPct = (poloPct !== null && redePct !== null) ? (poloPct - redePct) : null;

      let totalPoloClasses = 0;
      let observedPoloClassesCurBim = 0;
      const escAttr = s => String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const escHtml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

      const unitCardsHtml = poloUnits.map(u => {
        const clsList = (typeof getClassesForSchool === 'function') ? getClassesForSchool(u.name) : [];
        totalPoloClasses += clsList.length;

        const uObs = poloFinalized.filter(o => (u.id && o.escolaId === u.id) || o.schoolName === u.name);
        const uCurBimObs = uObs.filter(o => o.bimester === currentBim);
        const observedSet = new Set(uCurBimObs.map(o => o.classId || o.className).filter(Boolean));
        observedPoloClassesCurBim += Math.min(clsList.length, observedSet.size);

        const uPct = computeSimpleObsPct(uObs, activeSections);
        const coord = (appState.teamMembers || []).find(m =>
          m.roleKey === 'coordenador' && ((u.id && m.escolaId === u.id) || m.school === u.name)
        );
        const coordName = coord ? coord.name : 'Coordenação não vinculada';

        const deltaUnit = (uPct !== null && redePct !== null) ? (uPct - redePct) : null;
        const deltaBadge = deltaUnit === null
          ? `<span class="badge-hallmark-neutral">Sem avaliações</span>`
          : `<span class="benchmark-delta-badge ${deltaUnit >= 0 ? 'delta-success' : 'delta-warning'}">${deltaUnit >= 0 ? '+' : ''}${deltaUnit} pp vs. Rede</span>`;

        return `
          <div class="formadora-school-card">
            <div class="formadora-school-top">
              <div>
                <div class="formadora-school-name">${escHtml(u.name)}</div>
                <div class="formadora-school-coord">Coord.: ${escHtml(coordName)} · ${observedSet.size}/${clsList.length} turmas (${currentBim})</div>
              </div>
              <div class="formadora-school-score">${uPct !== null ? uPct + '%' : '—'}</div>
            </div>
            <div class="formadora-school-bottom">
              ${deltaBadge}
              <div class="formadora-school-actions">
                <button type="button" class="btn btn-secondary formadora-mini-btn" onclick="openFormadoraUnitSummary('${escAttr(u.name)}')">Ver dados</button>
                <button type="button" class="btn btn-primary formadora-mini-btn" onclick="openFormadoraNoteForSchool('${escAttr(u.name)}', '${escAttr(coordName)}')">Nota</button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      const covPct = totalPoloClasses > 0 ? Math.round((observedPoloClassesCurBim / totalPoloClasses) * 100) : 0;
      const activeNotesCount = (typeof getScopedNotes === 'function')
        ? getScopedNotes().filter(n => !n.archived && !n.resolved).length
        : 0;

      let homeSystemicHtml = '';
      if (typeof calculateHierarchyStats === 'function' && typeof analyzeSystemicHighlights === 'function' && poloFinalized.length > 0) {
        const poloStats = calculateHierarchyStats(poloFinalized, activeSections);
        const redeStats = calculateHierarchyStats(redeFinalized, activeSections);
        const homeSys = analyzeSystemicHighlights(poloStats, redeStats, poloFinalized, activeSections);
        const topDiffs = (homeSys.difficulties || []).slice(0, 2);
        const topVirtues = (homeSys.virtues || []).slice(0, 2);
        if (topDiffs.length > 0 || topVirtues.length > 0) {
          const renderMiniList = (items, isDiff) => items.map(it => `
            <div class="formadora-home-sys-item ${isDiff ? 'is-difficulty' : 'is-virtue'}">
              <div class="formadora-home-sys-name">${escHtml(it.title)}</div>
              <strong class="formadora-home-sys-score ${isDiff ? 'is-difficulty' : 'is-virtue'}">${it.score}%</strong>
            </div>
          `).join('');

          homeSystemicHtml = `
            <div class="ind-surface-card" id="formadoraHomeSystemicCard" style="margin-bottom:16px;">
              <div class="ind-card-head" style="margin-bottom:10px;">
                <div>
                  <h3 class="ind-card-title">Destaques sistêmicos do polo</h3>
                  <div class="ind-muted-count">Dimensões e subdimensões com maior fragilidade ou solidez</div>
                </div>
                <button type="button" class="ind-inline-link" onclick="navigateToTab('indicators')">Ver análise nos Dados →</button>
              </div>
              <div class="ind-systemic-grid">
                <div class="ind-systemic-col is-difficulty">
                  <div class="ind-systemic-col-head">
                    <span class="ind-systemic-col-title">Dificuldades sistêmicas</span>
                    <span class="ind-systemic-col-count">${(homeSys.difficulties || []).length}</span>
                  </div>
                  <div class="ind-systemic-list">
                    ${topDiffs.length > 0 ? renderMiniList(topDiffs, true) : `<div class="ind-empty-subtle">Sem alertas sistêmicos neste recorte.</div>`}
                  </div>
                </div>
                <div class="ind-systemic-col is-virtue">
                  <div class="ind-systemic-col-head">
                    <span class="ind-systemic-col-title">Virtudes sistêmicas</span>
                    <span class="ind-systemic-col-count">${(homeSys.virtues || []).length}</span>
                  </div>
                  <div class="ind-systemic-list">
                    ${topVirtues.length > 0 ? renderMiniList(topVirtues, false) : `<div class="ind-empty-subtle">Sem virtudes acima do limiar neste recorte.</div>`}
                  </div>
                </div>
              </div>
            </div>
          `;
        }
      }

      container.innerHTML = `
        <div class="formadora-polo-hero">
          <div class="formadora-polo-metrics">
            <div>
              <div class="formadora-polo-label">${escHtml(poloName)} · Índice agregado (${activeYear})</div>
              <div class="formadora-polo-value-row">
                <span class="formadora-polo-value">${poloPct !== null ? poloPct + '%' : '—'}</span>
                ${deltaPct !== null ? `<span class="benchmark-delta-badge ${deltaPct >= 0 ? 'delta-success' : 'delta-warning'}">${deltaPct >= 0 ? '+' : ''}${deltaPct} pp vs. Rede (${redePct}%)</span>` : ''}
              </div>
              <div class="formadora-polo-sub">Cobertura em ${currentBim}: ${observedPoloClassesCurBim}/${totalPoloClasses} turmas (${covPct}%) · ${activeNotesCount} encaminhamento(s) em aberto</div>
            </div>
          </div>
          <div class="formadora-polo-actions">
            <button type="button" class="btn btn-primary" onclick="openFormadoraCompareView('coordinators')">Comparar escolas e coordenações</button>
            <button type="button" class="btn btn-secondary" onclick="openFormadoraCompareView('formadoras')">Comparar entre formadoras</button>
            <button type="button" class="btn btn-secondary" onclick="openFormadoraNoteForSchool('', '')">+ Encaminhamento formativo</button>
          </div>
        </div>

        ${homeSystemicHtml}

        <div class="page-title-row" style="margin-bottom:10px;">
          <h3 style="font-size:15px; font-weight:700; margin:0; color:var(--ink-primary);">Escolas e Coordenações do Polo (${poloUnits.length})</h3>
          <button type="button" class="btn btn-secondary" style="font-size:12px; min-height:36px; padding:4px 10px;" onclick="openFormadoraCompareView('coordinators')">Abrir ranking</button>
        </div>
        <div class="formadora-schools-list">
          ${unitCardsHtml || `<div class="card" style="font-size:13px; color:var(--ink-muted);">Nenhuma unidade vinculada a este polo.</div>`}
        </div>
      `;
    }

    function openFormadoraCompareView(subMode = 'coordinators') {
      appState.indicatorsActiveLens = 'compare';
      appState.indicatorsCompareSubMode = subMode || 'coordinators';
      saveState();
      navigateToTab('indicators');
    }

    function openFormadoraUnitSummary(unitName) {
      appState.indicatorsActiveLens = 'summary';
      saveState();
      navigateToTab('indicators');
      const unitSelect = document.getElementById('indicatorsUnitFilter');
      if (unitSelect && unitName) {
        unitSelect.value = unitName;
        if (typeof onIndicatorsUnitChange === 'function') onIndicatorsUnitChange();
        else if (typeof renderIndicatorsScreen === 'function') renderIndicatorsScreen();
      }
    }

    /**
     * Renderiza a Tela de Início Executiva da Coordenadora do Núcleo de EI.
     */
    function renderNucleoEiHomeDashboard(user, container) {
      if (!container || !user) return;
      const activeYear = (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      const activeSections = (appState && appState.activeSectionsTeacher) || DEFAULT_SECTIONS_TEACHER;
      const currentBim = (typeof getCurrentSchoolBimester === 'function') ? getCurrentSchoolBimester() : '1º Bimestre';

      const unitsList = appState.units || [];
      const polosFromState = (appState.polos || []).map(p => (typeof p === 'string' ? p : p.name)).filter(Boolean);
      const polosFromUnits = unitsList.map(u => u.polo).filter(Boolean);
      const polosList = [...new Set([...polosFromState, ...polosFromUnits])];

      const redeFinalized = (appState.observations || []).filter(o =>
        (o.status === 'finalized' || o.status === 'concluida') &&
        (o.evaluatedType === 'professora' || o.evaluatedType === 'turma') &&
        String(o.academicYear || activeYear) === String(activeYear)
      );

      const redePct = computeSimpleObsPct(redeFinalized, activeSections);
      const activeNotesCount = (getScopedNotes() || []).filter(n => !n.archived).length;

      let totalRedeClasses = 0;
      let observedRedeClassesCurBim = 0;
      const escAttr = s => String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const escHtml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

      const poloCardsHtml = polosList.map(poloName => {
        const poloObj = (appState.polos || []).find(p => (typeof p === 'object' && p.name === poloName));
        const poloId = poloObj ? poloObj.id : null;
        const poloUnits = unitsList.filter(u => (poloId && u.poloId === poloId) || u.polo === poloName);
        const poloUnitNames = poloUnits.map(u => u.name);

        let poloClassesTotal = 0;
        let poloClassesObsCurBim = 0;
        poloUnits.forEach(u => {
          const clsList = (typeof getClassesForSchool === 'function') ? getClassesForSchool(u.name) : [];
          poloClassesTotal += clsList.length;
          const uObsCurBim = redeFinalized.filter(o =>
            ((u.id && o.escolaId === u.id) || o.schoolName === u.name) && o.bimester === currentBim
          );
          const obsSet = new Set(uObsCurBim.map(o => o.classId || o.className).filter(Boolean));
          poloClassesObsCurBim += Math.min(clsList.length, obsSet.size);
        });

        totalRedeClasses += poloClassesTotal;
        observedRedeClassesCurBim += poloClassesObsCurBim;

        const poloObs = redeFinalized.filter(o =>
          (poloId && o.poloId === poloId) || (o.schoolName && poloUnitNames.includes(o.schoolName))
        );
        const uPct = computeSimpleObsPct(poloObs, activeSections);
        const formadora = (appState.teamMembers || []).find(m =>
          m.roleKey === 'formador' && ((poloId && m.poloId === poloId) || m.school === poloName)
        );
        const formadoraName = formadora ? formadora.name : 'Formadora não vinculada';

        const deltaPolo = (uPct !== null && redePct !== null) ? (uPct - redePct) : null;
        const deltaBadge = deltaPolo === null
          ? `<span class="badge-hallmark-neutral">Sem avaliações</span>`
          : `<span class="benchmark-delta-badge ${deltaPolo >= 0 ? 'delta-success' : 'delta-warning'}">${deltaPolo >= 0 ? '+' : ''}${deltaPolo} pp vs. Rede</span>`;

        return `
          <div class="nucleo-ei-polo-card">
            <div class="formadora-school-top">
              <div>
                <div class="formadora-school-name">${escHtml(poloName)}</div>
                <div class="formadora-school-coord">Form.: ${escHtml(formadoraName)} · ${poloUnits.length} UEs · ${poloClassesObsCurBim}/${poloClassesTotal} turmas</div>
              </div>
              <div class="formadora-school-score">${uPct !== null ? uPct + '%' : '—'}</div>
            </div>
            <div class="formadora-school-bottom">
              ${deltaBadge}
              <div class="formadora-school-btns">
                <button type="button" class="btn btn-secondary btn-sm" onclick="openNucleoEiPoloSummary('${escAttr(poloName)}')">Ver dados</button>
                <button type="button" class="btn btn-ghost btn-sm" onclick="navigateToTab('opManagement')">Gerenciar</button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      const covPct = totalRedeClasses > 0 ? Math.round((observedRedeClassesCurBim / totalRedeClasses) * 100) : 0;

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

      container.innerHTML = `
        <div class="nucleo-ei-hero">
          <div class="nucleo-ei-hero-top">
            <div>
              <div class="nucleo-ei-hero-eyebrow">Rede Municipal · Índice agregado (${activeYear})</div>
              <div class="nucleo-ei-hero-score-row">
                <span class="nucleo-ei-hero-score">${redePct !== null ? redePct + '%' : '—'}</span>
              </div>
              <div class="nucleo-ei-hero-sub">
                ${unitsList.length} UEs em ${polosList.length} polos · Cobertura ${currentBim}: ${observedRedeClassesCurBim}/${totalRedeClasses} turmas (${covPct}%) · ${activeNotesCount} registros formativos em aberto
              </div>
            </div>
          </div>
          <div class="nucleo-ei-hero-actions">
            <button type="button" class="btn btn-primary btn-sm" onclick="openNucleoEiCompareView('polos')">Comparar polos</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="navigateToTab('indicators')">Painel &amp; Indicadores</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="navigateToTab('opManagement')">Gestão da Rede</button>
          </div>
        </div>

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

        ${systemicHtml}

        <div class="home-section-header" style="margin-bottom:10px;">
          <h3 class="home-section-title">Polos Regionais (${polosList.length})</h3>
          <button type="button" class="btn btn-ghost btn-sm" onclick="openNucleoEiCompareView('polos')">Abrir ranking</button>
        </div>
        <div class="nucleo-ei-polos-grid">
          ${poloCardsHtml || '<div class="card" style="padding:16px; color:var(--ink-muted); font-size:13px;">Nenhum polo regional cadastrado.</div>'}
        </div>
      `;
    }

    function openNucleoEiCompareView(subMode = 'polos') {
      appState.indicatorsActiveLens = 'compare';
      appState.indicatorsCompareSubMode = subMode || 'polos';
      saveState();
      navigateToTab('indicators');
    }

    function openNucleoEiPoloSummary(poloName) {
      appState.indicatorsActiveLens = 'summary';
      saveState();
      navigateToTab('indicators');
      const poloSelect = document.getElementById('indicatorsPoloFilter');
      if (poloSelect && poloName) {
        poloSelect.value = poloName;
        if (typeof onIndicatorsPoloChange === 'function') onIndicatorsPoloChange();
        else if (typeof renderIndicatorsScreen === 'function') renderIndicatorsScreen();
      }
    }

    function filterHistory(type) {
      appState.historyFilter = type;
      document.getElementById('btnHistDrafts').style.background = type === 'drafts' ? 'var(--primary)' : 'transparent';
      document.getElementById('btnHistDrafts').style.color = type === 'drafts' ? '#fff' : 'var(--text-secondary)';
      document.getElementById('btnHistFinalized').style.background = type === 'finalized' ? 'var(--primary)' : 'transparent';
      document.getElementById('btnHistFinalized').style.color = type === 'finalized' ? '#fff' : 'var(--text-secondary)';
      renderHistoryScreen();
    }

    function populateHistoryClassFilter() {
      const classSelect = document.getElementById('histFilterClass');
      if (!classSelect) return;
      const currentVal = classSelect.value || 'ALL';
      const user = getCurrentUser();

      let availableClasses = [];
      if (user.roleKey === 'coordenador') {
        availableClasses = getClassesForSchool(user.school);
      } else if (user.roleKey === 'formador') {
        const poloUnits = (appState.units || []).filter(u => u.polo === user.school).map(u => u.name);
        poloUnits.forEach(uName => {
          availableClasses = availableClasses.concat(getClassesForSchool(uName));
        });
      } else {
        availableClasses = appState.classes || [];
      }

      let html = `<option value="ALL">Todas as Turmas</option>`;
      if (availableClasses.length > 0) {
        const uniqueNames = Array.from(new Set(availableClasses.map(c => c.name))).sort();
        uniqueNames.forEach(cName => {
          html += `<option value="${cName}">${cName}</option>`;
        });
      } else {
        CANONICAL_STAGES.map(s => s.name).forEach(etapa => {
          html += `<option value="${etapa}">${etapa}</option>`;
        });
      }
      classSelect.innerHTML = html;
      if (Array.from(classSelect.options).some(o => o.value === currentVal)) {
        classSelect.value = currentVal;
      } else {
        classSelect.value = 'ALL';
      }
    }

    function resetHistoryFilters() {
      const nameEl = document.getElementById('histFilterName');
      if (nameEl) nameEl.value = '';
      const startEl = document.getElementById('histFilterStartDate');
      if (startEl) startEl.value = '';
      const endEl = document.getElementById('histFilterEndDate');
      if (endEl) endEl.value = '';
      const matEl = document.getElementById('histFilterMaterial');
      if (matEl) matEl.value = 'ALL';
      const classEl = document.getElementById('histFilterClass');
      if (classEl) classEl.value = 'ALL';
      const bimEl = document.getElementById('histFilterBimester');
      if (bimEl) bimEl.value = 'ALL';
      const roleFilter = document.getElementById('histFilterRole');
      if (roleFilter) roleFilter.value = 'ALL';
      const archFilter = document.getElementById('histFilterArchiveStatus');
      if (archFilter) archFilter.value = 'all';
      renderHistoryScreen();
    }

    function setHistorySubTab(subTab) {
      appState.historySubTab = (subTab === 'occurrences') ? 'occurrences' : 'observations';
      saveState();
      renderHistoryScreen();
    }

    function toggleHistoryMobileFilters() {
      const panel = document.getElementById('historyFilterPanel');
      const btn = document.getElementById('btnToggleHistFilters');
      if (!panel) return;
      const isOpen = panel.classList.toggle('is-open');
      if (btn) {
        btn.innerText = isOpen ? 'Ocultar filtros' : 'Filtros';
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      }
    }

    function renderOccurrencesIntoContainer(container, user) {
      if (!container) return;
      const notes = getScopedNotes().filter(n => !n.archived);
      const escHtml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      let html = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div style="font-size:13px; color:var(--text-secondary);">Ocorrências registradas na unidade (${notes.length})</div>
          <button type="button" class="btn btn-secondary" style="font-size:12px; min-height:40px;" onclick="navigateToTab('notes')">Gerenciar ocorrências e exportação</button>
        </div>
      `;
      if (notes.length === 0) {
        html += `<div class="card" style="text-align:center; padding:28px; color:var(--text-secondary); font-size:13px;">Nenhuma ocorrência ativa registrada nesta unidade.</div>`;
      } else {
        notes.forEach(not => {
          const badge = not.resolved
            ? `<span class="status-badge concluded">Conversado</span>`
            : `<span class="status-badge draft">Aguardando conversa</span>`;
          html += `
            <div class="card" style="border-left:4px solid ${not.resolved ? '#16A34A' : '#D97706'}; margin-bottom:12px;">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:6px;">
                <div>
                  <strong style="font-size:14px; color:var(--ink-primary);">${escHtml(not.className || 'Turma')}</strong>
                  <div style="font-size:12px; color:var(--text-secondary);">${escHtml(not.schoolName)} · ${formatDateBR(not.date) || not.date}</div>
                </div>
                ${badge}
              </div>
              <div style="font-size:13px; color:var(--ink-body); line-height:1.45; margin-bottom:10px;">${escHtml(not.content)}</div>
              <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
                ${!not.resolved ? `<button type="button" class="btn btn-primary" style="font-size:12px; min-height:36px; padding:4px 10px;" onclick="openResolveNoteModal('${not.id}')">Marcar conversado</button>` : ''}
                ${not.obsId ? `<button type="button" class="btn btn-secondary" style="font-size:12px; min-height:36px; padding:4px 10px;" onclick="resumeObservation('${not.obsId}', true)">Ver observação</button>` : ''}
              </div>
            </div>
          `;
        });
      }
      container.innerHTML = html;
    }

    function renderHistoryScreen() {
      checkAndAutoArchive(true);
      populateHistoryClassFilter();
      const user = getCurrentUser();

      const mainToggle = document.getElementById('historyMainModeToggle');
      const btnMainObs = document.getElementById('btnHistMainObs');
      const btnMainOcc = document.getElementById('btnHistMainOcc');
      const toolbarCard = document.getElementById('historyToolbarCard');
      const filterPanel = document.getElementById('historyFilterPanel');
      const toggleFiltersBtn = document.getElementById('btnToggleHistFilters');
      const countFeedback = document.getElementById('histCountFeedback');
      const container = document.getElementById('historyCardsContainer');
      const occContainer = document.getElementById('historyOccurrencesContainer');

      const allowOccSubTab = user.roleKey === 'coordenador';
      if (mainToggle) mainToggle.style.display = allowOccSubTab ? 'inline-flex' : 'none';
      const activeSubTab = (allowOccSubTab && appState.historySubTab === 'occurrences') ? 'occurrences' : 'observations';

      if (btnMainObs) btnMainObs.classList.toggle('active-tab', activeSubTab === 'observations');
      if (btnMainOcc) btnMainOcc.classList.toggle('active-tab', activeSubTab === 'occurrences');

      if (activeSubTab === 'occurrences') {
        if (toolbarCard) toolbarCard.style.display = 'none';
        if (filterPanel) filterPanel.style.display = 'none';
        if (toggleFiltersBtn) toggleFiltersBtn.style.display = 'none';
        if (countFeedback) countFeedback.style.display = 'none';
        if (container) container.style.display = 'none';
        if (occContainer) {
          occContainer.style.display = 'block';
          renderOccurrencesIntoContainer(occContainer, user);
        }
        return;
      }

      if (toolbarCard) toolbarCard.style.display = 'block';
      if (filterPanel) filterPanel.style.display = '';
      if (toggleFiltersBtn) toggleFiltersBtn.style.display = '';
      if (countFeedback) countFeedback.style.display = 'block';
      if (container) container.style.display = '';
      if (occContainer) occContainer.style.display = 'none';

      const scopedObs = getScopedObservations();
      let items = scopedObs.filter(o => o.status === appState.historyFilter);

      // Filters
      const nameFilterEl = document.getElementById('histFilterName');
      const nameQuery = nameFilterEl ? nameFilterEl.value.trim().toLowerCase() : '';
      const startDateEl = document.getElementById('histFilterStartDate');
      const startDate = startDateEl ? startDateEl.value : '';
      const endDateEl = document.getElementById('histFilterEndDate');
      const endDate = endDateEl ? endDateEl.value : '';
      const matFilterEl = document.getElementById('histFilterMaterial');
      const matFilter = matFilterEl ? matFilterEl.value : 'ALL';
      const classFilterEl = document.getElementById('histFilterClass');
      const classFilter = classFilterEl ? classFilterEl.value : 'ALL';
      const bimFilterEl = document.getElementById('histFilterBimester');
      const bimFilter = bimFilterEl ? bimFilterEl.value : 'ALL';
      const roleFilterEl = document.getElementById('histFilterRole');
      let roleFilter = roleFilterEl ? roleFilterEl.value : 'ALL';
      if (user.roleKey === 'coordenador') {
        roleFilter = 'professora'; // Coordenadora só visualiza histórico de professoras
      }
      const archFilterEl = document.getElementById('histFilterArchiveStatus');
      const archFilter = archFilterEl ? archFilterEl.value : 'all';

      // Filtro de arquivamento (aplicável a observações concluídas)
      if (appState.historyFilter === 'finalized') {
        if (archFilter === 'active') {
          items = items.filter(o => !o.archived);
        } else if (archFilter === 'archived') {
          items = items.filter(o => o.archived === true);
        }
      }

      if (nameQuery) {
        items = items.filter(o => {
          const classMatch = (o.className || '').toLowerCase().includes(nameQuery);
          const schoolMatch = (o.schoolName || '').toLowerCase().includes(nameQuery);
          const teacherMatch = (o.teacherName || '').toLowerCase().includes(nameQuery);
          const evaluatorMatch = (o.evaluatedBy || '').toLowerCase().includes(nameQuery);
          const regentsMatch = Array.isArray(o.teachers) && o.teachers.some(t => (t || '').toLowerCase().includes(nameQuery));
          return classMatch || schoolMatch || teacherMatch || evaluatorMatch || regentsMatch;
        });
      }
      
      // Filtro flexível por período: início opcional, fim opcional ou ambos
      if (startDate) {
        items = items.filter(o => (o.endDate || o.date || o.startDate || '') >= startDate);
      }
      if (endDate) {
        items = items.filter(o => (o.startDate || o.date || o.endDate || '') <= endDate);
      }

      if (matFilter !== 'ALL') {
        items = items.filter(o => String(o.synthesisMaterialDimension) === matFilter);
      }
      if (classFilter !== 'ALL') {
        items = items.filter(o => o.className.includes(classFilter));
      }
      if (bimFilter !== 'ALL') {
        items = items.filter(o => o.bimester === bimFilter);
      }
      if (roleFilter !== 'ALL') {
        items = items.filter(o => {
          if (roleFilter === 'professora') {
            return o.evaluatedType === 'professora' || o.evaluatedType === 'turma';
          }
          return o.evaluatedType === roleFilter;
        });
      }

      document.getElementById('histCountFeedback').innerText = `Exibindo ${items.length} registro(s) encontrado(s)`;

      if (!container) return;
      container.innerHTML = '';

      if (items.length === 0) {
        container.innerHTML = `<div class="card" style="grid-column: 1 / -1; text-align:center; padding:32px; color:var(--text-secondary);">Nenhuma observação encontrada para os filtros selecionados.</div>`;
        return;
      }

      items.forEach(item => {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.cursor = 'pointer';

        if (item.status === 'finalized') {
          const badgeClass = item.archived ? 'archived' : 'concluded';
          let badgeText = item.archived ? 'Arquivada' : '✓ Concluída';
          let timeLine = `<span>${item.startTime || '--'} às ${item.endTime || '--'} (${item.durationMinutes ? item.durationMinutes + 'm' : '--'})</span>`;

          if (item.isIntegral) {
            badgeText = item.archived ? 'Arquivada (Integral)' : '✓ Concluída · Integral';
            const mStart = item.morningObs?.startTime || '08:00';
            const mEnd = item.morningObs?.endTime || '11:30';
            const aStart = item.afternoonObs?.startTime || '13:30';
            const aEnd = item.afternoonObs?.endTime || '16:30';
            timeLine = `<span><strong>Manhã:</strong> ${mStart}-${mEnd} | <strong>Tarde:</strong> ${aStart}-${aEnd} (${item.durationMinutes || '--'}m)</span>`;
          }

          const cardTitle = item.evaluatedType === 'turma' ? `Turma: ${item.className}` : (item.evaluatedType === 'coordenador' ? `Coordenadora: ${item.teacherName}` : item.teacherName);
          const cardMeta = item.evaluatedType === 'turma'
            ? `Regência: ${item.teachers && item.teachers.length > 0 ? item.teachers.join(', ') : item.teacherName} · ${item.bimester || 'Bimestre'} · ${formatObservationDateRange(item) || item.date}`
            : `Turma: ${item.className} · ${item.bimester || 'Bimestre'} · ${formatObservationDateRange(item) || item.date}`;

          card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px; gap:8px;">
              <div>
                <div style="font-size:16px; font-weight:800; color:var(--text-primary);">${cardTitle}</div>
                <div style="font-size:12px; color:var(--text-secondary);">${cardMeta}</div>
              </div>
              <span class="status-badge ${badgeClass}" style="${item.isIntegral ? 'background:#FAF5FF; color:#7C3AED; border:1px solid #E9D5FF;' : ''}">${badgeText}</span>
            </div>
            <div style="display:flex; gap:12px; flex-wrap:wrap; font-size:12px; color:var(--text-secondary); margin-top:4px;">
              ${timeLine}
              <span>${item.schoolName}</span>
            </div>
            ${item.synthesisMaterialDimension ? `<div style="font-size:12px; font-weight:700; color:var(--primary-dark); margin-top:6px;">Uso de Materiais: Nível ${item.synthesisMaterialDimension}</div>` : ''}
            ${item.comments ? `<div style="font-size:12px; color:var(--text-secondary); font-style:italic; margin-top:6px;">"${item.comments}"</div>` : ''}
            <div style="margin-top:14px; padding-top:10px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:700;">
              <span style="color:var(--text-secondary);">Avaliador: ${item.evaluatedBy}</span>
              <div style="display:flex; gap:8px; align-items:center;">
                ${item.archived ? `
                  <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px;" onclick="event.stopPropagation(); unarchiveObservation('${item.id}')" title="Desarquivar observação">
                    Desarquivar
                  </button>
                ` : `
                  <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px;" onclick="event.stopPropagation(); archiveObservation('${item.id}')" title="Arquivar observação">
                    Arquivar
                  </button>
                `}
                <span style="color:var(--primary);">Ver Devolutiva →</span>
              </div>
            </div>
          `;
          card.onclick = () => resumeObservation(item.id, true);
        } else {
          // Draft: ONLY the creator can edit!
          const isCreator = item.evaluatedBy === user.name;

          let typeIcon = '';
          let titleText = '';
          if (item.evaluatedType === 'turma') {
            typeIcon = `<svg class="btn-icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
            titleText = `Turma: ${item.className}`;
          } else if (item.evaluatedType === 'coordenador') {
            typeIcon = `<svg class="btn-icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/></svg>`;
            titleText = `Coordenadora: ${item.teacherName}`;
          } else {
            typeIcon = `<svg class="btn-icon-sm" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="7" r="4"/><path d="M5.5 21v-2a6.5 6.5 0 0 1 13 0v2"/></svg>`;
            titleText = item.teacherName;
          }

          const cardTitleHtml = `
            <span class="draft-type-tag">
              <span class="draft-type-icon">${typeIcon}</span>
              <span>${titleText}</span>
            </span>
          `;

          const cardMeta = item.evaluatedType === 'turma'
            ? `Regência: ${item.teachers && item.teachers.length > 0 ? item.teachers.join(', ') : item.teacherName} · ${item.bimester || 'Bimestre'} · ${formatObservationDateRange(item) || item.date}`
            : `Turma: ${item.className} · ${item.bimester || 'Bimestre'} · ${formatObservationDateRange(item) || item.date}`;

          let draftBadgeHtml = '<span class="status-badge draft">Rascunho Editável</span>';
          let resumeBtnText = 'Continuar Preenchimento →';
          let resumeBtnStyle = 'padding:6px 14px; font-size:12px;';

          if (item.isIntegral) {
            if (item.integralStage === 'vespertino') {
              draftBadgeHtml = '<span class="badge-stage-vespertino"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>Aguardando tarde · Etapa 2/2</span>';
              resumeBtnText = 'Retomar à tarde →';
              resumeBtnStyle = 'padding:6px 14px; font-size:12px; background:#7C3AED; border-color:#6D28D9; font-weight:700;';
            } else {
              draftBadgeHtml = '<span class="badge-stage-matutino"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>Etapa 1 · Matutino</span>';
            }
          }

          card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
              <div>
                <div style="font-size:16px; font-weight:800; color:var(--text-primary);">${cardTitleHtml}</div>
                <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${cardMeta}</div>
              </div>
              ${draftBadgeHtml}
            </div>
            <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
              Iniciado em: ${item.startTime || '08:00'} · Autor: <strong>${item.evaluatedBy}</strong>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:16px; padding-top:10px; border-top:1px solid var(--border);">
              ${isCreator ? `
                <button class="btn btn-secondary" style="color:var(--red); padding:6px 12px; font-size:12px;" onclick="event.stopPropagation(); confirmDeleteObservation('${item.id}')">Excluir</button>
                <button class="btn btn-primary" style="${resumeBtnStyle}" onclick="event.stopPropagation(); resumeObservation('${item.id}', false)">${resumeBtnText}</button>
              ` : `
                <span style="font-size:11px; color:var(--text-secondary); font-style:italic;">Rascunho reservado ao criador.</span>
              `}
            </div>
          `;
          if (isCreator) {
            card.onclick = () => resumeObservation(item.id, false);
          }
        }

        container.appendChild(card);
      });
    }

    function archiveObservation(obsId) {
      const obs = appState.observations.find(o => o.id === obsId);
      if (!obs) return;
      obs.archived = true;
      obs.manuallyUnarchived = false;
      saveState();
      renderHistoryScreen();
      applyUserRoleUI();
      showToast('Observação arquivada com sucesso! Movida para Observações Arquivadas.');
    }

    function unarchiveObservation(obsId) {
      const obs = appState.observations.find(o => o.id === obsId);
      if (!obs) return;
      obs.archived = false;
      obs.manuallyUnarchived = true;
      saveState();
      renderHistoryScreen();
      applyUserRoleUI();
      showToast('Observação desarquivada com sucesso! Movida para Observações Ativas.');
    }

    function archiveAllOldObservations() {
      const count = checkAndAutoArchive(false);
      if (count === 0) {
        showToast('Nenhuma observação com 4 dias ou mais pendente de arquivamento.');
      }
      renderHistoryScreen();
      applyUserRoleUI();
    }

    // --- ROTINAS DE EXCLUSÃO SEGURA DE RASCUNHOS COM CAIXA DE CONFIRMAÇÃO ---
    let pendingDeleteDraftId = null;

    function confirmDeleteObservation(id) {
      const obs = (appState.observations || []).find(o => o.id === id);
      if (!obs) {
        showToast('Rascunho não localizado.');
        return;
      }

      pendingDeleteDraftId = id;
      const isCoord = (obs.evaluatedType === 'coordenador');

      const titleEl = document.getElementById('confirmDeleteDraftTitle');
      const msgEl = document.getElementById('confirmDeleteDraftMessage');
      const detailsEl = document.getElementById('confirmDeleteDraftDetails');

      if (titleEl) {
        titleEl.innerText = isCoord ? 'Excluir Rascunho de Entrevista' : 'Excluir Rascunho de Observação';
      }
      
      if (msgEl) {
        msgEl.innerText = isCoord 
          ? 'Tem certeza que deseja excluir este rascunho de entrevista formativa da Coordenação Pedagógica? Esta ação é definitiva e não poderá ser desfeita.'
          : 'Tem certeza que deseja excluir este rascunho de observação pedagógica docente? Esta ação é definitiva e não poderá ser desfeita.';
      }

      const answeredCriteria = Object.keys(obs.responses || {}).length;
      const photoCount = Object.keys(obs.photos || {}).length;
      const formattedDate = typeof formatDateBR === 'function' ? formatDateBR(obs.date) : obs.date;

      if (detailsEl) {
        detailsEl.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span style="font-weight:700; color:var(--text-primary); font-size:14px;">${obs.teacherName || 'Profissional'}</span>
            <span class="status-badge" style="${isCoord ? 'background:#FEF3C7; color:#92400E; border:1px solid #FDE68A;' : 'background:#EFF6FF; color:#1E40AF; border:1px solid #BFDBFE;'}">
              ${isCoord ? 'Entrevista · Coordenação' : 'Observação · Docente'}
            </span>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; color:var(--text-secondary); font-size:12px;">
            <div>🏫 <strong>Unidade:</strong> ${obs.schoolName || '--'}</div>
            <div>${isCoord ? '📋 <strong>Instrumento:</strong> Escuta Formativa' : `📚 <strong>Turma:</strong> ${obs.className || 'EI'}`}</div>
            <div>📅 <strong>Bimestre:</strong> ${obs.bimester || 'Acompanhamento'}</div>
            <div>🗓️ <strong>Data:</strong> ${formatObservationDateRange(obs) || formattedDate || '--'}</div>
          </div>
          <div style="margin-top:10px; padding-top:8px; border-top:1px dashed var(--border); font-size:12px; color:var(--text-secondary); display:flex; gap:14px; flex-wrap:wrap;">
            <span>📝 <strong>${answeredCriteria}</strong> critério(s) respondido(s)</span>
            <span>📷 <strong>${photoCount}</strong> foto(s) anexada(s)</span>
          </div>
        `;
      }

      const modal = document.getElementById('modalConfirmDeleteDraft');
      if (modal) {
        modal.classList.add('active');
      }
    }

    function closeConfirmDeleteDraftModal() {
      pendingDeleteDraftId = null;
      const modal = document.getElementById('modalConfirmDeleteDraft');
      if (modal) {
        modal.classList.remove('active');
      }
    }

    function escapeCriterionHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // Modal / Bottom Sheet de Detalhamento Canônico Oficial do Critério (Mobile)
    function openCriterionDetailModal(critId) {
      const modal = document.getElementById('modalCriterionDetail');
      if (!modal) return;

      let targetCrit = null;
      let targetSec = null;
      let targetSub = null;

      const allSecs = (appState.currentObs && appState.currentObs.evaluatedType === 'coordenador')
        ? (appState.activeSectionsCoordinator || DEFAULT_SECTIONS_COORDINATOR)
        : (appState.activeSectionsTeacher || DEFAULT_SECTIONS_TEACHER);

      if (Array.isArray(allSecs)) {
        for (const sec of allSecs) {
          if (sec && sec.subSections) {
            for (const sub of sec.subSections) {
              if (sub && sub.criteria) {
                const found = sub.criteria.find(c => String(c.id) === String(critId));
                if (found) {
                  targetCrit = found;
                  targetSec = sec;
                  targetSub = sub;
                  break;
                }
              }
            }
          }
          if (targetCrit) break;
        }
      }

      if (!targetCrit) return;

      const badgeEl = document.getElementById('criterionDetailBadge');
      const secTagEl = document.getElementById('criterionDetailSectionTag');
      const titleEl = document.getElementById('criterionDetailTitle');
      const textEl = document.getElementById('criterionDetailFullText');

      if (badgeEl) badgeEl.textContent = `Critério ${targetCrit.id}`;
      if (secTagEl) {
        const secName = targetSec ? targetSec.title : 'Matriz Oficial';
        const subName = targetSub && targetSub.title ? ` · ${targetSub.title}` : '';
        secTagEl.textContent = `${secName}${subName}`;
      }
      if (titleEl) {
        const mobileFormat = formatCriterionMobileDisplay(targetCrit);
        titleEl.textContent = mobileFormat.mainText || `Critério ${targetCrit.id}`;
      }
      if (textEl) {
        const text = targetCrit.text || '';
        const parenMatch = text.match(/\(([^)]+)\)/);
        textEl.style.display = 'block';
        if (parenMatch && parenMatch[1].length > 20) {
          const parenPart = parenMatch[1].trim();
          textEl.innerHTML = `
            <div style="background:#EFF6FF; border:1px solid #BFDBFE; border-left:4px solid #2563EB; border-radius:8px; padding:10px 12px; font-size:12.5px; color:#1E40AF; line-height:1.5;">
              <div style="font-size:11px; font-weight:700; margin-bottom:4px; color:#1D4ED8;">
                Notas e exemplos práticos da matriz
              </div>
              (${escapeCriterionHtml(parenPart)})
            </div>
          `;
        } else if (text.length > 90 && text.includes(':')) {
          const parts = text.split(':');
          const rest = parts.slice(1).join(':').trim();
          textEl.innerHTML = `
            <div style="font-size:13px; color:var(--text-primary); line-height:1.6;">
              ${escapeCriterionHtml(rest)}
            </div>
          `;
        } else if (text.length > 90 && text.includes('—')) {
          const parts = text.split('—');
          const rest = parts.slice(1).join('—').trim();
          textEl.innerHTML = `
            <div style="font-size:13px; color:var(--text-primary); line-height:1.6;">
              ${escapeCriterionHtml(rest)}
            </div>
          `;
        } else {
          textEl.textContent = text;
          textEl.style.display = 'none';
        }
      }

      const guidanceBox = document.getElementById('criterionDetailGuidanceBox');
      if (guidanceBox) {
        const guidance = (typeof ANTI_MECHANISM_GUIDANCE !== 'undefined' && ANTI_MECHANISM_GUIDANCE[targetCrit.id])
          ? ANTI_MECHANISM_GUIDANCE[targetCrit.id]
          : null;
        if (guidance) {
          guidanceBox.style.display = 'flex';
          guidanceBox.innerHTML = `
            <div class="criterion-guidance-header">
              <span class="criterion-guidance-pill">${escapeCriterionHtml(guidance.badge)}</span>
              <span class="criterion-guidance-title">${escapeCriterionHtml(guidance.title)}</span>
            </div>
            <div class="criterion-guidance-observe">
              <div class="criterion-guidance-sub">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                <span>O que observar na prática</span>
              </div>
              <p>${escapeCriterionHtml(guidance.observePractice)}</p>
            </div>
            <div class="criterion-guidance-avoid">
              <div class="criterion-guidance-sub">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                <span>Atenção a práticas mecanicistas</span>
              </div>
              <p>${escapeCriterionHtml(guidance.avoidMechanism)}</p>
            </div>
          `;
        } else {
          guidanceBox.style.display = 'none';
          guidanceBox.innerHTML = '';
        }
      }

      modal.classList.add('active');
    }

    function closeCriterionDetailModal(e) {
      if (e && e.target && e.target.id !== 'modalCriterionDetail') return;
      const modal = document.getElementById('modalCriterionDetail');
      if (modal) {
        modal.classList.remove('active');
      }
    }

    function executeDeleteDraft() {
      if (!pendingDeleteDraftId) {
        closeConfirmDeleteDraftModal();
        return;
      }

      const idToDelete = pendingDeleteDraftId;
      const obs = (appState.observations || []).find(o => o.id === idToDelete);
      const isCoord = obs ? (obs.evaluatedType === 'coordenador') : false;

      // Remove dos registros globais de observação
      appState.observations = (appState.observations || []).filter(o => o.id !== idToDelete);

      // Desassocia caso seja a observação atualmente carregada na sessão
      if (appState.currentObs && appState.currentObs.id === idToDelete) {
        appState.currentObs = null;
      }

      saveState();
      closeConfirmDeleteDraftModal();
      renderHomeScreen();
      renderHistoryScreen();

      showToast(isCoord ? 'Rascunho de entrevista excluído com sucesso.' : 'Rascunho de observação excluído com sucesso.');
    }

    // Função mantida para retrocompatibilidade segura
    function deleteObservation(id, skipConfirm = false) {
      if (skipConfirm) {
        pendingDeleteDraftId = id;
        executeDeleteDraft();
      } else {
        confirmDeleteObservation(id);
      }
    }

    // --- 10. QUALITATIVE FORMATIVE NOTES & ENCAMINHAMENTOS (PILAR 13) ---
    function renderFormadoraNoteComposer(user, preselectSchool = '') {
      const composer = document.getElementById('formadoraNoteComposerContainer');
      if (!composer) return;
      const poloName = user.school || 'Polo Regional 1 (Norte)';
      const poloUnits = (appState.units || []).filter(u =>
        (user.poloId && u.poloId && u.poloId === user.poloId) || u.polo === poloName
      );
      const dims = (appState && appState.activeSectionsTeacher) || DEFAULT_SECTIONS_TEACHER || [];
      const escHtml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const schoolOpts = poloUnits.map(u => {
        const coord = (appState.teamMembers || []).find(m =>
          m.roleKey === 'coordenador' && ((u.id && m.escolaId === u.id) || m.school === u.name)
        );
        const label = coord ? `${u.name} · Coord. ${coord.name}` : u.name;
        const sel = (preselectSchool && u.name === preselectSchool) ? 'selected' : '';
        return `<option value="${escHtml(u.name)}" ${sel}>${escHtml(label)}</option>`;
      }).join('');

      const dimOpts = [`<option value="Acompanhamento Geral">Acompanhamento Geral do Polo</option>`].concat(
        dims.map(d => {
          const clean = (d.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
          return `<option value="${escHtml(clean)}">${escHtml(clean)}</option>`;
        })
      ).join('');

      composer.innerHTML = `
        <div class="card formadora-note-composer" style="border-left:4px solid var(--brand-primary); margin-bottom:16px;">
          <div style="font-size:15px; font-weight:800; color:var(--ink-primary); margin-bottom:10px;">Novo encaminhamento formativo</div>
          <div class="form-group">
            <label class="form-label" for="formadoraNoteSchoolSelect">Escola e Coordenação</label>
            <select id="formadoraNoteSchoolSelect" class="form-select">${schoolOpts}</select>
          </div>
          <div class="form-group">
            <label class="form-label" for="formadoraNoteFocusSelect">Foco / Dimensão</label>
            <select id="formadoraNoteFocusSelect" class="form-select">${dimOpts}</select>
          </div>
          <div class="form-group">
            <label class="form-label" for="formadoraNoteText">Encaminhamento / combinado formativo</label>
            <textarea id="formadoraNoteText" class="form-textarea" placeholder="Ex: Realizar oficina de leitura em voz alta nas turmas de Creche III até a próxima quinzena..."></textarea>
          </div>
          <button type="button" class="btn btn-primary btn-full" style="min-height:44px;" onclick="saveFormadoraFormativeNote()">Salvar encaminhamento</button>
        </div>
      `;
    }

    function saveFormadoraFormativeNote() {
      const user = getCurrentUser();
      if (!user || user.roleKey !== 'formador') return;
      const schoolSel = document.getElementById('formadoraNoteSchoolSelect');
      const focusSel = document.getElementById('formadoraNoteFocusSelect');
      const textEl = document.getElementById('formadoraNoteText');
      const schoolName = schoolSel ? schoolSel.value : '';
      const focusLabel = focusSel ? focusSel.value : 'Acompanhamento Geral';
      const content = textEl ? textEl.value.trim() : '';
      if (content.length < 3) {
        showToast('Descreva o encaminhamento formativo (mínimo 3 caracteres).');
        return;
      }
      const unitObj = (appState.units || []).find(u => u.name === schoolName);
      const coord = (appState.teamMembers || []).find(m =>
        m.roleKey === 'coordenador' && ((unitObj && unitObj.id && m.escolaId === unitObj.id) || m.school === schoolName)
      );
      const coordinatorName = coord ? coord.name : '';

      if (!Array.isArray(appState.notes)) appState.notes = [];
      appState.notes.unshift({
        id: 'note-form-' + Date.now(),
        noteType: 'encaminhamento_formadora',
        escolaId: unitObj ? unitObj.id : null,
        poloId: unitObj ? unitObj.poloId : (user.poloId || null),
        schoolName: schoolName,
        coordinatorName: coordinatorName,
        teacherName: coordinatorName || schoolName,
        className: focusLabel,
        dimensionFocus: focusLabel,
        content: content,
        date: getTodayDateString(),
        reportedBy: user.name,
        resolved: false,
        archived: false,
        isIndividualConduct: false
      });

      if (typeof ensureRelationalIdsIntegrity === 'function') ensureRelationalIdsIntegrity();
      saveState();
      if (textEl) textEl.value = '';
      showToast('Encaminhamento formativo registrado!');
      renderNotesScreen();
    }

    function toggleFormadoraNoteResolved(noteId) {
      const not = (appState.notes || []).find(n => n.id === noteId);
      if (!not) return;
      const user = getCurrentUser();
      not.resolved = !not.resolved;
      if (not.resolved) {
        not.resolvedAt = formatDateBR(getTodayDateString());
        not.resolvedBy = user ? user.name : '';
      } else {
        delete not.resolvedAt;
        delete not.resolvedBy;
      }
      saveState();
      renderNotesScreen();
      showToast(not.resolved ? 'Encaminhamento concluído.' : 'Encaminhamento reaberto.');
    }

    function openFormadoraNoteForSchool(schoolName, coordinatorName) {
      navigateToTab('notes');
      const schoolSel = document.getElementById('formadoraNoteSchoolSelect');
      if (schoolSel && schoolName) {
        schoolSel.value = schoolName;
      }
      const textEl = document.getElementById('formadoraNoteText');
      if (textEl && typeof textEl.focus === 'function') {
        textEl.focus();
      }
    }

    function renderNotesScreen() {
      checkAndAutoArchive(true);
      const user = getCurrentUser();
      const titleEl = document.getElementById('notesScreenTitle');
      const subEl = document.getElementById('notesScreenSubtitle');
      const composerEl = document.getElementById('formadoraNoteComposerContainer');
      const infoBoxEl = document.getElementById('notesInfoCard');

      if (user && user.roleKey === 'formador') {
        if (titleEl) titleEl.innerText = 'Encaminhamentos Formativos';
        if (subEl) subEl.innerText = 'Orientações e combinados acompanhados com cada escola e coordenadora do seu polo';
        if (composerEl) {
          composerEl.style.display = 'block';
          const prevSchool = document.getElementById('formadoraNoteSchoolSelect')?.value || '';
          renderFormadoraNoteComposer(user, prevSchool);
        }
        if (infoBoxEl) infoBoxEl.style.display = 'none';
      } else {
        if (titleEl) titleEl.innerText = 'Ocorrências de Campo';
        if (subEl) subEl.innerText = 'Anotações qualitativas para subsidiar a devolutiva final e intervenções pedagógicas';
        if (composerEl) {
          composerEl.style.display = 'none';
          composerEl.innerHTML = '';
        }
        if (infoBoxEl) infoBoxEl.style.display = 'block';
      }

      const container = document.getElementById('notesListContainer');
      const filterStatusEl = document.getElementById('notesFilterStatus');
      const filterStatus = filterStatusEl ? filterStatusEl.value : 'active';
      let notes = getScopedNotes();

      // Filtragem por status de gestão
      if (filterStatus === 'active') {
        notes = notes.filter(n => !n.archived);
      } else if (filterStatus === 'pending') {
        notes = notes.filter(n => !n.archived && !n.resolved);
      } else if (filterStatus === 'resolved') {
        notes = notes.filter(n => !n.archived && n.resolved === true);
      } else if (filterStatus === 'archived') {
        notes = notes.filter(n => n.archived === true);
      }

      if (notes.length === 0) {
        container.innerHTML = `
          <div class="card" style="text-align:center; padding:40px; color:var(--text-secondary);">
            Nenhum registro encontrado para os filtros selecionados.
          </div>
        `;
        return;
      }

      container.innerHTML = '';
      notes.forEach((not) => {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.borderLeft = not.archived 
          ? '4px solid #94A3B8' 
          : (not.resolved ? '4px solid #16A34A' : '4px solid #EAB308');

        const isEncaminhamento = not.noteType === 'encaminhamento_formadora';

        // Status Badge Canônico do Pilar 13 (limpo, sem emojis)
        let badgeHtml = '';
        if (not.archived) {
          badgeHtml = '<span class="status-badge archived">Arquivada</span>';
        } else if (not.resolved) {
          badgeHtml = `<span class="status-badge concluded">${isEncaminhamento ? 'Concluído' : 'Conversado'}</span>`;
        } else {
          badgeHtml = `<span class="status-badge draft">${isEncaminhamento ? 'Em acompanhamento' : 'Aguardando conversa'}</span>`;
        }

        // Metadados da Turma/Foco e Conduta
        const shiftBadge = isEncaminhamento
          ? `<span class="badge-hallmark-accent">Encaminhamento formativo</span>`
          : getMECShiftBadgeHtml(not.classShift || not.shift || 'Tempo Parcial (Matutino)');
        const condutaBadge = isEncaminhamento
          ? (not.coordinatorName ? `<span class="badge-hallmark-neutral">Coord.: ${not.coordinatorName}</span>` : '')
          : (not.isIndividualConduct 
              ? `<span class="badge-hallmark-accent">Conduta Individual: ${not.teacherName}</span>`
              : `<span class="badge-hallmark-neutral">Rotina Coletiva da Turma</span>`);

        // Rastreabilidade da Observação Originária
        let obsTraceHtml = '';
        if (not.obsId) {
          const originObs = (appState.observations || []).find(o => o.id === not.obsId);
          const obsDateStr = originObs ? (originObs.date || originObs.startDate || 'Data da visita') : not.date;
          const obsBimStr = originObs ? (originObs.bimester || not.bimester || '') : (not.bimester || '');
          obsTraceHtml = `
            <div style="background:#EFF6FF; border:1px solid #DBEAFE; padding:8px 12px; border-radius:6px; margin-top:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
              <div style="font-size:12px; color:#1E40AF;">
                <strong>Origem:</strong> Observação de <strong>${not.className || 'Turma'}</strong> · ${obsBimStr ? obsBimStr + ' · ' : ''}Em ${obsDateStr}
              </div>
              <button class="btn btn-secondary" style="font-size:11px; padding:3px 8px; color:var(--primary); font-weight:700;" onclick="resumeObservation('${not.obsId}', true)">
                Ver observação →
              </button>
            </div>
          `;
        }

        // Bloco de Conversa Formativa Concluída
        let resolutionBlockHtml = '';
        if (not.resolved) {
          resolutionBlockHtml = `
            <div style="background:#F0FDF4; border:1px solid #BBF7D0; padding:10px 12px; border-radius:6px; margin-top:8px;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:4px;">
                <div style="font-size:12px; font-weight:800; color:#15803D;">
                  ${isEncaminhamento ? 'Concluído em' : 'Diálogo formativo em'} ${not.resolvedAt || not.date}
                </div>
                <div style="font-size:11px; color:#166534;">
                  Registrado por: <strong>${not.resolvedBy || not.reportedBy}</strong>
                </div>
              </div>
              ${not.resolutionNotes ? `
                <div style="font-size:12px; color:#14532D; margin-top:4px; line-height:1.4;">
                  <strong>Acordos Pedagógicos:</strong> ${not.resolutionNotes}
                </div>
              ` : ''}
            </div>
          `;
        }

        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
            <div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span style="font-size:15px; font-weight:800; color:var(--primary-dark);">${not.className || 'Turma'}</span>
                ${shiftBadge}
                ${condutaBadge}
              </div>
              <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
                Unidade: <strong>${not.schoolName}</strong> · Registrado em <strong>${formatDateBR(not.date) || not.date}</strong> por <strong>${not.reportedBy}</strong>
              </div>
            </div>
            ${badgeHtml}
          </div>

          <div style="background:#F8FAFC; border:1px solid #E2E8F0; padding:12px; border-radius:8px; font-size:13px; color:var(--text-primary); line-height:1.5; margin-top:8px;">
            ${not.content}
          </div>

          ${resolutionBlockHtml}
          ${obsTraceHtml}

          <div style="display:flex; justify-content:flex-end; align-items:center; gap:8px; margin-top:12px; flex-wrap:wrap;">
            ${isEncaminhamento ? `
              ${!not.archived ? `
                <button class="btn ${not.resolved ? 'btn-secondary' : 'btn-primary'}" style="font-size:12px; padding:6px 12px;" onclick="toggleFormadoraNoteResolved('${not.id}')">
                  ${not.resolved ? 'Reabrir encaminhamento' : 'Marcar como concluído'}
                </button>
              ` : ''}
            ` : `
              ${!not.resolved && !not.archived ? `
                <button class="btn btn-primary" style="font-size:11px; padding:5px 12px; background:#15803D; border-color:#166534;" onclick="openResolveNoteModal('${not.id}')">
                  Marcar como conversado
                </button>
              ` : ''}
              ${not.resolved && !not.archived ? `
                <button class="btn btn-secondary" style="font-size:11px; padding:5px 10px;" onclick="reopenNoteForConversation('${not.id}')" title="Reabrir ocorrência para novo diálogo">
                  Reabrir conversa
                </button>
              ` : ''}
            `}
            ${not.archived ? `
              <button class="btn btn-secondary" style="font-size:11px; padding:5px 10px;" onclick="unarchiveNote('${not.id}')" title="Desarquivar">
                Desarquivar
              </button>
            ` : `
              <button class="btn btn-secondary" style="font-size:11px; padding:5px 10px;" onclick="archiveNote('${not.id}')" title="Arquivar">
                Arquivar
              </button>
            `}
            <button class="btn btn-secondary" style="font-size:11px; padding:5px 10px; color:var(--red);" onclick="deleteNote('${not.id}')">
              Excluir
            </button>
          </div>
        `;
        container.appendChild(card);
      });
    }

    function openQualitativeNoteModal() {
      const user = getCurrentUser();
      if (isNucleoEI(user)) {
        showToast('A Coordenadora do Núcleo de EI não realiza lançamento de ocorrências de campo.');
        return;
      }

      // VINCULAÇÃO ESTRITA: Ocorrências exigem observação pedagógica em andamento
      if (!appState.currentObs) {
        showToast('Para registrar uma ocorrência de campo, inicie ou continue uma observação pedagógica.');
        return;
      }

      const obs = appState.currentObs;
      const schoolName = obs.schoolName;
      const className = obs.className;
      const classShift = obs.classShift || (obs.isIntegral ? 'Tempo Integral' : 'Tempo Parcial (Matutino)');
      
      const teacherSelect = document.getElementById('noteTeacher');
      const teacherHint = document.getElementById('noteTeacherHint');
      const subLabel = document.getElementById('subLabelNoteTeacher');
      const btnSave = document.getElementById('btnSaveQualitativeNote');

      // Atualiza o Cabeçalho Contextual do Modal com Padrão MEC
      const ctxClassEl = document.getElementById('noteContextClassName');
      const ctxSchoolEl = document.getElementById('noteContextSchoolName');
      const ctxBadgeEl = document.getElementById('noteContextShiftBadge');
      if (ctxClassEl) ctxClassEl.textContent = className;
      if (ctxSchoolEl) ctxSchoolEl.textContent = schoolName;
      if (ctxBadgeEl) ctxBadgeEl.innerHTML = getMECShiftBadgeHtml(classShift);

      teacherSelect.innerHTML = '';
      if (teacherHint) {
        teacherHint.innerHTML = '';
        teacherHint.style.display = 'none';
      }

      // Identifica os docentes vinculados à turma
      let teachers = (Array.isArray(obs.teachers) && obs.teachers.length > 0) ? [...obs.teachers] : [];
      if (teachers.length === 0) {
        const schoolClasses = getClassesForSchool(schoolName);
        const targetClass = schoolClasses.find(c => c.name === className);
        if (targetClass && Array.isArray(targetClass.teachers) && targetClass.teachers.length > 0) {
          teachers = [...targetClass.teachers];
        } else if (obs.teacherName) {
          teachers = [obs.teacherName];
        }
      }

      // 1. CASO DOCENTE ÚNICO REGENTE: TRAVA MANDATÓRIA
      if (teachers.length === 1) {
        const singleTeacher = teachers[0];
        const opt = document.createElement('option');
        opt.value = singleTeacher;
        opt.text = `${singleTeacher} (Docente Único Regente Titular)`;
        opt.selected = true;
        teacherSelect.appendChild(opt);
        teacherSelect.disabled = true;

        if (subLabel) subLabel.textContent = '(Docente único travado)';
        if (teacherHint) {
          teacherHint.style.display = 'block';
          teacherHint.style.color = 'var(--text-secondary)';
          teacherHint.innerHTML = `🔒 <strong>Docente único titular:</strong> Ocorrência vinculada a <strong>${singleTeacher}</strong>.`;
        }
      }
      // 2. CASO REGÊNCIA COMPARTILHADA (2 OU MAIS DOCENTES / TEMPO INTEGRAL):
      // Opção primária: Toda a Turma (Rotina Coletiva). Opções secundárias: Conduta Individual
      else if (teachers.length >= 2) {
        teacherSelect.disabled = false;

        // Opção Primária Coletiva
        const optTurma = document.createElement('option');
        optTurma.value = '__TURMA_GERAL__';
        optTurma.text = '👥 Toda a Turma / Ambas as Regentes (Rotina Coletiva da Sala)';
        optTurma.selected = true;
        teacherSelect.appendChild(optTurma);

        // Opções Nominais Individuais
        teachers.forEach((tName, idx) => {
          const opt = document.createElement('option');
          opt.value = tName;
          opt.text = `👤 ${tName} (Conduta Individual · Docente Regente ${String.fromCharCode(65 + idx)})`;
          teacherSelect.appendChild(opt);
        });

        if (subLabel) subLabel.textContent = '(Selecione se for conduta individual)';
        if (teacherHint) {
          teacherHint.style.display = 'block';
          teacherHint.style.color = '#1D4ED8';
          teacherHint.innerHTML = `👥 <strong>Atribuição Primária à Turma:</strong> Mantenha em <em>Toda a Turma</em> para aspectos da rotina ou escolha a docente se houver conduta individual.`;
        }
      }
      // 3. SEM DOCENTES ATRIBUÍDOS
      else {
        const opt = document.createElement('option');
        opt.value = '__TURMA_GERAL__';
        opt.text = '👥 Toda a Turma (Equipe Docente)';
        opt.selected = true;
        teacherSelect.appendChild(opt);
        teacherSelect.disabled = false;
      }

      if (btnSave) {
        btnSave.disabled = false;
        btnSave.style.opacity = '1';
        btnSave.style.cursor = 'pointer';
      }

      document.getElementById('noteContent').value = '';
      document.getElementById('modalQualitativeNote').classList.add('active');
    }

    function closeQualitativeNoteModal() {
      document.getElementById('modalQualitativeNote').classList.remove('active');
    }

    function saveQualitativeNote() {
      const user = getCurrentUser();

      if (!appState.currentObs) {
        showToast('Nenhuma observação pedagógica em andamento para vincular a ocorrência.');
        return;
      }

      const obs = appState.currentObs;
      const schoolName = obs.schoolName;
      const className = obs.className;
      const classId = obs.classId || null;
      const classShift = formatMECShift(obs.classShift || (obs.isIntegral ? 'Tempo Integral' : 'Tempo Parcial (Matutino)'));

      const teacherSelect = document.getElementById('noteTeacher');
      const rawTeacherVal = teacherSelect ? teacherSelect.value : '__TURMA_GERAL__';
      const content = document.getElementById('noteContent').value.trim();

      if (!content) {
        showToast('Por favor, informe a anotação formativa dos fatos observados.');
        return;
      }

      const isIndividualConduct = (rawTeacherVal !== '__TURMA_GERAL__');
      const teacherName = isIndividualConduct ? rawTeacherVal : 'Geral da Turma (Rotina Coletiva)';

      const targetClassObj = getClassesForSchool(schoolName).find(c => c.name === className);
      const teachersList = (Array.isArray(obs.teachers) && obs.teachers.length > 0)
        ? obs.teachers
        : ((targetClassObj && targetClassObj.teachers) ? targetClassObj.teachers : (isIndividualConduct ? [teacherName] : []));

      const resolvedNoteEscolaId = obs.escolaId || (typeof resolveUnitId === 'function' ? resolveUnitId(schoolName) : null);
      const resolvedNoteUnit = typeof findUnitByIdOrName === 'function' ? findUnitByIdOrName(resolvedNoteEscolaId || schoolName) : null;
      const resolvedNoteTurmaId = classId || targetClassObj?.id || (typeof resolveClassId === 'function' ? resolveClassId(className, resolvedNoteEscolaId || schoolName) : null);

      const newNote = {
        id: typeof generateCanonicalId === 'function' ? generateCanonicalId('not') : ('not-' + Date.now()),
        date: new Date().toISOString().split('T')[0],
        schoolName: schoolName,
        escolaId: resolvedNoteEscolaId,
        poloId: obs.poloId || (resolvedNoteUnit && resolvedNoteUnit.poloId) || null,
        className: className,
        classId: resolvedNoteTurmaId,
        turmaId: resolvedNoteTurmaId,
        classShift: classShift,
        targetType: 'turma',
        isIndividualConduct: isIndividualConduct,
        teacherName: teacherName,
        teachers: teachersList,
        reportedBy: user.name,
        reportedById: user.id || null,
        topic: isIndividualConduct ? `Ocorrência: ${teacherName}` : 'Ocorrência: Toda a Turma',
        content: content,
        resolved: false,
        resolvedAt: null,
        resolvedBy: null,
        resolutionNotes: '',
        archived: false,
        obsId: obs.id,
        bimester: obs.bimester || 'Bimestre Corrente',
        isSample: false
      };

      appState.notes.unshift(newNote);
      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }

      // Vinculação mandatória e imediata à observação ativa
      if (!obs.linkedNotes) {
        obs.linkedNotes = [];
      }
      const labelDocente = isIndividualConduct ? `[Docente: ${teacherName}]` : '[Toda a Turma]';
      const textToLink = `${labelDocente} ${newNote.content}`;
      if (!obs.linkedNotes.includes(textToLink)) {
        obs.linkedNotes.push(textToLink);
      }

      saveState();
      closeQualitativeNoteModal();
      applyUserRoleUI();

      if (document.getElementById('screenNotes').classList.contains('active')) {
        renderNotesScreen();
      }
      if (document.getElementById('screenSynthesis').classList.contains('active')) {
        renderSynthesisScreen();
      }

      showToast('Ocorrência de campo registrada com sucesso!');
    }

    // Modal de Resolução e Diálogo Formativo (Pilar 13)
    function openResolveNoteModal(noteId) {
      const note = appState.notes.find(n => n.id === noteId);
      if (!note) return;

      document.getElementById('resolveNoteTargetId').value = noteId;
      const headerEl = document.getElementById('resolveNoteSummaryHeader');
      const contentEl = document.getElementById('resolveNoteSummaryContent');
      if (headerEl) {
        headerEl.textContent = `📚 ${note.className} · ${note.isIndividualConduct ? 'Docente: ' + note.teacherName : 'Rotina Coletiva da Turma'}`;
      }
      if (contentEl) {
        contentEl.textContent = `"${note.content}"`;
      }

      const dateEl = document.getElementById('resolveNoteDate');
      if (dateEl) {
        const todayStr = getTodayDateString();
        dateEl.value = todayStr;
        dateEl.max = todayStr;
      }
      const notesEl = document.getElementById('resolveNoteResolutionNotes');
      if (notesEl) {
        notesEl.value = '';
      }

      document.getElementById('modalResolveNote').classList.add('active');
    }

    function closeResolveNoteModal() {
      document.getElementById('modalResolveNote').classList.remove('active');
    }

    function confirmResolveNote() {
      const noteId = document.getElementById('resolveNoteTargetId').value;
      const note = appState.notes.find(n => n.id === noteId);
      if (!note) return;

      const dateVal = document.getElementById('resolveNoteDate').value || getTodayDateString();
      const resolutionNotes = document.getElementById('resolveNoteResolutionNotes').value.trim();
      const user = getCurrentUser();

      if (!resolutionNotes) {
        showToast('Por favor, registre os acordos pedagógicos e encaminhamentos acordados no diálogo.');
        return;
      }

      note.resolved = true;
      note.resolvedAt = dateVal;
      note.resolvedBy = user.name;
      note.resolutionNotes = resolutionNotes;

      saveState();
      closeResolveNoteModal();
      renderNotesScreen();
      applyUserRoleUI();
      showToast('Ocorrência marcada como CONVERSADA e diálogo formativo registrado!');
    }

    function reopenNoteForConversation(noteId) {
      const note = appState.notes.find(n => n.id === noteId);
      if (!note) return;

      if (!confirm('Deseja reabrir esta ocorrência para novo diálogo formativo?')) return;

      note.resolved = false;
      saveState();
      renderNotesScreen();
      applyUserRoleUI();
      showToast('Ocorrência reaberta como pendente de diálogo.');
    }

    function resolveNote(id) {
      openResolveNoteModal(id);
    }

    function deleteNote(id) {
      appState.notes = appState.notes.filter(x => x.id !== id);
      saveState();
      renderNotesScreen();
      applyUserRoleUI();
      showToast('Anotação removida.');
    }

    function archiveNote(id) {
      const n = appState.notes.find(x => x.id === id);
      if (n) {
        n.archived = true;
        n.manuallyUnarchived = false;
        saveState();
        renderNotesScreen();
        applyUserRoleUI();
        showToast('Ocorrência arquivada com sucesso! Movida para Ocorrências Arquivadas.');
      }
    }

    function unarchiveNote(id) {
      const n = appState.notes.find(x => x.id === id);
      if (n) {
        n.archived = false;
        n.manuallyUnarchived = true;
        saveState();
        renderNotesScreen();
        applyUserRoleUI();
        showToast('Ocorrência desarquivada com sucesso! Movida para Ocorrências Ativas.');
      }
    }

    function archiveAllResolvedNotes() {
      const scopedNotes = getScopedNotes();
      const resolvedActive = scopedNotes.filter(n => n.resolved && !n.archived);

      if (resolvedActive.length === 0) {
        showToast('Não há ocorrências conversadas ativas para arquivar.');
        return;
      }

      if (!confirm(`Deseja arquivar ${resolvedActive.length} ocorrência(s) já conversada(s)?`)) {
        return;
      }

      resolvedActive.forEach(n => {
        n.archived = true;
        n.manuallyUnarchived = false;
      });

      saveState();
      renderNotesScreen();
      applyUserRoleUI();
      showToast(`${resolvedActive.length} ocorrência(s) arquivada(s) com sucesso!`);
    }

