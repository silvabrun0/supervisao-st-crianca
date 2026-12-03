    // --- 4. HIERARCHY, USER ROLES & SCOPES ---
    // Utilitário Canônico de Resolução de Chaves de Autenticação (USERS_DB)
    function findUserDbKey(identifier) {
      if (!identifier) return null;
      const idStr = String(identifier).trim().toLowerCase();
      return Object.keys(USERS_DB).find(k => 
        k.toLowerCase() === idStr ||
        (USERS_DB[k].id && String(USERS_DB[k].id).toLowerCase() === idStr) ||
        (USERS_DB[k].name && USERS_DB[k].name.toLowerCase() === idStr) ||
        (USERS_DB[k].email && USERS_DB[k].email.toLowerCase() === idStr)
      ) || null;
    }

    // Resolução Dinâmica SSOT em Tempo Real do Usuário Autenticado
    function getCurrentUser() {
      if (!appState.currentUserKey) return {};
      const authRecord = USERS_DB[appState.currentUserKey] || (appState.customUsers && appState.customUsers[appState.currentUserKey]);
      if (!authRecord) return {};

      // Sincronização Dinâmica em Tempo Real contra a SSOT de Equipe (appState.teamMembers)
      const member = (appState.teamMembers || []).find(m => 
        m.id === appState.currentUserKey ||
        (authRecord.id && m.id === authRecord.id) ||
        (m.email && authRecord.email && m.email.toLowerCase() === authRecord.email.toLowerCase()) ||
        (m.name && authRecord.name && m.name.toLowerCase() === authRecord.name.toLowerCase())
      );

      if (member) {
        authRecord.name = member.name;
        authRecord.roleKey = member.roleKey;
        authRecord.roleTitle = member.roleTitle;
        authRecord.school = member.school;
        authRecord.supervisor = member.supervisor;
        if (member.escolaId) authRecord.escolaId = member.escolaId;
        if (member.poloId) authRecord.poloId = member.poloId;
        if (member.classAssigned) authRecord.classAssigned = member.classAssigned;
        if (member.email) authRecord.email = member.email;
      }

      // Pilar 24: Resolução canônica de escola / polo por ID imutável
      if ((authRecord.roleKey === 'coordenador' || authRecord.roleKey === 'professora' || authRecord.roleKey === 'gestor') && authRecord.escolaId && typeof findUnitByIdOrName === 'function') {
        const unitObj = findUnitByIdOrName(authRecord.escolaId);
        if (unitObj) {
          authRecord.school = unitObj.name;
          if (unitObj.poloId) authRecord.poloId = unitObj.poloId;
        }
      } else if (authRecord.roleKey === 'formador' && authRecord.poloId && typeof findPoloByIdOrName === 'function') {
        const poloObj = findPoloByIdOrName(authRecord.poloId);
        if (poloObj) authRecord.school = poloObj.name;
      }

      return authRecord;
    }

    // --- RESOLUÇÃO DINÂMICA DE AVALIANDOS ATIVOS DO ESCOPO ---
    function getScopedAvaliandos(targetType = null) {
      const user = getCurrentUser();
      let type = targetType || (document.getElementById('indicatorsTargetTypeFilter')?.value || 'professora');
      if (user.roleKey === 'coordenador' || user.roleKey === 'professora') {
        type = 'professora'; // Coordenadores e docentes nunca avaliam ou acessam escopo de coordenação
      }
      if (!appState.teamMembers) return [];

      if (isNucleoEI(user)) {
        return appState.teamMembers.filter(m => m.roleKey === type);
      } else if (user.roleKey === 'formador') {
        const pedagTabClassesEl = document.getElementById('pedagTabClasses');
        if (pedagTabClassesEl) pedagTabClassesEl.style.display = 'inline-flex';
        // Unidades vinculadas ao Polo Regional da Formadora (priorizando poloId imutável + fallback nome)
        const userPolo = (user.school || '').trim().toLowerCase();
        const poloUnitObjs = (appState.units || []).filter(u => {
          if (user.poloId && u.poloId && u.poloId === user.poloId) return true;
          if (!u.polo) return false;
          const up = u.polo.trim().toLowerCase();
          return up === userPolo || up.includes(userPolo) || userPolo.includes(up);
        });
        const poloUnits = poloUnitObjs.map(u => u.name);
        const poloUnitIds = poloUnitObjs.map(u => u.id).filter(Boolean);
        const supervisedCoords = (appState.teamMembers || []).filter(m => 
          m.roleKey === 'coordenador' && (
            m.supervisor === user.name ||
            (user.id && m.supervisorId === user.id) ||
            (m.escolaId && poloUnitIds.includes(m.escolaId)) ||
            (m.school && poloUnits.includes(m.school))
          )
        );
        const formadorUnits = Array.from(new Set([...poloUnits, ...supervisedCoords.map(c => c.school)])).filter(Boolean);
        const formadorUnitIds = Array.from(new Set([...poloUnitIds, ...supervisedCoords.map(c => c.escolaId)])).filter(Boolean);
        const effectiveUnits = formadorUnits.length > 0 ? formadorUnits : (appState.units || []).map(u => u.name);
        const effectiveUnitIds = formadorUnitIds.length > 0 ? formadorUnitIds : (appState.units || []).map(u => u.id).filter(Boolean);

        const matchesUnit = (m) => (m.escolaId && effectiveUnitIds.includes(m.escolaId)) || effectiveUnits.includes(m.school);

        if (type === 'coordenador') {
          return appState.teamMembers.filter(m => 
            m.roleKey === 'coordenador' && 
            (matchesUnit(m) || m.supervisor === user.name || (user.id && m.supervisorId === user.id)) &&
            m.name !== user.name && m.id !== user.id
          );
        } else {
          return appState.teamMembers.filter(m => 
            m.roleKey === 'professora' && 
            matchesUnit(m) &&
            m.name !== user.name && m.id !== user.id
          );
        }
      } else if (user.roleKey === 'coordenador') {
        if (type === 'coordenador') {
          return []; // Coordenadora pedagógica não avalia outras coordenadoras
        }
        // ISOLAMENTO ESTRITO: Apenas professoras da unidade escolar ATUAL da Coordenadora (escolaId + fallback nome)
        return appState.teamMembers.filter(m => 
          m.roleKey === 'professora' && 
          ((user.escolaId && m.escolaId && m.escolaId === user.escolaId) || m.school === user.school) &&
          m.name !== user.name && m.id !== user.id
        );
      } else if (user.roleKey === 'professora') {
        return appState.teamMembers.filter(m => (user.id && m.id === user.id) || m.name === user.name);
      }
      return [];
    }

    // STRICT DRAFT VISIBILITY E VÍNCULO DETERMINÍSTICO DE AVALIANDOS ATIVOS (COM ESCOPO DE ANO LETIVO E IDS IMUTÁVEIS):
    function getScopedObservations(targetYear = null) {
      const user = getCurrentUser();
      if (!appState.observations) return [];
      const activeYear = targetYear || (appState && appState.selectedAcademicYear) || '2026';

      const matchesUnitScope = (obs, targetEscolaId, targetSchoolName) => {
        if (targetEscolaId && obs.escolaId) return obs.escolaId === targetEscolaId;
        return obs.schoolName === targetSchoolName;
      };

      const isCreatorDraft = (obs) => {
        if (user.id && obs.avaliadorId) return obs.avaliadorId === user.id;
        return obs.evaluatedBy === user.name;
      };

      return appState.observations.filter(obs => {
        // Filtro estrito de Ano Letivo
        if ((obs.academicYear || '2026') !== activeYear) return false;

        // Se a observação for da TURMA (Pilar 1), valida se a escola e turma pertencem ao escopo
        if (obs.evaluatedType === 'turma') {
          if (obs.status === 'draft') {
            return isCreatorDraft(obs);
          }
          if (isNucleoEI(user)) {
            return true;
          } else if (user.roleKey === 'formador') {
            const userPolo = (user.school || '').trim().toLowerCase();
            const poloUnits = (appState.units || []).filter(u =>
              (user.poloId && u.poloId && u.poloId === user.poloId) ||
              (u.polo && u.polo.trim().toLowerCase() === userPolo)
            );
            const poloUnitIds = poloUnits.map(u => u.id).filter(Boolean);
            const poloUnitNames = poloUnits.map(u => u.name);
            return (obs.escolaId && poloUnitIds.includes(obs.escolaId)) || poloUnitNames.includes(obs.schoolName);
          } else if (user.roleKey === 'coordenador') {
            return matchesUnitScope(obs, user.escolaId, user.school);
          } else if (user.roleKey === 'professora') {
            return (obs.status === 'finalized' || obs.status === 'concluida') &&
                   matchesUnitScope(obs, user.escolaId, user.school) &&
                   ((Array.isArray(obs.docenteIds) && user.id && obs.docenteIds.includes(user.id)) ||
                    (obs.teachers && obs.teachers.includes(user.name)) ||
                    obs.className === user.classAssigned);
          }
          return false;
        }

        if (obs.status === 'draft') {
          return isCreatorDraft(obs);
        }

        // Pilar 24: Mesmo após troca de ocupante de cargo/e-mail, séries vinculadas a escolaId permanecem acessíveis
        const hasSchoolAnchor = Boolean(obs.escolaId && typeof findUnitByIdOrName === 'function' && findUnitByIdOrName(obs.escolaId));
        const targetMemberExists = hasSchoolAnchor || (appState.teamMembers || []).some(m => m.name === obs.teacherName || (obs.avaliadoId && m.id === obs.avaliadoId));
        if (!targetMemberExists) return false;

        if (isNucleoEI(user)) {
          return true;
        } else if (user.roleKey === 'formador') {
          const userPolo = (user.school || '').trim().toLowerCase();
          const poloUnitObjs = (appState.units || []).filter(u => {
            if (user.poloId && u.poloId && u.poloId === user.poloId) return true;
            if (!u.polo) return false;
            const up = u.polo.trim().toLowerCase();
            return up === userPolo || up.includes(userPolo) || userPolo.includes(up);
          });
          const poloUnits = poloUnitObjs.map(u => u.name);
          const poloUnitIds = poloUnitObjs.map(u => u.id).filter(Boolean);
          const supervisedCoords = (appState.teamMembers || []).filter(m => 
            m.roleKey === 'coordenador' && (m.supervisor === user.name || (user.id && m.supervisorId === user.id) || (m.escolaId && poloUnitIds.includes(m.escolaId)) || (m.school && poloUnits.includes(m.school)))
          );
          const formadorUnits = Array.from(new Set([...poloUnits, ...supervisedCoords.map(c => c.school)])).filter(Boolean);
          const formadorUnitIds = Array.from(new Set([...poloUnitIds, ...supervisedCoords.map(c => c.escolaId)])).filter(Boolean);
          const effectiveUnits = formadorUnits.length > 0 ? formadorUnits : (appState.units || []).map(u => u.name);
          const effectiveUnitIds = formadorUnitIds.length > 0 ? formadorUnitIds : (appState.units || []).map(u => u.id).filter(Boolean);

          const validTeachers = getScopedAvaliandos('professora').map(m => m.name);
          const validCoords = getScopedAvaliandos('coordenador').map(m => m.name);
          const inUnit = (obs.escolaId && effectiveUnitIds.includes(obs.escolaId)) || effectiveUnits.includes(obs.schoolName);

          if (obs.evaluatedType === 'coordenador') {
            return inUnit && (hasSchoolAnchor || validCoords.includes(obs.teacherName));
          } else {
            return inUnit && (hasSchoolAnchor || validTeachers.includes(obs.teacherName));
          }
        } else if (user.roleKey === 'coordenador') {
          if (obs.evaluatedType === 'coordenador') return false;
          const validTeachers = getScopedAvaliandos('professora').map(m => m.name);
          return matchesUnitScope(obs, user.escolaId, user.school) &&
                 (hasSchoolAnchor || validTeachers.includes(obs.teacherName));
        }
        return false;
      });
    }

    // Formative Notes Scope: Only from direct subordinate level
    function getScopedNotes() {
      const user = getCurrentUser();
      if (isNucleoEI(user)) {
        return appState.notes;
      } else if (user.roleKey === 'formador') {
        const userPolo = (user.school || '').trim().toLowerCase();
        const poloUnitObjs = (appState.units || []).filter(u => {
          if (user.poloId && u.poloId && u.poloId === user.poloId) return true;
          if (!u.polo) return false;
          const up = u.polo.trim().toLowerCase();
          return up === userPolo || up.includes(userPolo) || userPolo.includes(up);
        });
        const poloUnits = poloUnitObjs.map(u => u.name);
        const poloUnitIds = poloUnitObjs.map(u => u.id).filter(Boolean);
        const supervisedCoords = (appState.teamMembers || []).filter(m => 
          m.roleKey === 'coordenador' && (m.supervisor === user.name || (user.id && m.supervisorId === user.id) || (m.escolaId && poloUnitIds.includes(m.escolaId)) || (m.school && poloUnits.includes(m.school)))
        );
        const formadorUnits = Array.from(new Set([...poloUnits, ...supervisedCoords.map(c => c.school)])).filter(Boolean);
        const formadorUnitIds = Array.from(new Set([...poloUnitIds, ...supervisedCoords.map(c => c.escolaId)])).filter(Boolean);
        const effectiveUnits = formadorUnits.length > 0 ? formadorUnits : (appState.units || []).map(u => u.name);
        const effectiveUnitIds = formadorUnitIds.length > 0 ? formadorUnitIds : (appState.units || []).map(u => u.id).filter(Boolean);
        return appState.notes.filter(n => (n.escolaId && effectiveUnitIds.includes(n.escolaId)) || effectiveUnits.includes(n.schoolName));
      } else {
        // Coordinator manages notes for teachers in their school
        return appState.notes.filter(n => (user.escolaId && n.escolaId) ? n.escolaId === user.escolaId : n.schoolName === user.school);
      }
    }

    function getScopedSupportFeedbackRecords(targetYear = null) {
      const user = getCurrentUser();
      const records = Array.isArray(appState?.supportFeedbackRecords) ? appState.supportFeedbackRecords : [];
      const activeYear = targetYear || (appState && appState.selectedAcademicYear) || '2026';

      return records.filter(rec => {
        if (!rec) return false;
        if ((rec.academicYear || '2026') !== activeYear) return false;
        if (user.roleKey === 'coordenador') {
          const sameSchool = (user.escolaId && rec.escolaId)
            ? rec.escolaId === user.escolaId
            : rec.schoolName === user.school;
          return sameSchool && (rec.targetType || 'professora') === 'professora';
        }
        return false;
      });
    }

    function getScopedSchedules() {
      const user = getCurrentUser();
      if (isNucleoEI(user)) {
        return appState.schedules;
      } else if (user.roleKey === 'formador') {
        // Extrai todas as escolas que pertencem ao polo da formadora
        const poloUnitObjs = (appState.units || []).filter(u =>
          (user.poloId && u.poloId && u.poloId === user.poloId) || u.polo === user.school
        );
        const supervisedSchools = poloUnitObjs.map(u => u.name);
        supervisedSchools.push(user.school);
        const supervisedSchoolIds = poloUnitObjs.map(u => u.id).filter(Boolean);

        return appState.schedules.filter(s => {
          const inScope = (s.escolaId && supervisedSchoolIds.includes(s.escolaId)) || supervisedSchools.includes(s.schoolName);
          if (!inScope) return false;
          // O Formador acompanha e agenda EXCLUSIVAMENTE Coordenadoras Pedagógicas (nunca Professoras)
          const target = (appState.teamMembers || []).find(m => 
            (s.targetMemberId && m.id === s.targetMemberId) ||
            m.name === s.targetName || 
            resolveCanonicalUserName(m.name) === resolveCanonicalUserName(s.targetName)
          );
          return target ? target.roleKey === 'coordenador' : (s.targetType === 'coordenador' || (s.className && s.className.toLowerCase().includes('coord')));
        });
      } else if (user.roleKey === 'coordenador') {
        // A Coordenadora acompanha e agenda EXCLUSIVAMENTE Professoras da sua unidade
        return appState.schedules.filter(s => {
          const inSchool = (user.escolaId && s.escolaId) ? s.escolaId === user.escolaId : s.schoolName === user.school;
          if (!inSchool) return false;
          const target = (appState.teamMembers || []).find(m => 
            (s.targetMemberId && m.id === s.targetMemberId) ||
            m.name === s.targetName || 
            resolveCanonicalUserName(m.name) === resolveCanonicalUserName(s.targetName)
          );
          return target ? target.roleKey === 'professora' : (!s.className || !s.className.toLowerCase().includes('coord'));
        });
      } else {
        return [];
      }
    }

    function isDesktopViewport() {
      return typeof window === 'undefined' ? true : window.innerWidth >= 900;
    }

    function areSecondaryModulesActive() {
      return isDesktopViewport() && Boolean(appState && appState.desktopSecondaryModulesEnabled === true);
    }

    function syncSecondaryModulesToggleUI() {
      const desktop = isDesktopViewport();
      const active = areSecondaryModulesActive();

      const toggleBox = document.getElementById('desktopSecondaryModulesToggleBox');
      if (toggleBox) {
        toggleBox.style.display = desktop ? 'flex' : 'none';
      }

      const toggleBtn = document.getElementById('btnToggleDesktopSecondaryModules');
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
        toggleBtn.classList.toggle('is-active', active);
        toggleBtn.innerText = active ? 'Ativado' : 'Desativado';
      }

      const gestorBox = document.getElementById('roleBoxGestor');
      const supBox = document.getElementById('roleBoxSuprimentos');
      if (gestorBox) gestorBox.style.display = active ? 'block' : 'none';
      if (supBox) supBox.style.display = active ? 'block' : 'none';

      const formadorDesc = document.getElementById('roleBoxFormadorDesc');
      if (formadorDesc) {
        formadorDesc.innerText = active
          ? 'Acompanhamento comparativo do polo e avaliação direta das Coordenadoras sob sua supervisão.'
          : 'Painel comparativo das escolas e coordenadoras do seu polo, evolução longitudinal e encaminhamentos formativos.';
      }

      document.querySelectorAll('#modalLoginScreen [data-secondary-module="true"]').forEach(btn => {
        btn.style.display = active ? 'flex' : 'none';
      });
    }

    function toggleDesktopSecondaryModules(forceState = null) {
      if (!isDesktopViewport()) {
        appState.desktopSecondaryModulesEnabled = false;
        syncSecondaryModulesToggleUI();
        if (typeof showToast === 'function') {
          showToast('Módulos secundários ficam disponíveis apenas no computador.');
        }
        return false;
      }

      const nextState = (typeof forceState === 'boolean')
        ? forceState
        : !(appState.desktopSecondaryModulesEnabled === true);
      appState.desktopSecondaryModulesEnabled = nextState;

      const curUser = getCurrentUser();
      if (!nextState && curUser && (curUser.roleKey === 'gestor' || curUser.roleKey === 'suprimentos')) {
        appState.currentUserKey = 'helena';
      }

      saveState();
      syncSecondaryModulesToggleUI();
      applyUserRoleUI();

      if (!nextState && document.getElementById('screenInsumos')?.classList.contains('active')) {
        navigateToTab('home');
      } else if (document.getElementById('screenIndicators')?.classList.contains('active') && typeof renderIndicatorsScreen === 'function') {
        renderIndicatorsScreen();
      } else if (document.getElementById('screenHome')?.classList.contains('active') && typeof renderHomeScreen === 'function') {
        renderHomeScreen();
      } else if (document.getElementById('screenRefDocs')?.classList.contains('active') && typeof renderRefDocsScreen === 'function') {
        renderRefDocsScreen();
      }

      if (typeof showToast === 'function' && forceState === null) {
        showToast(nextState
          ? 'Módulos secundários liberados nesta sessão de computador.'
          : 'Módulos secundários ocultos. Interface focada no instrumento único.');
      }
      return nextState;
    }

    if (typeof window !== 'undefined' && !window.__sertaoViewportListenerAdded) {
      window.__sertaoViewportListenerAdded = true;
      let resizeTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          syncSecondaryModulesToggleUI();
          const u = getCurrentUser();
          if (u && !areSecondaryModulesActive() && (u.roleKey === 'gestor' || u.roleKey === 'suprimentos')) {
            appState.currentUserKey = 'helena';
            applyUserRoleUI();
            navigateToTab('home');
          }
        }, 200);
      });
    }

    function openRoleModal() {
      syncSecondaryModulesToggleUI();
      document.getElementById('modalRole').classList.add('active');
      document.querySelectorAll('#modalRole .level-box').forEach(b => b.classList.remove('selected'));
      const u = getCurrentUser();
      if (u.roleKey === 'coordenador') document.getElementById('roleBoxCoord')?.classList.add('selected');
      if (u.roleKey === 'formador') document.getElementById('roleBoxFormador')?.classList.add('selected');
      if (isNucleoEI(u)) document.getElementById('roleBoxTecnico')?.classList.add('selected');
      if (u.roleKey === 'gestor') document.getElementById('roleBoxGestor')?.classList.add('selected');
      if (u.roleKey === 'suprimentos') document.getElementById('roleBoxSuprimentos')?.classList.add('selected');
    }
    function closeRoleModal() {
      document.getElementById('modalRole').classList.remove('active');
    }

    function selectUserAccount(userKey) {
      appState.currentUserKey = userKey;
      closeRoleModal();
      const indUnit = document.getElementById('indicatorsUnitFilter');
      if (indUnit) indUnit.value = 'ALL';
      const indMember = document.getElementById('indicatorsMemberFilter');
      if (indMember) indMember.value = 'ALL';
      
      // Limpeza de caches de seletores de tela
      const schoolFilterSelect = document.getElementById('classesFilterSchool');
      if (schoolFilterSelect) delete schoolFilterSelect.dataset.populatedFor;
      
      applyUserRoleUI();
      saveState();
      
      // Re-renderização reativa das telas ativas
      if (document.getElementById('screenIndicators')?.classList.contains('active')) {
        renderIndicatorsScreen();
      }
      if (document.getElementById('screenClasses')?.classList.contains('active')) {
        renderClassesScreen();
      }
      if (document.getElementById('screenSchedule')?.classList.contains('active')) {
        renderScheduleScreen();
      }
      if (document.getElementById('screenInsumos')?.classList.contains('active') && typeof renderInsumosScreen === 'function') {
        renderInsumosScreen();
      }

      const activeUsr = getCurrentUser();
      if (activeUsr && (activeUsr.roleKey === 'gestor' || activeUsr.roleKey === 'suprimentos')) {
        navigateToTab('insumos');
      } else {
        navigateToTab('home');
      }
      showToast(`Sessão ativa: ${activeUsr.name} (${activeUsr.roleTitle})`);
    }

    function openProfileModal() {
      const u = getCurrentUser();
      document.getElementById('userProfileName').innerText = u.name;
      document.getElementById('userProfileRoleDesc').innerText = `Cargo: ${u.roleTitle}`;
      
      const emailEl = document.getElementById('userProfileEmail');
      if (emailEl) {
        emailEl.innerText = u.email ? `E-mail: ${u.email}` : 'Sem e-mail vinculado';
      }
      
      document.getElementById('userProfileSchool').innerText = u.school;
      document.getElementById('userProfileAvatar').innerText = u.avatarText;

      document.getElementById('modalProfile').classList.add('active');
    }
    function closeProfileModal() {
      document.getElementById('modalProfile').classList.remove('active');
    }

    function executeLogout() {
      closeProfileModal();
      appState.currentUserKey = null;
      saveState();

      // Reset visual imediato da interface de fundo
      const headerRoleText = document.getElementById('headerRoleText');
      if (headerRoleText) headerRoleText.innerText = 'Desconectado';
      const headerAvatarBtn = document.getElementById('headerAvatarBtn');
      if (headerAvatarBtn) headerAvatarBtn.innerText = '--';
      const homeGreeting = document.getElementById('homeGreeting');
      if (homeGreeting) homeGreeting.innerText = 'Bem-vindo(a)';
      const homeSubGreeting = document.getElementById('homeSubGreeting');
      if (homeSubGreeting) homeSubGreeting.innerText = 'Faça login para continuar';
      const scopeTitle = document.getElementById('roleScopeTitle');
      if (scopeTitle) scopeTitle.innerText = 'Identificação necessária:';
      const scopeDesc = document.getElementById('roleScopeDesc');
      if (scopeDesc) scopeDesc.innerText = 'Por favor, autentique-se para visualizar suas informações.';

      const deskTabHomeLabel = document.getElementById('deskTabHomeLabel');
      if (deskTabHomeLabel) deskTabHomeLabel.innerText = 'Início';
      const heroBtn = document.getElementById('btnNewObsHero');
      if (heroBtn) heroBtn.style.display = 'none';
      const homeStandardView = document.getElementById('homeStandardView');
      if (homeStandardView) homeStandardView.classList.remove('is-coordinator-home');
      const coordHomeHub = document.getElementById('coordinatorHomeHub');
      if (coordHomeHub) coordHomeHub.style.display = 'none';
      const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
      if (coordSchedBtn) coordSchedBtn.style.display = 'none';
      const formNewNoteBtn = document.getElementById('btnFormadoraNewNoteHero');
      if (formNewNoteBtn) formNewNoteBtn.style.display = 'none';
      const formCompareBtn = document.getElementById('btnFormadoraCompareHero');
      if (formCompareBtn) formCompareBtn.style.display = 'none';
      const coordHintEl = document.getElementById('homeCoordWelcomeHint');
      if (coordHintEl) coordHintEl.style.display = 'none';
      const coordSchedCountPill = document.getElementById('btnCoordScheduleCountPill');
      if (coordSchedCountPill) {
        coordSchedCountPill.innerText = '0';
        coordSchedCountPill.style.display = 'none';
      }
      if (typeof closeHomeSchedulesModal === 'function') closeHomeSchedulesModal();
      const scheduleNavTab = document.getElementById('deskTabSchedule');
      if (scheduleNavTab) scheduleNavTab.style.display = 'none';
      const homeScheduleBanner = document.getElementById('homeScheduleBanner');
      if (homeScheduleBanner) homeScheduleBanner.style.display = 'none';
      const homeDraftsContainer = document.getElementById('homeDraftsContainer');
      if (homeDraftsContainer) homeDraftsContainer.innerHTML = '';

      if (document.body) document.body.classList.remove('coord-home-no-tabbar');
      const mainTabbarLogout = document.getElementById('mainMobileTabbar') || document.querySelector('.mobile-tabbar');
      if (mainTabbarLogout) mainTabbarLogout.style.display = '';

      document.getElementById('modalLoginScreen').classList.add('active');
    }

    function showRegisterForm() {
      document.getElementById('modalLoginScreen').classList.remove('active');
      document.getElementById('modalRegisterScreen').classList.add('active');
    }

    function hideRegisterForm() {
      document.getElementById('modalRegisterScreen').classList.remove('active');
      document.getElementById('modalLoginScreen').classList.add('active');
    }

    function handleRegisterSubmit(event) {
      event.preventDefault();
      const name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim().toLowerCase();
      const password = document.getElementById('regPassword').value;
      const roleKey = 'pendente';
      
      // Verifica se algum usuário no USERS_DB já possui o e-mail informado
      const emailExists = Object.values(USERS_DB).some(user => user.email && user.email.toLowerCase() === email);

      if (emailExists) {
        alert("Você já possui uma conta com este e-mail.\n\nCaso a tenha esquecido, feche esta tela e aperte em 'Esqueceu a senha?'.");
        return;
      }

      const newKey = 'user_' + Date.now();
      
      let roleTitle = 'Acesso Pendente';
      let avatarText = name.substring(0, 2).toUpperCase();

      const newUser = {
        id: newKey,
        email: email,
        password: password,
        name: name,
        roleKey: roleKey,
        roleTitle: roleTitle,
        avatarText: avatarText,
        school: 'Aguardando Definição',
        supervisor: 'Aguardando Definição'
      };

      if (!appState.customUsers) appState.customUsers = {};
      
      // Adiciona na Base de Autenticação e no Estado de Usuários Salvos
      appState.customUsers[newKey] = newUser;
      USERS_DB[newKey] = newUser;
      
      // Adiciona na Lista de Profissionais/Membros Visíveis no App
      if(!appState.teamMembers) appState.teamMembers = [];
      appState.teamMembers.push({
        id: newKey,
        name: name,
        roleKey: roleKey,
        roleTitle: roleTitle,
        school: 'Aguardando Definição',
        supervisor: 'Aguardando Definição',
        email: email,
        avatarText: avatarText
      });
      
      saveState();
      
      alert('Conta criada com sucesso! Faça login.');
      hideRegisterForm();
      document.getElementById('registerForm').reset();
    }

    function fillSandboxLogin(email) {
      const emailEl = document.getElementById('loginEmail');
      const passEl = document.getElementById('loginPassword');
      if (emailEl) emailEl.value = email;
      if (passEl) passEl.value = '123456';
    }

    function handleLoginSubmit(event) {
      event.preventDefault();
      const email = document.getElementById('loginEmail').value.trim().toLowerCase();
      const password = document.getElementById('loginPassword').value;
      const errorBox = document.getElementById('loginError');
      
      // Busca o usuário pelo e-mail na base unificada
      const userKey = Object.keys(USERS_DB).find(key => USERS_DB[key].email === email);
      const record = userKey ? USERS_DB[userKey] : null;
      
      if (record && record.password === password) {
        // Sucesso
        errorBox.style.display = 'none';
        document.getElementById('loginForm').reset();
        authenticateUser(record.id);
      } else {
        // Falha
        errorBox.style.display = 'block';
        document.getElementById('loginPassword').value = '';
        document.getElementById('loginPassword').focus();
      }
    }

    function authenticateUser(userKey) {
      appState.currentUserKey = userKey;
      saveState();

      const user = USERS_DB[userKey];

      // Verifica se o usuário precisa trocar a senha provisória
      if (user && user.mustChangePassword) {
        document.getElementById('modalLoginScreen').classList.remove('active');
        openChangePasswordModal();
        return;
      }

      document.getElementById('modalLoginScreen').classList.remove('active');
      applyUserRoleUI();
      const loggedAuthUser = getCurrentUser();
      if (loggedAuthUser && (loggedAuthUser.roleKey === 'gestor' || loggedAuthUser.roleKey === 'suprimentos')) {
        navigateToTab('insumos');
      } else {
        navigateToTab('home');
      }
      showToast(`Bem-vindo(a), ${loggedAuthUser.name}!`);
    }

    function openChangePasswordModal() {
      document.getElementById('changePwError').style.display = 'none';
      document.getElementById('changePasswordForm').reset();
      document.getElementById('modalChangePassword').classList.add('active');
    }

    function handleChangePasswordSubmit(event) {
      event.preventDefault();
      const newPw = document.getElementById('newPwInput').value;
      const confirmPw = document.getElementById('confirmPwInput').value;
      const errorBox = document.getElementById('changePwError');

      // Validação 1: Tamanho mínimo
      if (newPw.length < 6) {
        errorBox.innerText = 'A senha deve ter no mínimo 6 caracteres.';
        errorBox.style.display = 'block';
        return;
      }

      // Validação 2: Senhas coincidem
      if (newPw !== confirmPw) {
        errorBox.innerText = 'As senhas não coincidem. Tente novamente.';
        errorBox.style.display = 'block';
        document.getElementById('confirmPwInput').value = '';
        document.getElementById('confirmPwInput').focus();
        return;
      }

      // Atualizar a senha no USERS_DB
      const userKey = appState.currentUserKey;
      if (!userKey || !USERS_DB[userKey]) {
        errorBox.innerText = 'Erro interno: usuário não identificado.';
        errorBox.style.display = 'block';
        return;
      }

      // Persistir nova senha em todas as fontes de dados
      USERS_DB[userKey].password = newPw;
      USERS_DB[userKey].mustChangePassword = false;

      if (appState.customUsers && appState.customUsers[userKey]) {
        appState.customUsers[userKey].password = newPw;
        appState.customUsers[userKey].mustChangePassword = false;
      }

      // Sincronizar também com teamMembers (se tiver o campo password)
      const teamMember = appState.teamMembers.find(m => m.id === userKey);
      if (teamMember) {
        teamMember.password = newPw;
        teamMember.mustChangePassword = false;
      }

      saveState();

      // Fechar modal e prosseguir com o fluxo normal de autenticação
      document.getElementById('modalChangePassword').classList.remove('active');
      applyUserRoleUI();
      const pwChangedUser = getCurrentUser();
      if (pwChangedUser && (pwChangedUser.roleKey === 'gestor' || pwChangedUser.roleKey === 'suprimentos')) {
        navigateToTab('insumos');
      } else {
        navigateToTab('home');
      }
      showToast(`Senha redefinida com sucesso! Bem-vindo(a), ${pwChangedUser.name}!`);
    }

    function applyUserRoleUI() {
      const user = getCurrentUser();
      if (!user || !user.roleKey) {
        executeLogout();
        return;
      }

      const secondaryOn = areSecondaryModulesActive();
      if (!secondaryOn && (user.roleKey === 'gestor' || user.roleKey === 'suprimentos')) {
        appState.currentUserKey = 'helena';
        return applyUserRoleUI();
      }
      
      document.getElementById('headerRoleText').innerText = user.isSandbox ? `${user.roleTitle} · Sandbox` : user.roleTitle;
      document.getElementById('headerAvatarBtn').innerText = user.avatarText;
      const firstName = (user.name || '').trim().split(/\s+/)[0] || user.name || 'Educador(a)';
      const homeGreetingEl = document.getElementById('homeGreeting');
      if (homeGreetingEl) homeGreetingEl.innerText = `Olá, ${firstName}!`;
      const homeSubGreetingEl = document.getElementById('homeSubGreeting');
      if (homeSubGreetingEl) {
        const showUnitInNavbar = ['coordenador', 'formador', 'professora', 'gestor'].includes(user.roleKey);
        homeSubGreetingEl.innerText = (showUnitInNavbar && user.school) ? user.school : 'Supervisão Pedagógica';
      }
      const homeCyclePillEl = document.getElementById('homeCyclePill');
      if (homeCyclePillEl) {
        const curBim = (typeof getCurrentSchoolBimester === 'function')
          ? getCurrentSchoolBimester().replace(' Bimestre', ' Bim').replace('ºº', 'º')
          : '';
        const curYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
        const pillText = curBim ? `${curBim} · ${curYear}` : `${curYear}`;
        homeCyclePillEl.innerText = pillText;
        homeCyclePillEl.style.display = 'inline-flex';
      }

      const unitsNavTab = document.getElementById('deskTabUnits');
      const teamNavTab = document.getElementById('deskTabTeam');
      const adminNavTab = document.getElementById('deskTabAdmin');
      const deskTabHome = document.getElementById('deskTabHome');
      const deskTabHomeLabel = document.getElementById('deskTabHomeLabel');
      const deskTabDiag = document.getElementById('deskTabDiag');
      const deskTabDiagLabel = document.getElementById('deskTabDiagLabel');
      const deskTabNotes = document.getElementById('deskTabNotes');
      const deskTabNotesLabel = document.getElementById('deskTabNotesLabel');
      const deskTabRefDocs = document.getElementById('deskTabRefDocs');
      const deskTabInsumos = document.getElementById('deskTabInsumos');
      const deskTabSupportFeedback = document.getElementById('deskTabSupportFeedback');
      const mobTabHome = document.getElementById('mobTabHome');
      const mobTabDiag = document.getElementById('mobTabDiag');
      const mobTabInsumos = document.getElementById('mobTabInsumos');
      const mobMenuInsumosBtn = document.getElementById('mobMenuInsumosBtn');
      const heroBtn = document.getElementById('btnNewObsHero');
      const heroBtnText = document.getElementById('btnNewObsText');
      const roleFilterGroup = document.getElementById('histFilterRoleGroup');
      const scheduleNavTab = document.getElementById('deskTabSchedule');
      const histNavTab = document.getElementById('deskTabHist');
      const mobMenuHistBtn = document.getElementById('mobMenuHistBtn');
      const homeDraftsHeader = document.getElementById('homeDraftsHeader');
      const homeDraftsContainer = document.getElementById('homeDraftsContainer');
      const homeScheduleBanner = document.getElementById('homeScheduleBanner');

      const scopeTitle = document.getElementById('roleScopeTitle');
      const scopeDesc = document.getElementById('roleScopeDesc');
      const indicatorsTargetFilter = document.getElementById('indicatorsTargetTypeFilter');
      const indicatorsTargetBadge = document.getElementById('indicatorsTargetTypeBadge');

      // Global Reset visibility
      if (unitsNavTab) unitsNavTab.style.display = 'none';
      if (teamNavTab) teamNavTab.style.display = 'none';
      if (adminNavTab) adminNavTab.style.display = 'none';
      if (deskTabHome) deskTabHome.style.display = 'flex';
      if (deskTabDiag) deskTabDiag.style.display = 'flex';
      if (deskTabDiagLabel) deskTabDiagLabel.innerText = 'Painel & Indicadores';
      if (deskTabNotes) deskTabNotes.style.display = 'flex';
      if (deskTabNotesLabel) deskTabNotesLabel.innerText = 'Registros Formativos';
      if (deskTabRefDocs) deskTabRefDocs.style.display = 'flex';
      if (deskTabInsumos) deskTabInsumos.style.display = 'none';
      if (deskTabSupportFeedback) deskTabSupportFeedback.style.display = 'none';
      if (mobTabHome) mobTabHome.style.display = 'flex';
      if (mobTabDiag) mobTabDiag.style.display = 'flex';
      if (mobTabInsumos) mobTabInsumos.style.display = 'none';
      if (mobMenuInsumosBtn) mobMenuInsumosBtn.style.display = 'none';
      if (heroBtn) heroBtn.style.display = 'none';
      const homeStandardView = document.getElementById('homeStandardView');
      const coordHomeHub = document.getElementById('coordinatorHomeHub');
      const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
      const coordHintEl = document.getElementById('homeCoordWelcomeHint');
      if (homeStandardView) homeStandardView.classList.remove('is-coordinator-home');
      if (coordHomeHub) coordHomeHub.style.display = 'none';
      if (coordSchedBtn) coordSchedBtn.style.display = 'none';
      const formNewNoteBtn = document.getElementById('btnFormadoraNewNoteHero');
      if (formNewNoteBtn) formNewNoteBtn.style.display = 'none';
      const formCompareBtn = document.getElementById('btnFormadoraCompareHero');
      if (formCompareBtn) formCompareBtn.style.display = 'none';
      if (coordHintEl) coordHintEl.style.display = 'none';
      const coordSchedCountPill = document.getElementById('btnCoordScheduleCountPill');
      if (coordSchedCountPill) {
        coordSchedCountPill.innerText = '0';
        coordSchedCountPill.style.display = 'none';
      }
      if (typeof closeHomeSchedulesModal === 'function') closeHomeSchedulesModal();
      if (roleFilterGroup) roleFilterGroup.style.display = 'none';
      if (indicatorsTargetFilter) indicatorsTargetFilter.style.display = 'inline-block';
      if (indicatorsTargetBadge) indicatorsTargetBadge.style.display = 'none';
      if (deskTabHomeLabel) deskTabHomeLabel.innerText = "Início";

      // Reset visibility for these before applying rules
      if (scheduleNavTab) scheduleNavTab.style.display = 'flex';
      if (histNavTab) histNavTab.style.display = 'flex';
      if (mobMenuHistBtn) mobMenuHistBtn.style.display = 'flex';
      if (homeScheduleBanner) homeScheduleBanner.style.display = 'none';
      if (homeDraftsHeader) homeDraftsHeader.style.display = 'block';
      if (homeDraftsContainer) {
        homeDraftsContainer.style.display = 'flex';
        homeDraftsContainer.style.flexDirection = 'column';
      }

      if (user.roleKey === 'coordenador') {
        const pedagTabClassesEl = document.getElementById('pedagTabClasses');
        if (pedagTabClassesEl) pedagTabClassesEl.style.display = 'inline-flex';
        if (scopeTitle) scopeTitle.innerText = 'Coordenação Pedagógica:';
        if (scopeDesc) scopeDesc.innerText = `Você avalia as professoras da sua Unidade Escolar (${user.school}). Seus rascunhos são estritamente privados.`;
        if (unitsNavTab) unitsNavTab.style.display = 'none';
        if (teamNavTab) teamNavTab.style.display = 'none';
        if (adminNavTab) adminNavTab.style.display = 'none';
        if (scheduleNavTab) scheduleNavTab.style.display = 'none';
        if (deskTabNotes) deskTabNotes.style.display = 'none';
        if (deskTabRefDocs) deskTabRefDocs.style.display = 'none';
        if (deskTabSupportFeedback) deskTabSupportFeedback.style.display = 'flex';
        if (deskTabDiagLabel) deskTabDiagLabel.innerText = 'Dados';
        if (deskTabNotesLabel) deskTabNotesLabel.innerText = 'Ocorrências';
        roleFilterGroup.style.display = 'none';
        const targetTypeWrapper = document.getElementById('indicatorsTargetTypeWrapper');
        if (targetTypeWrapper) targetTypeWrapper.style.display = 'none';
        if (indicatorsTargetFilter) {
          indicatorsTargetFilter.value = 'professora';
          indicatorsTargetFilter.style.display = 'none';
        }
        if (indicatorsTargetBadge) {
          indicatorsTargetBadge.style.display = 'none';
        }
        if (deskTabHomeLabel) deskTabHomeLabel.innerText = "Início";
        heroBtn.style.display = 'inline-flex';
        heroBtnText.innerText = 'Nova observação';
        if (homeStandardView) homeStandardView.classList.add('is-coordinator-home');
        if (coordHomeHub) coordHomeHub.style.display = 'block';
        if (coordSchedBtn) coordSchedBtn.style.display = 'inline-flex';
        if (coordHintEl) coordHintEl.style.display = 'block';
      } else if (user.roleKey === 'formador') {
        if (scopeTitle) scopeTitle.innerText = 'Formadora Pedagógica:';
        if (scopeDesc) {
          scopeDesc.innerText = secondaryOn
            ? 'Acompanhamento formativo, comparativos do polo e supervisão pedagógica.'
            : 'Acompanhamento comparativo das escolas e coordenadoras do polo e encaminhamentos formativos.';
        }
        if (unitsNavTab) unitsNavTab.style.display = 'none';
        if (teamNavTab) teamNavTab.style.display = 'none';
        if (adminNavTab) adminNavTab.style.display = 'none';
        if (deskTabInsumos) deskTabInsumos.style.display = secondaryOn ? 'flex' : 'none';
        if (mobMenuInsumosBtn) mobMenuInsumosBtn.style.display = secondaryOn ? 'flex' : 'none';
        if (scheduleNavTab) scheduleNavTab.style.display = secondaryOn ? 'flex' : 'none';
        if (histNavTab) histNavTab.style.display = secondaryOn ? 'flex' : 'none';
        if (mobMenuHistBtn) mobMenuHistBtn.style.display = secondaryOn ? 'flex' : 'none';
        if (deskTabNotesLabel) deskTabNotesLabel.innerText = secondaryOn ? 'Registros Formativos' : 'Encaminhamentos';
        if (roleFilterGroup) roleFilterGroup.style.display = secondaryOn ? 'block' : 'none';
        const targetTypeWrapper = document.getElementById('indicatorsTargetTypeWrapper');
        if (targetTypeWrapper) targetTypeWrapper.style.display = secondaryOn ? 'flex' : 'none';
        if (indicatorsTargetFilter) {
          indicatorsTargetFilter.style.display = secondaryOn ? 'inline-block' : 'none';
          if (!secondaryOn) {
            indicatorsTargetFilter.value = 'professora';
          } else if (!indicatorsTargetFilter.dataset.userSelectedRole || indicatorsTargetFilter.dataset.userSelectedRole !== user.email) {
            indicatorsTargetFilter.value = 'professora';
            indicatorsTargetFilter.dataset.userSelectedRole = user.email;
          }
        }
        if (indicatorsTargetBadge) indicatorsTargetBadge.style.display = 'none';
        if (deskTabHomeLabel) deskTabHomeLabel.innerText = secondaryOn ? "Início" : "Meu Polo";
        if (deskTabDiagLabel) deskTabDiagLabel.innerText = 'Dados';
        if (heroBtn) heroBtn.style.display = secondaryOn ? 'inline-flex' : 'none';
        if (heroBtnText) heroBtnText.innerText = 'Avaliar coordenação';
        if (homeStandardView) homeStandardView.classList.add('is-coordinator-home');
        if (coordHomeHub) coordHomeHub.style.display = 'block';
        if (coordHintEl) coordHintEl.style.display = 'block';
        if (formNewNoteBtn) formNewNoteBtn.style.display = 'inline-flex';
        if (formCompareBtn) formCompareBtn.style.display = 'inline-flex';
      } else if (isNucleoEI(user)) {
        if (scopeTitle) scopeTitle.innerText = 'Coordenadora do Núcleo de EI:';
        if (scopeDesc) scopeDesc.innerText = `Governança global da rede municipal SerTão Criança. Acesso onisciente a todas as 32 UEs, consolidados municipais, gestão de polos, atribuição de formadores e rubricas.`;
        if (deskTabHomeLabel) deskTabHomeLabel.innerText = "Gestão Pedagógica";
        if (unitsNavTab) unitsNavTab.style.display = 'none';
        if (teamNavTab) teamNavTab.style.display = 'none';
        if (adminNavTab) adminNavTab.style.display = 'flex';
        if (deskTabInsumos) deskTabInsumos.style.display = secondaryOn ? 'flex' : 'none';
        if (mobMenuInsumosBtn) mobMenuInsumosBtn.style.display = secondaryOn ? 'flex' : 'none';

        // Ocultação da aba Histórico no cabeçalho desktop e no menu drawer mobile
        if (histNavTab) histNavTab.style.display = 'none';
        if (mobMenuHistBtn) mobMenuHistBtn.style.display = 'none';

        const targetTypeWrapper = document.getElementById('indicatorsTargetTypeWrapper');
        if (targetTypeWrapper) targetTypeWrapper.style.display = secondaryOn ? 'flex' : 'none';
        roleFilterGroup.style.display = secondaryOn ? 'block' : 'none';
        if (indicatorsTargetFilter) {
          indicatorsTargetFilter.style.display = secondaryOn ? 'inline-block' : 'none';
          if (!secondaryOn) indicatorsTargetFilter.value = 'professora';
        }
        if (indicatorsTargetBadge) indicatorsTargetBadge.style.display = 'none';
        heroBtn.style.display = 'none';
        
        if (scheduleNavTab) scheduleNavTab.style.display = 'none';
        if (homeScheduleBanner) homeScheduleBanner.style.display = 'none';
        if (homeDraftsHeader) homeDraftsHeader.style.display = 'none';
        if (homeDraftsContainer) homeDraftsContainer.style.display = 'none';

        // Redirecionamento defensivo caso o usuário estivesse na tela de Histórico
        if (document.getElementById('screenHistory')?.classList.contains('active')) {
          navigateToTab('home');
        }
      } else if (user.roleKey === 'gestor' || user.roleKey === 'suprimentos') {
        if (scopeTitle) scopeTitle.innerText = user.roleKey === 'gestor' ? 'Gestor(a) Escolar:' : 'Setor de Suprimentos (SEMED):';
        if (scopeDesc) scopeDesc.innerText = user.roleKey === 'gestor'
          ? `Diagnóstico de infraestrutura, resolução via PDDE e solicitações centralizadas de ${user.school}.`
          : 'Atendimento centralizado das demandas de infraestrutura e insumos das Unidades Escolares.';
        if (deskTabHome) deskTabHome.style.display = 'none';
        if (deskTabDiag) deskTabDiag.style.display = 'none';
        if (deskTabNotes) deskTabNotes.style.display = 'none';
        if (deskTabRefDocs) deskTabRefDocs.style.display = 'none';
        if (deskTabSupportFeedback) deskTabSupportFeedback.style.display = 'none';
        if (deskTabInsumos) deskTabInsumos.style.display = 'flex';
        if (mobTabHome) mobTabHome.style.display = 'none';
        if (mobTabDiag) mobTabDiag.style.display = 'none';
        if (mobTabInsumos) mobTabInsumos.style.display = 'flex';
        if (unitsNavTab) unitsNavTab.style.display = 'none';
        if (teamNavTab) teamNavTab.style.display = 'none';
        if (adminNavTab) adminNavTab.style.display = 'none';
        if (histNavTab) histNavTab.style.display = 'none';
        if (mobMenuHistBtn) mobMenuHistBtn.style.display = 'none';
        if (roleFilterGroup) roleFilterGroup.style.display = 'none';
        if (indicatorsTargetFilter) indicatorsTargetFilter.style.display = 'none';
        if (indicatorsTargetBadge) indicatorsTargetBadge.style.display = 'none';
        if (heroBtn) heroBtn.style.display = 'none';
      const homeStandardView = document.getElementById('homeStandardView');
      const coordHomeHub = document.getElementById('coordinatorHomeHub');
      const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
      const coordHintEl = document.getElementById('homeCoordWelcomeHint');
      if (homeStandardView) homeStandardView.classList.remove('is-coordinator-home');
      if (coordHomeHub) coordHomeHub.style.display = 'none';
      if (coordSchedBtn) coordSchedBtn.style.display = 'none';
      const formNewNoteBtn = document.getElementById('btnFormadoraNewNoteHero');
      if (formNewNoteBtn) formNewNoteBtn.style.display = 'none';
      const formCompareBtn = document.getElementById('btnFormadoraCompareHero');
      if (formCompareBtn) formCompareBtn.style.display = 'none';
      if (coordHintEl) coordHintEl.style.display = 'none';
      const coordSchedCountPill = document.getElementById('btnCoordScheduleCountPill');
      if (coordSchedCountPill) {
        coordSchedCountPill.innerText = '0';
        coordSchedCountPill.style.display = 'none';
      }
      if (typeof closeHomeSchedulesModal === 'function') closeHomeSchedulesModal();
        if (scheduleNavTab) scheduleNavTab.style.display = 'none';
        if (homeScheduleBanner) homeScheduleBanner.style.display = 'none';
        if (homeDraftsHeader) homeDraftsHeader.style.display = 'none';
        if (homeDraftsContainer) homeDraftsContainer.style.display = 'none';
      } else if (user.roleKey === 'pendente') {
        if (scopeTitle) scopeTitle.innerText = 'Acesso Pendente:';
        if (scopeDesc) scopeDesc.innerText = 'Sua conta foi criada e está aguardando liberação de acesso pela Coordenadora do Núcleo de EI.';
        if (deskTabHomeLabel) deskTabHomeLabel.innerText = "Início";
        if (unitsNavTab) unitsNavTab.style.display = 'none';
        if (teamNavTab) teamNavTab.style.display = 'none';
        if (adminNavTab) adminNavTab.style.display = 'none';
        if (histNavTab) histNavTab.style.display = 'none';
        if (mobMenuHistBtn) mobMenuHistBtn.style.display = 'none';
        roleFilterGroup.style.display = 'none';
        if (indicatorsTargetFilter) indicatorsTargetFilter.style.display = 'none';
        if (indicatorsTargetBadge) indicatorsTargetBadge.style.display = 'none';
        heroBtn.style.display = 'none';
        
        if (scheduleNavTab) scheduleNavTab.style.display = 'none';
        if (homeScheduleBanner) homeScheduleBanner.style.display = 'none';
        if (homeDraftsHeader) homeDraftsHeader.style.display = 'none';
        if (homeDraftsContainer) homeDraftsContainer.style.display = 'none';
      } else if (user.roleKey === 'professora') {
        if (scopeTitle) scopeTitle.innerText = 'Docente:';
        if (scopeDesc) scopeDesc.innerText = 'Visualização do próprio painel e observações.';
        if (deskTabHomeLabel) deskTabHomeLabel.innerText = "Início";
        if (unitsNavTab) unitsNavTab.style.display = 'none';
        if (teamNavTab) teamNavTab.style.display = 'none';
        if (adminNavTab) adminNavTab.style.display = 'none';
        if (roleFilterGroup) roleFilterGroup.style.display = 'none';
        const targetTypeWrapper = document.getElementById('indicatorsTargetTypeWrapper');
        if (targetTypeWrapper) targetTypeWrapper.style.display = 'none';
        if (indicatorsTargetFilter) {
          indicatorsTargetFilter.value = 'professora';
          indicatorsTargetFilter.style.display = 'none';
        }
        if (indicatorsTargetBadge) {
          indicatorsTargetBadge.style.display = 'none';
        }
        if (heroBtn) heroBtn.style.display = 'none';
      const homeStandardView = document.getElementById('homeStandardView');
      const coordHomeHub = document.getElementById('coordinatorHomeHub');
      const coordSchedBtn = document.getElementById('btnCoordScheduleObs');
      const coordHintEl = document.getElementById('homeCoordWelcomeHint');
      if (homeStandardView) homeStandardView.classList.remove('is-coordinator-home');
      if (coordHomeHub) coordHomeHub.style.display = 'none';
      if (coordSchedBtn) coordSchedBtn.style.display = 'none';
      const formNewNoteBtn = document.getElementById('btnFormadoraNewNoteHero');
      if (formNewNoteBtn) formNewNoteBtn.style.display = 'none';
      const formCompareBtn = document.getElementById('btnFormadoraCompareHero');
      if (formCompareBtn) formCompareBtn.style.display = 'none';
      if (coordHintEl) coordHintEl.style.display = 'none';
      const coordSchedCountPill = document.getElementById('btnCoordScheduleCountPill');
      if (coordSchedCountPill) {
        coordSchedCountPill.innerText = '0';
        coordSchedCountPill.style.display = 'none';
      }
      if (typeof closeHomeSchedulesModal === 'function') closeHomeSchedulesModal();
        
        if (scheduleNavTab) scheduleNavTab.style.display = 'none';
        if (homeScheduleBanner) homeScheduleBanner.style.display = 'none';
        if (homeDraftsHeader) homeDraftsHeader.style.display = 'none';
        if (homeDraftsContainer) homeDraftsContainer.style.display = 'none';
      }

      const mobRubricsBtn = document.getElementById('mobMenuRubricsBtn');
      if (mobRubricsBtn) mobRubricsBtn.style.display = isNucleoEI(user) ? 'flex' : 'none';

      // Pilar 14: Governança Operacional Descentralizada & SSOT Única
      const opNavTab = document.getElementById('deskTabOpManagement');
      const opNavLabel = document.getElementById('deskTabOpManagementLabel');
      const homeOpCard = document.getElementById('homeOpManagementCard');
      const homeOpTitle = document.getElementById('homeOpManagementTitle');
      const homeOpSubtitle = document.getElementById('homeOpManagementSubtitle');
      const homeOpBtn = document.getElementById('homeOpManagementBtn');
      const mobMenuOpBtn = document.getElementById('mobMenuOpManagementBtn');
      const mobMenuOpText = document.getElementById('mobMenuOpManagementText');

      const pedagUnitsLabel = document.getElementById('pedagTabUnitsLabel');
      const pedagClassesLabel = document.getElementById('pedagTabClassesLabel');
      const pedagTeamLabel = document.getElementById('pedagTabTeamLabel');
      const pedagExportsTab = document.getElementById('pedagTabExports');
      const pedagExportsView = document.getElementById('pedagViewExports');
      const homeGestaoActionsCentral = document.getElementById('homeGestaoActionsCentral');
      const homeGestaoTitle = document.getElementById('homeGestaoTitle');
      const homeGestaoSubtitle = document.getElementById('homeGestaoSubtitle');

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
        if (pedagClassesLabel) pedagClassesLabel.innerHTML = '<span class="pedag-tab-full-text">Turmas & Regência</span><span class="pedag-tab-mobile-text">Turmas</span>';
        if (pedagTeamLabel) pedagTeamLabel.innerHTML = '<span class="pedag-tab-full-text">Docentes da UE</span><span class="pedag-tab-mobile-text">Docentes</span>';
        if (pedagExportsTab) pedagExportsTab.style.display = 'none';
        if (pedagExportsView) pedagExportsView.style.display = 'none';
        if (appState.currentPedagSubTab === 'exports') {
          appState.currentPedagSubTab = 'classes';
        }
        if (homeGestaoActionsCentral) homeGestaoActionsCentral.style.display = 'none';
        if (homeGestaoTitle) homeGestaoTitle.innerText = `Gestão da Unidade Escolar · ${user.school}`;
        if (homeGestaoSubtitle) {
          homeGestaoSubtitle.innerText = 'Administração autônoma de turmas, docentes e caracterização da escola.';
          homeGestaoSubtitle.style.display = 'block';
        }
      } else if (user.roleKey === 'formador') {
        if (opNavTab) {
          opNavTab.style.display = 'flex';
          if (opNavLabel) opNavLabel.innerText = 'Meu Polo';
        }
        if (homeOpCard) {
          homeOpCard.style.display = 'none';
        }
        if (mobMenuOpBtn) {
          mobMenuOpBtn.style.display = 'flex';
          if (mobMenuOpText) mobMenuOpText.innerText = 'Gestão do Polo Regional';
        }
        if (pedagUnitsLabel) pedagUnitsLabel.innerHTML = '<span class="pedag-tab-full-text">Escolas do Polo</span><span class="pedag-tab-mobile-text">Escolas</span>';
        if (pedagClassesLabel) pedagClassesLabel.innerHTML = '<span class="pedag-tab-full-text">Turmas do Polo</span><span class="pedag-tab-mobile-text">Turmas</span>';
        if (pedagTeamLabel) pedagTeamLabel.innerHTML = '<span class="pedag-tab-full-text">Coordenações Pedagógicas</span><span class="pedag-tab-mobile-text">Coordenações</span>';
        if (pedagExportsTab) pedagExportsTab.style.display = 'none';
        if (pedagExportsView) pedagExportsView.style.display = 'none';
        if (appState.currentPedagSubTab === 'exports') {
          appState.currentPedagSubTab = 'units';
        }
        if (homeGestaoActionsCentral) homeGestaoActionsCentral.style.display = 'none';
        if (homeGestaoTitle) homeGestaoTitle.innerText = `Gestão do Polo Regional · ${user.school}`;
        if (homeGestaoSubtitle) {
          homeGestaoSubtitle.innerText = 'Supervisão territorial das Unidades Escolares e gestão de coordenações.';
          homeGestaoSubtitle.style.display = 'block';
        }
      } else if (isNucleoEI(user)) {
        if (opNavTab) opNavTab.style.display = 'none';
        if (homeOpCard) homeOpCard.style.display = 'none';
        if (mobMenuOpBtn) {
          mobMenuOpBtn.style.display = 'flex';
          if (mobMenuOpText) mobMenuOpText.innerText = 'Gestão da Rede Municipal';
        }
        if (pedagUnitsLabel) pedagUnitsLabel.innerHTML = '<span class="pedag-tab-full-text">Unidades Escolares & Polos</span><span class="pedag-tab-mobile-text">Escolas & Polos</span>';
        // A Coordenadora do Núcleo de EI gerencia somente os polos; a tela de turmas da rede é retirada
        const pedagTabClassesEl = document.getElementById('pedagTabClasses');
        if (pedagTabClassesEl) pedagTabClassesEl.style.display = 'none';
        if (pedagClassesLabel) pedagClassesLabel.innerHTML = '';
        if (pedagTeamLabel) pedagTeamLabel.innerHTML = '<span class="pedag-tab-full-text">Equipes & Servidores da Rede</span><span class="pedag-tab-mobile-text">Servidores</span>';
        if (pedagExportsTab) pedagExportsTab.style.display = 'block';
        if (homeGestaoActionsCentral) homeGestaoActionsCentral.style.display = 'flex';
        if (homeGestaoTitle) homeGestaoTitle.innerText = 'Gestão da Rede';
        if (homeGestaoSubtitle) {
          homeGestaoSubtitle.innerText = '';
          homeGestaoSubtitle.style.display = 'none';
        }
      } else {
        if (opNavTab) opNavTab.style.display = 'none';
        if (homeOpCard) homeOpCard.style.display = 'none';
        if (mobMenuOpBtn) mobMenuOpBtn.style.display = 'none';
      }

      const schoolShortcutsEl = document.getElementById('schoolQuickShortcuts');
      if (schoolShortcutsEl) {
        schoolShortcutsEl.style.display = user.roleKey === 'coordenador' ? 'flex' : 'none';
      }

      const mobTabSchedule = document.getElementById('mobTabSchedule');
      if (mobTabSchedule) {
        mobTabSchedule.style.display = (isNucleoEI(user) || user.roleKey === 'pendente' || user.roleKey === 'professora' || user.roleKey === 'gestor' || user.roleKey === 'suprimentos') ? 'none' : 'flex';
      }

      const notes = getScopedNotes();
      const activeNotes = notes.filter(n => !n.archived);
      const navNotesEl = document.getElementById('navNotesCount');
      if (navNotesEl) navNotesEl.innerText = activeNotes.length;

      // Gestão de Matrizes: botões de upload e restauração restritos estritamente à Coordenadora do Núcleo de EI
      const isTecnico = isNucleoEI(user);
      const adminTeacher = document.getElementById('adminRefDocsTeacher');
      const adminCoord = document.getElementById('adminRefDocsCoordinator');
      if (adminTeacher) adminTeacher.style.display = isTecnico ? 'flex' : 'none';
      if (adminCoord) adminCoord.style.display = isTecnico ? 'flex' : 'none';
      const adminTeacherModal = document.getElementById('adminRefDocsTeacherModal');
      const adminCoordModal = document.getElementById('adminRefDocsCoordinatorModal');
      if (adminTeacherModal) adminTeacherModal.style.display = isTecnico ? 'flex' : 'none';
      if (adminCoordModal) adminCoordModal.style.display = isTecnico ? 'flex' : 'none';

      // Ocultamento visual do instrumento secundário de Coordenadores em Matrizes PDF quando desabilitado
      const refDocCoordCard = document.getElementById('refDocCoordinatorCard');
      const refDocCoordModalCard = document.getElementById('refDocCoordinatorModalCard');
      const btnQuickRefCoord = document.getElementById('btnQuickRefCoordinator');
      if (refDocCoordCard) refDocCoordCard.style.display = secondaryOn ? 'flex' : 'none';
      if (refDocCoordModalCard) refDocCoordModalCard.style.display = secondaryOn ? 'flex' : 'none';
      if (btnQuickRefCoord) btnQuickRefCoord.style.display = secondaryOn ? 'inline-flex' : 'none';

      // Governança RBAC para criação de profissionais/usuários
      const btnNewTeacher = document.getElementById('btnNewTeacher');
      const btnNewUser = document.getElementById('btnNewUser');

      // Governança RBAC da Planilha Geral SSOT e Bloqueio de Importação Descentralizada
      const cardSSOT = document.getElementById('cardGeneralNetworkSSOT');
      const btnExportTeamCsv = document.getElementById('btnExportTeamCsv');
      const btnExportTeamJson = document.getElementById('btnExportTeamJson');
      const btnDownloadTeamCsv = document.getElementById('btnDownloadTeamCsv');
      const btnImportTeamCsv = document.getElementById('btnImportTeamCsv');
      const btnDownloadUnitsCsv = document.getElementById('btnDownloadUnitsCsv');
      const btnImportUnitsCsv = document.getElementById('btnImportUnitsCsv');

      if (user.roleKey === 'coordenador') {
        if (btnNewTeacher) btnNewTeacher.style.display = 'inline-flex';
        if (btnNewUser) btnNewUser.style.display = 'none'; // Coordenadora gerencia unicamente o corpo docente da escola
        if (cardSSOT) cardSSOT.style.display = 'none';
        if (btnExportTeamCsv) btnExportTeamCsv.style.display = 'none';
        if (btnExportTeamJson) btnExportTeamJson.style.display = 'none';
        if (btnDownloadTeamCsv) btnDownloadTeamCsv.style.display = 'none';
        if (btnImportTeamCsv) btnImportTeamCsv.style.display = 'none';
        if (btnDownloadUnitsCsv) btnDownloadUnitsCsv.style.display = 'none';
        if (btnImportUnitsCsv) btnImportUnitsCsv.style.display = 'none';
      } else if (user.roleKey === 'formador') {
        if (btnNewTeacher) btnNewTeacher.style.display = 'inline-flex';
        if (btnNewUser) btnNewUser.style.display = 'inline-flex';
        if (cardSSOT) cardSSOT.style.display = 'none';
        if (btnExportTeamCsv) btnExportTeamCsv.style.display = 'none';
        if (btnExportTeamJson) btnExportTeamJson.style.display = 'none';
        if (btnDownloadTeamCsv) btnDownloadTeamCsv.style.display = 'none';
        if (btnImportTeamCsv) btnImportTeamCsv.style.display = 'none';
        if (btnDownloadUnitsCsv) btnDownloadUnitsCsv.style.display = 'none';
        if (btnImportUnitsCsv) btnImportUnitsCsv.style.display = 'none';
      } else if (isNucleoEI(user)) {
        // Helena / Núcleo de EI / Administrador
        if (btnNewTeacher) btnNewTeacher.style.display = 'inline-flex';
        if (btnNewUser) btnNewUser.style.display = 'inline-flex';
        if (cardSSOT) cardSSOT.style.display = 'block';
        if (btnExportTeamCsv) btnExportTeamCsv.style.display = 'inline-flex';
        if (btnExportTeamJson) btnExportTeamJson.style.display = 'inline-flex';
        if (btnDownloadTeamCsv) btnDownloadTeamCsv.style.display = 'inline-flex';
        if (btnImportTeamCsv) btnImportTeamCsv.style.display = 'inline-flex';
        if (btnDownloadUnitsCsv) btnDownloadUnitsCsv.style.display = 'inline-flex';
        if (btnImportUnitsCsv) btnImportUnitsCsv.style.display = 'inline-flex';
      } else {
        if (btnNewTeacher) btnNewTeacher.style.display = 'none';
        if (btnNewUser) btnNewUser.style.display = 'none';
        if (cardSSOT) cardSSOT.style.display = 'none';
        if (btnExportTeamCsv) btnExportTeamCsv.style.display = 'none';
        if (btnExportTeamJson) btnExportTeamJson.style.display = 'none';
        if (btnDownloadTeamCsv) btnDownloadTeamCsv.style.display = 'none';
        if (btnImportTeamCsv) btnImportTeamCsv.style.display = 'none';
        if (btnDownloadUnitsCsv) btnDownloadUnitsCsv.style.display = 'none';
        if (btnImportUnitsCsv) btnImportUnitsCsv.style.display = 'none';
      }

      // Renderiza Seletor Global de Ano Letivo com proteção defensiva
      try {
        renderGlobalAcademicYearSelector();
      } catch (errYearSel) {
        console.warn('Proteção de inicialização: renderGlobalAcademicYearSelector ignorado defensivamente:', errYearSel);
      }

      syncSecondaryModulesToggleUI();
      if (typeof updateMobileTabbarForRole === 'function') {
        updateMobileTabbarForRole(user);
      }
      if (typeof syncMainMobileTabbarVisibility === 'function') {
        syncMainMobileTabbarVisibility(user);
      }
    }

