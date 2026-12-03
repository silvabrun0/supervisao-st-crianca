    // --- 5. NAVIGATION ---
    const screenNavHistory = [];

    function getCurrentActiveScreenId() {
      const active = document.querySelector('.app-screen.active');
      return active ? active.id : 'screenHome';
    }

    function getCurrentNavSnapshot() {
      const screenId = getCurrentActiveScreenId();
      if (screenId === 'screenHome') {
        const gestaoEl = document.getElementById('homeGestaoView');
        const isGestaoVisible = gestaoEl && gestaoEl.style.display === 'block';
        return { tab: isGestaoVisible ? 'opManagement' : 'home', screenId };
      }
      const reverseMap = {
        'screenSchedule': 'schedule',
        'screenIndicators': 'indicators',
        'screenHistory': 'history',
        'screenNotes': 'notes',
        'screenRefDocs': 'refDocs',
        'screenRubricsAdmin': 'rubrics',
        'screenInsumos': 'insumos',
        'screenSupportFeedback': 'supportFeedback',
        'screenSetup': 'setup',
        'screenActiveObs': 'activeObs',
        'screenSynthesis': 'synthesis'
      };
      return { tab: reverseMap[screenId] || 'home', screenId };
    }

    function recordNavOrigin(explicitTab = null) {
      const snap = explicitTab ? { tab: explicitTab, screenId: getCurrentActiveScreenId() } : getCurrentNavSnapshot();
      // Não empilha telas transitórias de observação como origem de retorno padrão
      if (snap.tab === 'setup' || snap.tab === 'activeObs' || snap.tab === 'synthesis') return;
      const last = screenNavHistory[screenNavHistory.length - 1];
      if (!last || last.tab !== snap.tab) {
        screenNavHistory.push(snap);
        if (screenNavHistory.length > 15) screenNavHistory.shift();
      }
    }

    function navigateBack(fallbackTab = 'home') {
      const currentSnap = getCurrentNavSnapshot();
      let target = screenNavHistory.pop();
      while (target && target.tab === currentSnap.tab && screenNavHistory.length > 0) {
        target = screenNavHistory.pop();
      }
      const destTab = (target && target.tab && target.tab !== currentSnap.tab) ? target.tab : fallbackTab;
      navigateToTab(destTab, null, { isBack: true });
    }

    function handleActiveObsBackClick() {
      if (typeof cancelSubdimAutoCollapse === 'function') {
        cancelSubdimAutoCollapse();
      }
      const obs = appState.currentObs;
      const isFinalized = !!(obs && (obs.status === 'finalized' || obs.status === 'concluida'));
      if (isFinalized || appState.isReadOnly) {
        if (typeof exitReadOnlyMode === 'function') exitReadOnlyMode();
        else navigateBack('history');
        return;
      }
      if (typeof saveDraftAndExit === 'function') {
        saveDraftAndExit();
      } else {
        navigateBack('home');
      }
    }

    function updateMobileTabbarForRole(user) {
      const curUser = user || (typeof getCurrentUser === 'function' ? getCurrentUser() : null);
      if (!curUser) return;

      const tabIds = [
        'mobTabHome',
        'mobTabDiag',
        'mobTabHist',
        'mobTabSchool',
        'mobTabNotes',
        'mobTabSchedule',
        'mobTabInsumos',
        'mobTabMenu'
      ];
      tabIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });

      const showSlot = (id, labelText, maxW) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.style.display = 'flex';
        el.style.maxWidth = maxW;
        if (labelText) {
          const lbl = el.querySelector('.tabbar-label');
          if (lbl) lbl.innerText = labelText;
        }
      };

      if (curUser.roleKey === 'coordenador') {
        showSlot('mobTabHome', 'Início', '25%');
        showSlot('mobTabDiag', 'Dados', '25%');
        showSlot('mobTabHist', 'Histórico', '25%');
        showSlot('mobTabSchool', 'Minha Escola', '25%');
      } else if (curUser.roleKey === 'formador') {
        showSlot('mobTabHome', 'Início', '25%');
        showSlot('mobTabDiag', 'Dados', '25%');
        showSlot('mobTabNotes', 'Notas', '25%');
        showSlot('mobTabMenu', 'Menu', '25%');
      } else if (isNucleoEI(curUser)) {
        showSlot('mobTabHome', 'Gestão', '33.33%');
        showSlot('mobTabDiag', 'Dados', '33.33%');
        showSlot('mobTabMenu', 'Mais', '33.33%');
      } else if (curUser.roleKey === 'gestor' || curUser.roleKey === 'suprimentos') {
        showSlot('mobTabInsumos', 'Insumos', '50%');
        showSlot('mobTabMenu', 'Mais', '50%');
      } else {
        showSlot('mobTabHome', 'Início', '33.33%');
        showSlot('mobTabDiag', 'Dados', '33.33%');
        showSlot('mobTabMenu', 'Mais', '33.33%');
      }
    }

    function isCoordinatorOnHomeScreen(user) {
      const curUser = user || (typeof getCurrentUser === 'function' ? getCurrentUser() : null);
      if (!curUser || (curUser.roleKey !== 'coordenador' && curUser.roleKey !== 'formador')) return false;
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
      const user = getCurrentUser();
      const secondaryOn = (typeof areSecondaryModulesActive === 'function') ? areSecondaryModulesActive() : false;

      if (tabName === 'home' && (user.roleKey === 'gestor' || user.roleKey === 'suprimentos')) {
        tabName = 'insumos';
      }
      if (tabName === 'insumos') {
        if (!(user.roleKey === 'gestor' || user.roleKey === 'suprimentos' || user.roleKey === 'formador' || isNucleoEI(user))) {
          showToast('Acesso restrito ao módulo de infraestrutura e insumos.');
          return;
        }
        if ((user.roleKey === 'formador' || isNucleoEI(user)) && !secondaryOn) {
          showToast('Ative os módulos secundários no seletor de usuário (computador) para acessar Insumos.');
          return;
        }
      }
      if (tabName === 'schedule' && (isNucleoEI(user) || user.roleKey === 'pendente' || user.roleKey === 'professora' || user.roleKey === 'gestor' || user.roleKey === 'suprimentos')) {
        showToast('Acesso ao cronograma restrito.');
        return;
      }
      if (tabName === 'history' && (isNucleoEI(user) || user.roleKey === 'pendente' || user.roleKey === 'gestor' || user.roleKey === 'suprimentos')) {
        showToast('Acesso ao histórico restrito: a Coordenadora do Núcleo de EI não realiza observações.');
        return;
      }
      if ((tabName === 'opManagement' || tabName === 'units' || tabName === 'rubricsAdmin' || tabName === 'admin' || tabName === 'team') && (user.roleKey === 'pendente' || user.roleKey === 'professora' || user.roleKey === 'gestor' || user.roleKey === 'suprimentos')) {
        showToast('Acesso restrito ao perfil docente.');
        return;
      }
      if (tabName === 'supportFeedback' && user.roleKey !== 'coordenador') {
        showToast('Acesso disponível para a Coordenação Pedagógica.');
        return;
      }

      const subScreensWithBack = ['schedule', 'refDocs', 'notes', 'rubrics'];
      if (!options?.isBack && subScreensWithBack.includes(tabName)) {
        const cur = getCurrentNavSnapshot();
        if (cur.tab !== tabName) {
          recordNavOrigin();
        }
      }

      if (typeof updateMobileTabbarForRole === 'function') {
        updateMobileTabbarForRole(user);
      }

      document.body.classList.remove('obs-active-mode');
      document.querySelectorAll('.app-screen').forEach(s => s.classList.remove('active'));
      document.querySelectorAll('.nav-link, .tabbar-item').forEach(t => t.classList.remove('active'));

      // Mapeamento canônico da tela alvo para blindagem fail-safe antecipada
      const screenMap = {
        'home': 'screenHome',
        'opManagement': 'screenHome',
        'units': 'screenHome',
        'team': 'screenHome',
        'schedule': 'screenSchedule',
        'indicators': 'screenIndicators',
        'history': 'screenHistory',
        'notes': 'screenNotes',
        'refDocs': 'screenRefDocs',
        'rubrics': 'screenRubricsAdmin',
        'insumos': 'screenInsumos',
        'supportFeedback': 'screenSupportFeedback'
      };
      const targetScreenId = screenMap[tabName] || 'screenHome';
      const targetScreenEl = document.getElementById(targetScreenId);
      if (targetScreenEl) {
        targetScreenEl.classList.add('active');
      }

      try {
        if (tabName === 'opManagement' || tabName === 'units') {
          const opNav = document.getElementById('deskTabOpManagement');
          if (opNav && opNav.style.display !== 'none') {
            opNav.classList.add('active');
          } else {
            document.getElementById('deskTabHome')?.classList.add('active');
          }
          const mobSchool = document.getElementById('mobTabSchool');
          if (mobSchool && mobSchool.style.display !== 'none') {
            mobSchool.classList.add('active');
          } else {
            document.getElementById('mobTabHome')?.classList.add('active');
          }
          if (targetScreenEl) targetScreenEl.classList.add('active');
          const homeStandardView = document.getElementById('homeStandardView');
          const homeGestaoView = document.getElementById('homeGestaoView');
          if (homeStandardView) homeStandardView.style.display = 'none';
          if (homeGestaoView) homeGestaoView.style.display = 'block';
          
          let initialSubTab = 'units';
          if (user.roleKey === 'coordenador') {
            // Se o estado anterior for 'exports' ou inválido, redireciona estritamente para 'classes'
            initialSubTab = (appState.currentPedagSubTab && appState.currentPedagSubTab !== 'exports') 
              ? appState.currentPedagSubTab 
              : 'classes';
          } else if (user.roleKey === 'formador') {
            // Se o estado anterior for 'exports', redireciona estritamente para 'units'
            initialSubTab = (appState.currentPedagSubTab && appState.currentPedagSubTab !== 'exports') 
              ? appState.currentPedagSubTab 
              : 'units';
          } else {
            initialSubTab = appState.currentPedagSubTab || 'units';
          }
          switchPedagSubTab(initialSubTab);
        } else if (tabName === 'home') {
          document.getElementById('deskTabHome')?.classList.add('active');
          document.getElementById('mobTabHome')?.classList.add('active');
          renderHomeScreen();
          if (targetScreenEl) targetScreenEl.classList.add('active');
        } else if (tabName === 'schedule') {
          document.getElementById('deskTabSchedule')?.classList.add('active');
          const mobSched = document.getElementById('mobTabSchedule');
          if (mobSched && mobSched.style.display !== 'none') {
            mobSched.classList.add('active');
          } else {
            document.getElementById('mobTabMenu')?.classList.add('active');
          }
          renderScheduleScreen();
          if (targetScreenEl) targetScreenEl.classList.add('active');
        } else if (tabName === 'indicators') {
          document.getElementById('deskTabDiag')?.classList.add('active');
          document.getElementById('mobTabDiag')?.classList.add('active');
          renderIndicatorsScreen();
          if (targetScreenEl) targetScreenEl.classList.add('active');
        } else if (tabName === 'history') {
          document.getElementById('deskTabHist')?.classList.add('active');
          const mobHist = document.getElementById('mobTabHist');
          if (mobHist && mobHist.style.display !== 'none') {
            mobHist.classList.add('active');
          } else if (document.getElementById('mobTabMenu')) {
            document.getElementById('mobTabMenu').classList.add('active');
          }
          if (subFilter) appState.historyFilter = subFilter;
          renderHistoryScreen();
          if (targetScreenEl) targetScreenEl.classList.add('active');
        } else if (tabName === 'notes') {
          document.getElementById('deskTabNotes')?.classList.add('active');
          const mobNotes = document.getElementById('mobTabNotes');
          if (mobNotes && mobNotes.style.display !== 'none') {
            mobNotes.classList.add('active');
          } else if (document.getElementById('mobTabMenu')) {
            document.getElementById('mobTabMenu').classList.add('active');
          }
          renderNotesScreen();
          if (targetScreenEl) targetScreenEl.classList.add('active');
        } else if (tabName === 'refDocs') {
          document.getElementById('deskTabRefDocs')?.classList.add('active');
          if(document.getElementById('mobTabMenu')) document.getElementById('mobTabMenu').classList.add('active');
          renderRefDocsScreen();
          if (targetScreenEl) targetScreenEl.classList.add('active');
        } else if (tabName === 'team') {
          document.getElementById('deskTabHome')?.classList.add('active');
          if (targetScreenEl) targetScreenEl.classList.add('active');
          const homeStandardView = document.getElementById('homeStandardView');
          const homeGestaoView = document.getElementById('homeGestaoView');
          if (homeStandardView) homeStandardView.style.display = 'none';
          if (homeGestaoView) homeGestaoView.style.display = 'block';
          switchPedagSubTab('team');
        } else if (tabName === 'rubrics') {
          document.getElementById('deskTabAdmin')?.classList.add('active');
          if(document.getElementById('mobTabMenu')) document.getElementById('mobTabMenu').classList.add('active');
          renderRubricsAdminScreen();
          if (targetScreenEl) targetScreenEl.classList.add('active');
        } else if (tabName === 'insumos') {
          document.getElementById('deskTabInsumos')?.classList.add('active');
          document.getElementById('mobTabInsumos')?.classList.add('active');
          if (typeof renderInsumosScreen === 'function') {
            renderInsumosScreen();
          }
          if (targetScreenEl) targetScreenEl.classList.add('active');
        } else if (tabName === 'supportFeedback') {
          document.getElementById('deskTabSupportFeedback')?.classList.add('active');
          if (typeof renderSupportFeedbackScreen === 'function') {
            renderSupportFeedbackScreen();
          }
          if (targetScreenEl) targetScreenEl.classList.add('active');
        }
      } catch (errRender) {
        console.error(`Erro de renderização ao navegar para [${tabName}]:`, errRender);
        if (targetScreenEl && (!targetScreenEl.innerHTML || !targetScreenEl.innerHTML.trim())) {
          targetScreenEl.innerHTML = `
            <div class="card" style="margin: 20px; text-align: center; padding: 30px;">
              <h3 style="color: var(--primary);">Recuperação Automática de Interface</h3>
              <p style="color: var(--text-secondary); margin: 12px 0;">Ocorreu uma instabilidade pontual ao carregar esta tela.</p>
              <button class="btn btn-primary" onclick="navigateToTab('home')">Voltar ao Início</button>
            </div>
          `;
        }
        if (targetScreenEl) targetScreenEl.classList.add('active');
      }

      // Restaura barra inferior principal (mantendo-a oculta na Tela Inicial da Coordenadora) e oculta barra de dimensões / FAB
      syncMainMobileTabbarVisibility(user);
      const dimBottomBar = document.getElementById('dimBottomBar');
      if (dimBottomBar) dimBottomBar.style.display = 'none';
      const fabContainer = document.getElementById('fabActiveObsContainer');
      if (fabContainer) fabContainer.style.display = 'none';
      if (typeof toggleFabMenu === 'function') toggleFabMenu(false);

      // A tarja de modo somente leitura é exclusiva de observações finalizadas em visualização
      const roWarning = document.getElementById('readOnlyWarning');
      if (roWarning) roWarning.style.display = 'none';
      appState.isReadOnly = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Retorna exclusivamente observações pendentes que o usuário ativo tem permissão para iniciar/observar
    function getActionablePendingSchedules() {
      const user = getCurrentUser();
      const scopedSchedules = getScopedSchedules();
      const pending = scopedSchedules.filter(s => {
        if (s.archived || s.status === 'realizado') return false;
        // Blindagem resiliente: se já houver observação finalizada ou rascunho em andamento vinculado, desconsidera
        if (typeof findObservationForSchedule === 'function') {
          const obs = findObservationForSchedule(s);
          if (obs && (obs.status === 'finalized' || obs.status === 'concluida' || obs.status === 'draft')) return false;
        }
        return true;
      });

      if (user.roleKey === 'formador') {
        // Formadora observa unicamente Coordenadoras do seu polo
        return pending.filter(s => {
          const isCoordTarget = s.targetType === 'coordenador' || (s.className && s.className.toLowerCase().includes('coord'));
          const tm = (appState.teamMembers || []).find(m => 
            m.name === s.targetName || 
            (typeof resolveCanonicalUserName === 'function' && resolveCanonicalUserName(m.name) === resolveCanonicalUserName(s.targetName))
          );
          return isCoordTarget || (tm && tm.roleKey === 'coordenador');
        });
      } else if (user.roleKey === 'coordenador') {
        // Coordenadora observa Turmas e Docentes da sua unidade escolar (Pilar 1)
        return pending.filter(s => {
          if (s.schoolName !== user.school) return false;
          // Exclui observações de coordenação pedagógica (que cabem à formadora)
          if (s.targetType === 'coordenador' || (s.className && s.className.toLowerCase().includes('coord'))) return false;
          return true;
        });
      }
      return [];
    }

    function handleNewObsButtonClick() {
      const user = getCurrentUser();
      if (isNucleoEI(user)) {
        showToast('A Coordenadora do Núcleo de EI não aplica avaliações diretas.');
        return;
      }

      // TRAVA DE ANO HISTÓRICO: Impede abertura de nova observação em anos anteriores
      if (isHistoricalAcademicYear()) {
        showToast('Ação bloqueada: Neste ano letivo não é possível realizar observações. Alterne para o ano letivo vigente.');
        return;
      }

      // 1. Verifica observações pendentes de atribuição direta do usuário ativo
      const pendingSchedules = getActionablePendingSchedules();

      // 2. Se houver agendamentos pertinentes, abre o modal de escolha prévia
      if (pendingSchedules.length > 0) {
        openSelectScheduledObsModal();
      } else {
        // Se não houver, segue diretamente para a configuração em branco
        openSetupScreen(null);
      }
    }

    function openSelectScheduledObsModal() {
      if (isHistoricalAcademicYear()) {
        showToast('Ação bloqueada: Neste ano letivo não é possível realizar observações. Alterne para o ano letivo vigente.');
        return;
      }
      const modal = document.getElementById('modalSelectScheduledObs');
      const listContainer = document.getElementById('selectScheduledObsList');
      if (!modal || !listContainer) {
        openSetupScreen(null);
        return;
      }

      const pendingSchedules = getActionablePendingSchedules();

      if (pendingSchedules.length === 0) {
        openSetupScreen(null);
        return;
      }

      // Ordena: data mais próxima primeiro
      pendingSchedules.sort((a, b) => (a.plannedDate || '').localeCompare(b.plannedDate || ''));

      const countTextEl = document.getElementById('selectScheduledObsCountText');
      if (countTextEl) {
        countTextEl.innerText = `Toque em uma observação agendada ou inicie fora da agenda.`;
      }

      const user = getCurrentUser();
      const todayStr = getTodayDateString();
      const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const formatShortDM = (iso) => {
        if (!iso || iso.length < 10) return '--';
        const p = iso.split('-');
        return `${p[2]}/${p[1]}`;
      };
      listContainer.innerHTML = '';

      pendingSchedules.forEach(s => {
        let timingText = formatShortDM(s.plannedDate);
        let timingClass = 'is-planned';
        if (s.plannedDate === todayStr) {
          timingText = 'Hoje';
          timingClass = 'is-today';
        } else if (s.plannedDate < todayStr) {
          timingText = 'Atraso';
          timingClass = 'is-overdue';
        }

        const isClassTarget = s.targetType === 'turma' || user.roleKey === 'coordenador';
        const titleText = isClassTarget ? (s.className || s.targetName) : s.targetName;
        let teachersArr = Array.isArray(s.teachers) && s.teachers.length > 0 ? s.teachers : [];
        if (isClassTarget && teachersArr.length === 0 && typeof getClassesForSchool === 'function') {
          const clsObj = getClassesForSchool(s.schoolName).find(c => c.name === (s.className || s.targetName));
          if (clsObj && Array.isArray(clsObj.teachers)) teachersArr = clsObj.teachers;
        }
        const metaParts = [];
        if (isClassTarget && teachersArr.length > 0) metaParts.push(teachersArr.join(', '));
        else if (!isClassTarget && s.schoolName) metaParts.push(s.schoolName);
        if (s.bimester) metaParts.push(s.bimester);
        metaParts.push(s.plannedTime || '08:00');

        const rowBtn = document.createElement('button');
        rowBtn.type = 'button';
        rowBtn.className = 'obs-choice-row';
        rowBtn.onclick = () => startObsFromScheduledModal(s.id);
        rowBtn.innerHTML = `
          <span class="obs-choice-badge ${timingClass}">${esc(timingText)}</span>
          <span class="obs-choice-content">
            <span class="obs-choice-title">${esc(titleText)}</span>
            <span class="obs-choice-meta">${esc(metaParts.join(' · '))}</span>
          </span>
          <span class="obs-choice-chevron" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </span>
        `;
        listContainer.appendChild(rowBtn);
      });

      modal.classList.add('active');
    }

    function closeSelectScheduledObsModal() {
      const modal = document.getElementById('modalSelectScheduledObs');
      if (modal) modal.classList.remove('active');
    }

    function startObsFromScheduledModal(scheduleId) {
      closeSelectScheduledObsModal();
      openSetupScreenFromSchedule(scheduleId);
    }

    function startBlankObsFromModal() {
      closeSelectScheduledObsModal();
      openSetupScreen(null);
    }

    function openSetupScreen(prefilledSchedule = null) {
      const user = getCurrentUser();

      // TRAVA DE ANO HISTÓRICO: Defesa em profundidade contra abertura direta do setup
      if (isHistoricalAcademicYear()) {
        showToast('Ação bloqueada: Neste ano letivo não é possível realizar observações.');
        navigateToTab('home');
        return;
      }

      // BLINDAGEM CANÔNICA DE CARGO
      if (prefilledSchedule) {
        const targetMember = (appState.teamMembers || []).find(m => m.name === prefilledSchedule.targetName);
        if (user.roleKey === 'formador' && targetMember && targetMember.roleKey === 'professora') {
          showToast('Ação bloqueada: Formadoras acompanham coordenadoras e não realizam observação direta de professoras.');
          navigateToTab('home');
          return;
        }
        if (user.roleKey === 'coordenador' && targetMember && targetMember.roleKey !== 'professora') {
          showToast('Ação bloqueada: Coordenadoras avaliam exclusivamente turmas e professoras da unidade escolar.');
          navigateToTab('home');
          return;
        }
      }

      if (getCurrentActiveScreenId() !== 'screenSetup') {
        recordNavOrigin();
      }

      document.body.classList.remove('obs-active-mode');
      document.querySelectorAll('.app-screen').forEach(s => s.classList.remove('active'));
      document.getElementById('screenSetup').classList.add('active');

      const roWarning = document.getElementById('readOnlyWarning');
      if (roWarning) roWarning.style.display = 'none';
      appState.isReadOnly = false;

      appState.currentSetupScheduleId = prefilledSchedule ? prefilledSchedule.id : null;

      const titleEl = document.getElementById('setupScreenTitle');
      const subtitleEl = document.getElementById('setupScreenSubtitle');
      const hintEl = document.getElementById('setupRoleHint');
      const schoolGroup = document.getElementById('groupSetupSchool');
      const schoolSelect = document.getElementById('setupSchool');
      const classGroup = document.getElementById('groupSetupClass');
      const teachersCard = document.getElementById('groupSetupTeachersCard');
      const targetGroup = document.getElementById('groupSetupTargetPerson');
      const targetLabel = document.getElementById('setupTargetPersonLabel');
      const unscheduledNotice = document.getElementById('setupUnscheduledNotice');

      schoolSelect.innerHTML = '';

      if (user.roleKey === 'coordenador') {
        titleEl.innerText = 'Configurar observação';
        if (subtitleEl) subtitleEl.innerText = prefilledSchedule ? 'Confira a turma agendada e inicie' : 'Selecione a turma para iniciar';
        if (hintEl) {
          hintEl.innerText = '';
          hintEl.style.display = 'none';
        }
        if (schoolGroup) schoolGroup.style.display = 'none';
        classGroup.style.display = 'block';
        teachersCard.style.display = 'block';
        targetGroup.style.display = 'none';

        const opt = document.createElement('option');
        opt.value = user.school;
        opt.text = user.school;
        schoolSelect.appendChild(opt);
        schoolSelect.disabled = true;

      } else if (user.roleKey === 'formador') {
        titleEl.innerText = 'Acompanhamento formativo da coordenação';
        if (subtitleEl) subtitleEl.innerText = 'Selecione a unidade e a coordenadora';
        if (hintEl) {
          hintEl.innerText = '';
          hintEl.style.display = 'none';
        }
        if (schoolGroup) {
          schoolGroup.classList.remove('is-compact-readonly');
          schoolGroup.style.display = 'block';
        }
        classGroup.style.display = 'none';
        teachersCard.style.display = 'none';
        targetGroup.style.display = 'block';
        targetLabel.innerText = 'Coordenadora Pedagógica Avaliada';
        schoolSelect.disabled = false;

        const poloUnits = (appState.units || []).filter(u => u.polo === user.school).map(u => u.name);
        const supervisedCoords = (appState.teamMembers || []).filter(m => m.roleKey === 'coordenador' && (m.supervisor === user.name || poloUnits.includes(m.school)));
        const availableSchools = Array.from(new Set([...poloUnits, ...supervisedCoords.map(c => c.school)])).filter(Boolean);

        if (availableSchools.length === 0) {
          (appState.units || []).forEach(u => availableSchools.push(u.name));
        }

        availableSchools.forEach(s => {
          const opt = document.createElement('option');
          opt.value = s;
          opt.text = s;
          schoolSelect.appendChild(opt);
        });
      }

      onSetupSchoolChange();

      const todayStr = getTodayDateString();
      const setupDateEl = document.getElementById('setupDate');
      const setupStartEl = document.getElementById('setupStartTime');
      const setupEndEl = document.getElementById('setupEndTime');

      if (setupDateEl) {
        setupDateEl.max = todayStr;
        setupDateEl.value = todayStr;
      }
      if (setupStartEl) {
        setupStartEl.value = getNowTimeString();
      }
      if (setupEndEl) {
        setupEndEl.value = '';
      }

      if (unscheduledNotice) {
        unscheduledNotice.style.display = prefilledSchedule ? 'none' : 'inline-flex';
      }

      const scheduleSelectGroup = document.getElementById('setupScheduleSelectorGroup');
      const scheduleSelect = document.getElementById('setupLinkedSchedule');
      if (scheduleSelectGroup) scheduleSelectGroup.style.display = 'none';
      if (scheduleSelect) {
        scheduleSelect.innerHTML = '<option value="">-- Observação Avulsa --</option>';
        if (prefilledSchedule) {
          const opt = document.createElement('option');
          opt.value = prefilledSchedule.id;
          opt.text = prefilledSchedule.targetName || prefilledSchedule.className || 'Agendada';
          scheduleSelect.appendChild(opt);
          scheduleSelect.value = prefilledSchedule.id;
        }
      }

      // Se houver observação do cronograma vinculada
      if (prefilledSchedule) {
        if (prefilledSchedule.schoolName) schoolSelect.value = prefilledSchedule.schoolName;
        onSetupSchoolChange();

        if (user.roleKey === 'coordenador') {
          const classSelect = document.getElementById('setupClass');
          if (classSelect && prefilledSchedule.className) {
            const targetCls = Array.from(classSelect.options).find(opt => 
              opt.value === prefilledSchedule.className || 
              opt.value.toLowerCase().includes(prefilledSchedule.className.toLowerCase()) ||
              prefilledSchedule.className.toLowerCase().includes(opt.value.toLowerCase())
            );
            if (targetCls) {
              classSelect.value = targetCls.value;
            } else {
              classSelect.value = prefilledSchedule.className;
            }
            onSetupClassChange();
          }
        } else {
          const targetSelect = document.getElementById('setupTargetPerson');
          if (targetSelect && prefilledSchedule.targetName) {
            targetSelect.value = prefilledSchedule.targetName;
            onSetupTeacherChange();
          }
        }
      }

      // O bimestre da observação é SEMPRE atribuído automaticamente pela data vigente
      const bResSetup = resolveBimesterForDate(todayStr, (appState && appState.selectedAcademicYear) || null);
      const bimSelect = document.getElementById('setupBimester');
      if (bimSelect) {
        bimSelect.value = bResSetup.bimester || '';
      }

      validateSetupDateUI();
      updateSetupBimesterValidationUI();
    }

    function onSetupLinkedScheduleChange() {
      const scheduleSelect = document.getElementById('setupLinkedSchedule');
      if (!scheduleSelect) return;
      const schedId = scheduleSelect.value;
      if (!schedId) {
        appState.currentSetupScheduleId = null;
        return;
      }
      const sched = appState.schedules.find(s => s.id === schedId);
      if (sched) {
        openSetupScreen(sched);
      }
    }

    function onSetupSchoolChange() {
      const user = getCurrentUser();
      const schoolName = document.getElementById('setupSchool').value;

      if (user.roleKey === 'coordenador') {
        // Popula o seletor de TURMAS da Unidade Escolar
        const classSelect = document.getElementById('setupClass');
        classSelect.innerHTML = '';

        const schoolClasses = getClassesForSchool(schoolName);
        schoolClasses.forEach(cls => {
          const opt = document.createElement('option');
          opt.value = cls.name;
          opt.text = cls.name;
          classSelect.appendChild(opt);
        });

        onSetupClassChange();

      } else if (user.roleKey === 'formador') {
        const targetSelect = document.getElementById('setupTargetPerson');
        targetSelect.innerHTML = '';

        let candidates = appState.teamMembers.filter(m => m.roleKey === 'coordenador' && m.school === schoolName);
        candidates = candidates.filter(m => m.name !== user.name);

        if (candidates.length === 0) {
          const opt = document.createElement('option');
          opt.value = '';
          opt.text = 'Nenhuma coordenadora disponível nesta unidade';
          targetSelect.appendChild(opt);
          return;
        }

        candidates.forEach(t => {
          const opt = document.createElement('option');
          opt.value = t.name;
          opt.text = `${t.name} (${t.roleTitle || 'Coordenadora Pedagógica'})`;
          targetSelect.appendChild(opt);
        });

        onSetupTeacherChange();
      }
    }

    // Controle temporário de turnos no Setup para Turmas Integrais
    let currentSetupIntegralMorningTeachers = [];
    let currentSetupIntegralAfternoonTeachers = [];

    function renderSetupIntegralTeachersUI() {
      const teachersListEl = document.getElementById('setupClassTeachersList');
      if (!teachersListEl) return;
      teachersListEl.innerHTML = '';
      teachersListEl.style.flexDirection = 'column';
      teachersListEl.style.width = '100%';

      const container = document.createElement('div');
      container.style.cssText = 'display:flex; flex-direction:column; gap:12px; width:100%;';

      // Bloco Manhã
      const morningBox = document.createElement('div');
      morningBox.style.cssText = 'background:#FFFFFF; border:1px solid #DDD6FE; border-radius:8px; padding:10px 12px; box-shadow:0 1px 2px rgba(0,0,0,0.04);';
      let morningHtml = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <div style="font-size:12px; font-weight:800; color:#6D28D9; display:flex; align-items:center; gap:6px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>
            <span>Turno Matutino (Manhã · ${currentSetupIntegralMorningTeachers.length} Docentes)</span>
          </div>
          <span style="font-size:10px; background:#FAF5FF; color:#7C3AED; border:1px solid #E9D5FF; padding:1px 6px; border-radius:10px; font-weight:700;">Etapa 1</span>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
      `;
      if (currentSetupIntegralMorningTeachers.length === 0) {
        morningHtml += '<span style="font-size:11px; color:#DC2626; font-style:italic;">Nenhuma docente alocada na manhã.</span>';
      } else {
        currentSetupIntegralMorningTeachers.forEach(tName => {
          morningHtml += `
            <div style="background:#F5F3FF; border:1px solid #DDD6FE; border-radius:18px; padding:3px 10px; font-size:12px; font-weight:700; color:#5B21B6; display:inline-flex; align-items:center; gap:8px;">
              <span>${tName}</span>
              <button type="button" 
                      onclick="moveTeacherToShift('${tName}', 'afternoon')" 
                      title="Mover para o Turno Vespertino (Tarde)"
                      style="background:#EDE9FE; border:1px solid #C4B5FD; color:#6D28D9; border-radius:10px; font-size:10px; font-weight:700; padding:2px 6px; cursor:pointer;">
                ⇄ Passar p/ Tarde
              </button>
            </div>
          `;
        });
      }
      morningHtml += '</div>';
      morningBox.innerHTML = morningHtml;
      container.appendChild(morningBox);

      // Bloco Tarde
      const afternoonBox = document.createElement('div');
      afternoonBox.style.cssText = 'background:#FFFFFF; border:1px solid #FED7AA; border-radius:8px; padding:10px 12px; box-shadow:0 1px 2px rgba(0,0,0,0.04);';
      let afternoonHtml = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <div style="font-size:12px; font-weight:800; color:#C2410C; display:flex; align-items:center; gap:6px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            <span>Turno Vespertino (Tarde · ${currentSetupIntegralAfternoonTeachers.length} Docentes)</span>
          </div>
          <span style="font-size:10px; background:#FFF7ED; color:#EA580C; border:1px solid #FFEDD5; padding:1px 6px; border-radius:10px; font-weight:700;">Etapa 2</span>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
      `;
      if (currentSetupIntegralAfternoonTeachers.length === 0) {
        afternoonHtml += '<span style="font-size:11px; color:#DC2626; font-style:italic;">Nenhuma docente alocada na tarde.</span>';
      } else {
        currentSetupIntegralAfternoonTeachers.forEach(tName => {
          afternoonHtml += `
            <div style="background:#FFF7ED; border:1px solid #FDBA74; border-radius:18px; padding:3px 10px; font-size:12px; font-weight:700; color:#9A3412; display:inline-flex; align-items:center; gap:8px;">
              <span>${tName}</span>
              <button type="button" 
                      onclick="moveTeacherToShift('${tName}', 'morning')" 
                      title="Mover para o Turno Matutino (Manhã)"
                      style="background:#FFEDD5; border:1px solid #FDBA74; color:#C2410C; border-radius:10px; font-size:10px; font-weight:700; padding:2px 6px; cursor:pointer;">
                ⇄ Passar p/ Manhã
              </button>
            </div>
          `;
        });
      }
      afternoonHtml += '</div>';
      afternoonBox.innerHTML = afternoonHtml;
      container.appendChild(afternoonBox);

      teachersListEl.appendChild(container);
    }

    function moveTeacherToShift(teacherName, targetShift) {
      if (targetShift === 'afternoon') {
        currentSetupIntegralMorningTeachers = currentSetupIntegralMorningTeachers.filter(t => t !== teacherName);
        if (!currentSetupIntegralAfternoonTeachers.includes(teacherName)) {
          currentSetupIntegralAfternoonTeachers.push(teacherName);
        }
      } else if (targetShift === 'morning') {
        currentSetupIntegralAfternoonTeachers = currentSetupIntegralAfternoonTeachers.filter(t => t !== teacherName);
        if (!currentSetupIntegralMorningTeachers.includes(teacherName)) {
          currentSetupIntegralMorningTeachers.push(teacherName);
        }
      }
      renderSetupIntegralTeachersUI();
    }

    function onSetupClassChange() {
      const user = getCurrentUser();
      const schoolName = document.getElementById('setupSchool').value;
      const classSelect = document.getElementById('setupClass');
      if (!classSelect) return;
      const className = classSelect.value;

      const schoolClasses = getClassesForSchool(schoolName);
      const targetClass = schoolClasses.find(c => c.name === className);

      const shiftBadge = document.getElementById('setupClassShiftBadge');
      const stageBadge = document.getElementById('setupClassStageBadge');
      const teachersListEl = document.getElementById('setupClassTeachersList');
      const isIntegral = isClassIntegral(targetClass?.shift || targetClass?.name || '');
      const integralNotice = document.getElementById('setupIntegralNotice');
      const startBtn = document.getElementById('btnStartObservation');

      if (targetClass) {
        if (stageBadge) {
          const normStage = normalizeStageName(targetClass.stage);
          if (normStage === 'Turma Multietapa (Multiada)') {
            const mCount = Array.isArray(targetClass.multiStages) && targetClass.multiStages.length > 0 ? ` (${targetClass.multiStages.length} faixas)` : '';
            stageBadge.innerText = `Multietapa${mCount}`;
          } else {
            stageBadge.innerText = normStage;
          }
          stageBadge.style.display = 'block';
        }
        if (shiftBadge) {
          if (isIntegral) {
            shiftBadge.innerText = 'Tempo Integral (2 Turnos: Manhã + Tarde)';
          } else {
            const formattedShift = formatMECShift(targetClass.shift);
            shiftBadge.innerText = formattedShift === 'Tempo Parcial (Vespertino)'
              ? 'Tempo Parcial (Vespertino)'
              : 'Tempo Parcial (Matutino)';
          }
        }
        if (integralNotice) {
          integralNotice.style.display = isIntegral ? 'block' : 'none';
        }
        if (startBtn) {
          startBtn.innerText = isIntegral ? 'Iniciar observação · Etapa 1 (Manhã) →' : 'Iniciar instrumento de observação →';
        }
        if (teachersListEl) {
          if (isIntegral) {
            // Inicializa listas de docentes por turno a partir da turma
            const mTeachers = (targetClass.teachersMorning && targetClass.teachersMorning.length > 0)
              ? [...targetClass.teachersMorning]
              : (targetClass.teachers ? targetClass.teachers.slice(0, 2) : []);
            const aTeachers = (targetClass.teachersAfternoon && targetClass.teachersAfternoon.length > 0)
              ? [...targetClass.teachersAfternoon]
              : (targetClass.teachers ? targetClass.teachers.slice(2) : []);

            currentSetupIntegralMorningTeachers = mTeachers;
            currentSetupIntegralAfternoonTeachers = aTeachers;
            renderSetupIntegralTeachersUI();
          } else {
            teachersListEl.style.display = 'flex';
            teachersListEl.style.flexDirection = 'column';
            teachersListEl.style.gap = '4px';
            teachersListEl.style.width = '100%';
            teachersListEl.innerHTML = '';
            const teachers = targetClass.teachers || [];
            if (teachers.length === 0) {
              teachersListEl.innerHTML = '<span style="font-size:12px; color:#DC2626; font-style:italic;">Nenhuma professora regente vinculada no cadastro desta turma.</span>';
            } else {
              teachers.forEach(tName => {
                const line = document.createElement('div');
                line.className = 'setup-teacher-line';
                line.textContent = tName;
                teachersListEl.appendChild(line);
              });
            }
          }
        }
      }

      // Bimestre é atribuído automaticamente pela janela da data vigente
      updateSetupBimesterValidationUI();
    }

    function onSetupTeacherChange() {
      updateSetupBimesterValidationUI();
    }

    // =========================================================================
    // PILAR 7 & 15: Motor SSOT de Janelas Bimestrais e Unicidade
    // =========================================================================
    function getBimesterPeriodsForYear(year = null) {
      const targetYear = year || (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const bp = (appState && appState.bimesterPeriods) ? appState.bimesterPeriods : null;
      if (bp && bp[targetYear] && bp[targetYear]['1º Bimestre']) {
        return bp[targetYear];
      }
      if (bp && bp['1º Bimestre']) {
        return bp;
      }
      if (typeof DEFAULT_BIMESTER_PERIODS_BY_YEAR !== 'undefined' && DEFAULT_BIMESTER_PERIODS_BY_YEAR[targetYear]) {
        return DEFAULT_BIMESTER_PERIODS_BY_YEAR[targetYear];
      }
      return DEFAULT_BIMESTER_PERIODS;
    }

    function toIsoDateString(dateInput = null) {
      if (!dateInput) return getTodayDateString();
      if (typeof dateInput === 'string') {
        const trimmed = dateInput.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
        const parsed = new Date(trimmed);
        if (!isNaN(parsed.getTime())) {
          return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
        }
        return getTodayDateString();
      }
      const d = (dateInput instanceof Date && !isNaN(dateInput.getTime())) ? dateInput : new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function resolveBimesterForDate(dateInput = null, year = null) {
      const dateStr = toIsoDateString(dateInput);
      const periods = getBimesterPeriodsForYear(year);
      const BIMESTERS_CANONICAL = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];

      for (let i = 0; i < BIMESTERS_CANONICAL.length; i++) {
        const bName = BIMESTERS_CANONICAL[i];
        const p = periods[bName];
        if (p && p.startDate && p.endDate) {
          if (dateStr >= p.startDate && dateStr <= p.endDate) {
            return {
              status: 'in_window',
              isInWindow: true,
              bimester: bName,
              bimesterNum: i + 1,
              period: p,
              dateStr
            };
          }
        }
      }

      const firstBim = periods['1º Bimestre'];
      if (firstBim && firstBim.startDate && dateStr < firstBim.startDate) {
        return {
          status: 'before_year',
          isInWindow: false,
          bimester: null,
          bimesterNum: null,
          nextBimester: '1º Bimestre',
          nextPeriod: firstBim,
          dateStr
        };
      }

      for (let i = 0; i < BIMESTERS_CANONICAL.length - 1; i++) {
        const curBim = periods[BIMESTERS_CANONICAL[i]];
        const nextBim = periods[BIMESTERS_CANONICAL[i + 1]];
        if (curBim && nextBim && curBim.endDate && nextBim.startDate) {
          if (dateStr > curBim.endDate && dateStr < nextBim.startDate) {
            return {
              status: 'between_bimesters',
              isInWindow: false,
              bimester: null,
              bimesterNum: null,
              prevBimester: BIMESTERS_CANONICAL[i],
              prevPeriod: curBim,
              nextBimester: BIMESTERS_CANONICAL[i + 1],
              nextPeriod: nextBim,
              dateStr
            };
          }
        }
      }

      const lastBim = periods['4º Bimestre'];
      return {
        status: 'after_year',
        isInWindow: false,
        bimester: null,
        bimesterNum: null,
        prevBimester: '4º Bimestre',
        prevPeriod: lastBim || null,
        dateStr
      };
    }

    function isBimesterWindowExpired(bimesterName, referenceDate = null, year = null) {
      if (!bimesterName) return false;
      const periods = getBimesterPeriodsForYear(year);
      const p = periods[bimesterName];
      if (!p || !p.endDate) return false;
      const refStr = toIsoDateString(referenceDate);
      return refStr > p.endDate;
    }

    function isBimesterWindowFuture(bimesterName, referenceDate = null, year = null) {
      if (!bimesterName) return false;
      const periods = getBimesterPeriodsForYear(year);
      const p = periods[bimesterName];
      if (!p || !p.startDate) return false;
      const refStr = toIsoDateString(referenceDate);
      return refStr < p.startDate;
    }

    function findExistingObservationForTargetInBimester({ roleKey, schoolName, className, targetName, bimester, academicYear = null }) {
      if (!bimester || !Array.isArray(appState?.observations)) return null;
      const bimMatch = String(bimester).match(/([1-4])/);
      if (!bimMatch) return null;
      const bimNum = bimMatch[1];
      const activeYear = academicYear || (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const cleanSchool = (schoolName || '').trim().toLowerCase();
      const cleanClass = (className || '').trim().toLowerCase();
      const cleanTarget = (targetName || '').trim().toLowerCase();

      const matches = appState.observations.filter(o => {
        if (!o) return false;
        if ((o.academicYear || '2026') !== String(activeYear)) return false;
        const obsBimMatch = (o.bimester || '').match(/([1-4])/);
        if (!obsBimMatch || obsBimMatch[1] !== bimNum) return false;

        if (roleKey === 'coordenador') {
          if (!cleanClass || !o.className || o.className.trim().toLowerCase() !== cleanClass) return false;
          if (cleanSchool && o.schoolName && o.schoolName.trim().toLowerCase() !== cleanSchool) return false;
          return o.evaluatedType === 'turma' || o.evaluatedType === 'professora';
        } else {
          if (!cleanTarget || !o.teacherName || o.teacherName.trim().toLowerCase() !== cleanTarget) return false;
          return o.evaluatedType === 'coordenador';
        }
      });

      if (matches.length === 0) return null;
      const finalized = matches.find(o => o.status === 'finalized' || o.status === 'concluida');
      if (finalized) return finalized;
      return matches.find(o => o.status === 'draft') || matches[0];
    }

    function getCurrentSchoolBimester(referenceDate = new Date(), year = null) {
      const res = resolveBimesterForDate(referenceDate, year);
      if (res.isInWindow && res.bimester) return res.bimester;
      if (res.status === 'before_year') return '1º Bimestre';
      if (res.status === 'between_bimesters' && res.nextBimester) return res.nextBimester;
      return '4º Bimestre';
    }

    /**
     * Retorna o período oficial formatado de um bimestre para exibição em tabelas (ex: "02/02 a 30/04")
     */
    function getBimesterPeriodDisplay(bName, year = null) {
      const periods = getBimesterPeriodsForYear(year);
      const p = periods[bName];
      if (!p || !p.startDate || !p.endDate) return '';

      const fmt = (isoStr) => {
        if (!isoStr || isoStr.length < 10) return '';
        const parts = isoStr.split('-');
        return `${parts[2]}/${parts[1]}`;
      };

      const s = fmt(p.startDate);
      const e = fmt(p.endDate);
      return (s && e) ? `${s} a ${e}` : '';
    }

    // Retorna o próximo bimestre vigente/futuro elegível para a TURMA (nunca sugere bimestre já expirado)
    function getNextEligibleBimesterForClass(className, schoolName) {
      const BIMESTERS = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const todayStr = getTodayDateString();
      const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      if (!className) return getCurrentSchoolBimester(todayStr, activeYear);
      const cleanClass = className.trim().toLowerCase();
      const cleanSchool = (schoolName || '').trim().toLowerCase();

      for (let i = 0; i < BIMESTERS.length; i++) {
        const bim = BIMESTERS[i];
        if (isBimesterWindowExpired(bim, todayStr, activeYear)) continue;
        const bimNum = bim.match(/([1-4])/)[1];

        const hasObs = (appState.observations || []).some(o => {
          if ((o.academicYear || '2026') !== String(activeYear)) return false;
          if (!o.className || o.className.trim().toLowerCase() !== cleanClass) return false;
          if (cleanSchool && o.schoolName && o.schoolName.trim().toLowerCase() !== cleanSchool) return false;
          const obsBimNum = (o.bimester || '').match(/([1-4])/);
          if (!obsBimNum || obsBimNum[1] !== bimNum) return false;
          return o.status === 'finalized' || o.status === 'concluida';
        });

        if (!hasObs) {
          return bim;
        }
      }
      return getCurrentSchoolBimester(todayStr, activeYear);
    }

    function autoSelectNextEligibleBimesterForClass(className, schoolName, selectId = 'setupBimester') {
      const bimesterSelect = document.getElementById(selectId);
      if (!bimesterSelect) return;
      bimesterSelect.value = getNextEligibleBimesterForClass(className, schoolName);
    }

    // Retorna o próximo bimestre vigente/futuro elegível para o profissional (Formadoras)
    function getNextEligibleBimester(targetName) {
      const BIMESTERS = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
      const todayStr = getTodayDateString();
      const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      if (!targetName) return getCurrentSchoolBimester(todayStr, activeYear);
      const cleanTarget = targetName.trim().toLowerCase();

      for (let i = 0; i < BIMESTERS.length; i++) {
        const bim = BIMESTERS[i];
        if (isBimesterWindowExpired(bim, todayStr, activeYear)) continue;
        const bimNum = bim.match(/([1-4])/)[1];

        const hasFinalized = (appState.observations || []).some(o => {
          if ((o.academicYear || '2026') !== String(activeYear)) return false;
          if (!o.teacherName || o.teacherName.trim().toLowerCase() !== cleanTarget) return false;
          const obsBimNum = (o.bimester || '').match(/([1-4])/);
          if (!obsBimNum || obsBimNum[1] !== bimNum) return false;
          return o.status === 'finalized' || o.status === 'concluida';
        });

        if (!hasFinalized) {
          return bim;
        }
      }
      return getCurrentSchoolBimester(todayStr, activeYear);
    }

    function autoSelectNextEligibleBimester(targetName, selectId = 'setupBimester') {
      const bimesterSelect = document.getElementById(selectId);
      if (!bimesterSelect) return;
      bimesterSelect.value = getNextEligibleBimester(targetName);
    }

    function escapeNavHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    // Atualiza destaque do bimestre vigente e regras de janela/unicidade na tela de configuração
    function updateSetupBimesterValidationUI() {
      const user = getCurrentUser();
      const bimesterEl = document.getElementById('setupBimester');
      const hintEl = document.getElementById('setupBimesterValidationHint');
      const startBtn = document.getElementById('btnStartObservation');
      const highlightCard = document.getElementById('setupBimesterHighlightCard');
      const titleBigEl = document.getElementById('setupBimesterTitleBig');
      const periodBadgeEl = document.getElementById('setupBimesterPeriodBadge');
      const autoNoteEl = document.getElementById('setupBimesterAutoNote');

      const dateEl = document.getElementById('setupDate');
      const refDateStr = (dateEl && dateEl.value) ? dateEl.value : getTodayDateString();
      const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const bRes = resolveBimesterForDate(refDateStr, activeYear);

      if (bimesterEl) {
        bimesterEl.value = bRes.bimester || '';
      }

      if (highlightCard && titleBigEl && periodBadgeEl && autoNoteEl) {
        if (bRes.isInWindow && bRes.bimester) {
          highlightCard.classList.remove('is-closed');
          titleBigEl.innerText = bRes.bimester;
          const periodTxt = getBimesterPeriodDisplay(bRes.bimester, activeYear);
          periodBadgeEl.innerText = periodTxt ? `Janela: ${periodTxt}` : 'Período ativo';
          autoNoteEl.innerText = 'Atribuído automaticamente pelo calendário oficial da Secretaria · 1 observação por turma neste bimestre.';
        } else {
          highlightCard.classList.add('is-closed');
          titleBigEl.innerText = 'Fora de janela bimestral';
          periodBadgeEl.innerText = `Data: ${formatDateBR(refDateStr)}`;
          if (bRes.status === 'before_year' && bRes.nextPeriod) {
            autoNoteEl.innerText = `O ${bRes.nextBimester} inicia em ${formatDateBR(bRes.nextPeriod.startDate)}.`;
          } else if (bRes.status === 'between_bimesters' && bRes.nextPeriod) {
            autoNoteEl.innerText = `O ${bRes.prevBimester} encerrou em ${formatDateBR(bRes.prevPeriod.endDate)}. O ${bRes.nextBimester} inicia em ${formatDateBR(bRes.nextPeriod.startDate)}.`;
          } else if (bRes.prevPeriod) {
            autoNoteEl.innerText = `O ${bRes.prevBimester} encerrou em ${formatDateBR(bRes.prevPeriod.endDate)}.`;
          } else {
            autoNoteEl.innerText = 'Nenhuma janela bimestral ativa nesta data.';
          }
        }
      }

      const setStartEnabled = (enabled) => {
        if (!startBtn) return;
        startBtn.disabled = !enabled;
        startBtn.style.opacity = enabled ? '1' : '0.55';
        startBtn.style.cursor = enabled ? 'pointer' : 'not-allowed';
      };

      if (!hintEl) return;

      // 1. Bloqueio por fora de janela bimestral
      if (!bRes.isInWindow || !bRes.bimester) {
        hintEl.style.display = 'block';
        hintEl.className = 'setup-conflict-box is-blocked';
        hintEl.innerHTML = `
          <div class="setup-conflict-title">Período avaliativo fechado</div>
          <div class="setup-conflict-desc">As observações só podem ser realizadas dentro das janelas definidas pela Secretaria para cada bimestre.</div>
        `;
        setStartEnabled(false);
        return;
      }

      const bimester = bRes.bimester;
      const schoolSelect = document.getElementById('setupSchool');
      const schoolName = schoolSelect ? schoolSelect.value : '';
      let className = '';
      let targetName = '';

      if (user.roleKey === 'coordenador') {
        const classSelect = document.getElementById('setupClass');
        className = classSelect ? classSelect.value : '';
        if (!className) {
          hintEl.style.display = 'none';
          setStartEnabled(false);
          return;
        }
      } else {
        const targetNameEl = document.getElementById('setupTargetPerson');
        targetName = targetNameEl ? targetNameEl.value : '';
        if (!targetName) {
          hintEl.style.display = 'none';
          setStartEnabled(false);
          return;
        }
      }

      // 2. Regra estrita: apenas 1 observação (formulário) por turma/alvo por bimestre
      const existingObs = findExistingObservationForTargetInBimester({
        roleKey: user.roleKey,
        schoolName,
        className,
        targetName,
        bimester,
        academicYear: activeYear
      });

      const targetDisplay = user.roleKey === 'coordenador' ? `a turma ${className}` : targetName;

      if (existingObs) {
        const safeId = escapeNavHtml(existingObs.id).replace(/'/g, "\\'");
        if (existingObs.status === 'draft') {
          hintEl.style.display = 'block';
          hintEl.className = 'setup-conflict-box is-draft';
          hintEl.innerHTML = `
            <div class="setup-conflict-title">Já existe um rascunho para ${escapeNavHtml(targetDisplay)} no ${escapeNavHtml(bimester)}</div>
            <div class="setup-conflict-desc">
              Só é permitida <strong>1 observação por turma em cada bimestre</strong>. Continue o rascunho em andamento ou apague-o para reiniciar do zero.
            </div>
            <div class="setup-conflict-actions">
              <button type="button" class="btn btn-primary" onclick="resumeObservation('${safeId}', false)">Seguir com o rascunho →</button>
              <button type="button" class="btn btn-secondary setup-btn-danger-outline" onclick="discardDraftAndRestartObservation('${safeId}')">Apagar rascunho e reiniciar</button>
            </div>
          `;
        } else {
          const doneDate = existingObs.date ? formatDateBR(existingObs.date) : '';
          hintEl.style.display = 'block';
          hintEl.className = 'setup-conflict-box is-blocked';
          hintEl.innerHTML = `
            <div class="setup-conflict-title">Observação já concluída no ${escapeNavHtml(bimester)}</div>
            <div class="setup-conflict-desc">
              Só é permitida <strong>1 observação por turma em cada bimestre</strong>. ${escapeNavHtml(targetDisplay)} já possui formulário finalizado${doneDate ? ' em ' + doneDate : ''}.
            </div>
            <div class="setup-conflict-actions">
              <button type="button" class="btn btn-secondary" onclick="resumeObservation('${safeId}', true)">Visualizar observação concluída</button>
            </div>
          `;
        }
        setStartEnabled(false);
        return;
      }

      // Apto para iniciar
      hintEl.style.display = 'none';
      hintEl.innerHTML = '';
      setStartEnabled(true);
    }

/**
 * Abre o Bottom Sheet / Modal Universal de Informações da Seção (Hallmark Mobile)
 * @param {string} title Título da seção ou recurso
 * @param {string} text Texto explicativo associado
 */
function openPlatformInfoModal(title, text) {
  const modal = document.getElementById('modalPlatformInfo');
  const titleEl = document.getElementById('platformInfoTitle');
  const textEl = document.getElementById('platformInfoText');
  if (titleEl) titleEl.innerText = title;
  if (textEl) textEl.innerText = text;
  if (modal) {
    modal.classList.add('active');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
}

/**
 * Fecha o Modal Universal de Informações da Seção
 * @param {Event} [e] Evento opcional de clique
 */
function closePlatformInfoModal(e) {
  if (e && e.target && e.target !== e.currentTarget && !e.target.classList.contains('btn-close-modal')) {
    return;
  }
  const modal = document.getElementById('modalPlatformInfo');
  if (modal) {
    modal.classList.remove('active');
    modal.style.display = 'none';
    document.body.style.overflow = '';
  }
}

// Fechamento via tecla ESC para acessibilidade
document.addEventListener('keydown', function(evt) {
  if (evt.key === 'Escape' || evt.key === 'Esc') {
    const modal = document.getElementById('modalPlatformInfo');
    if (modal && modal.classList.contains('active')) {
      closePlatformInfoModal();
    }
  }
});


