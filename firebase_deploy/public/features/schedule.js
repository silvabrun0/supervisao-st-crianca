    // --- 9. LONGITUDINAL SCHEDULE LOGIC ---
    let editingScheduleId = null;

    // --- Funções Auxiliares de Datas e Agendamentos para a Agenda ---
    function getDayOfWeekName(dateStr) {
      if (!dateStr) return '';
      const parts = dateStr.split('-');
      if (parts.length !== 3) return '';
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      const days = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
      return days[d.getDay()] || '';
    }

    function getVisitTimingBadgeHtml(dateStr) {
      const todayStr = getTodayDateString();
      if (!dateStr) return '';
      if (dateStr === todayStr) {
        return '<span class="next-visit-timing-badge today">HOJE</span>';
      }
      const partsT = todayStr.split('-').map(Number);
      const partsD = dateStr.split('-').map(Number);
      const dtToday = new Date(partsT[0], partsT[1] - 1, partsT[2]);
      const dtVisit = new Date(partsD[0], partsD[1] - 1, partsD[2]);
      const diffDays = Math.round((dtVisit - dtToday) / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        return '<span class="next-visit-timing-badge tomorrow">AMANHÃ</span>';
      } else if (diffDays > 1) {
        return `<span class="next-visit-timing-badge upcoming">EM ${diffDays} DIAS</span>`;
      } else {
        return '<span class="next-visit-timing-badge overdue">EM ATRASO</span>';
      }
    }

    function getNextActionableSchedule(filterBimester) {
      const user = getCurrentUser();
      let candidates = [];
      
      if (typeof getActionablePendingSchedules === 'function') {
        candidates = getActionablePendingSchedules();
      }
      
      if (!candidates || candidates.length === 0) {
        const scoped = typeof getScopedSchedules === 'function' ? getScopedSchedules() : [];
        candidates = scoped.filter(s => {
          if (s.archived || s.status === 'realizado') return false;
          if (typeof findObservationForSchedule === 'function') {
            const obs = findObservationForSchedule(s);
            if (obs && (obs.status === 'finalized' || obs.status === 'concluida')) return false;
          }
          return true;
        });
      }

      // Aplica filtro contextual de bimestre caso especificado
      if (filterBimester && filterBimester !== 'ALL') {
        candidates = candidates.filter(s => s.bimester === filterBimester);
      }

      if (!candidates || candidates.length === 0) return null;

      const todayStr = getTodayDateString();

      const sorted = [...candidates].sort((a, b) => {
        const dtA = (a.plannedDate || '9999-99-99') + ' ' + (a.plannedTime || '00:00');
        const dtB = (b.plannedDate || '9999-99-99') + ' ' + (b.plannedTime || '00:00');
        return dtA.localeCompare(dtB);
      });

      const upcoming = sorted.filter(s => (s.plannedDate || '') >= todayStr);
      if (upcoming.length > 0) return upcoming[0];

      return sorted[0];
    }

    // --- HELPER: LOCALIZAÇÃO DETERMINÍSTICA E RESILIENTE DA OBSERVAÇÃO DE UM AGENDAMENTO ---
    function findObservationForSchedule(sched) {
      if (!sched || !appState.observations || appState.observations.length === 0) return null;

      // 1. Busca direta por observationId gravado no próprio agendamento
      if (sched.observationId) {
        const obsDirect = appState.observations.find(o => o.id === sched.observationId);
        if (obsDirect) return obsDirect;
      }

      // 2. Busca direta por scheduleId gravado na observação (priorizando finalizadas)
      const obsBySchedId = appState.observations.find(o => o.scheduleId === sched.id && (o.status === 'finalized' || o.status === 'concluida'));
      if (obsBySchedId) return obsBySchedId;

      // 3. Busca heurística resiliente por metadados do agendamento em observações finalizadas
      const obsByMeta = appState.observations.find(o => {
        if (o.status !== 'finalized' && o.status !== 'concluida') return false;
        if (sched.schoolName && o.schoolName !== sched.schoolName) return false;
        if (sched.bimester && o.bimester !== sched.bimester) return false;

        const classMatch = !!(sched.className && o.className && sched.className === o.className);
        const targetMatch = !!(sched.targetName && (
          o.teacherName === sched.targetName ||
          (Array.isArray(o.teachers) && o.teachers.includes(sched.targetName)) ||
          (typeof resolveCanonicalUserName === 'function' && resolveCanonicalUserName(o.teacherName) === resolveCanonicalUserName(sched.targetName))
        ));

        return classMatch || targetMatch;
      });
      if (obsByMeta) return obsByMeta;

      // 4. Fallback final: qualquer observação vinculada ao scheduleId (mesmo rascunho)
      return appState.observations.find(o => o.scheduleId === sched.id) || null;
    }

    // --- AÇÃO: VISUALIZAR DEVOLUTIVA DA OBSERVAÇÃO A PARTIR DA AGENDA ---
    function viewFeedbackFromSchedule(scheduleId) {
      const sched = (appState.schedules || []).find(s => s.id === scheduleId);
      if (!sched) {
        showToast('Agendamento não localizado.');
        return;
      }

      const obs = findObservationForSchedule(sched);
      if (!obs) {
        showToast('Nenhuma observação finalizada foi localizada para este agendamento.');
        return;
      }

      // Registra a tela de origem para retorno contextual
      appState.returnTab = 'schedule';

      // Abre a observação finalizada em modo somente leitura (Devolutiva Oficial)
      resumeObservation(obs.id, true);
    }

    // --- AÇÃO: RETORNO CONTEXTUAL DO MODO SOMENTE LEITURA ---
    function exitReadOnlyMode() {
      const targetTab = appState.returnTab || 'schedule';
      navigateToTab(targetTab);
    }

    function renderScheduleScreen() {
      const user = getCurrentUser();
      const tbody = document.getElementById('scheduleTableBody');
      const cardsContainer = document.getElementById('scheduleCardsContainer');
      const highlightContainer = document.getElementById('nextScheduleHighlightContainer');
      const filterBim = document.getElementById('scheduleFilterBimester') ? document.getElementById('scheduleFilterBimester').value : 'ALL';
      const filterStatus = document.getElementById('scheduleFilterStatus') ? document.getElementById('scheduleFilterStatus').value : 'active';
      
      if (tbody) tbody.innerHTML = '';
      if (cardsContainer) cardsContainer.innerHTML = '';

      // 1. Identificação e Renderização do Card de Próxima Observação (em sintonia com o filtro de bimestre)
      const nextVisit = getNextActionableSchedule(filterBim);

      if (highlightContainer) {
        if (nextVisit && filterStatus !== 'archived') {
          const timingBadge = getVisitTimingBadgeHtml(nextVisit.plannedDate);
          const weekday = getDayOfWeekName(nextVisit.plannedDate);
          const formattedDate = typeof formatDateBR === 'function' ? formatDateBR(nextVisit.plannedDate) : nextVisit.plannedDate;
          
          const targetMember = (appState.teamMembers || []).find(m => m.name === nextVisit.targetName || resolveCanonicalUserName(m.name) === resolveCanonicalUserName(nextVisit.targetName));
          const isTargetTeacher = targetMember ? (targetMember.roleKey === 'professora') : true;

          const isNextClass = nextVisit.targetType === 'turma' || user.roleKey === 'coordenador';
          const nextTitle = isNextClass ? `📚 ${nextVisit.className || nextVisit.targetName}` : `👤 ${nextVisit.targetName}`;
          const nextTeachersArr = Array.isArray(nextVisit.teachers) && nextVisit.teachers.length > 0 
            ? nextVisit.teachers 
            : (nextVisit.targetName && nextVisit.targetName !== nextVisit.className ? [nextVisit.targetName] : []);
          const nextSub = isNextClass 
            ? (nextTeachersArr.length > 0 ? `👩‍🏫 Regência: ${nextTeachersArr.join(', ')}` : '<span style="color:#DC2626; font-style:italic;">⚠️ Sem regente atribuída</span>')
            : (nextVisit.className || 'Coordenação Pedagógica');

          const canStartVisit = !isHistoricalAcademicYear() && (((user.roleKey === 'coordenador' && isTargetTeacher && nextVisit.schoolName === user.school) ||
                                (user.roleKey === 'formador' && !isTargetTeacher)));

          const canEditSchedule = (user.roleKey === 'coordenador' && isTargetTeacher && nextVisit.schoolName === user.school) ||
                                  (user.roleKey === 'formador' && !isTargetTeacher) ||
                                  isNucleoEI(user);

          highlightContainer.innerHTML = `
            <div class="next-visit-hero-card">
              <div class="next-visit-hero-header">
                <div class="next-visit-title-badge">
                  Próxima observação
                </div>
                <div>${timingBadge}</div>
              </div>

              <div class="next-visit-hero-body">
                <div>
                  <h3 class="next-visit-target-name">${nextTitle}</h3>
                  <div class="next-visit-target-sub">
                    <span style="font-weight:700; color:var(--primary);">${nextSub}</span>
                    <span>·</span>
                    <span class="schedule-bimester-tag">${nextVisit.bimester}</span>
                  </div>
                  <div class="next-visit-school-row">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M3 7v14M21 7v14M6 7l6-4 6 4M10 11v2M14 11v2M10 16v2M14 16v2"/></svg>
                    <span>${nextVisit.schoolName}</span>
                  </div>
                </div>

                <div class="next-visit-meta-card">
                  <div class="next-visit-date-highlight">${formattedDate} às ${nextVisit.plannedTime || '08:00'}</div>
                  <div class="next-visit-weekday-label">${weekday || 'Data planejada'}</div>
                </div>
              </div>

              <div class="next-visit-actions-bar">
                ${canEditSchedule ? `
                  <button class="btn btn-secondary" style="padding:8px 14px; font-size:12px;" onclick="openEditScheduleModal('${nextVisit.id}')">
                    Editar Agendamento
                  </button>
                ` : ''}
                ${canStartVisit ? `
                  <button class="btn btn-primary" style="padding:8px 18px; font-size:13px; font-weight:700;" onclick="openSetupScreenFromSchedule('${nextVisit.id}')">
                    Iniciar Observação →
                  </button>
                ` : ''}
              </div>
            </div>
          `;
        } else {
          highlightContainer.innerHTML = '';
        }
      }

      // 2. Filtragem e Ordenação da Listagem Geral
      let schedules = getScopedSchedules();
      if (filterBim !== 'ALL') {
        schedules = schedules.filter(s => s.bimester === filterBim);
      }

      if (filterStatus === 'active') {
        schedules = schedules.filter(s => !s.archived);
      } else if (filterStatus === 'archived') {
        schedules = schedules.filter(s => s.archived === true);
      }

      // Ordenação cronológica por data e hora
      schedules.sort((a, b) => {
        const dtA = (a.plannedDate || '9999-99-99') + ' ' + (a.plannedTime || '00:00');
        const dtB = (b.plannedDate || '9999-99-99') + ' ' + (b.plannedTime || '00:00');
        return dtA.localeCompare(dtB);
      });

      if (schedules.length === 0) {
        if (tbody) {
          tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-secondary); padding:24px;">Nenhuma observação encontrada para os filtros selecionados.</td></tr>`;
        }
        if (cardsContainer) {
          cardsContainer.innerHTML = `
            <div class="schedule-empty-state">
              <div style="font-size:14px; font-weight:700; color:var(--text-primary);">Nenhuma observação encontrada</div>
              <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">Ajuste os filtros de bimestre ou status para visualizar os agendamentos.</div>
            </div>`;
        }
        return;
      }

      const todaySchedIso = typeof toIsoDateString === 'function' ? toIsoDateString(new Date()) : getTodayDateString();

      schedules.forEach(s => {
        const isThisNextVisit = nextVisit && s.id === nextVisit.id && !s.archived && s.status !== 'realizado';
        const schedYear = s.academicYear || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
        const isBimExpired = !s.archived && s.status !== 'realizado' && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(s.bimester, todaySchedIso, schedYear);
        let badgeClass = 'planned';
        let badgeText = 'Planejada';
        let borderClass = 'status-border-planned';

        if (s.archived) {
          badgeClass = 'archived';
          badgeText = 'Arquivada';
          borderClass = 'status-border-archived';
        } else if (s.status === 'realizado') {
          badgeClass = 'concluded';
          badgeText = 'Realizada';
          borderClass = 'status-border-concluded';
        } else if (isBimExpired) {
          badgeClass = 'delayed';
          badgeText = 'Período encerrado';
          borderClass = 'status-border-delayed';
        } else if (s.status === 'atrasado') {
          badgeClass = 'delayed';
          badgeText = 'Em Atraso';
          borderClass = 'status-border-delayed';
        }

        let actionHtml = '';
        let cardActionHtml = '';

        const linkedObs = findObservationForSchedule(s);
        const hasFeedback = !!linkedObs;

        const targetMember = (appState.teamMembers || []).find(m => m.name === s.targetName || resolveCanonicalUserName(m.name) === resolveCanonicalUserName(s.targetName));
        const isTargetTeacher = targetMember ? (targetMember.roleKey === 'professora') : true;

        const canStartVisit = !isHistoricalAcademicYear() && !isBimExpired && (((user.roleKey === 'coordenador' && isTargetTeacher && s.schoolName === user.school) ||
                              (user.roleKey === 'formador' && !isTargetTeacher)));

        const canEditSchedule = (user.roleKey === 'coordenador' && isTargetTeacher && s.schoolName === user.school) ||
                                (user.roleKey === 'formador' && !isTargetTeacher) ||
                                isNucleoEI(user);

        if (s.archived) {
          actionHtml = `
            <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:wrap;">
              ${hasFeedback ? `
                <button class="btn btn-primary" style="padding:4px 8px; font-size:11px; display:inline-flex; align-items:center; gap:4px;" onclick="viewFeedbackFromSchedule('${s.id}')" title="Visualizar Devolutiva Pedagógica da Observação">
                  📋 Devolutiva
                </button>
              ` : ''}
              ${canEditSchedule ? `
                <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px;" onclick="openEditScheduleModal('${s.id}')" title="Editar Agendamento">
                  ✏️ Editar
                </button>
                <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')" title="Excluir Agendamento do Cronograma">
                  🗑️ Excluir
                </button>
              ` : ''}
              <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px;" onclick="unarchiveSchedule('${s.id}')" title="Desarquivar observação">
                Desarquivar
              </button>
            </div>
          `;
          cardActionHtml = `
            <div style="display:flex; gap:8px; width:100%; align-items:center; flex-wrap:wrap;">
              <span style="font-size:11px; color:var(--text-secondary); font-weight:600; margin-right:auto;">Observação Arquivada</span>
              <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px; flex:1;" onclick="unarchiveSchedule('${s.id}')">
                Desarquivar
              </button>
              ${canEditSchedule ? `
                <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px; flex:1;" onclick="openEditScheduleModal('${s.id}')">
                  ✏️ Editar
                </button>
                <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px; flex:1; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')">
                  🗑️ Excluir
                </button>
              ` : ''}
              ${hasFeedback ? `
                <button class="btn btn-primary" style="padding:7px 12px; font-size:12px; font-weight:700; flex:1.4; display:inline-flex; align-items:center; justify-content:center; gap:5px;" onclick="viewFeedbackFromSchedule('${s.id}')">
                  📋 Ver Devolutiva
                </button>
              ` : ''}
            </div>
          `;
        } else if (s.status === 'realizado') {
          actionHtml = `
            <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:wrap;">
              <button class="btn btn-primary" style="padding:4px 8px; font-size:11px; display:inline-flex; align-items:center; gap:4px;" onclick="viewFeedbackFromSchedule('${s.id}')" title="Visualizar Devolutiva Pedagógica da Observação">
                📋 Devolutiva
              </button>
              ${canEditSchedule ? `
                <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px;" onclick="openEditScheduleModal('${s.id}')" title="Editar Agendamento">
                  ✏️ Editar
                </button>
                <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')" title="Excluir Agendamento do Cronograma">
                  🗑️ Excluir
                </button>
              ` : ''}
              <button class="btn btn-secondary" style="padding:4px 8px; font-size:11px;" onclick="archiveSchedule('${s.id}')" title="Arquivar esta observação realizada">
                Arquivar
              </button>
            </div>
          `;
          cardActionHtml = `
            <div style="display:flex; gap:8px; width:100%; align-items:center; flex-wrap:wrap;">
              ${canEditSchedule ? `
                <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px; flex:1;" onclick="openEditScheduleModal('${s.id}')">
                  ✏️ Editar
                </button>
                <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px; flex:1; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')">
                  🗑️ Excluir
                </button>
              ` : ''}
              <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px; flex:1;" onclick="archiveSchedule('${s.id}')">
                Arquivar
              </button>
              <button class="btn btn-primary" style="padding:7px 12px; font-size:12px; font-weight:700; flex:1.4; display:inline-flex; align-items:center; justify-content:center; gap:5px;" onclick="viewFeedbackFromSchedule('${s.id}')">
                📋 Ver Devolutiva
              </button>
            </div>
          `;
        } else {
          if (canStartVisit) {
            actionHtml = `
              <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:wrap;">
                <button class="btn btn-primary" style="padding:5px 10px; font-size:11px;" onclick="openSetupScreenFromSchedule('${s.id}')">
                  Iniciar Observação →
                </button>
                ${canEditSchedule ? `
                  <button class="btn btn-secondary" style="padding:5px 10px; font-size:11px;" onclick="openEditScheduleModal('${s.id}')" title="Editar Agendamento">
                    ✏️ Editar
                  </button>
                  <button class="btn btn-secondary" style="padding:5px 10px; font-size:11px; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')" title="Excluir Agendamento do Cronograma">
                    🗑️ Excluir
                  </button>
                ` : ''}
              </div>
            `;
            cardActionHtml = `
              <div style="display:flex; gap:8px; width:100%; align-items:center; flex-wrap:wrap;">
                ${canEditSchedule ? `
                  <button class="btn btn-secondary" style="padding:8px 12px; font-size:12px; flex:1;" onclick="openEditScheduleModal('${s.id}')">
                    ✏️ Editar
                  </button>
                  <button class="btn btn-secondary" style="padding:8px 12px; font-size:12px; flex:1; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')">
                    🗑️ Excluir
                  </button>
                ` : ''}
                <button class="btn btn-primary" style="padding:8px 14px; font-size:12px; font-weight:700; flex:1.4;" onclick="openSetupScreenFromSchedule('${s.id}')">
                  Iniciar Observação →
                </button>
              </div>
            `;
          } else if (isHistoricalAcademicYear()) {
            actionHtml = `
              <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:wrap;">
                <span class="badge-status-neutral" style="font-size:11px; padding:4px 8px; border-radius:var(--radius-sm); color:var(--text-secondary); background:var(--background-secondary);">Ano Concluído (Consulta)</span>
              </div>
            `;
            cardActionHtml = `
              <div style="display:flex; gap:8px; width:100%; align-items:center; flex-wrap:wrap;">
                <span class="badge-status-neutral" style="font-size:11px; padding:6px 12px; border-radius:var(--radius-sm); color:var(--text-secondary); background:var(--background-secondary); text-align:center; width:100%;">Ano Concluído (Consulta)</span>
              </div>
            `;
          } else if (isBimExpired) {
            actionHtml = `
              <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:wrap;">
                <span class="badge-status-neutral" style="font-size:11px; padding:4px 8px; border-radius:var(--radius-sm); color:#991B1B; background:#FEF2F2; border:1px solid #FECACA;">Período encerrado</span>
                ${canEditSchedule ? `
                  <button class="btn btn-secondary" style="padding:5px 10px; font-size:11px;" onclick="openEditScheduleModal('${s.id}')" title="Reagendar para janela vigente">
                    Reagendar
                  </button>
                  <button class="btn btn-secondary" style="padding:5px 10px; font-size:11px; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')" title="Excluir Agendamento">
                    🗑️ Excluir
                  </button>
                ` : ''}
              </div>
            `;
            cardActionHtml = `
              <div style="display:flex; gap:8px; width:100%; align-items:center; flex-wrap:wrap;">
                <span class="badge-status-neutral" style="font-size:11px; padding:6px 10px; border-radius:var(--radius-sm); color:#991B1B; background:#FEF2F2; border:1px solid #FECACA; margin-right:auto;">Período encerrado</span>
                ${canEditSchedule ? `
                  <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px; flex:1;" onclick="openEditScheduleModal('${s.id}')">
                    Reagendar
                  </button>
                  <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px; flex:1; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')">
                    🗑️ Excluir
                  </button>
                ` : ''}
              </div>
            `;
          } else {
            actionHtml = `
              <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:wrap;">
                <span style="font-size:11px; color:var(--text-secondary); font-style:italic;" title="Observação de competência da coordenação local">Acompanhamento</span>
                ${canEditSchedule ? `
                  <button class="btn btn-secondary" style="padding:5px 10px; font-size:11px;" onclick="openEditScheduleModal('${s.id}')" title="Editar Agendamento">
                    ✏️ Editar
                  </button>
                  <button class="btn btn-secondary" style="padding:5px 10px; font-size:11px; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')" title="Excluir Agendamento do Cronograma">
                    🗑️ Excluir
                  </button>
                ` : ''}
              </div>
            `;
            cardActionHtml = `
              <div style="display:flex; gap:8px; width:100%; align-items:center; flex-wrap:wrap;">
                <span style="font-size:11px; color:var(--text-secondary); font-style:italic; margin-right:auto;">Acompanhamento pedagógico em cascata</span>
                ${canEditSchedule ? `
                  <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px;" onclick="openEditScheduleModal('${s.id}')">
                    ✏️ Editar
                  </button>
                  <button class="btn btn-secondary" style="padding:7px 12px; font-size:12px; color:var(--red); border-color:var(--red);" onclick="confirmDeleteSchedule('${s.id}')">
                    🗑️ Excluir
                  </button>
                ` : ''}
              </div>
            `;
          }
        }

        const nextTagHtml = isThisNextVisit ? '<span class="badge-next-inline">Próxima</span>' : '';

        // Prioridade da Turma como eixo central nos agendamentos escolares
        const isClassSchedule = s.targetType === 'turma' || user.roleKey === 'coordenador';
        const displayTitle = isClassSchedule ? `📚 ${s.className || s.targetName}` : `👤 ${s.targetName}`;
        let displaySub = '';

        if (isClassSchedule) {
          const teachersArr = Array.isArray(s.teachers) && s.teachers.length > 0 
            ? s.teachers 
            : (s.targetName && s.targetName !== s.className ? [s.targetName] : []);
          displaySub = teachersArr.length > 0 
            ? `👩‍🏫 Regência: ${teachersArr.join(', ')}` 
            : `<span style="color:#DC2626; font-style:italic;">⚠️ Sem regente atribuída</span>`;
        } else {
          displaySub = s.className || 'Coordenação Pedagógica';
        }

        // 1. Tabela Desktop
        if (tbody) {
          const tr = document.createElement('tr');
          if (isThisNextVisit) {
            tr.style.backgroundColor = '#F0FDF4';
            tr.style.boxShadow = 'inset 4px 0 0 #2563EB';
          }
          tr.innerHTML = `
            <td>
              <div style="font-size:14px; font-weight:800; color:var(--text-primary);">
                ${displayTitle} ${nextTagHtml}
              </div>
              <div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">
                ${displaySub}
              </div>
            </td>
            <td>${s.schoolName}</td>
            <td><span style="font-weight:700; color:var(--primary);">${s.bimester}</span></td>
            <td>${formatDateBR(s.plannedDate)}</td>
            <td>${s.plannedTime}</td>
            <td><span class="status-badge ${badgeClass}">${badgeText}</span></td>
            <td style="text-align:center;">
              ${actionHtml}
            </td>
          `;
          tbody.appendChild(tr);
        }

        // 2. Cards Mobile
        if (cardsContainer) {
          const card = document.createElement('div');
          card.className = `schedule-mobile-card ${borderClass}`;
          if (isThisNextVisit) {
            card.style.border = '2px solid #3B82F6';
            card.style.boxShadow = '0 3px 10px rgba(59, 130, 246, 0.15)';
          }
          const formattedDate = typeof formatDateBR === 'function' ? formatDateBR(s.plannedDate) : s.plannedDate;

          card.innerHTML = `
            <div class="schedule-card-header">
              <div>
                <div class="schedule-card-target">
                  ${displayTitle}
                  ${nextTagHtml}
                </div>
                <div class="schedule-card-class" style="font-size:11px; color:var(--text-secondary); margin-top:2px;">${displaySub}</div>
              </div>
              <span class="status-badge ${badgeClass}" style="flex-shrink:0;">${badgeText}</span>
            </div>

            <div class="schedule-card-meta">
              <div class="schedule-card-meta-row">
                <span class="schedule-meta-label">Escola:</span>
                <span class="schedule-meta-val">${s.schoolName}</span>
              </div>
              <div class="schedule-card-meta-row" style="justify-content:space-between; flex-wrap:wrap; gap:6px;">
                <div style="display:flex; align-items:center; gap:6px;">
                  <span class="schedule-meta-label">Data:</span>
                  <span class="schedule-meta-val">${formattedDate} às ${s.plannedTime || '08:00'}</span>
                </div>
                <span class="schedule-bimester-tag">
                  ${s.bimester}
                </span>
              </div>
            </div>

            <div class="schedule-card-actions">
              ${cardActionHtml}
            </div>
          `;
          cardsContainer.appendChild(card);
        }
      });

      // Hallmark Standard: Atualização do botão + Agendar Nova Observação no Cronograma quando em ano histórico
      const addSchedBtn = document.querySelector('.btn-add-schedule');
      if (addSchedBtn) {
        if (isHistoricalAcademicYear()) {
          addSchedBtn.setAttribute('title', 'Neste ano letivo não é possível agendar novas observações. Alterne para o ano vigente.');
          addSchedBtn.setAttribute('aria-disabled', 'true');
          addSchedBtn.style.opacity = '0.65';
          addSchedBtn.style.cursor = 'not-allowed';
        } else {
          addSchedBtn.removeAttribute('title');
          addSchedBtn.removeAttribute('aria-disabled');
          addSchedBtn.style.opacity = '1';
          addSchedBtn.style.cursor = 'pointer';
        }
      }
    }

    function confirmDeleteSchedule(scheduleId) {
      if (!scheduleId) return;
      const sched = (appState.schedules || []).find(s => s.id === scheduleId);
      if (!sched) return;

      const linkedObs = findObservationForSchedule(sched);
      let confirmMsg = 'Tem certeza que deseja excluir este agendamento do cronograma? Esta ação não poderá ser desfeita.';
      if (linkedObs && (linkedObs.status === 'finalized' || linkedObs.status === 'concluida')) {
        confirmMsg = 'Este agendamento já possui uma observação realizada e finalizada. Deseja realmente removê-lo do cronograma? A observação concluída no histórico continuará preservada.';
      } else if (linkedObs) {
        confirmMsg = 'Este agendamento possui uma observação em andamento (rascunho). Deseja remover o agendamento? O rascunho de anotações continuará preservado como observação avulsa.';
      }

      if (window.confirm(confirmMsg)) {
        deleteSchedule(scheduleId);
      }
    }

    function deleteSchedule(scheduleId) {
      if (!scheduleId || !appState.schedules) return;
      const schedIndex = appState.schedules.findIndex(s => s.id === scheduleId);
      if (schedIndex === -1) return;

      const sched = appState.schedules[schedIndex];

      // Desvinculação relacional segura: se houver observações vinculadas, desvincula o scheduleId
      if (appState.observations && appState.observations.length > 0) {
        appState.observations.forEach(obs => {
          if (obs.scheduleId === scheduleId) {
            obs.scheduleId = null;
          }
        });
      }

      // Remove do array de agendamentos
      appState.schedules.splice(schedIndex, 1);

      // Fecha o modal caso esteja aberto
      if (typeof closeAddScheduleModal === 'function') {
        closeAddScheduleModal();
      }

      saveState();
      showToast('Agendamento excluído com sucesso do cronograma.');

      if (typeof renderScheduleScreen === 'function') renderScheduleScreen();
      if (typeof renderHomeScreen === 'function') renderHomeScreen();
      if (typeof renderIndicatorsScreen === 'function') renderIndicatorsScreen();
    }

    function archiveSchedule(scheduleId) {
      const sched = appState.schedules.find(s => s.id === scheduleId);
      if (!sched) return;
      sched.archived = true;
      saveState();
      renderScheduleScreen();
      showToast('Observação arquivada com sucesso! Movida para Observações Arquivadas.');
    }

    function unarchiveSchedule(scheduleId) {
      const sched = appState.schedules.find(s => s.id === scheduleId);
      if (!sched) return;
      sched.archived = false;
      saveState();
      renderScheduleScreen();
      showToast('Observação desarquivada com sucesso! Movida para Observações Ativas.');
    }

    function archiveAllCompletedSchedules() {
      const scopedSchedules = getScopedSchedules();
      const completedActive = scopedSchedules.filter(s => s.status === 'realizado' && !s.archived);

      if (completedActive.length === 0) {
        showToast('Não há observações realizadas ativas para arquivar.');
        return;
      }

      if (!confirm(`Deseja arquivar ${completedActive.length} observação(ões) já realizada(s)?`)) {
        return;
      }

      completedActive.forEach(s => {
        s.archived = true;
      });

      saveState();
      renderScheduleScreen();
      showToast(`${completedActive.length} observação(ões) arquivada(s) com sucesso!`);
    }

    let pendingRescheduleMerge = null;
    let rescheduleSourceBimester = null;

    function getNextRescheduleBimesterTarget(expiredSched, referenceDate = null) {
      const bims = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const activeYear = String(
        (expiredSched && expiredSched.academicYear) ||
        (appState && appState.selectedAcademicYear) ||
        (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026')
      );
      const todayIso = referenceDate
        ? (typeof toIsoDateString === 'function' ? toIsoDateString(referenceDate) : String(referenceDate))
        : (typeof getTodayDateString === 'function' ? getTodayDateString() : '2026-01-01');
      const periods = (typeof getBimesterPeriodsForYear === 'function')
        ? getBimesterPeriodsForYear(activeYear)
        : ((appState && appState.bimesterPeriods) ? appState.bimesterPeriods : DEFAULT_BIMESTER_PERIODS);

      const srcMatch = String((expiredSched && expiredSched.bimester) || '').match(/([1-4])/);
      const srcNum = srcMatch ? parseInt(srcMatch[1], 10) : 1;

      for (let i = 0; i < bims.length; i++) {
        const bName = bims[i];
        const bNum = i + 1;
        if (bNum <= srcNum) continue;
        const expired = typeof isBimesterWindowExpired === 'function'
          ? isBimesterWindowExpired(bName, todayIso, activeYear)
          : false;
        if (expired) continue;

        const p = periods[bName] || {};
        let suggestedDate = todayIso;
        if (p.startDate && p.endDate) {
          if (todayIso < p.startDate) suggestedDate = p.startDate;
          else if (todayIso <= p.endDate) suggestedDate = todayIso;
          else suggestedDate = p.startDate;
        } else if (p.startDate) {
          suggestedDate = todayIso < p.startDate ? p.startDate : todayIso;
        }
        return {
          targetBimester: bName,
          targetBimesterNum: bNum,
          period: p,
          suggestedDate,
          academicYear: activeYear,
          isYearExhausted: false
        };
      }

      return {
        targetBimester: null,
        targetBimesterNum: null,
        period: null,
        suggestedDate: todayIso,
        academicYear: activeYear,
        isYearExhausted: true
      };
    }

    function findExistingTargetEntryInBimester(sourceSched, targetBimester) {
      if (!sourceSched || !targetBimester) return { existingSchedule: null, existingObservation: null };
      const activeYear = String(
        sourceSched.academicYear ||
        (appState && appState.selectedAcademicYear) ||
        (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026')
      );
      const cleanSchool = (sourceSched.schoolName || '').trim().toLowerCase();
      const targetType = sourceSched.targetType === 'coordenador' ? 'coordenador' : 'turma';
      const cleanClass = (sourceSched.className || sourceSched.targetName || '').trim().toLowerCase();
      const cleanTarget = (sourceSched.targetName || '').trim().toLowerCase();
      const tgtMatch = String(targetBimester).match(/([1-4])/);
      const tgtNum = tgtMatch ? tgtMatch[1] : '';

      const existingSchedule = (appState.schedules || []).find(s => {
        if (!s || s.archived) return false;
        if (s.id === sourceSched.id) return false;
        if (String(s.academicYear || '2026') !== activeYear) return false;
        if (cleanSchool && (s.schoolName || '').trim().toLowerCase() !== cleanSchool) return false;
        const sBimMatch = (s.bimester || '').match(/([1-4])/);
        if (!sBimMatch || sBimMatch[1] !== tgtNum) return false;
        if (targetType === 'turma') {
          const sCls = (s.className || s.targetName || '').trim().toLowerCase();
          return sCls === cleanClass || sCls === cleanTarget;
        } else {
          return (s.targetName || '').trim().toLowerCase() === cleanTarget;
        }
      }) || null;

      const existingObservation = (appState.observations || []).find(o => {
        if (!o) return false;
        if (String(o.academicYear || '2026') !== activeYear) return false;
        if (cleanSchool && o.schoolName && o.schoolName.trim().toLowerCase() !== cleanSchool) return false;
        const oBimMatch = (o.bimester || '').match(/([1-4])/);
        if (!oBimMatch || oBimMatch[1] !== tgtNum) return false;
        if (targetType === 'turma') {
          const oCls = (o.className || '').trim().toLowerCase();
          return (o.evaluatedType === 'turma' || o.evaluatedType === 'professora') && (oCls === cleanClass || oCls === cleanTarget);
        } else {
          return o.evaluatedType === 'coordenador' && (o.teacherName || '').trim().toLowerCase() === cleanTarget;
        }
      }) || null;

      return { existingSchedule, existingObservation };
    }

    function integrateExpiredScheduleIntoExistingObs(expiredScheduleId) {
      const idx = (appState.schedules || []).findIndex(s => s.id === expiredScheduleId);
      if (idx === -1) return;
      const removed = appState.schedules[idx];
      appState.schedules.splice(idx, 1);
      saveState();
      closeAddScheduleModal();
      if (typeof renderScheduleScreen === 'function') renderScheduleScreen();
      if (typeof renderHomeScreen === 'function') renderHomeScreen();
      if (typeof renderIndicatorsScreen === 'function') renderIndicatorsScreen();
      showToast(`Agendamento expirado (${removed.bimester}) integrado à observação já existente no próximo bimestre.`, 'success');
    }

    function updateScheduleRescheduleBannerUI(mode, payload = {}) {
      const bannerEl = document.getElementById('scheduleRescheduleBanner');
      if (!bannerEl) return;
      if (!mode) {
        bannerEl.style.display = 'none';
        bannerEl.className = 'schedule-reschedule-banner';
        bannerEl.innerHTML = '';
        return;
      }

      const safeEsc = typeof escapeHomeCalHtml === 'function' ? escapeHomeCalHtml : (v) => String(v || '');
      const fmtDate = typeof formatDateBR === 'function' ? formatDateBR : (v) => String(v || '');

      if (mode === 'exhausted') {
        bannerEl.className = 'schedule-reschedule-banner is-exhausted';
        bannerEl.style.display = 'flex';
        bannerEl.innerHTML = `
          <div class="schedule-reschedule-title">Todos os bimestres do ano letivo já encerraram</div>
          <div>O período de <strong>${safeEsc(payload.sourceBimester)}</strong> encerrou e não há janelas futuras disponíveis em ${safeEsc(payload.academicYear)}.</div>
        `;
        return;
      }

      if (mode === 'merge_schedule' && payload.existingSchedule) {
        const tgt = payload.existingSchedule;
        const tgtDateStr = fmtDate(tgt.plannedDate || tgt.date || '');
        const tgtTimeStr = tgt.plannedTime || '08:00';
        bannerEl.className = 'schedule-reschedule-banner is-merge';
        bannerEl.style.display = 'flex';
        bannerEl.innerHTML = `
          <div class="schedule-reschedule-title">Integração automática ao agendamento do ${safeEsc(payload.targetBimester)}</div>
          <div>O prazo do <strong>${safeEsc(payload.sourceBimester)}</strong> encerrou e já existe um agendamento ativo para este alvo no <strong>${safeEsc(payload.targetBimester)}</strong> (${safeEsc(tgtDateStr)} às ${safeEsc(tgtTimeStr)}). Ao confirmar, este registro será unificado ao próximo agendamento.</div>
        `;
        return;
      }

      if (mode === 'merge_obs' && payload.existingObservation) {
        const obs = payload.existingObservation;
        const obsStatus = (obs.status === 'finalized' || obs.status === 'concluida') ? 'já concluída' : 'em rascunho';
        bannerEl.className = 'schedule-reschedule-banner is-merge';
        bannerEl.style.display = 'flex';
        bannerEl.innerHTML = `
          <div class="schedule-reschedule-title">Observação ${obsStatus} no ${safeEsc(payload.targetBimester)}</div>
          <div>O prazo do <strong>${safeEsc(payload.sourceBimester)}</strong> encerrou e o ciclo seguinte (<strong>${safeEsc(payload.targetBimester)}</strong>) já possui uma observação ${obsStatus}. Você pode integrar e encerrar este agendamento pendente.</div>
          <div class="schedule-reschedule-actions">
            <button type="button" class="btn btn-primary" style="padding:6px 12px; font-size:12px;" onclick="integrateExpiredScheduleIntoExistingObs('${safeEsc(payload.expiredScheduleId)}')">Integrar ao ${safeEsc(payload.targetBimester)} e remover expirado</button>
          </div>
        `;
        return;
      }

      if (mode === 'next_bimester') {
        const p = payload.period || {};
        const pRange = (p.startDate && p.endDate) ? ` (${fmtDate(p.startDate)} a ${fmtDate(p.endDate)})` : '';
        bannerEl.className = 'schedule-reschedule-banner is-next-bimester';
        bannerEl.style.display = 'flex';
        bannerEl.innerHTML = `
          <div class="schedule-reschedule-title">Reagendamento transferido para o ${safeEsc(payload.targetBimester)}</div>
          <div>O período do <strong>${safeEsc(payload.sourceBimester)}</strong> foi encerrado. A data foi direcionada automaticamente para o próximo bimestre ativo: <strong>${safeEsc(payload.targetBimester)}</strong>${safeEsc(pRange)}.</div>
        `;
      }
    }

    function openAddScheduleModal(prefillDate = null) {
      if (isHistoricalAcademicYear()) {
        showToast('Ação bloqueada: Neste ano letivo não é possível agendar novas observações. Alterne para o ano vigente.');
        return;
      }
      editingScheduleId = null;
      pendingRescheduleMerge = null;
      rescheduleSourceBimester = null;
      updateScheduleRescheduleBannerUI(null);
      const saveBtnAdd = document.getElementById('btnSaveScheduleModal');
      if (saveBtnAdd) saveBtnAdd.innerText = 'Salvar agendamento';
      document.getElementById('scheduleModalTitle').innerText = 'Agendar observação';
      const user = getCurrentUser();
      const groupSchool = document.getElementById('groupScheduleSchool');
      const schoolSelect = document.getElementById('scheduleSchool');
      schoolSelect.innerHTML = '';

      let allowedUnits = appState.units;
      if (user.roleKey === 'formador') {
        allowedUnits = appState.units.filter(u => u.polo === user.school || u.name === user.school);
      }

      allowedUnits.forEach(u => {
        const opt = document.createElement('option');
        opt.value = u.name;
        opt.text = u.name;
        schoolSelect.appendChild(opt);
      });

      if (user.roleKey === 'coordenador') {
        schoolSelect.value = user.school;
        schoolSelect.disabled = true;
        if (groupSchool) groupSchool.style.display = 'none';
      } else {
        schoolSelect.disabled = false;
        if (groupSchool) groupSchool.style.display = 'block';
      }

      const targetLabel = document.getElementById('scheduleTargetLabel');
      if (targetLabel) {
        targetLabel.innerText = user.roleKey === 'formador'
          ? 'Coordenadora pedagógica'
          : 'Turma a ser observada';
      }

      onScheduleSchoolChange();
      const todayIso = getTodayDateString();
      const dateEl = document.getElementById('scheduleDate');
      if (dateEl) dateEl.min = todayIso;

      let defaultDate = (typeof prefillDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(prefillDate))
        ? prefillDate
        : todayIso;

      if (defaultDate === todayIso && typeof resolveBimesterForDate === 'function') {
        const todayRes = resolveBimesterForDate(todayIso);
        if (!todayRes.isInWindow && todayRes.nextPeriod && todayRes.nextPeriod.startDate) {
          defaultDate = todayRes.nextPeriod.startDate;
        }
      }

      if (dateEl) dateEl.value = defaultDate;
      document.getElementById('scheduleTime').value = '08:00';
      const btnDeleteModal = document.getElementById('btnDeleteScheduleModal');
      if (btnDeleteModal) btnDeleteModal.style.display = 'none';
      document.getElementById('modalAddSchedule').classList.add('active');
      syncScheduleAutoBimesterUI();
      checkScheduleDuplicationUI();
    }

    function openEditScheduleModal(scheduleId) {
      editingScheduleId = scheduleId;
      pendingRescheduleMerge = null;
      rescheduleSourceBimester = null;
      const sched = appState.schedules.find(s => s.id === scheduleId);
      if (!sched) return;

      const user = getCurrentUser();
      const todayIso = typeof toIsoDateString === 'function' ? toIsoDateString(new Date()) : getTodayDateString();
      const schedYear = sched.academicYear || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const isExpiredPending = !sched.archived && sched.status !== 'realizado' && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(sched.bimester, todayIso, schedYear);

      const modalTitleEl = document.getElementById('scheduleModalTitle');
      const saveBtnEl = document.getElementById('btnSaveScheduleModal');

      const groupSchool = document.getElementById('groupScheduleSchool');
      const schoolSelect = document.getElementById('scheduleSchool');
      schoolSelect.innerHTML = '';

      let allowedUnits = appState.units;
      if (user.roleKey === 'formador') {
        allowedUnits = appState.units.filter(u => u.polo === user.school || u.name === user.school);
      }

      allowedUnits.forEach(u => {
        const opt = document.createElement('option');
        opt.value = u.name;
        opt.text = u.name;
        schoolSelect.appendChild(opt);
      });

      if (user.roleKey === 'coordenador') {
        schoolSelect.value = user.school;
        schoolSelect.disabled = true;
        if (groupSchool) groupSchool.style.display = 'none';
      } else {
        schoolSelect.disabled = false;
        if (groupSchool) groupSchool.style.display = 'block';
        schoolSelect.value = sched.schoolName;
      }

      const targetLabel = document.getElementById('scheduleTargetLabel');
      if (targetLabel) {
        targetLabel.innerText = user.roleKey === 'formador'
          ? 'Coordenadora pedagógica'
          : 'Turma a ser observada';
      }

      onScheduleSchoolChange();

      const targetSelect = document.getElementById('scheduleTarget');
      if (targetSelect) {
        targetSelect.value = sched.className || sched.targetName;
      }
      onScheduleTargetChange();

      const dateElEdit = document.getElementById('scheduleDate');
      const timeElEdit = document.getElementById('scheduleTime');
      const bimElEdit = document.getElementById('scheduleBimester');

      if (isExpiredPending) {
        rescheduleSourceBimester = sched.bimester;
        if (modalTitleEl) modalTitleEl.innerText = 'Reagendar para o próximo bimestre';
        const nextTarget = getNextRescheduleBimesterTarget(sched, todayIso);

        if (nextTarget.isYearExhausted) {
          if (dateElEdit) {
            dateElEdit.min = todayIso;
            dateElEdit.value = sched.plannedDate || sched.date || '';
          }
          if (timeElEdit) timeElEdit.value = sched.plannedTime || '08:00';
          if (bimElEdit) bimElEdit.value = sched.bimester;
          updateScheduleRescheduleBannerUI('exhausted', {
            sourceBimester: sched.bimester,
            academicYear: schedYear
          });
          if (saveBtnEl) saveBtnEl.innerText = 'Reagendar';
        } else {
          const existingNext = findExistingTargetEntryInBimester(sched, nextTarget.targetBimester);
          const minWinDate = (nextTarget.period && nextTarget.period.startDate && nextTarget.period.startDate > todayIso)
            ? nextTarget.period.startDate
            : todayIso;

          if (existingNext.existingSchedule) {
            const tgtSched = existingNext.existingSchedule;
            pendingRescheduleMerge = {
              expiredScheduleId: sched.id,
              targetScheduleId: tgtSched.id,
              targetBimester: nextTarget.targetBimester
            };
            if (dateElEdit) {
              dateElEdit.min = minWinDate;
              dateElEdit.value = tgtSched.plannedDate || tgtSched.date || nextTarget.suggestedDate;
            }
            if (timeElEdit) timeElEdit.value = tgtSched.plannedTime || sched.plannedTime || '08:00';
            if (bimElEdit) bimElEdit.value = nextTarget.targetBimester;
            updateScheduleRescheduleBannerUI('merge_schedule', {
              sourceBimester: sched.bimester,
              targetBimester: nextTarget.targetBimester,
              existingSchedule: tgtSched
            });
            if (saveBtnEl) saveBtnEl.innerText = `Integrar ao ${nextTarget.targetBimester}`;
          } else if (existingNext.existingObservation) {
            if (dateElEdit) {
              dateElEdit.min = minWinDate;
              dateElEdit.value = nextTarget.suggestedDate;
            }
            if (timeElEdit) timeElEdit.value = sched.plannedTime || '08:00';
            if (bimElEdit) bimElEdit.value = nextTarget.targetBimester;
            updateScheduleRescheduleBannerUI('merge_obs', {
              sourceBimester: sched.bimester,
              targetBimester: nextTarget.targetBimester,
              existingObservation: existingNext.existingObservation,
              expiredScheduleId: sched.id
            });
            if (saveBtnEl) saveBtnEl.innerText = `Reagendar para ${nextTarget.targetBimester}`;
          } else {
            if (dateElEdit) {
              dateElEdit.min = minWinDate;
              dateElEdit.value = nextTarget.suggestedDate;
            }
            if (timeElEdit) timeElEdit.value = sched.plannedTime || '08:00';
            if (bimElEdit) bimElEdit.value = nextTarget.targetBimester;
            updateScheduleRescheduleBannerUI('next_bimester', {
              sourceBimester: sched.bimester,
              targetBimester: nextTarget.targetBimester,
              period: nextTarget.period
            });
            if (saveBtnEl) saveBtnEl.innerText = `Reagendar para o ${nextTarget.targetBimester}`;
          }
        }
      } else {
        updateScheduleRescheduleBannerUI(null);
        if (modalTitleEl) modalTitleEl.innerText = 'Editar agendamento';
        if (saveBtnEl) saveBtnEl.innerText = 'Salvar alterações';
        if (dateElEdit) {
          dateElEdit.min = '';
          dateElEdit.value = sched.plannedDate || sched.date || '';
        }
        if (timeElEdit) timeElEdit.value = sched.plannedTime || '08:00';
        if (bimElEdit) bimElEdit.value = sched.bimester;
      }

      const btnDeleteModal = document.getElementById('btnDeleteScheduleModal');
      if (btnDeleteModal) btnDeleteModal.style.display = 'inline-block';

      document.getElementById('modalAddSchedule').classList.add('active');
      syncScheduleAutoBimesterUI();
      checkScheduleDuplicationUI();
    }

    function closeAddScheduleModal() {
      editingScheduleId = null;
      pendingRescheduleMerge = null;
      rescheduleSourceBimester = null;
      updateScheduleRescheduleBannerUI(null);
      const saveBtn = document.getElementById('btnSaveScheduleModal');
      if (saveBtn) saveBtn.innerText = 'Salvar';
      document.getElementById('modalAddSchedule').classList.remove('active');
    }

    function onScheduleSchoolChange() {
      const user = getCurrentUser();
      const school = document.getElementById('scheduleSchool').value;
      const targetSelect = document.getElementById('scheduleTarget');
      const teachersCard = document.getElementById('scheduleClassTeachersCard');
      targetSelect.innerHTML = '';

      if (user.roleKey === 'coordenador') {
        // PILAR 1: Coordenadora agenda observações da TURMA
        if (teachersCard) teachersCard.style.display = 'block';

        const schoolClasses = getClassesForSchool(school);
        if (schoolClasses.length === 0) {
          const opt = document.createElement('option');
          opt.value = '';
          opt.text = 'Nenhuma turma cadastrada nesta unidade';
          targetSelect.appendChild(opt);
          if (teachersCard) teachersCard.style.display = 'none';
          return;
        }

        schoolClasses.forEach(cls => {
          const opt = document.createElement('option');
          opt.value = cls.name;
          opt.text = cls.name;
          targetSelect.appendChild(opt);
        });

      } else {
        // FORMADORA OU EQUIPE TÉCNICA: Acompanhamento de Coordenadoras Pedagógicas
        if (teachersCard) teachersCard.style.display = 'none';

        let candidates = appState.teamMembers.filter(m => m.school === school && m.roleKey === 'coordenador');
        candidates = candidates.filter(m => m.name !== user.name); // Bloqueio de autoagendamento

        if (candidates.length === 0) {
          const opt = document.createElement('option');
          opt.value = '';
          opt.text = 'Nenhum(a) coordenador(a) cadastrado(a) nesta unidade';
          targetSelect.appendChild(opt);
          return;
        }

        candidates.forEach(c => {
          const opt = document.createElement('option');
          opt.value = c.name;
          opt.text = c.name + " (" + (c.roleTitle || 'Coordenadora Pedagógica') + ")";
          targetSelect.appendChild(opt);
        });
      }

      onScheduleTargetChange();
    }

    function onScheduleTargetChange() {
      const user = getCurrentUser();
      const schoolName = document.getElementById('scheduleSchool').value;
      const targetSelect = document.getElementById('scheduleTarget');
      if (!targetSelect) return;
      const targetVal = targetSelect.value;

      if (user.roleKey === 'coordenador') {
        const teachersCard = document.getElementById('scheduleClassTeachersCard');
        const shiftBadge = document.getElementById('scheduleClassShiftBadge');
        const listEl = document.getElementById('scheduleClassTeachersList');

        const schoolClasses = getClassesForSchool(schoolName);
        const targetClass = schoolClasses.find(c => c.name === targetVal);

        if (targetClass && listEl && teachersCard) {
          teachersCard.style.display = 'block';
          if (shiftBadge) {
            shiftBadge.innerText = typeof formatMECShift === 'function'
              ? formatMECShift(targetClass.shift)
              : (targetClass.shift || 'Tempo Parcial (Matutino)');
          }
          listEl.innerHTML = '';

          const teachers = targetClass.teachers || [];
          if (teachers.length === 0) {
            const emptyMsg = document.createElement('div');
            emptyMsg.className = 'schedule-teachers-empty';
            emptyMsg.innerText = 'Nenhuma professora regente vinculada a esta turma.';
            listEl.appendChild(emptyMsg);
          } else {
            teachers.forEach(tName => {
              const row = document.createElement('div');
              row.className = 'schedule-teacher-item';
              row.innerText = tName;
              listEl.appendChild(row);
            });
          }
        }
      }
      if (typeof syncScheduleAutoBimesterUI === 'function') syncScheduleAutoBimesterUI();
      if (typeof checkScheduleDuplicationUI === 'function') checkScheduleDuplicationUI();
    }

    function syncScheduleAutoBimesterUI() {
      const dateInput = document.getElementById('scheduleDate');
      const bimSelect = document.getElementById('scheduleBimester');
      const box = document.getElementById('scheduleAutoBimesterDisplay');
      if (!dateInput || !bimSelect) return null;

      const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const dateVal = dateInput.value;
      if (!dateVal) {
        if (box) {
          box.className = 'schedule-auto-bimester-box is-warning';
          box.innerHTML = 'Selecione a <strong>data planejada</strong> para vincular automaticamente ao bimestre definido pela Secretaria.';
        }
        return null;
      }

      const res = typeof resolveBimesterForDate === 'function' ? resolveBimesterForDate(dateVal, activeYear) : null;
      const todayIso = getTodayDateString();

      if (res && res.isInWindow && res.bimester) {
        bimSelect.value = res.bimester;
        const pStart = typeof formatDateBR === 'function' ? formatDateBR(res.period.startDate) : res.period.startDate;
        const pEnd = typeof formatDateBR === 'function' ? formatDateBR(res.period.endDate) : res.period.endDate;
        const isExpired = typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(res.bimester, todayIso, activeYear);
        if (box) {
          if (isExpired) {
            box.className = 'schedule-auto-bimester-box is-blocked';
            box.innerHTML = `<strong>${res.bimester} (Encerrado em ${pEnd})</strong> — Não é possível agendar em um período já encerrado.`;
          } else {
            box.className = 'schedule-auto-bimester-box';
            box.innerHTML = `Bimestre automático pela data: <strong>${res.bimester}</strong> <span style="opacity:0.85;">(${pStart} a ${pEnd})</span>`;
          }
        }
        return { valid: !isExpired, res, isExpired };
      }

      if (box) {
        const nextInfo = (res && res.nextBimester && res.nextPeriod)
          ? ` Próxima janela: <strong>${res.nextBimester}</strong> a partir de ${typeof formatDateBR === 'function' ? formatDateBR(res.nextPeriod.startDate) : res.nextPeriod.startDate}.`
          : '';
        box.className = 'schedule-auto-bimester-box is-blocked';
        box.innerHTML = `Data fora das janelas de bimestre definidas pela Secretaria.${nextInfo}`;
      }
      return { valid: false, res, isExpired: false };
    }

    function onScheduleDateChange() {
      syncScheduleAutoBimesterUI();
      checkScheduleDuplicationUI();
    }

    // --- MOTOR DE DETECÇÃO DE DUPLICIDADE EM AGENDAMENTOS (SSOT) ---
    let isSavingSchedule = false;

    function findDuplicateSchedule(params, ignoreScheduleId = null) {
      if (!appState.schedules || !Array.isArray(appState.schedules)) return null;
      const user = getCurrentUser();
      const { schoolName, targetType, targetName, className, bimester, plannedDate, plannedTime } = params;
      const ignoreIds = Array.isArray(ignoreScheduleId)
        ? ignoreScheduleId.filter(Boolean)
        : (ignoreScheduleId ? [ignoreScheduleId] : []);
      const primaryIgnoreId = ignoreIds.length > 0 ? ignoreIds[0] : null;

      const cleanSchool = (schoolName || '').trim().toLowerCase();
      const cleanTarget = (targetName || '').trim().toLowerCase();
      const cleanClass = (className || '').trim().toLowerCase();
      const cleanBim = (bimester || '').trim();
      const cleanDate = (plannedDate || '').trim();
      const cleanTime = (plannedTime || '').trim();

      const activeYearFilter = String((appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026'));

      // 1. Duplicidade de Bimestre no Ciclo Longitudinal (Mesma Escola + Mesmo Alvo + Mesmo Bimestre + Mesmo Ano)
      const bimDuplicate = appState.schedules.find(s => {
        if (ignoreIds.includes(s.id)) return false;
        if (s.archived) return false;
        if (String(s.academicYear || '2026') !== activeYearFilter) return false;
        if ((s.schoolName || '').trim().toLowerCase() !== cleanSchool) return false;
        if ((s.bimester || '').trim() !== cleanBim) return false;

        if (targetType === 'turma') {
          const sClass = (s.className || s.targetName || '').trim().toLowerCase();
          return sClass === cleanClass || sClass === cleanTarget;
        } else {
          const sTarget = (s.targetName || '').trim().toLowerCase();
          return sTarget === cleanTarget;
        }
      });

      if (bimDuplicate) {
        const formattedDate = typeof formatDateBR === 'function' ? formatDateBR(bimDuplicate.plannedDate) : bimDuplicate.plannedDate;
        const targetLabel = targetType === 'turma' ? `a turma ${className || targetName}` : `a coordenadora ${targetName}`;
        const statusLabel = bimDuplicate.status === 'realizado' ? 'já realizada' : (bimDuplicate.status === 'atrasado' ? 'em atraso' : 'planejada');
        return {
          isDuplicate: true,
          type: 'bimester',
          existingSchedule: bimDuplicate,
          message: `Já existe uma observação (${statusLabel}) para ${targetLabel} no ${bimester} (agendada para ${formattedDate} às ${bimDuplicate.plannedTime || '08:00'}).`
        };
      }

      // 2. Duplicidade de Data no Alvo (Mesma Turma ou Mesma Coordenadora na mesma data)
      if (cleanDate) {
        const dateDuplicate = appState.schedules.find(s => {
          if (ignoreIds.includes(s.id)) return false;
          if (s.archived) return false;
          if ((s.schoolName || '').trim().toLowerCase() !== cleanSchool) return false;
          if ((s.plannedDate || s.date || '').trim() !== cleanDate) return false;

          if (targetType === 'turma') {
            const sClass = (s.className || s.targetName || '').trim().toLowerCase();
            return sClass === cleanClass || sClass === cleanTarget;
          } else {
            const sTarget = (s.targetName || '').trim().toLowerCase();
            return sTarget === cleanTarget;
          }
        });

        if (dateDuplicate) {
          const formattedDate = typeof formatDateBR === 'function' ? formatDateBR(cleanDate) : cleanDate;
          const targetLabel = targetType === 'turma' ? `a turma ${className || targetName}` : `a coordenadora ${targetName}`;
          return {
            isDuplicate: true,
            type: 'date',
            existingSchedule: dateDuplicate,
            message: `Já existe uma visita marcada para ${targetLabel} na data ${formattedDate} (${dateDuplicate.bimester} às ${dateDuplicate.plannedTime || '08:00'}).`
          };
        }
      }

      // 3. Conflito de Horário do Supervisor (Mesmo observador no mesmo dia e horário)
      if (cleanDate && cleanTime && user && user.name) {
        const supervisorConflict = appState.schedules.find(s => {
          if (ignoreIds.includes(s.id)) return false;
          if (s.archived) return false;
          if (s.supervisor && s.supervisor.trim().toLowerCase() !== user.name.trim().toLowerCase()) return false;
          return (s.plannedDate || s.date || '').trim() === cleanDate && (s.plannedTime || '').trim() === cleanTime;
        });

        if (supervisorConflict) {
          const formattedDate = typeof formatDateBR === 'function' ? formatDateBR(cleanDate) : cleanDate;
          return {
            isDuplicate: true,
            type: 'supervisor_time',
            existingSchedule: supervisorConflict,
            message: `Você já possui um agendamento neste mesmo dia e horário (${formattedDate} às ${cleanTime}) para ${supervisorConflict.className || supervisorConflict.targetName} na unidade ${supervisorConflict.schoolName}.`
          };
        }
      }

      // 4. Verificação de Observação Concluída / Em Andamento Existente para o Alvo no Bimestre
      if (appState.observations && Array.isArray(appState.observations)) {
        const bimNumMatch = cleanBim.match(/([1-4])/);
        const bimNum = bimNumMatch ? bimNumMatch[1] : '';

        // Localiza agendamento sendo editado e sua observação correspondente para isenção relacional
        const currentEditingSched = primaryIgnoreId ? (appState.schedules || []).find(s => s.id === primaryIgnoreId) : null;
        const linkedObsToEditing = currentEditingSched && typeof findObservationForSchedule === 'function'
          ? findObservationForSchedule(currentEditingSched)
          : null;

        const activeYear = String((appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026'));

        const obsDuplicate = appState.observations.find(o => {
          if (String(o.academicYear || '2026') !== activeYear) return false;

          // Se estamos em modo de edição, ignora a observação que já pertence ao agendamento sendo editado
          if (ignoreIds.length > 0) {
            if (ignoreIds.includes(o.scheduleId)) return false;
            if (currentEditingSched && (currentEditingSched.observationId === o.id || (linkedObsToEditing && linkedObsToEditing.id === o.id))) return false;
          }

          if (cleanSchool && o.schoolName && (o.schoolName || '').trim().toLowerCase() !== cleanSchool) return false;
          const oBimNumMatch = (o.bimester || '').match(/([1-4])/);
          if (!oBimNumMatch || (bimNum && oBimNumMatch[1] !== bimNum)) return false;

          if (targetType === 'turma') {
            const oClass = (o.className || '').trim().toLowerCase();
            return oClass === cleanClass || oClass === cleanTarget;
          } else {
            const oTarget = (o.teacherName || '').trim().toLowerCase();
            return oTarget === cleanTarget;
          }
        });

        if (obsDuplicate) {
          const targetLabel = targetType === 'turma' ? `a turma ${className || targetName}` : `a coordenadora ${targetName}`;
          const obsStatus = (obsDuplicate.status === 'finalized' || obsDuplicate.status === 'concluida') ? 'concluída' : 'em rascunho';
          return {
            isDuplicate: true,
            type: 'observation',
            existingObservation: obsDuplicate,
            message: `Já existe uma observação (${obsStatus}) para ${targetLabel} no ${bimester}. Só é permitida 1 observação por turma/alvo por bimestre.`
          };
        }
      }

      return null;
    }

    function checkScheduleDuplicationUI() {
      const hintEl = document.getElementById('scheduleDuplicateWarningHint');
      const saveBtn = document.getElementById('btnSaveScheduleModal');
      if (!hintEl) return;

      const schoolSelect = document.getElementById('scheduleSchool');
      const targetSelect = document.getElementById('scheduleTarget');
      const bimesterSelect = document.getElementById('scheduleBimester');
      const dateInput = document.getElementById('scheduleDate');
      const timeInput = document.getElementById('scheduleTime');

      if (!schoolSelect || !targetSelect || !bimesterSelect) return;

      const schoolName = schoolSelect.value;
      const targetVal = targetSelect.value;
      const plannedDate = dateInput ? dateInput.value : '';
      const plannedTime = timeInput ? timeInput.value : '';

      const windowState = typeof syncScheduleAutoBimesterUI === 'function' ? syncScheduleAutoBimesterUI() : null;
      const bimester = (windowState && windowState.res && windowState.res.bimester) ? windowState.res.bimester : bimesterSelect.value;

      const showBlockingMsg = (titleText, bodyText) => {
        hintEl.style.display = 'flex';
        hintEl.style.alignItems = 'flex-start';
        hintEl.style.gap = '8px';
        hintEl.style.background = '#FEF2F2';
        hintEl.style.border = '1px solid #FCA5A5';
        hintEl.style.borderRadius = '8px';
        hintEl.style.padding = '10px 12px';
        hintEl.style.color = '#991B1B';
        hintEl.style.fontSize = '12px';
        hintEl.style.fontWeight = '500';
        hintEl.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2" style="flex-shrink:0; margin-top:1px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <div>
            <strong style="font-weight:700; color:#991B1B; display:block; margin-bottom:2px;">${titleText}</strong>
            <span>${bodyText}</span>
          </div>
        `;
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.style.opacity = '0.5';
          saveBtn.style.cursor = 'not-allowed';
          saveBtn.title = bodyText;
        }
      };

      const todayIso = getTodayDateString();
      if (!plannedDate) {
        showBlockingMsg('Data obrigatória', 'Informe a data planejada da observação dentro de um período bimestral válido.');
        return;
      }
      if (!editingScheduleId && plannedDate < todayIso) {
        showBlockingMsg('Data retroativa não permitida', 'Selecione a data de hoje ou uma data futura dentro de uma janela bimestral ativa.');
        return;
      }
      if (!windowState || !windowState.res || !windowState.res.isInWindow) {
        showBlockingMsg('Fora da janela do bimestre', 'As observações só podem ser agendadas dentro dos períodos definidos pela Secretaria.');
        return;
      }
      if (windowState.isExpired) {
        showBlockingMsg('Período bimestral encerrado', `O prazo do ${bimester} já se encerrou. Selecione uma data do bimestre vigente ou próximo.`);
        return;
      }

      if (!targetVal) {
        hintEl.style.display = 'none';
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.style.opacity = '1';
          saveBtn.style.cursor = 'pointer';
        }
        return;
      }

      const user = getCurrentUser();
      const targetType = user.roleKey === 'coordenador' ? 'turma' : 'coordenador';
      const className = targetType === 'turma' ? targetVal : 'Coordenação Pedagógica';
      const targetName = targetVal;

      // Mantém sincronia automática do modo de integração quando reagendando um agendamento expirado
      if (rescheduleSourceBimester && editingScheduleId) {
        const editedSched = (appState.schedules || []).find(s => s.id === editingScheduleId);
        if (editedSched) {
          const probeSched = {
            ...editedSched,
            schoolName,
            targetType,
            targetName,
            className
          };
          const foundInBim = findExistingTargetEntryInBimester(probeSched, bimester);
          if (foundInBim.existingSchedule) {
            pendingRescheduleMerge = {
              expiredScheduleId: editingScheduleId,
              targetScheduleId: foundInBim.existingSchedule.id,
              targetBimester: bimester
            };
            updateScheduleRescheduleBannerUI('merge_schedule', {
              sourceBimester: rescheduleSourceBimester,
              targetBimester: bimester,
              existingSchedule: foundInBim.existingSchedule
            });
            if (saveBtn) saveBtn.innerText = `Integrar ao ${bimester}`;
          } else if (foundInBim.existingObservation) {
            pendingRescheduleMerge = null;
            updateScheduleRescheduleBannerUI('merge_obs', {
              sourceBimester: rescheduleSourceBimester,
              targetBimester: bimester,
              existingObservation: foundInBim.existingObservation,
              expiredScheduleId: editingScheduleId
            });
            if (saveBtn) saveBtn.innerText = `Reagendar para ${bimester}`;
          } else {
            pendingRescheduleMerge = null;
            updateScheduleRescheduleBannerUI('next_bimester', {
              sourceBimester: rescheduleSourceBimester,
              targetBimester: bimester,
              period: windowState && windowState.res ? windowState.res.period : null
            });
            if (saveBtn) saveBtn.innerText = `Reagendar para o ${bimester}`;
          }
        }
      }

      const dupIgnoreArg = (pendingRescheduleMerge && pendingRescheduleMerge.targetBimester === bimester)
        ? [editingScheduleId, pendingRescheduleMerge.targetScheduleId]
        : editingScheduleId;

      const dup = findDuplicateSchedule({
        schoolName,
        targetType,
        targetName,
        className,
        bimester,
        plannedDate,
        plannedTime
      }, dupIgnoreArg);

      if (dup && dup.isDuplicate) {
        showBlockingMsg('Agendamento / Observação Duplicada', dup.message);
      } else {
        hintEl.style.display = 'none';
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.style.opacity = '1';
          saveBtn.style.cursor = 'pointer';
          saveBtn.title = '';
        }
      }
    }

    function sanitizeDuplicateSchedules() {
      if (!appState.schedules || !Array.isArray(appState.schedules)) return;
      const seenKeys = new Map();
      const sanitized = [];

      appState.schedules.forEach(s => {
        if (s.archived) {
          sanitized.push(s);
          return;
        }
        const targetKey = `${(s.schoolName || '').trim().toLowerCase()}::${(s.className || s.targetName || '').trim().toLowerCase()}::${(s.bimester || '').trim().toLowerCase()}`;
        if (!seenKeys.has(targetKey)) {
          seenKeys.set(targetKey, s);
          sanitized.push(s);
        } else {
          // Duplicata encontrada: preserva a que possuir observação vinculada
          const existing = seenKeys.get(targetKey);
          const sObs = typeof findObservationForSchedule === 'function' ? findObservationForSchedule(s) : null;
          const existingObs = typeof findObservationForSchedule === 'function' ? findObservationForSchedule(existing) : null;
          
          if (sObs && !existingObs) {
            const idx = sanitized.indexOf(existing);
            if (idx !== -1) sanitized[idx] = s;
            seenKeys.set(targetKey, s);
          }
        }
      });

      if (sanitized.length !== appState.schedules.length) {
        appState.schedules = sanitized;
        saveState();
      }
    }

    function saveNewSchedule() {
      if (isSavingSchedule) return;

      const user = getCurrentUser();
      const schoolName = document.getElementById('scheduleSchool').value;
      const targetVal = document.getElementById('scheduleTarget').value;
      const plannedDate = document.getElementById('scheduleDate').value;
      const plannedTime = document.getElementById('scheduleTime').value || '08:00';
      const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const todayIso = getTodayDateString();

      if (!plannedDate) {
        showToast('Selecione a data planejada para o agendamento.', 'warning');
        return;
      }
      if (!editingScheduleId && plannedDate < todayIso) {
        showToast('Não é permitido agendar em uma data retroativa.', 'warning');
        return;
      }

      const bRes = typeof resolveBimesterForDate === 'function' ? resolveBimesterForDate(plannedDate, activeYear) : null;
      if (!bRes || !bRes.isInWindow || !bRes.bimester) {
        showToast('A data escolhida está fora das janelas bimestrais definidas pela Secretaria.', 'warning');
        checkScheduleDuplicationUI();
        return;
      }
      if (typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(bRes.bimester, todayIso, activeYear)) {
        showToast(`O período do ${bRes.bimester} já encerrou. Selecione uma data do bimestre atual ou futuro.`, 'warning');
        checkScheduleDuplicationUI();
        return;
      }

      const bimester = bRes.bimester;
      const bimEl = document.getElementById('scheduleBimester');
      if (bimEl) bimEl.value = bimester;

      if (!targetVal) {
        showToast(user.roleKey === 'coordenador' ? 'Selecione a turma para o agendamento.' : 'Selecione o profissional para o agendamento.');
        return;
      }

      let targetType = 'turma';
      let className = targetVal;
      let targetName = targetVal;
      let classId = null;
      let teachersList = [];

      if (user.roleKey === 'coordenador') {
        targetType = 'turma';
        const schoolClasses = getClassesForSchool(schoolName);
        const targetClass = schoolClasses.find(c => c.name === targetVal);
        classId = targetClass ? targetClass.id : null;
        className = targetClass ? targetClass.name : targetVal;
        targetName = targetClass ? targetClass.name : targetVal;
        teachersList = targetClass ? (targetClass.teachers || []) : [];
      } else {
        targetType = 'coordenador';
        className = 'Coordenação Pedagógica';
        targetName = targetVal;
      }

      const saveBtn = document.getElementById('btnSaveScheduleModal');

      // --- BARREIRA DE PROTEÇÃO CONTRA AGENDAMENTOS DUPLICADOS ---
      const dupIgnoreOnSave = (pendingRescheduleMerge && pendingRescheduleMerge.targetBimester === bimester)
        ? [editingScheduleId, pendingRescheduleMerge.targetScheduleId]
        : editingScheduleId;

      const dup = findDuplicateSchedule({
        schoolName,
        targetType,
        targetName,
        className,
        bimester,
        plannedDate,
        plannedTime
      }, dupIgnoreOnSave);

      if (dup && dup.isDuplicate) {
        showToast(dup.message, 'warning');
        checkScheduleDuplicationUI();
        return;
      }

      isSavingSchedule = true;
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.style.opacity = '0.7';
      }

      try {
        if (editingScheduleId && pendingRescheduleMerge && pendingRescheduleMerge.targetBimester === bimester) {
          const targetIdx = appState.schedules.findIndex(s => s.id === pendingRescheduleMerge.targetScheduleId);
          if (targetIdx !== -1) {
            const tgtSched = appState.schedules[targetIdx];
            tgtSched.plannedDate = plannedDate;
            tgtSched.date = plannedDate;
            tgtSched.plannedTime = plannedTime;
            tgtSched.bimester = bimester;
            tgtSched.academicYear = activeYear;
            tgtSched.mergedFromScheduleId = editingScheduleId;
            tgtSched.mergedFromBimester = rescheduleSourceBimester || tgtSched.mergedFromBimester || '';

            const linkedObs = findObservationForSchedule(tgtSched);
            if (linkedObs) {
              linkedObs.date = plannedDate;
              linkedObs.startDate = plannedDate;
              linkedObs.endDate = plannedDate;
              if (plannedTime) linkedObs.startTime = plannedTime;
            }
          }
          appState.schedules = appState.schedules.filter(s => s.id !== editingScheduleId);
          showToast(`Agendamento expirado (${rescheduleSourceBimester || 'anterior'}) integrado ao agendamento do ${bimester}!`);
          editingScheduleId = null;
          pendingRescheduleMerge = null;
          rescheduleSourceBimester = null;
        } else if (editingScheduleId) {
          const schedIndex = appState.schedules.findIndex(s => s.id === editingScheduleId);
          if (schedIndex !== -1) {
            const schedToUpdate = appState.schedules[schedIndex];
            const schedUnit = typeof findUnitByIdOrName === 'function' ? findUnitByIdOrName(schoolName) : null;
            const schedTurmaId = classId || (typeof resolveClassId === 'function' ? resolveClassId(className, schedUnit?.id || schoolName) : null);
            const schedTargetM = typeof findMemberByIdOrEmailOrName === 'function' ? findMemberByIdOrEmailOrName(targetName, schedUnit?.id || schoolName) : null;
            schedToUpdate.schoolName = schoolName;
            schedToUpdate.escolaId = schedUnit ? schedUnit.id : (schedToUpdate.escolaId || null);
            schedToUpdate.poloId = (schedUnit && schedUnit.poloId) || (schedToUpdate.poloId || null);
            schedToUpdate.targetType = targetType;
            schedToUpdate.targetName = targetName;
            schedToUpdate.targetMemberId = schedTargetM ? schedTargetM.id : (schedToUpdate.targetMemberId || null);
            schedToUpdate.className = className;
            schedToUpdate.classId = schedTurmaId;
            schedToUpdate.turmaId = schedTurmaId;
            schedToUpdate.teachers = teachersList;
            schedToUpdate.bimester = bimester;
            schedToUpdate.academicYear = activeYear;
            schedToUpdate.plannedDate = plannedDate;
            schedToUpdate.date = plannedDate;
            schedToUpdate.plannedTime = plannedTime;
            if (schedToUpdate.status !== 'realizado') {
              schedToUpdate.status = 'planejado';
            }
            if (rescheduleSourceBimester && rescheduleSourceBimester !== bimester) {
              schedToUpdate.rescheduledFromBimester = rescheduleSourceBimester;
            }

            // Sincronização relacional bidirecional com observação vinculada (se houver)
            const linkedObs = findObservationForSchedule(schedToUpdate);
            if (linkedObs) {
              linkedObs.date = plannedDate;
              linkedObs.startDate = plannedDate;
              linkedObs.endDate = plannedDate;
              if (plannedTime) linkedObs.startTime = plannedTime;

              // Turmas de Tempo Integral: sincronizar sub-etapas matutina e vespertina
              if (linkedObs.isIntegral) {
                if (linkedObs.morningObs) linkedObs.morningObs.date = plannedDate;
                if (linkedObs.afternoonObs) linkedObs.afternoonObs.date = plannedDate;
              }
            }
          }
          showToast(rescheduleSourceBimester ? `Observação reagendada para o ${bimester} com sucesso!` : 'Observação atualizada com sucesso!');
          editingScheduleId = null;
          pendingRescheduleMerge = null;
          rescheduleSourceBimester = null;
        } else {
          const schedUnitNew = typeof findUnitByIdOrName === 'function' ? findUnitByIdOrName(schoolName) : null;
          const schedTurmaIdNew = classId || (typeof resolveClassId === 'function' ? resolveClassId(className, schedUnitNew?.id || schoolName) : null);
          const schedTargetNew = typeof findMemberByIdOrEmailOrName === 'function' ? findMemberByIdOrEmailOrName(targetName, schedUnitNew?.id || schoolName) : null;
          const newSched = {
            id: typeof generateCanonicalId === 'function' ? generateCanonicalId('sch') : ('sch-' + Date.now()),
            schoolName: schoolName,
            escolaId: schedUnitNew ? schedUnitNew.id : null,
            poloId: (schedUnitNew && schedUnitNew.poloId) || null,
            targetType: targetType,
            targetName: targetName,
            targetMemberId: schedTargetNew ? schedTargetNew.id : null,
            className: className,
            classId: schedTurmaIdNew,
            turmaId: schedTurmaIdNew,
            teachers: teachersList,
            bimester: bimester,
            academicYear: activeYear,
            plannedDate: plannedDate,
            plannedTime: plannedTime,
            supervisor: user.name,
            status: 'planejado'
          };
          appState.schedules.unshift(newSched);
          showToast('Observação planejada adicionada ao cronograma!');
        }

        if (typeof ensureRelationalIdsIntegrity === 'function') {
          ensureRelationalIdsIntegrity();
        }
        saveState();
        closeAddScheduleModal();
        renderScheduleScreen();
        if (typeof renderHomeScreen === 'function') renderHomeScreen();
      } finally {
        isSavingSchedule = false;
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.style.opacity = '1';
        }
      }
    }

    function openSetupScreenFromSchedule(scheduleId) {
      if (isHistoricalAcademicYear()) {
        showToast('Ação bloqueada: Neste ano letivo não é possível realizar observações.');
        return;
      }
      const sched = appState.schedules.find(s => s.id === scheduleId);
      if (!sched) return;
      const schedYear = sched.academicYear || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      if (typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(sched.bimester, getTodayDateString(), schedYear)) {
        showToast(`O período do ${sched.bimester} já encerrou. Reagende para uma data dentro de um bimestre ativo.`, 'warning');
        return;
      }
      openSetupScreen(sched);
    }

    // =========================================================================
    // MODAL DE CALENDÁRIO MENSAL DE OBSERVAÇÕES (TELA INICIAL)
    // =========================================================================
    let homeCalendarYear = null;
    let homeCalendarMonth = null;
    let homeCalendarSelectedDate = null;

    function escapeHomeCalHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function getCalendarEventsByDate() {
      const user = typeof getCurrentUser === 'function' ? getCurrentUser() : {};
      const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const todayIso = getTodayDateString();
      const map = new Map();

      const addEvent = (dateIso, evt) => {
        if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return;
        if (!map.has(dateIso)) map.set(dateIso, []);
        map.get(dateIso).push(evt);
      };

      const linkedObsIds = new Set();
      const schedules = typeof getScopedSchedules === 'function' ? getScopedSchedules() : [];

      schedules.forEach(s => {
        if (!s || s.archived) return;
        if (s.academicYear && String(s.academicYear) !== String(activeYear)) return;
        const dateIso = s.plannedDate || s.date || '';
        if (!dateIso) return;

        const linkedObs = typeof findObservationForSchedule === 'function' ? findObservationForSchedule(s) : null;
        if (linkedObs && linkedObs.id) linkedObsIds.add(linkedObs.id);

        const isClassSched = s.targetType === 'turma' || user.roleKey === 'coordenador';
        const title = isClassSched ? (s.className || s.targetName || 'Turma') : (s.targetName || 'Coordenadora');

        let teachersArr = Array.isArray(s.teachers) && s.teachers.length > 0 ? s.teachers : [];
        if (isClassSched && teachersArr.length === 0 && typeof getClassesForSchool === 'function') {
          const clsObj = getClassesForSchool(s.schoolName).find(c => c.name === (s.className || s.targetName));
          if (clsObj && Array.isArray(clsObj.teachers)) teachersArr = clsObj.teachers;
        }
        const subtitle = isClassSched
          ? (teachersArr.length > 0 ? `Regência: ${teachersArr.join(', ')}` : 'Sem regente atribuída')
          : (s.schoolName || 'Coordenação Pedagógica');

        const isCompleted = s.status === 'realizado' || (linkedObs && (linkedObs.status === 'finalized' || linkedObs.status === 'concluida'));
        const isDraft = !isCompleted && linkedObs && linkedObs.status === 'draft';
        const isExpired = !isCompleted && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(s.bimester, todayIso, activeYear);

        let statusKind = 'planned';
        let statusLabel = 'Planejada';
        if (isCompleted) {
          statusKind = 'done';
          statusLabel = 'Realizada';
        } else if (isDraft) {
          statusKind = 'draft';
          statusLabel = isExpired ? 'Rascunho (Período encerrado)' : 'Rascunho em andamento';
        } else if (isExpired) {
          statusKind = 'expired';
          statusLabel = 'Período encerrado';
        } else if (dateIso < todayIso) {
          statusKind = 'overdue';
          statusLabel = 'Em atraso';
        }

        addEvent(dateIso, {
          kind: 'schedule',
          id: s.id,
          obsId: linkedObs ? linkedObs.id : null,
          title,
          subtitle,
          schoolName: s.schoolName || '',
          bimester: s.bimester || '',
          time: s.plannedTime || '08:00',
          statusKind,
          statusLabel,
          isExpired
        });
      });

      const obsList = typeof getScopedObservations === 'function' ? getScopedObservations(activeYear) : [];
      obsList.forEach(o => {
        if (!o || linkedObsIds.has(o.id)) return;
        const dateIso = o.startDate || o.date || '';
        if (!dateIso) return;
        const isClassObs = o.evaluatedType === 'turma' || o.evaluatedType === 'professora';
        const title = isClassObs ? (o.className || o.teacherName || 'Turma') : (o.teacherName || 'Coordenadora');
        const subtitle = isClassObs
          ? (Array.isArray(o.teachers) && o.teachers.length > 0 ? `Regência: ${o.teachers.join(', ')}` : (o.teacherName || ''))
          : (o.schoolName || 'Coordenação Pedagógica');
        const isDone = o.status === 'finalized' || o.status === 'concluida';
        const isExpired = !isDone && typeof isBimesterWindowExpired === 'function' && isBimesterWindowExpired(o.bimester, todayIso, activeYear);

        addEvent(dateIso, {
          kind: 'observation',
          id: o.id,
          obsId: o.id,
          title,
          subtitle,
          schoolName: o.schoolName || '',
          bimester: o.bimester || '',
          time: o.startTime || '08:00',
          statusKind: isDone ? 'done' : (isExpired ? 'expired' : 'draft'),
          statusLabel: isDone ? 'Realizada' : (isExpired ? 'Rascunho (Período encerrado)' : 'Rascunho'),
          isExpired
        });
      });

      map.forEach(list => {
        list.sort((a, b) => (a.time || '00:00').localeCompare(b.time || '00:00'));
      });

      return map;
    }

    function openHomeCalendarModal() {
      const todayIso = getTodayDateString();
      const parts = todayIso.split('-').map(Number);
      homeCalendarYear = parts[0] || new Date().getFullYear();
      homeCalendarMonth = (parts[1] ? parts[1] - 1 : new Date().getMonth());

      const eventsMap = getCalendarEventsByDate();
      if (eventsMap.has(todayIso)) {
        homeCalendarSelectedDate = todayIso;
      } else {
        // Se não há observação hoje, destaca automaticamente o primeiro dia com observação no mês (se existir)
        const monthPrefix = `${homeCalendarYear}-${String(homeCalendarMonth + 1).padStart(2, '0')}-`;
        const firstInMonth = Array.from(eventsMap.keys()).filter(d => d.startsWith(monthPrefix)).sort()[0];
        homeCalendarSelectedDate = firstInMonth || null;
      }

      const modal = document.getElementById('modalHomeCalendar');
      if (modal) {
        modal.classList.add('active');
        renderHomeCalendarModal();
      }
    }

    function closeHomeCalendarModal() {
      const modal = document.getElementById('modalHomeCalendar');
      if (modal) modal.classList.remove('active');
    }

    function changeHomeCalendarMonth(delta) {
      if (homeCalendarYear === null || homeCalendarMonth === null) {
        const now = new Date();
        homeCalendarYear = now.getFullYear();
        homeCalendarMonth = now.getMonth();
      }
      const d = new Date(homeCalendarYear, homeCalendarMonth + delta, 1);
      homeCalendarYear = d.getFullYear();
      homeCalendarMonth = d.getMonth();
      homeCalendarSelectedDate = null;
      renderHomeCalendarModal();
    }

    function goToHomeCalendarToday() {
      const todayIso = getTodayDateString();
      const parts = todayIso.split('-').map(Number);
      homeCalendarYear = parts[0];
      homeCalendarMonth = parts[1] - 1;
      homeCalendarSelectedDate = todayIso;
      renderHomeCalendarModal();
    }

    function selectHomeCalendarDate(dateIso) {
      homeCalendarSelectedDate = dateIso;
      renderHomeCalendarModal();
    }

    function handleCalendarEventAction(action, id) {
      closeHomeCalendarModal();
      if (action === 'start_schedule') {
        openSetupScreenFromSchedule(id);
      } else if (action === 'edit_schedule') {
        openEditScheduleModal(id);
      } else if (action === 'resume_obs') {
        resumeObservation(id, false);
      } else if (action === 'view_obs') {
        appState.returnTab = 'home';
        resumeObservation(id, true);
      } else if (action === 'add_on_date') {
        openAddScheduleModal(id);
      }
    }

    function renderHomeCalendarModal() {
      const monthLabelEl = document.getElementById('homeCalendarMonthLabel');
      const gridEl = document.getElementById('homeCalendarGrid');
      const detailsEl = document.getElementById('homeCalendarDayDetails');
      if (!gridEl || !detailsEl) return;

      const MONTH_NAMES = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
      ];
      if (monthLabelEl) {
        monthLabelEl.innerText = `${MONTH_NAMES[homeCalendarMonth]} ${homeCalendarYear}`;
      }

      const eventsMap = getCalendarEventsByDate();
      const todayIso = getTodayDateString();
      const firstDayWeekday = new Date(homeCalendarYear, homeCalendarMonth, 1).getDay();
      const daysInMonth = new Date(homeCalendarYear, homeCalendarMonth + 1, 0).getDate();
      const monthPrefix = `${homeCalendarYear}-${String(homeCalendarMonth + 1).padStart(2, '0')}-`;

      let monthObsCount = 0;
      eventsMap.forEach((evts, dateKey) => {
        if (dateKey.startsWith(monthPrefix)) monthObsCount += evts.length;
      });

      let cellsHtml = '';
      for (let i = 0; i < firstDayWeekday; i++) {
        cellsHtml += `<div class="home-cal-day is-empty" aria-hidden="true"></div>`;
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const dateIso = `${monthPrefix}${String(day).padStart(2, '0')}`;
        const dayEvents = eventsMap.get(dateIso) || [];
        const hasObs = dayEvents.length > 0;
        const isToday = dateIso === todayIso;
        const isSelected = dateIso === homeCalendarSelectedDate;

        const hasDone = dayEvents.some(e => e.statusKind === 'done');
        const hasPending = dayEvents.some(e => e.statusKind === 'planned' || e.statusKind === 'draft');
        const hasOverdue = dayEvents.some(e => e.statusKind === 'overdue' || e.statusKind === 'expired');

        let dotClass = 'is-planned';
        if (hasOverdue && !hasPending) dotClass = 'is-overdue';
        else if (hasDone && !hasPending && !hasOverdue) dotClass = 'is-done';

        const classes = ['home-cal-day'];
        if (hasObs) classes.push('has-obs');
        if (isToday) classes.push('is-today');
        if (isSelected) classes.push('is-selected');

        const ariaObs = hasObs ? ` (${dayEvents.length} observação)` : '';
        cellsHtml += `
          <button type="button" class="${classes.join(' ')}" onclick="selectHomeCalendarDate('${dateIso}')" aria-label="${day} de ${MONTH_NAMES[homeCalendarMonth]}${ariaObs}">
            <span class="home-cal-day-num">${day}</span>
            ${hasObs ? `<span class="home-cal-day-marker"><span class="home-cal-dot ${dotClass}"></span>${dayEvents.length > 1 ? `<span class="home-cal-multi">${dayEvents.length}</span>` : ''}</span>` : ''}
          </button>
        `;
      }
      gridEl.innerHTML = cellsHtml;

      // Renderiza detalhes da data selecionada
      if (!homeCalendarSelectedDate) {
        detailsEl.innerHTML = `
          <div class="home-cal-details-empty">
            <div>Clique em uma data destacada para visualizar os detalhes da observação.</div>
            <div class="home-cal-month-summary">${monthObsCount === 0 ? 'Nenhuma observação neste mês.' : `${monthObsCount} observação(ões) neste mês.`}</div>
          </div>
        `;
        return;
      }

      const selectedEvents = eventsMap.get(homeCalendarSelectedDate) || [];
      const formattedSelected = typeof formatDateBR === 'function' ? formatDateBR(homeCalendarSelectedDate) : homeCalendarSelectedDate;
      const weekdayName = typeof getDayOfWeekName === 'function' ? getDayOfWeekName(homeCalendarSelectedDate) : '';
      const isHistorical = typeof isHistoricalAcademicYear === 'function' ? isHistoricalAcademicYear() : false;

      if (selectedEvents.length === 0) {
        const bRes = typeof resolveBimesterForDate === 'function' ? resolveBimesterForDate(homeCalendarSelectedDate) : { isInWindow: true };
        const canQuickAdd = !isHistorical && homeCalendarSelectedDate >= todayIso && bRes.isInWindow;
        detailsEl.innerHTML = `
          <div class="home-cal-details-head">
            <strong>${formattedSelected}${weekdayName ? ' · ' + weekdayName : ''}</strong>
          </div>
          <div class="home-cal-details-empty">
            <div>Nenhuma observação registrada para esta data.</div>
            ${canQuickAdd ? `
              <button type="button" class="btn btn-primary" style="margin-top:8px; padding:6px 12px; font-size:12px;" onclick="handleCalendarEventAction('add_on_date', '${homeCalendarSelectedDate}')">
                + Agendar nesta data
              </button>
            ` : ''}
          </div>
        `;
        return;
      }

      const cardsHtml = selectedEvents.map(ev => {
        let actionsHtml = '';
        if (ev.kind === 'schedule') {
          if (ev.statusKind === 'done' && ev.obsId) {
            actionsHtml = `<button type="button" class="btn btn-secondary home-cal-action-btn" onclick="handleCalendarEventAction('view_obs', '${ev.obsId}')">Ver devolutiva</button>`;
          } else if (!isHistorical && !ev.isExpired) {
            if (ev.statusKind === 'draft' && ev.obsId) {
              actionsHtml = `<button type="button" class="btn btn-primary home-cal-action-btn" onclick="handleCalendarEventAction('resume_obs', '${ev.obsId}')">Continuar rascunho</button>`;
            } else {
              actionsHtml = `<button type="button" class="btn btn-primary home-cal-action-btn" onclick="handleCalendarEventAction('start_schedule', '${ev.id}')">Iniciar observação</button>`;
            }
            actionsHtml += `<button type="button" class="btn btn-secondary home-cal-action-btn" onclick="handleCalendarEventAction('edit_schedule', '${ev.id}')">Editar</button>`;
          } else if (!isHistorical && ev.isExpired) {
            actionsHtml = `<button type="button" class="btn btn-secondary home-cal-action-btn" onclick="handleCalendarEventAction('edit_schedule', '${ev.id}')">Reagendar</button>`;
          }
        } else if (ev.kind === 'observation') {
          if (ev.statusKind === 'done') {
            actionsHtml = `<button type="button" class="btn btn-secondary home-cal-action-btn" onclick="handleCalendarEventAction('view_obs', '${ev.obsId}')">Ver observação</button>`;
          } else if (!isHistorical && !ev.isExpired) {
            actionsHtml = `<button type="button" class="btn btn-primary home-cal-action-btn" onclick="handleCalendarEventAction('resume_obs', '${ev.obsId}')">Continuar rascunho</button>`;
          }
        }

        return `
          <div class="home-cal-event-card is-${ev.statusKind}">
            <div class="home-cal-event-top">
              <span class="home-cal-event-time">${escapeHomeCalHtml(ev.time)} · ${escapeHomeCalHtml(ev.bimester)}</span>
              <span class="home-cal-event-status is-${ev.statusKind}">${escapeHomeCalHtml(ev.statusLabel)}</span>
            </div>
            <div class="home-cal-event-title">${escapeHomeCalHtml(ev.title)}</div>
            ${ev.subtitle ? `<div class="home-cal-event-sub">${escapeHomeCalHtml(ev.subtitle)}</div>` : ''}
            ${ev.schoolName ? `<div class="home-cal-event-school">${escapeHomeCalHtml(ev.schoolName)}</div>` : ''}
            ${actionsHtml ? `<div class="home-cal-event-actions">${actionsHtml}</div>` : ''}
          </div>
        `;
      }).join('');

      detailsEl.innerHTML = `
        <div class="home-cal-details-head">
          <strong>${formattedSelected}${weekdayName ? ' · ' + weekdayName : ''}</strong>
          <span class="home-cal-details-count">${selectedEvents.length} ${selectedEvents.length === 1 ? 'observação' : 'observações'}</span>
        </div>
        <div class="home-cal-events-list">${cardsHtml}</div>
      `;
    }

