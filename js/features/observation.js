    // --- 6. INSTRUMENT & OBSERVATION EXECUTION ---
    function discardDraftAndRestartObservation(draftId) {
      if (!draftId || !Array.isArray(appState.observations)) return;
      const draft = appState.observations.find(o => o.id === draftId && o.status === 'draft');
      if (!draft) {
        if (typeof updateSetupBimesterValidationUI === 'function') updateSetupBimesterValidationUI();
        return;
      }

      const targetLabel = draft.evaluatedType === 'coordenador'
        ? (draft.teacherName || 'Coordenação')
        : (draft.className || 'Turma');
      const msg = `Deseja apagar o rascunho atual de "${targetLabel}" (${draft.bimester || ''}) e iniciar uma nova observação do zero?\n\nTodas as respostas e anotações deste rascunho serão removidas permanentemente.`;
      if (!window.confirm(msg)) return;

      appState.observations = appState.observations.filter(o => o.id !== draftId);
      if (appState.currentObs && appState.currentObs.id === draftId) {
        appState.currentObs = null;
      }
      saveState();
      if (typeof renderHomeScreen === 'function') renderHomeScreen();
      if (typeof renderHistoryScreen === 'function') renderHistoryScreen();
      if (typeof updateSetupBimesterValidationUI === 'function') updateSetupBimesterValidationUI();
      showToast('Rascunho anterior removido. Iniciando nova observação...');
      startNewObservation();
    }

    function startNewObservation() {
      const user = getCurrentUser();
      if (isNucleoEI(user)) {
        showToast('A Coordenadora do Núcleo de EI não aplica avaliações diretas.');
        return;
      }

      // TRAVA ESTRITA DE ANO HISTÓRICO: Bloqueia disparo mecânico
      if (isHistoricalAcademicYear()) {
        showToast('Ação bloqueada: Neste ano letivo não é possível realizar observações.');
        return;
      }
      const schoolSelect = document.getElementById('setupSchool');
      const schoolName = schoolSelect.value;
      const todayStr = getTodayDateString();
      const currentNowTime = getNowTimeString();
      const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');

      const dateEl = document.getElementById('setupDate');
      const startEl = document.getElementById('setupStartTime');
      const endEl = document.getElementById('setupEndTime');
      const dateGroupEl = document.getElementById('groupSetupDateTime');
      const isDateGroupHidden = !dateGroupEl || dateGroupEl.style.display === 'none';

      const chosenDate = isDateGroupHidden ? todayStr : ((dateEl && dateEl.value) ? dateEl.value : todayStr);
      const chosenStart = isDateGroupHidden ? currentNowTime : ((startEl && startEl.value) ? startEl.value : currentNowTime);
      const chosenEnd = isDateGroupHidden ? null : ((endEl && endEl.value) ? endEl.value : null);

      // Atribuição automática obrigatória do bimestre conforme janela definida pela Secretaria
      const bRes = resolveBimesterForDate(chosenDate, activeYear);
      if (!bRes.isInWindow || !bRes.bimester) {
        showToast('Período fechado: Avaliações só podem ocorrer dentro das janelas bimestrais definidas pela Secretaria.');
        if (typeof updateSetupBimesterValidationUI === 'function') updateSetupBimesterValidationUI();
        return;
      }
      const bimester = bRes.bimester;
      const setupBimEl = document.getElementById('setupBimester');
      if (setupBimEl) setupBimEl.value = bimester;

      // Se término for informado, valida se é posterior ao início
      if (chosenEnd && chosenEnd <= chosenStart) {
        showToast('Atenção: O horário de término deve ser posterior ao horário de início.');
        return;
      }

      let className = '';
      let targetClassObj = null;
      let teachersList = [];
      let teacherName = '';

      if (user.roleKey === 'coordenador') {
        const classSelect = document.getElementById('setupClass');
        className = classSelect ? classSelect.value : '';
        if (!className) {
          showToast('Selecione a turma da Educação Infantil a ser observada.');
          return;
        }

        const schoolClasses = getClassesForSchool(schoolName);
        targetClassObj = schoolClasses.find(c => c.name === className);
        teachersList = targetClassObj?.teachers || [];
        teacherName = teachersList.length > 0 ? teachersList.join(', ') : 'Professoras da Turma';

        // Bloqueio rigoroso: exatamente 1 observação (formulário) por turma por bimestre
        const existingObs = typeof findExistingObservationForTargetInBimester === 'function'
          ? findExistingObservationForTargetInBimester({
              roleKey: 'coordenador',
              schoolName,
              className,
              bimester,
              academicYear: activeYear
            })
          : null;

        if (existingObs) {
          if (typeof updateSetupBimesterValidationUI === 'function') updateSetupBimesterValidationUI();
          if (existingObs.status === 'draft') {
            showToast(`Só é permitida 1 observação por turma por bimestre. Continue o rascunho de ${className} ou apague-o para reiniciar.`);
          } else {
            showToast(`Ação bloqueada: A turma ${className} já possui observação concluída no ${bimester}.`);
          }
          return;
        }

      } else {
        // FLUXO DE FORMADORA ACOMPANHANDO COORDENADORA
        teacherName = document.getElementById('setupTargetPerson').value;
        className = 'Coordenação Pedagógica';

        if (!teacherName) {
          showToast('Nenhuma coordenadora disponível para avaliação neste escopo.');
          return;
        }
        if (teacherName === user.name) {
          showToast('Não é permitido realizar autoavaliação.');
          return;
        }

        const existingObs = typeof findExistingObservationForTargetInBimester === 'function'
          ? findExistingObservationForTargetInBimester({
              roleKey: 'formador',
              schoolName,
              targetName: teacherName,
              bimester,
              academicYear: activeYear
            })
          : null;

        if (existingObs) {
          if (typeof updateSetupBimesterValidationUI === 'function') updateSetupBimesterValidationUI();
          if (existingObs.status === 'draft') {
            showToast(`Só é permitida 1 observação por bimestre. Continue o rascunho de ${teacherName} ou apague-o para reiniciar.`);
          } else {
            showToast(`Ação bloqueada: ${teacherName} já possui acompanhamento concluído no ${bimester}.`);
          }
          return;
        }
      }

      const isIntegral = isClassIntegral(targetClassObj?.shift || className);
      const morningStart = chosenStart || '08:00';
      const morningEnd = chosenEnd || (isIntegral ? '11:30' : null);
      const morningDuration = morningEnd ? calculateObservationDuration({ startDate: chosenDate, endDate: chosenDate, startTime: morningStart, endTime: morningEnd }) : null;

      let finalMorningTeachers = [];
      let finalAfternoonTeachers = [];
      if (isIntegral) {
        if (currentSetupIntegralMorningTeachers && currentSetupIntegralMorningTeachers.length > 0) {
          finalMorningTeachers = [...currentSetupIntegralMorningTeachers];
        } else if (targetClassObj?.teachersMorning && targetClassObj.teachersMorning.length > 0) {
          finalMorningTeachers = [...targetClassObj.teachersMorning];
        } else {
          finalMorningTeachers = teachersList.slice(0, 2);
        }

        if (currentSetupIntegralAfternoonTeachers && currentSetupIntegralAfternoonTeachers.length > 0) {
          finalAfternoonTeachers = [...currentSetupIntegralAfternoonTeachers];
        } else if (targetClassObj?.teachersAfternoon && targetClassObj.teachersAfternoon.length > 0) {
          finalAfternoonTeachers = [...targetClassObj.teachersAfternoon];
        } else {
          finalAfternoonTeachers = teachersList.slice(2);
        }
        teachersList = [...finalMorningTeachers, ...finalAfternoonTeachers];
        teacherName = teachersList.join(', ');
      }

      const obsIdCanonical = typeof generateCanonicalId === 'function' ? generateCanonicalId('obs') : ('obs-' + Date.now());
      const resolvedEscolaId = typeof resolveUnitId === 'function' ? resolveUnitId(schoolName) : null;
      const resolvedUnitObj = typeof findUnitByIdOrName === 'function' ? findUnitByIdOrName(schoolName) : null;
      const resolvedPoloId = (resolvedUnitObj && resolvedUnitObj.poloId) || (typeof resolvePoloId === 'function' ? resolvePoloId(resolvedUnitObj?.polo || schoolName) : null);
      const resolvedTurmaId = targetClassObj?.id || (typeof resolveClassId === 'function' ? resolveClassId(className, resolvedEscolaId || schoolName) : null);
      const resolvedDocenteIds = (user.roleKey === 'coordenador' && Array.isArray(teachersList) && typeof findMemberByIdOrEmailOrName === 'function')
        ? teachersList.map(tName => findMemberByIdOrEmailOrName(tName, resolvedEscolaId || schoolName)?.id).filter(Boolean)
        : [];
      const resolvedAvaliadoId = (user.roleKey !== 'coordenador' && typeof findMemberByIdOrEmailOrName === 'function')
        ? (findMemberByIdOrEmailOrName(teacherName, resolvedEscolaId || schoolName)?.id || null)
        : null;

      const newObs = {
        id: obsIdCanonical,
        observacaoId: obsIdCanonical,
        scheduleId: appState.currentSetupScheduleId || null,
        academicYear: appState.selectedAcademicYear || getLatestAcademicYear(), // <-- SSOT VINCULADA
        evaluatedType: user.roleKey === 'coordenador' ? 'turma' : 'coordenador',
        unitOfAnalysis: user.roleKey === 'coordenador' ? 'turma' : 'coordenador',
        escolaId: resolvedEscolaId,
        poloId: resolvedPoloId,
        turmaId: resolvedTurmaId,
        classId: resolvedTurmaId || targetClassObj?.id || null,
        docenteIds: resolvedDocenteIds,
        avaliadoId: resolvedAvaliadoId,
        avaliadorId: user.id || null,
        className: className,
        classShift: targetClassObj?.shift || (isIntegral ? 'Integral' : 'Parcial Matutino'),
        classStage: targetClassObj?.stage ? normalizeStageName(targetClassObj.stage) : null,
        classMultiStages: Array.isArray(targetClassObj?.multiStages) ? [...targetClassObj.multiStages] : [],
        isIntegral: isIntegral,
        integralStage: isIntegral ? 'matutino' : 'concluido',
        teachersMorning: isIntegral ? finalMorningTeachers : null,
        teachersAfternoon: isIntegral ? finalAfternoonTeachers : null,
        morningObs: isIntegral ? {
          date: chosenDate,
          startTime: morningStart,
          endTime: morningEnd,
          durationMinutes: morningDuration,
          completed: false,
          completedAt: null
        } : null,
        afternoonObs: isIntegral ? {
          date: chosenDate,
          startTime: '13:30',
          endTime: '16:30',
          durationMinutes: null,
          completed: false,
          completedAt: null
        } : null,
        totalIntegralDurationMinutes: null,
        teachers: teachersList,
        teacherName: teacherName, // Mantido para compatibilidade retroativa
        schoolName: schoolName,
        evaluatedBy: user.name,
        bimester: bimester,
        startDate: chosenDate,
        endDate: chosenEnd ? chosenDate : null,
        date: chosenDate,
        startTime: chosenStart,
        endTime: chosenEnd,
        durationMinutes: chosenEnd ? calculateObservationDuration({ startDate: chosenDate, endDate: chosenDate, startTime: chosenStart, endTime: chosenEnd }) : null,
        status: 'draft',
        synthesisMaterialDimension: null,
        synthesisPredominant: null,
        synthesisOrg: null,
        comments: '',
        responses: {},
        teacherResponses: {},
        criterionComments: {},
        photos: {},
        linkedNotes: [],
        partialAttributions: {},
        teacherSynthesis: {}
      };

      // Inicializa os nós individuais dos docentes da turma em teacherSynthesis
      if (newObs.evaluatedType === 'turma' && Array.isArray(teachersList)) {
        teachersList.forEach(tName => {
          newObs.teacherSynthesis[tName] = {
            dimensions: {
              estrategias: null,
              gestao_grupo: null,
              mediacao_individual: null,
              respeito_integridade: null,
              gestao_cuidados: null
            },
            feedback: ''
          };
        });
      }

      appState.observations.unshift(newObs);
      appState.currentObs = newObs;
      appState.activeTabIndex = 0;
      appState.openSubdimensions = {};
      appState.isReadOnly = false;
      cancelSubdimAutoCollapse();
      closeDimQuickMenu();
      saveState();

      renderActiveObservation();
    }

    function resumeObservation(obsId, isReadOnly = false) {
      const obs = appState.observations.find(o => o.id === obsId);
      if (!obs) return;

      const user = getCurrentUser();

      // STRICT PROTECTION: If someone else tries to resume a draft, force read-only or deny!
      if (obs.status === 'draft' && obs.evaluatedBy !== user.name) {
        showToast('Acesso negado: este rascunho pertence a outro profissional.');
        return;
      }

      // Proteção de integridade histórica: Observações de anos anteriores sempre abrem em somente leitura
      if (obs.status === 'finalized' || isNucleoEI(user) || isHistoricalAcademicYear(obs.academicYear)) {
        isReadOnly = true;
      }

      // PILAR 4: Se for turma integral com etapa matutina concluída e em rascunho, assegura avanço para etapa vespertina
      if (obs.isIntegral && obs.status === 'draft' && obs.morningObs && obs.morningObs.completed && obs.integralStage === 'matutino') {
        obs.integralStage = 'vespertino';
        saveState();
      }

      appState.currentObs = obs;
      appState.activeTabIndex = 0;
      appState.openSubdimensions = {};
      appState.isReadOnly = isReadOnly;
      cancelSubdimAutoCollapse();
      closeDimQuickMenu();
      renderActiveObservation();
    }

    function findCriterionDef(obs, critId) {
      const sections = getActiveSections(obs) || [];
      for (let i = 0; i < sections.length; i++) {
        const subs = sections[i].subSections || [];
        for (let j = 0; j < subs.length; j++) {
          const crits = subs[j].criteria || [];
          for (let k = 0; k < crits.length; k++) {
            if (crits[k] && crits[k].id === critId) return crits[k];
          }
        }
      }
      return null;
    }

    function escapeHtmlObs(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function isCriterionComplete(obs, critId) {
      if (!obs) return false;
      const crit = findCriterionDef(obs, critId);
      if (critId === '2.3.5' || (crit && crit.type === 'material_level')) {
        return Boolean(obs.synthesisMaterialDimension);
      }
      if (critId === '2.3.6' || (crit && crit.type === 'material_type')) {
        return Boolean(obs.synthesisPredominant);
      }
      if (crit && crit.type === 'open_text') {
        return Boolean(obs.responses && typeof obs.responses[critId] === 'string' && obs.responses[critId].trim().length > 0);
      }
      if (crit && crit.type === 'checklist') {
        const rawChecklist = obs.responses && obs.responses[critId];
        const selected = Array.isArray(rawChecklist)
          ? rawChecklist
          : (rawChecklist && Array.isArray(rawChecklist.selected) ? rawChecklist.selected : []);
        if (selected.length === 0) return false;
        if (crit.hasOtherInput && selected.includes('Outros')) {
          const otherText = (rawChecklist && typeof rawChecklist.otherText === 'string') ? rawChecklist.otherText.trim() : '';
          if (!otherText) return false;
        }
        return true;
      }
      if (!obs.responses) return false;
      const val = obs.responses[critId];
      if (!val) return false;
      const scaleCfg = typeof getCriterionScaleConfig === 'function' ? getCriterionScaleConfig(crit || critId) : { isBinary: false };
      const needsTeacherBreakdown = scaleCfg.isBinary
        ? (val === 'yes' || val === 'no' || val === 'consistent' || val === 'partial')
        : (val === 'consistent' || val === 'partial');
      if (obs.evaluatedType === 'turma' && needsTeacherBreakdown) {
        const activeTeachers = getActiveTeachersForObs(obs);
        for (let i = 0; i < activeTeachers.length; i++) {
          const tName = activeTeachers[i];
          const tResp = obs.teacherResponses && obs.teacherResponses[critId] && obs.teacherResponses[critId][tName];
          if (!tResp || !tResp.status) return false;
          if ((tResp.status === 'partial' || tResp.status === 'na') && (!tResp.comment || !tResp.comment.trim())) {
            return false;
          }
        }
      }
      return true;
    }

    function getObservationPendencies(obs) {
      const current = obs || appState.currentObs;
      if (!current) return [];
      const responses = current.responses || {};
      const pendencies = [];
      const sections = getActiveSections(current);
      const activeTeachers = current.evaluatedType === 'turma' ? getActiveTeachersForObs(current) : [];

      (sections || []).forEach((sec, sIdx) => {
        (sec.subSections || []).forEach(sub => {
          (sub.criteria || []).forEach(crit => {
            if (crit.id === '2.3.5' || crit.type === 'material_level') {
              if (!current.synthesisMaterialDimension) {
                pendencies.push({
                  dimensionIndex: sIdx,
                  dimensionTitle: sec.title,
                  criterionId: crit.id,
                  criterionText: 'Nível de Predominância de Materiais (seleção obrigatória)'
                });
              }
              return;
            }
            if (crit.id === '2.3.6' || crit.type === 'material_type') {
              if (!current.synthesisPredominant) {
                pendencies.push({
                  dimensionIndex: sIdx,
                  dimensionTitle: sec.title,
                  criterionId: crit.id,
                  criterionText: 'Tipo de Material Predominante (seleção obrigatória)'
                });
              }
              return;
            }

            if (crit.type === 'open_text') {
              const openVal = responses[crit.id];
              if (!(typeof openVal === 'string' && openVal.trim().length > 0)) {
                pendencies.push({
                  dimensionIndex: sIdx,
                  dimensionTitle: sec.title,
                  criterionId: crit.id,
                  criterionText: crit.text
                });
              }
              return;
            }
            if (crit.type === 'checklist') {
              const rawChecklist = responses[crit.id];
              const selected = Array.isArray(rawChecklist)
                ? rawChecklist
                : (rawChecklist && Array.isArray(rawChecklist.selected) ? rawChecklist.selected : []);
              if (selected.length === 0) {
                pendencies.push({
                  dimensionIndex: sIdx,
                  dimensionTitle: sec.title,
                  criterionId: crit.id,
                  criterionText: crit.text
                });
              } else if (crit.hasOtherInput && selected.includes('Outros')) {
                const otherText = (rawChecklist && typeof rawChecklist.otherText === 'string') ? rawChecklist.otherText.trim() : '';
                if (!otherText) {
                  pendencies.push({
                    dimensionIndex: sIdx,
                    dimensionTitle: sec.title,
                    criterionId: crit.id,
                    criterionText: `${crit.text} (especifique o campo "Outros")`
                  });
                }
              }
              return;
            }

            const val = responses[crit.id];
            const scaleCfg = typeof getCriterionScaleConfig === 'function' ? getCriterionScaleConfig(crit) : { isBinary: false };
            const needsTeacherBreakdown = scaleCfg.isBinary
              ? (val === 'yes' || val === 'no' || val === 'consistent' || val === 'partial')
              : (val === 'consistent' || val === 'partial');
            if (!val) {
              pendencies.push({
                dimensionIndex: sIdx,
                dimensionTitle: sec.title,
                criterionId: crit.id,
                criterionText: crit.text
              });
            } else if (current.evaluatedType === 'turma' && needsTeacherBreakdown) {
              activeTeachers.forEach(tName => {
                const tResp = current.teacherResponses && current.teacherResponses[crit.id] && current.teacherResponses[crit.id][tName];
                if (!tResp || !tResp.status) {
                  pendencies.push({
                    dimensionIndex: sIdx,
                    dimensionTitle: sec.title,
                    criterionId: crit.id,
                    criterionText: `${crit.text} (selecione a situação de ${tName})`
                  });
                } else if ((tResp.status === 'partial' || tResp.status === 'na') && (!tResp.comment || !tResp.comment.trim())) {
                  pendencies.push({
                    dimensionIndex: sIdx,
                    dimensionTitle: sec.title,
                    criterionId: crit.id,
                    criterionText: `${crit.text} (justificativa obrigatória para ${tName})`
                  });
                }
              });
            }
          });
        });
      });
      return pendencies;
    }

    // --- HELPER: ÍCONES DAS DIMENSÕES (SOMENTE ÍCONES) ---
    function getDimensionIconSvg(dimKeyOrTitle, index) {
      const normalized = (dimKeyOrTitle || '').toString().toLowerCase();
      
      if (normalized.includes('estratég') || normalized.includes('estrateg') || normalized.includes('didát')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`;
      }
      if (normalized.includes('gestão do grupo') || normalized.includes('gestao_grupo') || normalized.includes('grupo') || normalized.includes('turma')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
      }
      if (normalized.includes('mediação') || normalized.includes('mediacao') || normalized.includes('individual')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
      }
      if (normalized.includes('respeito') || normalized.includes('integridade')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
      }
      if (normalized.includes('cuidado') || normalized.includes('saúde') || normalized.includes('acolhimento')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
      }
      if (normalized.includes('planeja')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>`;
      }
      if (normalized.includes('prática docente') || normalized.includes('pratica_docente')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`;
      }
      if (normalized.includes('formação') || normalized.includes('formacao') || normalized.includes('formacoes')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`;
      }
      if (normalized.includes('externo') || normalized.includes('parque') || normalized.includes('ambiente')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`;
      }
      if (normalized.includes('família') || normalized.includes('familia') || normalized.includes('comunidade')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
      }
      if (normalized.includes('mecanic') || normalized.includes('alinhamento')) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`;
      }

      // Ícones alternativos numerados
      const fallbacks = [
        `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="bold" fill="currentColor" stroke="none">1</text></svg>`,
        `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="bold" fill="currentColor" stroke="none">2</text></svg>`,
        `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="bold" fill="currentColor" stroke="none">3</text></svg>`,
        `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="bold" fill="currentColor" stroke="none">4</text></svg>`,
        `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="bold" fill="currentColor" stroke="none">5</text></svg>`,
        `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="bold" fill="currentColor" stroke="none">6</text></svg>`,
        `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="bold" fill="currentColor" stroke="none">7</text></svg>`
      ];
      return fallbacks[index % fallbacks.length];
    }

    // --- HELPER: ACORDEÃO DE SUBDIMENSÕES ---
    const subdimAutoCollapseTimers = {};
    const subdimPendingAutoCollapse = {};

    function cancelSubdimAutoCollapse(subId) {
      if (subId) {
        if (subdimAutoCollapseTimers[subId]) {
          clearTimeout(subdimAutoCollapseTimers[subId]);
          delete subdimAutoCollapseTimers[subId];
        }
        delete subdimPendingAutoCollapse[subId];
        return;
      }
      Object.keys(subdimAutoCollapseTimers).forEach(k => {
        clearTimeout(subdimAutoCollapseTimers[k]);
        delete subdimAutoCollapseTimers[k];
      });
      Object.keys(subdimPendingAutoCollapse).forEach(k => {
        delete subdimPendingAutoCollapse[k];
      });
    }

    function scheduleSubdimAutoCollapse(subId) {
      if (!subId) return;
      if (subdimAutoCollapseTimers[subId]) {
        clearTimeout(subdimAutoCollapseTimers[subId]);
      }
      subdimPendingAutoCollapse[subId] = true;
      subdimAutoCollapseTimers[subId] = setTimeout(() => {
        delete subdimAutoCollapseTimers[subId];
        if (!subdimPendingAutoCollapse[subId]) return;
        delete subdimPendingAutoCollapse[subId];

        const obs = appState.currentObs;
        if (!obs || appState.isReadOnly) return;
        if (!appState.openSubdimensions || !appState.openSubdimensions[subId]) return;

        const subCardEl = document.getElementById(`subdim-card-${subId}`);
        const activeEl = document.activeElement;
        if (subCardEl && activeEl && subCardEl.contains(activeEl) && /^(INPUT|TEXTAREA|SELECT)$/i.test(activeEl.tagName)) {
          return;
        }

        let targetSub = null;
        getActiveSections(obs).forEach(sec => {
          (sec.subSections || []).forEach(sub => {
            if (sub.id === subId) targetSub = sub;
          });
        });
        if (!targetSub || !(targetSub.criteria || []).every(c => isCriterionComplete(obs, c.id))) {
          return;
        }

        appState.openSubdimensions[subId] = false;
        renderActiveObservation(true);
      }, 1000);
    }

    function toggleSubdimension(subId) {
      cancelSubdimAutoCollapse(subId);
      if (!appState.openSubdimensions) appState.openSubdimensions = {};
      appState.openSubdimensions[subId] = !appState.openSubdimensions[subId];
      renderActiveObservation(true);
    }

    // --- HELPER: NAVEGAÇÃO DE DIMENSÕES APENAS PELAS SETAS (SWIPE BLOQUEADO) ---
    function initSwipeGesture() {
      // Navegação por deslize lateral desativada intencionalmente; usar setas ou abas de dimensão.
      return;
    }

    // --- HELPER: BOTÃO FLUTUANTE ARRASTÁVEL (FAB) ---
    let fabDrag = {
      isDragging: false,
      startX: 0,
      startY: 0,
      initialLeft: 0,
      initialTop: 0,
      hasMoved: false
    };

    function initDraggableFab() {
      const fab = document.getElementById('fabActiveObs');
      if (!fab || fab.dataset.dragInitialized) return;
      fab.dataset.dragInitialized = 'true';

      fab.addEventListener('pointerdown', function(e) {
        fabDrag.isDragging = true;
        fabDrag.hasMoved = false;
        fabDrag.startX = e.clientX;
        fabDrag.startY = e.clientY;
        const rect = fab.getBoundingClientRect();
        fabDrag.initialLeft = rect.left;
        fabDrag.initialTop = rect.top;
        try { fab.setPointerCapture(e.pointerId); } catch(err) {}
      });

      fab.addEventListener('pointermove', function(e) {
        if (!fabDrag.isDragging) return;
        const dx = e.clientX - fabDrag.startX;
        const dy = e.clientY - fabDrag.startY;
        if (Math.hypot(dx, dy) > 6) {
          fabDrag.hasMoved = true;
        }
        if (fabDrag.hasMoved) {
          let newLeft = fabDrag.initialLeft + dx;
          let newTop = fabDrag.initialTop + dy;
          const maxLeft = window.innerWidth - fab.offsetWidth - 10;
          const maxTop = window.innerHeight - fab.offsetHeight - 10;
          newLeft = Math.max(10, Math.min(newLeft, maxLeft));
          newTop = Math.max(10, Math.min(newTop, maxTop));
          fab.style.left = newLeft + 'px';
          fab.style.top = newTop + 'px';
          fab.style.right = 'auto';
          fab.style.bottom = 'auto';
        }
      });

      fab.addEventListener('pointerup', function(e) {
        if (!fabDrag.isDragging) return;
        fabDrag.isDragging = false;
        try { fab.releasePointerCapture(e.pointerId); } catch(err) {}
        if (!fabDrag.hasMoved) {
          toggleFabMenu();
        }
      });

      fab.addEventListener('pointercancel', function(e) {
        fabDrag.isDragging = false;
        try { fab.releasePointerCapture(e.pointerId); } catch(err) {}
      });
    }

    function toggleFabMenu(forceState) {
      const panel = document.getElementById('fabActiveObsMenu');
      const backdrop = document.getElementById('fabMenuBackdrop');
      if (!panel || !backdrop) return;

      const isVisible = panel.style.display === 'block';
      const shouldShow = typeof forceState === 'boolean' ? forceState : !isVisible;

      if (shouldShow) {
        const fab = document.getElementById('fabActiveObs');
        if (fab) {
          const rect = fab.getBoundingClientRect();
          let top = rect.top - 200;
          let left = rect.left - 230;
          if (top < 10) top = rect.bottom + 10;
          if (left < 10) left = 10;
          if (left + 290 > window.innerWidth) left = window.innerWidth - 300;
          
          panel.style.top = `${top}px`;
          panel.style.left = `${left}px`;
          panel.style.bottom = 'auto';
          panel.style.right = 'auto';
        }
        panel.style.display = 'block';
        backdrop.style.display = 'block';
      } else {
        panel.style.display = 'none';
        backdrop.style.display = 'none';
      }
    }

    function handleFabSaveDraft() {
      cancelSubdimAutoCollapse();
      closeDimQuickMenu();
      toggleFabMenu(false);
      saveDraftAndExit();
    }

    function handleFabNote() {
      toggleFabMenu(false);
      openQualitativeNoteModal();
    }

    function handleFabExitWithoutSaving() {
      cancelSubdimAutoCollapse();
      closeDimQuickMenu();
      toggleFabMenu(false);
      const isDraft = appState.currentObs && (appState.currentObs.status === 'draft' || !appState.currentObs.status);
      const confirmMsg = isDraft 
        ? "Deseja realmente sair sem salvar? O rascunho desta avaliação será descartado e não ficará salvo na tela inicial."
        : "Deseja realmente sair sem salvar as alterações feitas nesta sessão de avaliação?";

      if (confirm(confirmMsg)) {
        if (isDraft && appState.currentObs) {
          const draftId = appState.currentObs.id;
          appState.observations = (appState.observations || []).filter(o => o.id !== draftId);
          appState.currentObs = null;
          saveState();
          showToast('Rascunho descartado com sucesso.');
        } else {
          appState.currentObs = null;
        }

        const mainTabbar = document.getElementById('mainMobileTabbar') || document.querySelector('.mobile-tabbar');
        if (mainTabbar) mainTabbar.style.display = '';
        const dimBottomBar = document.getElementById('dimBottomBar');
        if (dimBottomBar) dimBottomBar.style.display = 'none';
        const fabContainer = document.getElementById('fabActiveObsContainer');
        if (fabContainer) fabContainer.style.display = 'none';
        navigateToTab('home');
      }
    }

    function escapeHtmlAttrJsArg(str) {
      return String(str || '')
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '&quot;');
    }

    // Helper determinístico para formatação de enunciado enxuto no mobile
    function formatCriterionMobileDisplay(crit) {
      if (!crit || !crit.text) return { isLong: false, hasGuidance: false, mainText: '', fullText: '' };
      const text = crit.text;
      const hasGuidance = false;

      // Condição 1: Presença de parênteses explicativo longo (> 20 caracteres)
      const parenMatch = text.match(/\(([^)]+)\)/);
      if (parenMatch && parenMatch[1].length > 20) {
        let mainText = text.replace(/\s*\([^)]+\)/, '');
        mainText = mainText.replace(/\s+([.,?!;:])/g, '$1').trim();
        return { isLong: true, hasGuidance, mainText: mainText, fullText: text };
      }

      // Condição 2: Extensão total excessiva (> 90 caracteres) e divisível logicamente por ':' ou '—'
      if (text.length > 90) {
        if (text.includes(':')) {
          const parts = text.split(':');
          const prefix = parts[0].trim();
          if (prefix.length > 0 && prefix.length <= 55) {
            return { isLong: true, hasGuidance, mainText: prefix, fullText: text };
          }
        } else if (text.includes('—')) {
          const parts = text.split('—');
          const prefix = parts[0].trim();
          if (prefix.length > 0 && prefix.length <= 65) {
            return { isLong: true, hasGuidance, mainText: prefix, fullText: text };
          }
        }
      }

      return { isLong: false, hasGuidance, mainText: text, fullText: text };
    }

    let obsMetaExpanded = false;

    function toggleActiveObsMeta() {
      obsMetaExpanded = !obsMetaExpanded;
      const metaEl = document.getElementById('activeObsMeta');
      const btnEl = document.getElementById('btnToggleObsMeta');
      if (metaEl) metaEl.style.display = obsMetaExpanded ? 'flex' : 'none';
      if (btnEl) {
        btnEl.setAttribute('aria-expanded', obsMetaExpanded ? 'true' : 'false');
        btnEl.classList.toggle('is-open', obsMetaExpanded);
      }
    }

    function renderActiveObservation(preserveScroll = false) {
      const obs = appState.currentObs;
      if (!obs) return;

      if (!preserveScroll) {
        obsMetaExpanded = false;
      }

      const previousScroll = preserveScroll ? (window.scrollY || window.pageYOffset || 0) : 0;

      const screenEl = document.getElementById('screenActiveObs');
      if (screenEl && !screenEl.classList.contains('active')) {
        document.querySelectorAll('.app-screen').forEach(s => s.classList.remove('active'));
        screenEl.classList.add('active');
      }
      document.body.classList.add('obs-active-mode');

      const escObs = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const titleEl = document.getElementById('activeObsTeacher');
      const bimBadgeEl = document.getElementById('activeObsBimesterBadge');
      const metaEl = document.getElementById('activeObsMeta');
      const metaToggleBtn = document.getElementById('btnToggleObsMeta');

      if (metaEl) metaEl.style.display = obsMetaExpanded ? 'flex' : 'none';
      if (metaToggleBtn) {
        metaToggleBtn.setAttribute('aria-expanded', obsMetaExpanded ? 'true' : 'false');
        metaToggleBtn.classList.toggle('is-open', obsMetaExpanded);
      }

      const bimText = obs.bimester || 'Acompanhamento';
      const bimHtml = `<div class="obs-meta-bimester-row"><span class="obs-topbar-bimester" id="activeObsBimesterBadge">${escObs(bimText)}</span></div>`;

      if (obs.evaluatedType === 'turma') {
        if (titleEl) titleEl.innerText = obs.className || 'Turma';

        let resolvedStage = obs.classStage || '';
        if (!resolvedStage && typeof getClassesForSchool === 'function') {
          const clsObj = getClassesForSchool(obs.schoolName).find(c => c.name === obs.className);
          if (clsObj && clsObj.stage) {
            resolvedStage = typeof normalizeStageName === 'function' ? normalizeStageName(clsObj.stage) : clsObj.stage;
          }
        }

        const teachersArr = Array.isArray(obs.teachers) && obs.teachers.length > 0
          ? obs.teachers
          : (obs.teacherName ? [obs.teacherName] : []);

        if (metaEl) {
          const stageHtml = resolvedStage ? `<div class="obs-meta-stage">${escObs(resolvedStage)}</div>` : '';
          const teachersHtml = teachersArr.length > 0
            ? `<div class="obs-meta-teachers">${teachersArr.map(t => `<div class="obs-meta-teacher-line">${escObs(t)}</div>`).join('')}</div>`
            : '';
          metaEl.innerHTML = `${bimHtml}${stageHtml}${teachersHtml}`;
        }
      } else {
        if (titleEl) titleEl.innerText = obs.teacherName || 'Coordenação';
        if (metaEl) {
          metaEl.innerHTML = `${bimHtml}<div class="obs-meta-stage">${escObs(obs.className || 'Coordenação Pedagógica')}</div>`;
        }
      }
      
      // Oculta barra de abas inferior principal e exibe rodapé guiado + oculta FAB legado
      const mainTabbar = document.getElementById('mainMobileTabbar') || document.querySelector('.mobile-tabbar');
      if (mainTabbar) mainTabbar.style.display = 'none';

      const dimBottomBar = document.getElementById('dimBottomBar');
      if (dimBottomBar) dimBottomBar.style.display = 'flex';

      const fabContainer = document.getElementById('fabActiveObsContainer');
      if (fabContainer) fabContainer.style.display = 'none';
      const fabBtn = document.getElementById('fabActiveObs');
      if (fabBtn) fabBtn.style.display = 'none';
      if (typeof toggleFabMenu === 'function') toggleFabMenu(false);

      initSwipeGesture();

      // Exibe a tarja de modo somente leitura exclusivamente em observações finalizadas
      const isFinalized = !!(obs && (obs.status === 'finalized' || obs.status === 'concluida'));
      const roWarning = document.getElementById('readOnlyWarning');
      if (roWarning) {
        roWarning.style.display = isFinalized ? 'flex' : 'none';
      }

      const isReadOnlyOrFinalized = isFinalized || appState.isReadOnly;

      const pendencies = getObservationPendencies(obs);
      const sections = getActiveSections(appState.currentObs);

      // Cálculo global de progresso e atualização da Sticky Topbar
      let totalCriteria = 0;
      let filledCriteria = 0;
      sections.forEach(sec => {
        (sec.subSections || []).forEach(sub => {
          (sub.criteria || []).forEach(c => {
            totalCriteria++;
            if (isCriterionComplete(obs, c.id)) filledCriteria++;
          });
        });
      });
      const progressPct = totalCriteria > 0 ? Math.round((filledCriteria / totalCriteria) * 100) : 0;
      const progBarEl = document.getElementById('activeObsProgressBar');
      const progTextEl = document.getElementById('activeObsProgressText');
      const pendingBtnEl = document.getElementById('obsTopbarPendingBtn');
      const topActionsEl = document.getElementById('obsTopbarActions');

      if (progBarEl) progBarEl.style.width = `${progressPct}%`;
      if (progTextEl) progTextEl.innerText = `${filledCriteria}/${totalCriteria}`;
      if (pendingBtnEl) {
        pendingBtnEl.style.display = 'none';
      }
      if (topActionsEl) {
        if (isReadOnlyOrFinalized) {
          topActionsEl.style.gridTemplateColumns = '1fr';
          topActionsEl.innerHTML = `
            <button type="button" class="btn btn-secondary obs-topbar-btn" onclick="exitReadOnlyMode()">
              ← Voltar
            </button>
          `;
        } else {
          topActionsEl.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
          topActionsEl.innerHTML = `
            <button type="button" class="btn btn-secondary obs-topbar-btn" onclick="handleFabNote()" title="Registrar ocorrência qualitativa de campo">
              Ocorrência
            </button>
            <button type="button" class="btn btn-primary obs-topbar-btn" onclick="handleFabSaveDraft()" title="Salvar rascunho e sair">
              Salvar e sair
            </button>
          `;
        }
      }

      const stickyTopbarEl = document.getElementById('obsStickyTopbar');
      const navbarEl = document.querySelector('.navbar');
      if (stickyTopbarEl && navbarEl) {
        stickyTopbarEl.style.top = `${navbarEl.offsetHeight || 64}px`;
      }

      // PILAR 4: Banner Contextual de Etapa para Turmas em Tempo Integral
      const integralBanner = document.getElementById('activeObsIntegralBanner');
      if (integralBanner) {
        if (obs.isIntegral) {
          integralBanner.style.display = 'flex';
          const iconEl = document.getElementById('activeObsIntegralIcon');
          const titleEl = document.getElementById('activeObsIntegralTitle');
          const descEl = document.getElementById('activeObsIntegralDesc');
          const badgeEl = document.getElementById('activeObsIntegralBadge');

          if (obs.integralStage === 'vespertino') {
            integralBanner.style.background = '#FFFBEB';
            integralBanner.style.borderColor = '#FCD34D';
            if (iconEl) iconEl.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#B45309" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
            if (titleEl) {
              titleEl.innerText = 'Etapa 2/2: Turno Vespertino (Tarde)';
              titleEl.style.color = '#B45309';
            }
            if (descEl) {
              const mStart = obs.morningObs?.startTime || '08:00';
              const mEnd = obs.morningObs?.endTime || '11:30';
              const mDur = obs.morningObs?.durationMinutes ? `${obs.morningObs.durationMinutes}min` : '';
              descEl.innerText = `Complementação com as práticas da tarde. Etapa matutina (${mStart} às ${mEnd}${mDur ? ' · ' + mDur : ''}) registrada.`;
              descEl.style.color = '#92400E';
            }
            if (badgeEl) {
              badgeEl.style.background = '#FEF3C7';
              badgeEl.style.color = '#92400E';
              badgeEl.innerText = 'Etapa 2 · Tarde';
            }
          } else {
            integralBanner.style.background = '#EFF6FF';
            integralBanner.style.borderColor = '#BFDBFE';
            if (iconEl) iconEl.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1D4ED8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>`;
            if (titleEl) {
              titleEl.innerText = 'Etapa 1/2: Turno Matutino (Manhã)';
              titleEl.style.color = '#1D4ED8';
            }
            if (descEl) {
              descEl.innerText = 'Observando a rotina da manhã. Ao encerrar o turno, toque em Salvar e sair para retomar à tarde.';
              descEl.style.color = '#1E40AF';
            }
            if (badgeEl) {
              badgeEl.style.background = '#DBEAFE';
              badgeEl.style.color = '#1E40AF';
              badgeEl.innerText = 'Etapa 1 · Manhã';
            }
          }
        } else {
          integralBanner.style.display = 'none';
        }
      }

      const valBanner = document.getElementById('activeObsValidationBanner');
      if (valBanner) {
        valBanner.classList.remove('visible');
        valBanner.style.display = 'none';
      }

      // Renderização das Pills Horizontais Legíveis de Dimensão (#obsDimPillsStrip)
      const pillsStrip = document.getElementById('obsDimPillsStrip');
      if (pillsStrip) {
        pillsStrip.innerHTML = '';
        sections.forEach((sec, idx) => {
          let filled = 0, total = 0;
          sec.subSections.forEach(sub => sub.criteria.forEach(c => {
            total++;
            if (isCriterionComplete(obs, c.id)) filled++;
          }));
          const isComplete = total > 0 && filled === total;
          const isActive = idx === appState.activeTabIndex;
          const rawTitle = (sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
          const shortTitle = rawTitle.length > 22 ? rawTitle.slice(0, 21).trim() + '…' : rawTitle;

          const pill = document.createElement('button');
          pill.type = 'button';
          pill.className = `obs-dim-pill ${isActive ? 'active' : ''} ${isComplete ? 'is-complete' : 'is-pending'}`;
          pill.setAttribute('title', `${idx + 1}. ${rawTitle} (${filled}/${total})`);
          pill.innerHTML = `
            <span class="obs-dim-pill-num">${idx + 1}.</span>
            <span class="obs-dim-pill-title">${shortTitle}</span>
            <span class="obs-dim-pill-status">
              ${isComplete
                ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
                : `${filled}/${total}`}
            </span>
          `;
          pill.onclick = () => {
            cancelSubdimAutoCollapse();
            closeDimQuickMenu();
            appState.activeTabIndex = idx;
            renderActiveObservation(false);
          };
          pillsStrip.appendChild(pill);
        });

        if (!preserveScroll) {
          requestAnimationFrame(() => {
            const activePill = pillsStrip.querySelector('.obs-dim-pill.active');
            if (activePill) {
              const targetLeft = activePill.offsetLeft - (pillsStrip.clientWidth / 2) + (activePill.offsetWidth / 2);
              pillsStrip.scrollLeft = Math.max(0, targetLeft);
            }
          });
        }
      }

      // Renderização do Rodapé Guiado Fixo (#dimBottomBar)
      if (dimBottomBar) {
        dimBottomBar.innerHTML = '';
        const isFirstDim = appState.activeTabIndex <= 0;
        const isLastDim = appState.activeTabIndex >= sections.length - 1;
        const isAllDone = pendencies.length === 0;
        const curDimTitle = (sections[appState.activeTabIndex]?.title || '')
          .replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '')
          .trim() || `Dimensão ${appState.activeTabIndex + 1}`;

        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className = 'btn btn-secondary obs-nav-arrow-btn';
        prevBtn.disabled = isFirstDim;
        prevBtn.setAttribute('aria-label', 'Dimensão anterior');
        prevBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>';
        prevBtn.onclick = () => prevDimension();

        const stepIndicator = document.createElement('button');
        stepIndicator.type = 'button';
        stepIndicator.className = 'obs-nav-step';
        stepIndicator.setAttribute('aria-haspopup', 'true');
        stepIndicator.setAttribute('aria-label', 'Escolher dimensão');
        stepIndicator.setAttribute('title', curDimTitle);
        stepIndicator.innerHTML = `<span class="obs-nav-step-label"></span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; opacity:0.65;"><polyline points="18 15 12 9 6 15"/></svg>`;
        stepIndicator.querySelector('.obs-nav-step-label').textContent = curDimTitle;
        stepIndicator.onclick = () => toggleDimQuickMenu();

        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        if (isLastDim) {
          nextBtn.className = `btn btn-primary obs-nav-btn ${isAllDone ? 'is-ready' : ''}`;
          nextBtn.innerHTML = isReadOnlyOrFinalized ? 'Síntese →' : 'Síntese →';
          nextBtn.onclick = () => {
            closeDimQuickMenu();
            renderSynthesisScreen();
          };
        } else {
          nextBtn.className = 'btn btn-primary obs-nav-arrow-btn';
          nextBtn.setAttribute('aria-label', 'Próxima dimensão');
          nextBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';
          nextBtn.onclick = () => nextDimension();
        }

        dimBottomBar.appendChild(prevBtn);
        dimBottomBar.appendChild(stepIndicator);
        dimBottomBar.appendChild(nextBtn);
      }

      // Helper para renderizar os cards individuais de critérios
      function renderCriterionCard(crit, obsInstance) {
        const isMaterialLevel = crit.id === '2.3.5' || crit.type === 'material_level';
        const isMaterialType = crit.id === '2.3.6' || crit.type === 'material_type';
        const isSpecialMaterial = isMaterialLevel || isMaterialType;

        const resp = (obsInstance.responses && obsInstance.responses[crit.id]) || null;
        const comm = (obsInstance.criterionComments && obsInstance.criterionComments[crit.id]) || '';
        const photos = (obsInstance.photos && obsInstance.photos[crit.id]) ? obsInstance.photos[crit.id] : [];
        const isComplete = isCriterionComplete(obsInstance, crit.id);

        const card = document.createElement('div');
        card.id = `crit-card-${crit.id}`;
        card.className = `crit-card ${!isComplete ? 'unanswered' : ''}`;

        const mobileFormat = formatCriterionMobileDisplay(crit);

        let html = `
          <div class="crit-top">
            <div class="crit-header-row">
              <div class="crit-tag">Item ${crit.id}</div>
              ${(!isSpecialMaterial && mobileFormat.isLong) ? `
                <button type="button"
                        class="btn-crit-detail-trigger"
                        onclick="openCriterionDetailModal('${crit.id}')"
                        title="Ver detalhes do enunciado oficial">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                  <span>Detalhes</span>
                </button>
              ` : ''}
            </div>
            <div class="crit-text">
              <span class="crit-text-desktop">${crit.text}</span>
              <span class="crit-text-mobile">${mobileFormat.mainText}</span>
            </div>
          </div>
        `;

        if (isMaterialLevel) {
          const levels = (typeof SYNTHESIS_LEVELS !== 'undefined' && Array.isArray(SYNTHESIS_LEVELS)) ? SYNTHESIS_LEVELS : [];
          html += `<div class="material-levels-list">`;
          levels.forEach(lvl => {
            const isSel = Number(obsInstance.synthesisMaterialDimension) === Number(lvl.level);
            html += `
              <div class="level-box ${isSel ? 'selected' : ''}"
                   ${!appState.isReadOnly ? `onclick="setMaterialLevelResponse(${lvl.level})"` : ''}
                   style="${appState.isReadOnly ? 'cursor:default;' : ''}">
                <div class="level-box-title">${escapeHtmlObs(lvl.title)} ${isSel ? '✓' : ''}</div>
                <div class="level-box-desc">${escapeHtmlObs(lvl.desc)}</div>
              </div>
            `;
          });
          html += `</div>`;
        } else if (isMaterialType) {
          const materials = (typeof SYNTHESIS_MATERIALS !== 'undefined' && Array.isArray(SYNTHESIS_MATERIALS)) ? SYNTHESIS_MATERIALS : [];
          html += `<div class="material-opt-list">`;
          materials.forEach(opt => {
            const isSel = obsInstance.synthesisPredominant === opt;
            html += `
              <div class="material-opt-row ${isSel ? 'selected' : ''}"
                   ${!appState.isReadOnly ? `onclick="setMaterialTypeResponse('${escapeHtmlAttrJsArg(opt)}')"` : ''}
                   style="${appState.isReadOnly ? 'cursor:default;' : ''}">
                <div class="material-opt-radio"></div>
                <span class="material-opt-label">${escapeHtmlObs(opt)}</span>
              </div>
            `;
          });
          html += `</div>`;
        } else {
          const scaleCfg = typeof getCriterionScaleConfig === 'function' ? getCriterionScaleConfig(crit) : { isBinary: false };

          if (crit.type === 'open_text' || scaleCfg.scaleType === 'open_text') {
            const openVal = typeof resp === 'string' ? resp : '';
            html += `
              <div style="margin-top:8px;">
                <textarea class="form-textarea"
                          rows="3"
                          placeholder="${appState.isReadOnly ? 'Sem resposta registrada.' : 'Descreva sua resposta...'}"
                          oninput="setOpenTextResponse('${crit.id}', this.value, this)"
                          ${appState.isReadOnly ? 'disabled' : ''}>${escapeHtmlObs(openVal)}</textarea>
              </div>
            `;
          } else if (crit.type === 'checklist' || scaleCfg.scaleType === 'checklist') {
            const checklistOpts = Array.isArray(crit.options) ? crit.options : [];
            const selectedList = Array.isArray(resp)
              ? resp
              : (resp && Array.isArray(resp.selected) ? resp.selected : []);
            const otherText = (resp && typeof resp.otherText === 'string') ? resp.otherText : '';
            const hasOtherSelected = selectedList.includes('Outros');
            html += `<div class="material-opt-list" style="margin-top:8px;">`;
            checklistOpts.forEach(opt => {
              const isChecked = selectedList.includes(opt);
              html += `
                <label class="material-opt-row ${isChecked ? 'selected' : ''}" style="cursor:${appState.isReadOnly ? 'default' : 'pointer'}; align-items:flex-start; gap:10px;">
                  <input type="checkbox"
                         style="margin-top:3px; flex-shrink:0; width:16px; height:16px; accent-color:var(--primary);"
                         ${isChecked ? 'checked' : ''}
                         ${appState.isReadOnly ? 'disabled' : ''}
                         onchange="toggleChecklistOption('${crit.id}', '${escapeHtmlAttrJsArg(opt)}', this.checked)">
                  <span class="material-opt-label">${escapeHtmlObs(opt)}</span>
                </label>
              `;
            });
            html += `</div>`;
            if (crit.hasOtherInput && hasOtherSelected) {
              html += `
                <div style="margin-top:8px;">
                  <input type="text"
                         id="checklist-other-${crit.id}"
                         class="form-control"
                         placeholder="${appState.isReadOnly ? 'Sem especificação.' : 'Especifique outros aspectos observados...'}"
                         value="${escapeHtmlObs(otherText)}"
                         oninput="setChecklistOtherText('${crit.id}', this.value, this)"
                         ${appState.isReadOnly ? 'disabled' : ''}>
                </div>
              `;
            }
          } else if (scaleCfg.scaleType === 'coverage_quantity') {
            const opts = Array.isArray(scaleCfg.options) && scaleCfg.options.length > 0 ? scaleCfg.options : [
              { value: 'todas', label: 'Todas', badgeClass: 'is-consistent' },
              { value: 'maioria', label: 'Maioria', badgeClass: 'is-partial' },
              { value: 'minoria', label: 'Minoria', badgeClass: 'is-notdone' },
              { value: 'na', label: 'Não se Aplica', badgeClass: 'is-na' }
            ];
            const classForBadge = {
              'is-consistent': 'active-consistent',
              'is-partial': 'active-partial',
              'is-notdone': 'active-notdone',
              'is-na': 'active-na'
            };
            html += `<div class="scale-4col-group">`;
            opts.forEach(opt => {
              const activeCls = resp === opt.value ? (classForBadge[opt.badgeClass] || 'active-consistent') : '';
              html += `
                <button class="scale-opt ${activeCls}"
                        onclick="setResponse('${crit.id}', '${opt.value}')" ${appState.isReadOnly ? 'disabled' : ''}>
                  ${escapeHtmlObs(opt.label)}
                </button>
              `;
            });
            html += `</div>`;
          } else if (scaleCfg.isBinary) {
            const yesActiveCls = resp === 'yes' ? (scaleCfg.positiveValue === 'yes' ? 'active-consistent' : 'active-notdone') : '';
            const noActiveCls = resp === 'no' ? (scaleCfg.positiveValue === 'no' ? 'active-consistent' : 'active-notdone') : '';
            html += `
              <div class="scale-3col-group">
                <button class="scale-opt ${yesActiveCls}"
                        onclick="setResponse('${crit.id}', 'yes')" ${appState.isReadOnly ? 'disabled' : ''}>
                  Sim
                </button>
                <button class="scale-opt ${noActiveCls}"
                        onclick="setResponse('${crit.id}', 'no')" ${appState.isReadOnly ? 'disabled' : ''}>
                  Não
                </button>
                <button class="scale-opt ${resp === 'na' ? 'active-na' : ''}"
                        onclick="setResponse('${crit.id}', 'na')" ${appState.isReadOnly ? 'disabled' : ''}
                        title="Item não aplicável na rotina deste dia">
                  Não se Aplica
                </button>
              </div>
            `;

            if (obsInstance.evaluatedType === 'turma' && (resp === 'yes' || resp === 'no' || resp === 'consistent' || resp === 'partial')) {
              const activeTeachers = getActiveTeachersForObs(obsInstance);
              const teacherResps = (obsInstance.teacherResponses && obsInstance.teacherResponses[crit.id]) || {};
              if (activeTeachers.length > 0) {
                html += `
                  <div class="teacher-ratings-panel" id="teacher-ratings-panel-${crit.id}">
                    <div class="teacher-ratings-panel-title">Avaliação por professor(a)</div>
                `;
                activeTeachers.forEach(tName => {
                  const tResp = teacherResps[tName] || { status: null, comment: '' };
                  const tStatus = tResp.status || null;
                  const tComment = tResp.comment || '';
                  const needsComment = tStatus === 'na';
                  const isCommentMissing = needsComment && !tComment.trim();
                  const safeTNameArg = escapeHtmlAttrJsArg(tName);
                  const tYesCls = tStatus === 'yes' ? (scaleCfg.positiveValue === 'yes' ? 'active-consistent' : 'active-notdone') : '';
                  const tNoCls = tStatus === 'no' ? (scaleCfg.positiveValue === 'no' ? 'active-consistent' : 'active-notdone') : '';
                  html += `
                    <div class="teacher-rating-row">
                      <div class="teacher-rating-head">
                        <span class="teacher-rating-name">${escapeHtmlObs(tName)}</span>
                        <div class="teacher-scale-group is-3col">
                          <button type="button"
                                  class="teacher-scale-btn ${tYesCls}"
                                  onclick="setTeacherCriterionResponse('${crit.id}', '${safeTNameArg}', 'yes')"
                                  ${appState.isReadOnly ? 'disabled' : ''}>
                            Sim
                          </button>
                          <button type="button"
                                  class="teacher-scale-btn ${tNoCls}"
                                  onclick="setTeacherCriterionResponse('${crit.id}', '${safeTNameArg}', 'no')"
                                  ${appState.isReadOnly ? 'disabled' : ''}>
                            Não
                          </button>
                          <button type="button"
                                  class="teacher-scale-btn ${tStatus === 'na' ? 'active-na' : ''}"
                                  onclick="setTeacherCriterionResponse('${crit.id}', '${safeTNameArg}', 'na')"
                                  ${appState.isReadOnly ? 'disabled' : ''}>
                            Não se Aplica
                          </button>
                        </div>
                      </div>
                      ${needsComment ? `
                        <div class="teacher-rating-comment-wrap">
                          <textarea class="form-textarea teacher-rating-comment-input ${isCommentMissing ? 'is-missing' : ''}"
                                    rows="2"
                                    placeholder="${appState.isReadOnly ? 'Sem justificativa.' : 'Justificativa obrigatória (Não se Aplica)...'}"
                                    oninput="setTeacherCriterionComment('${crit.id}', '${safeTNameArg}', this.value, this)"
                                    ${appState.isReadOnly ? 'disabled' : ''}>${escapeHtmlObs(tComment)}</textarea>
                        </div>
                      ` : ''}
                    </div>
                  `;
                });
                html += `</div>`;
              }
            }
          } else {
            html += `
              <div class="scale-4col-group">
                <button class="scale-opt ${resp === 'consistent' ? 'active-consistent' : ''}" 
                        onclick="setResponse('${crit.id}', 'consistent')" ${appState.isReadOnly ? 'disabled' : ''}>
                  ${obsInstance.evaluatedType === 'coordenador' ? 'Sim / Cons.' : 'Consistente'}
                </button>
                <button class="scale-opt ${resp === 'partial' ? 'active-partial' : ''}" 
                        onclick="setResponse('${crit.id}', 'partial')" ${appState.isReadOnly ? 'disabled' : ''}>
                  Parcial
                </button>
                <button class="scale-opt ${resp === 'not_done' ? 'active-notdone' : ''}" 
                        onclick="setResponse('${crit.id}', 'not_done')" ${appState.isReadOnly ? 'disabled' : ''}>
                  ${obsInstance.evaluatedType === 'coordenador' ? 'Não / Não R.' : 'Não Realizado'}
                </button>
                <button class="scale-opt ${resp === 'na' ? 'active-na' : ''}" 
                        onclick="setResponse('${crit.id}', 'na')" ${appState.isReadOnly ? 'disabled' : ''}
                        title="Item não aplicável na rotina deste dia">
                  Não se Aplica
                </button>
              </div>
            `;

            if (obsInstance.evaluatedType === 'turma' && (resp === 'consistent' || resp === 'partial')) {
              const activeTeachers = getActiveTeachersForObs(obsInstance);
              const teacherResps = (obsInstance.teacherResponses && obsInstance.teacherResponses[crit.id]) || {};
              if (activeTeachers.length > 0) {
                html += `
                  <div class="teacher-ratings-panel" id="teacher-ratings-panel-${crit.id}">
                    <div class="teacher-ratings-panel-title">Avaliação por professor(a)</div>
                `;
                activeTeachers.forEach(tName => {
                  const tResp = teacherResps[tName] || { status: null, comment: '' };
                  const tStatus = tResp.status || null;
                  const tComment = tResp.comment || '';
                  const needsComment = tStatus === 'partial' || tStatus === 'na';
                  const isCommentMissing = needsComment && !tComment.trim();
                  const safeTNameArg = escapeHtmlAttrJsArg(tName);
                  html += `
                    <div class="teacher-rating-row">
                      <div class="teacher-rating-head">
                        <span class="teacher-rating-name">${escapeHtmlObs(tName)}</span>
                        <div class="teacher-scale-group">
                          <button type="button"
                                  class="teacher-scale-btn ${tStatus === 'consistent' ? 'active-consistent' : ''}"
                                  onclick="setTeacherCriterionResponse('${crit.id}', '${safeTNameArg}', 'consistent')"
                                  ${appState.isReadOnly ? 'disabled' : ''}>
                            Consistente
                          </button>
                          <button type="button"
                                  class="teacher-scale-btn ${tStatus === 'partial' ? 'active-partial' : ''}"
                                  onclick="setTeacherCriterionResponse('${crit.id}', '${safeTNameArg}', 'partial')"
                                  ${appState.isReadOnly ? 'disabled' : ''}>
                            Parcial
                          </button>
                          <button type="button"
                                  class="teacher-scale-btn ${tStatus === 'not_done' ? 'active-notdone' : ''}"
                                  onclick="setTeacherCriterionResponse('${crit.id}', '${safeTNameArg}', 'not_done')"
                                  ${appState.isReadOnly ? 'disabled' : ''}>
                            Não Realizado
                          </button>
                          <button type="button"
                                  class="teacher-scale-btn ${tStatus === 'na' ? 'active-na' : ''}"
                                  onclick="setTeacherCriterionResponse('${crit.id}', '${safeTNameArg}', 'na')"
                                  ${appState.isReadOnly ? 'disabled' : ''}>
                            Não se Aplica
                          </button>
                        </div>
                      </div>
                      ${needsComment ? `
                        <div class="teacher-rating-comment-wrap">
                          <textarea class="form-textarea teacher-rating-comment-input ${isCommentMissing ? 'is-missing' : ''}"
                                    rows="2"
                                    placeholder="${appState.isReadOnly ? 'Sem justificativa.' : `Justificativa obrigatória (${tStatus === 'partial' ? 'Parcial' : 'Não se Aplica'})...`}"
                                    oninput="setTeacherCriterionComment('${crit.id}', '${safeTNameArg}', this.value, this)"
                                    ${appState.isReadOnly ? 'disabled' : ''}>${escapeHtmlObs(tComment)}</textarea>
                        </div>
                      ` : ''}
                    </div>
                  `;
                });
                html += `</div>`;
              }
            }
          }
        }

        const extraMap = (appState.openCriterionExtras && appState.openCriterionExtras[crit.id]) || {};
        const hasCommentText = Boolean(comm && comm.trim().length > 0);
        const showCommentBox = Boolean(extraMap.comment || hasCommentText);
        const showPhotoBox = Boolean(extraMap.photo || photos.length > 0);

        html += `
          <div class="crit-secondary-bar">
            <button type="button"
                    class="crit-sec-btn ${hasCommentText ? 'has-data' : ''} ${showCommentBox ? 'is-open' : ''}"
                    onclick="toggleCriterionExtra('${crit.id}', 'comment')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              <span>${hasCommentText ? 'Comentário salvo' : (showCommentBox ? 'Ocultar comentário' : 'Comentário')}</span>
            </button>
            ${(!appState.isReadOnly || photos.length > 0) ? `
              <button type="button"
                      class="crit-sec-btn ${photos.length > 0 ? 'has-data' : ''} ${showPhotoBox ? 'is-open' : ''}"
                      onclick="${(photos.length === 0 && !appState.isReadOnly) ? `triggerPhotoUpload('${crit.id}')` : `toggleCriterionExtra('${crit.id}', 'photo')`}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                <span>${photos.length > 0 ? `Fotos (${photos.length})` : 'Anexar foto'}</span>
              </button>
            ` : ''}
          </div>
        `;

        if (showPhotoBox) {
          html += `
            <div class="crit-evidence-container">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span style="font-size:12px; font-weight:600; color:var(--text-secondary);">Evidências fotográficas</span>
                ${!appState.isReadOnly ? `
                  <button type="button" class="btn-add-photo" onclick="triggerPhotoUpload('${crit.id}')">
                    + Adicionar foto
                  </button>
                ` : ''}
              </div>
              <div class="photo-evidence-bar" id="photo-box-${crit.id}">
          `;
          photos.forEach((photoUri, pIdx) => {
            html += `
              <div class="photo-thumb-wrapper">
                <img src="${photoUri}" alt="Evidência ${crit.id}" onclick="previewImage('${photoUri}')">
                ${!appState.isReadOnly ? `
                  <button class="photo-del-btn" onclick="removePhoto('${crit.id}', ${pIdx})">✕</button>
                ` : ''}
              </div>
            `;
          });
          html += `
              </div>
            </div>
          `;
        }

        if (showCommentBox) {
          html += `
            <div class="crit-comment-input">
              <textarea class="form-textarea" 
                        placeholder="${appState.isReadOnly ? 'Sem anotações complementares.' : 'Descreva a evidência ou observação pontual...'}"
                        onchange="setComment('${crit.id}', this.value)"
                        ${appState.isReadOnly ? 'disabled' : ''}>${comm}</textarea>
            </div>
          `;
        }

        card.innerHTML = html;
        return card;
      }

      // Critérios organizados:
      // Se for Coordenador (Instrumento do Formador): SEM subdimensões -> variáveis sempre visíveis diretamente!
      // Se for Professor: COM subdimensões em acordeão (clique no nome da subdimensão expande/recolhe variáveis).
      const currentSec = getActiveSections(appState.currentObs)[appState.activeTabIndex];
      const container = document.getElementById('criteriaListContainer');
      container.innerHTML = `
        <div style="font-size:18px; font-weight:800; color:var(--primary-dark); margin-bottom:${currentSec.subtitle ? '4px' : '14px'}; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
          <span>${appState.activeTabIndex + 1}. ${(currentSec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim()}</span>
        </div>
        ${currentSec.subtitle ? `<div style="font-size:13px; font-weight:600; color:var(--text-secondary); margin-bottom:14px;">${escapeHtmlObs(currentSec.subtitle)}</div>` : ''}
      `;

      const isCoordinator = obs.evaluatedType === 'coordenador';

      if (isCoordinator) {
        // Instrumento do Formador: Não há subdimensões. As variáveis são exibidas diretamente.
        currentSec.subSections.forEach(sub => {
          sub.criteria.forEach(crit => {
            const card = renderCriterionCard(crit, obs);
            container.appendChild(card);
          });
        });
      } else {
        // Instrumento da Professora: Possui subdimensões em formato acordeão (todas podem ficar recolhidas)
        if (!appState.openSubdimensions) {
          appState.openSubdimensions = {};
        }

        currentSec.subSections.forEach(sub => {
          let subFilled = 0;
          const subTotal = sub.criteria.length;
          sub.criteria.forEach(c => {
            if (isCriterionComplete(obs, c.id)) subFilled++;
          });
          const isSubPending = subFilled < subTotal;
          const isOpen = !!appState.openSubdimensions[sub.id];

          const subCard = document.createElement('div');
          subCard.id = `subdim-card-${sub.id}`;
          subCard.className = `subdim-accordion-card ${isSubPending && !appState.isReadOnly ? 'pending-highlight' : ''}`;

          subCard.innerHTML = `
            <div class="subdim-accordion-header" onclick="toggleSubdimension('${sub.id}')" title="Clique para ${isOpen ? 'recolher' : 'abrir'} critérios da subdimensão">
              <div class="subdim-title-group">
                <span class="subdim-number-tag">${sub.id}</span>
                <span class="subdim-title-text">${sub.title}</span>
              </div>
              <div class="subdim-header-right">
                ${(!isSubPending || appState.isReadOnly) ? `
                  <span class="subdim-completed-badge">
                    ✓ ${subFilled}/${subTotal}
                  </span>
                ` : ''}
                <svg class="subdim-chevron ${isOpen ? 'open' : ''}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
              </div>
            </div>
            <div class="subdim-body ${isOpen ? 'open' : ''}">
            </div>
          `;

          const subBody = subCard.querySelector('.subdim-body');
          if (subBody) {
            const onSubBodyInteract = (e) => {
              if (e.target && e.target.closest && e.target.closest('.scale-opt, .teacher-scale-btn, .level-box, .material-opt-row')) return;
              cancelSubdimAutoCollapse(sub.id);
            };
            subBody.addEventListener('pointerdown', onSubBodyInteract, { passive: true });
            subBody.addEventListener('focusin', () => cancelSubdimAutoCollapse(sub.id));
            subBody.addEventListener('input', () => cancelSubdimAutoCollapse(sub.id));
          }

          sub.criteria.forEach(crit => {
            const card = renderCriterionCard(crit, obs);
            subBody.appendChild(card);
          });

          container.appendChild(subCard);
        });
      }

      // O rodapé #dimBottomBar já contém o botão "Síntese →" na última dimensão
      const footer = document.getElementById('obsFooterActions');
      if (footer) {
        footer.style.display = 'none';
        footer.innerHTML = '';
      }

      if (preserveScroll) {
        window.scrollTo(0, previousScroll);
        requestAnimationFrame(() => window.scrollTo(0, previousScroll));
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    function checkAndScheduleSubdimAutoCollapse(obs, critId) {
      if (!obs || obs.evaluatedType === 'coordenador') return;
      let targetSub = null;
      getActiveSections(obs).forEach(sec => {
        (sec.subSections || []).forEach(sub => {
          if ((sub.criteria || []).some(c => c.id === critId)) {
            targetSub = sub;
          }
        });
      });
      if (!targetSub) return;
      const isNowComplete = (targetSub.criteria || []).every(c => isCriterionComplete(obs, c.id));
      if (isNowComplete) {
        scheduleSubdimAutoCollapse(targetSub.id);
      } else {
        cancelSubdimAutoCollapse(targetSub.id);
      }
    }

    function setResponse(critId, val) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;
      let targetSub = null;
      if (obs.evaluatedType !== 'coordenador') {
        getActiveSections(obs).forEach(sec => {
          (sec.subSections || []).forEach(sub => {
            if ((sub.criteria || []).some(c => c.id === critId)) {
              targetSub = sub;
            }
          });
        });
      }
      const wasSubComplete = targetSub
        ? (targetSub.criteria || []).every(c => isCriterionComplete(obs, c.id))
        : false;

      const prevVal = obs.responses ? obs.responses[critId] : null;
      if (!obs.responses) obs.responses = {};
      obs.responses[critId] = val;

      if (obs.evaluatedType === 'turma') {
        if (!obs.teacherResponses) obs.teacherResponses = {};
        const allTeachers = (obs.teachers && obs.teachers.length > 0)
          ? obs.teachers
          : (obs.teacherName ? [obs.teacherName] : []);
        const scaleCfg = typeof getCriterionScaleConfig === 'function' ? getCriterionScaleConfig(critId) : { isBinary: false };

        if (scaleCfg.isBinary) {
          if (val === 'na') {
            obs.teacherResponses[critId] = {};
            allTeachers.forEach(tName => {
              obs.teacherResponses[critId][tName] = { status: 'na', comment: '' };
            });
          } else if (val === 'yes' || val === 'no') {
            if (allTeachers.length === 1) {
              const onlyTeacher = allTeachers[0];
              obs.teacherResponses[critId] = {
                [onlyTeacher]: { status: val, comment: '' }
              };
            } else if (!obs.teacherResponses[critId] || prevVal === 'na') {
              obs.teacherResponses[critId] = {};
            }
          }
        } else if (val === 'not_done' || val === 'na') {
          obs.teacherResponses[critId] = {};
          allTeachers.forEach(tName => {
            obs.teacherResponses[critId][tName] = { status: val, comment: '' };
          });
        } else if (val === 'consistent' || val === 'partial') {
          if (allTeachers.length === 1) {
            const onlyTeacher = allTeachers[0];
            const prevT = obs.teacherResponses[critId] && obs.teacherResponses[critId][onlyTeacher];
            const keepComment = val === 'partial' && prevT && (prevT.status === 'partial' || prevT.status === 'na');
            obs.teacherResponses[critId] = {
              [onlyTeacher]: { status: val, comment: keepComment ? (prevT.comment || '') : '' }
            };
          } else if (!obs.teacherResponses[critId] || prevVal === 'not_done' || prevVal === 'na') {
            obs.teacherResponses[critId] = {};
          }
        }
      }

      saveState();
      renderActiveObservation(true);

      if (targetSub) {
        const isNowComplete = (targetSub.criteria || []).every(c => isCriterionComplete(obs, c.id));
        if (isNowComplete && (!wasSubComplete || subdimPendingAutoCollapse[targetSub.id])) {
          scheduleSubdimAutoCollapse(targetSub.id);
        } else {
          cancelSubdimAutoCollapse(targetSub.id);
        }
      }
    }

    function setMaterialLevelResponse(level) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;
      obs.synthesisMaterialDimension = level;
      saveState();
      renderActiveObservation(true);
      checkAndScheduleSubdimAutoCollapse(obs, '2.3.5');
    }

    function setMaterialTypeResponse(materialText) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;
      obs.synthesisPredominant = materialText;
      saveState();
      renderActiveObservation(true);
      checkAndScheduleSubdimAutoCollapse(obs, '2.3.6');
    }

    function setOpenTextResponse(critId, text) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;
      if (!obs.responses) obs.responses = {};
      obs.responses[critId] = text;

      const cardEl = document.getElementById(`crit-card-${critId}`);
      if (cardEl && cardEl.classList) {
        cardEl.classList.toggle('unanswered', !isCriterionComplete(obs, critId));
      }

      saveState();
      updateActiveObsHeaderValidationUI();
    }

    function toggleChecklistOption(critId, optionText, isChecked) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;
      if (!obs.responses) obs.responses = {};
      const current = obs.responses[critId];
      const selected = Array.isArray(current)
        ? [...current]
        : (current && Array.isArray(current.selected) ? [...current.selected] : []);
      const otherText = (current && typeof current.otherText === 'string') ? current.otherText : '';

      const nextSelected = isChecked
        ? (selected.includes(optionText) ? selected : [...selected, optionText])
        : selected.filter(o => o !== optionText);

      obs.responses[critId] = {
        selected: nextSelected,
        otherText: nextSelected.includes('Outros') ? otherText : ''
      };

      saveState();
      renderActiveObservation(true);
    }

    function setChecklistOtherText(critId, text) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;
      if (!obs.responses) obs.responses = {};
      const current = obs.responses[critId];
      const selected = Array.isArray(current)
        ? [...current]
        : (current && Array.isArray(current.selected) ? [...current.selected] : []);
      obs.responses[critId] = {
        selected,
        otherText: text
      };

      const cardEl = document.getElementById(`crit-card-${critId}`);
      if (cardEl && cardEl.classList) {
        cardEl.classList.toggle('unanswered', !isCriterionComplete(obs, critId));
      }

      saveState();
      updateActiveObsHeaderValidationUI();
    }

    function setTeacherCriterionResponse(critId, teacherName, status) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;
      if (!obs.teacherResponses) obs.teacherResponses = {};
      if (!obs.teacherResponses[critId]) obs.teacherResponses[critId] = {};
      const prev = obs.teacherResponses[critId][teacherName] || { status: null, comment: '' };
      const keepComment = (status === 'partial' || status === 'na') && (prev.status === 'partial' || prev.status === 'na');
      obs.teacherResponses[critId][teacherName] = {
        status: status,
        comment: keepComment ? (prev.comment || '') : ''
      };
      saveState();
      renderActiveObservation(true);
      checkAndScheduleSubdimAutoCollapse(obs, critId);
    }

    function setTeacherCriterionComment(critId, teacherName, text, textareaEl = null) {
      if (appState.isReadOnly || !appState.currentObs) return;
      const obs = appState.currentObs;
      if (!obs.teacherResponses) obs.teacherResponses = {};
      if (!obs.teacherResponses[critId]) obs.teacherResponses[critId] = {};
      if (!obs.teacherResponses[critId][teacherName]) {
        obs.teacherResponses[critId][teacherName] = { status: 'partial', comment: '' };
      }
      obs.teacherResponses[critId][teacherName].comment = text;

      const isMissing = !text || !text.trim();
      if (textareaEl && textareaEl.classList) {
        textareaEl.classList.toggle('is-missing', isMissing);
      }
      const cardEl = document.getElementById(`crit-card-${critId}`);
      if (cardEl && cardEl.classList) {
        cardEl.classList.toggle('unanswered', !isCriterionComplete(obs, critId));
      }

      saveState();
      updateActiveObsHeaderValidationUI();
    }

    function updateActiveObsHeaderValidationUI() {
      const valBanner = document.getElementById('activeObsValidationBanner');
      if (valBanner) {
        valBanner.classList.remove('visible');
        valBanner.style.display = 'none';
      }
      const pendingBtnEl = document.getElementById('obsTopbarPendingBtn');
      if (pendingBtnEl) {
        pendingBtnEl.style.display = 'none';
      }

      const obs = appState.currentObs;
      if (!obs) return;

      const sections = getActiveSections(obs) || [];
      let totalCriteria = 0;
      let filledCriteria = 0;
      sections.forEach(sec => {
        (sec.subSections || []).forEach(sub => {
          (sub.criteria || []).forEach(c => {
            totalCriteria++;
            if (isCriterionComplete(obs, c.id)) filledCriteria++;
          });
        });
      });

      const progressPct = totalCriteria > 0 ? Math.round((filledCriteria / totalCriteria) * 100) : 0;
      const progBarEl = document.getElementById('activeObsProgressBar');
      const progTextEl = document.getElementById('activeObsProgressText');
      if (progBarEl) progBarEl.style.width = `${progressPct}%`;
      if (progTextEl) progTextEl.innerText = `${filledCriteria}/${totalCriteria}`;

      const pillsStrip = document.getElementById('obsDimPillsStrip');
      if (pillsStrip) {
        const pillEls = pillsStrip.querySelectorAll('.obs-dim-pill');
        sections.forEach((sec, idx) => {
          const pill = pillEls[idx];
          if (!pill) return;
          let filled = 0, total = 0;
          (sec.subSections || []).forEach(sub => (sub.criteria || []).forEach(c => {
            total++;
            if (isCriterionComplete(obs, c.id)) filled++;
          }));
          const isComplete = total > 0 && filled === total;
          pill.classList.toggle('is-complete', isComplete);
          pill.classList.toggle('is-pending', !isComplete);
          const statusEl = pill.querySelector('.obs-dim-pill-status');
          if (statusEl) {
            statusEl.innerHTML = isComplete
              ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
              : `${filled}/${total}`;
          }
        });
      }

      if (obs.evaluatedType !== 'coordenador') {
        const currentSec = sections[appState.activeTabIndex];
        if (currentSec && Array.isArray(currentSec.subSections)) {
          currentSec.subSections.forEach(sub => {
            const subCard = document.getElementById(`subdim-card-${sub.id}`);
            if (!subCard) return;
            let subFilled = 0;
            const subTotal = (sub.criteria || []).length;
            (sub.criteria || []).forEach(c => {
              if (isCriterionComplete(obs, c.id)) subFilled++;
            });
            const isSubPending = subFilled < subTotal;
            subCard.classList.toggle('pending-highlight', isSubPending && !appState.isReadOnly);

            const headerRight = subCard.querySelector('.subdim-header-right');
            if (headerRight) {
              let completedBadge = headerRight.querySelector('.subdim-completed-badge');
              if (!isSubPending || appState.isReadOnly) {
                if (!completedBadge) {
                  completedBadge = document.createElement('span');
                  completedBadge.className = 'subdim-completed-badge';
                  const chevron = headerRight.querySelector('.subdim-chevron');
                  headerRight.insertBefore(completedBadge, chevron || null);
                }
                completedBadge.textContent = `✓ ${subFilled}/${subTotal}`;
              } else if (completedBadge) {
                completedBadge.remove();
              }
            }
          });
        }
      }
    }

    // PILAR 5: Manipulação Reativa de Atribuição a Docente em Itens Parciais
    function setCriterionPartialTeacher(critId, teacherName, isChecked, inputEl = null) {
      if (appState.isReadOnly || !appState.currentObs) return;
      if (!appState.currentObs.partialAttributions) appState.currentObs.partialAttributions = {};
      if (!appState.currentObs.partialAttributions[critId]) {
        appState.currentObs.partialAttributions[critId] = { teachers: [], justification: '' };
      }

      let teachers = appState.currentObs.partialAttributions[critId].teachers || [];
      if (isChecked) {
        if (!teachers.includes(teacherName)) teachers.push(teacherName);
      } else {
        teachers = teachers.filter(t => t !== teacherName);
      }
      appState.currentObs.partialAttributions[critId].teachers = teachers;
      if (inputEl && typeof inputEl.closest === 'function') {
        const lbl = inputEl.closest('label');
        if (lbl) lbl.classList.toggle('selected', Boolean(isChecked));
      }
      saveState();
      // Atualiza o banner de validação e contador de pendências sem perder foco
      updateActiveObsHeaderValidationUI();
    }


    function getActiveTeachersForObs(obs) {
      if (!obs) return [];
      let teachers = (obs.teachers && obs.teachers.length > 0)
        ? obs.teachers
        : (obs.teacherName ? [obs.teacherName] : []);
      if (obs.isIntegral && obs.integralStage === 'matutino') {
        teachers = (obs.teachersMorning && obs.teachersMorning.length > 0)
          ? obs.teachersMorning
          : teachers.slice(0, 2);
      }
      return teachers;
    }

    // PILAR 16: Alternância da visibilidade da caixa de apontamento consistente
    function toggleCriterionConsistentBox(critId) {
      if (!appState.openConsistentBoxes) appState.openConsistentBoxes = {};
      const nextOpen = !appState.openConsistentBoxes[critId];
      appState.openConsistentBoxes[critId] = nextOpen;
      if (nextOpen && appState.currentObs) {
        const teachers = getActiveTeachersForObs(appState.currentObs);
        if (teachers.length === 1) {
          if (!appState.currentObs.consistentAttributions) appState.currentObs.consistentAttributions = {};
          if (!appState.currentObs.consistentAttributions[critId]) {
            appState.currentObs.consistentAttributions[critId] = { teachers: [teachers[0]], note: '' };
            saveState();
          } else if (!Array.isArray(appState.currentObs.consistentAttributions[critId].teachers) || appState.currentObs.consistentAttributions[critId].teachers.length === 0) {
            appState.currentObs.consistentAttributions[critId].teachers = [teachers[0]];
            saveState();
          }
        }
      }
      renderActiveObservation(true);
    }

    function toggleCriterionExtra(critId, field) {
      if (!appState.openCriterionExtras || typeof appState.openCriterionExtras !== 'object') {
        appState.openCriterionExtras = {};
      }
      if (!appState.openCriterionExtras[critId]) {
        appState.openCriterionExtras[critId] = { comment: false, photo: false };
      }
      appState.openCriterionExtras[critId][field] = !appState.openCriterionExtras[critId][field];
      renderActiveObservation(true);
    }

    // PILAR 16: Seleção reativa de docente(s) para apontamento consistente
    function setCriterionConsistentTeacher(critId, teacherName, isChecked, inputEl = null) {
      if (appState.isReadOnly || !appState.currentObs) return;
      if (!appState.currentObs.consistentAttributions) appState.currentObs.consistentAttributions = {};
      if (!appState.currentObs.consistentAttributions[critId]) {
        appState.currentObs.consistentAttributions[critId] = { teachers: [], note: '' };
      }

      let teachers = appState.currentObs.consistentAttributions[critId].teachers || [];
      if (isChecked) {
        if (!teachers.includes(teacherName)) teachers.push(teacherName);
      } else {
        teachers = teachers.filter(t => t !== teacherName);
      }
      appState.currentObs.consistentAttributions[critId].teachers = teachers;
      if (inputEl && typeof inputEl.closest === 'function') {
        const lbl = inputEl.closest('label');
        if (lbl) lbl.classList.toggle('selected', Boolean(isChecked));
      }
      saveState();
    }

    // PILAR 16: Anotação descritiva reativa em prática consistente
    function setCriterionConsistentNote(critId, text) {
      if (appState.isReadOnly || !appState.currentObs) return;
      if (!appState.currentObs.consistentAttributions) appState.currentObs.consistentAttributions = {};
      if (!appState.currentObs.consistentAttributions[critId]) {
        const teachers = getActiveTeachersForObs(appState.currentObs);
        appState.currentObs.consistentAttributions[critId] = {
          teachers: teachers.length === 1 ? [teachers[0]] : [],
          note: ''
        };
      } else if ((!appState.currentObs.consistentAttributions[critId].teachers || appState.currentObs.consistentAttributions[critId].teachers.length === 0)) {
        const teachers = getActiveTeachersForObs(appState.currentObs);
        if (teachers.length === 1) {
          appState.currentObs.consistentAttributions[critId].teachers = [teachers[0]];
        }
      }
      appState.currentObs.consistentAttributions[critId].note = text;
      saveState();
    }

    // PILAR 5: Manipulação Reativa da Justificativa Descritiva em Itens Parciais
    function setCriterionPartialJustification(critId, text) {
      if (appState.isReadOnly || !appState.currentObs) return;
      if (!appState.currentObs.partialAttributions) appState.currentObs.partialAttributions = {};
      if (!appState.currentObs.partialAttributions[critId]) {
        appState.currentObs.partialAttributions[critId] = { teachers: [], justification: '' };
      }
      appState.currentObs.partialAttributions[critId].justification = text;
      saveState();
      // Atualiza o banner de validação e contador de pendências sem perder foco
      updateActiveObsHeaderValidationUI();
    }

    function setComment(critId, val) {
      if (appState.isReadOnly || !appState.currentObs) return;
      appState.currentObs.criterionComments[critId] = val;
      saveState();
    }

    function triggerPhotoUpload(critId) {
      if (appState.isReadOnly) return;
      appState.uploadTargetCritId = critId;
      document.getElementById('evidenceFileInput').click();
    }

    function handlePhotoUpload(e) {
      const file = e.target.files[0];
      if (!file || !appState.uploadTargetCritId || !appState.currentObs) return;

      const reader = new FileReader();
      reader.onload = function(evt) {
        const img = new Image();
        img.onload = function() {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const MAX_SIZE = 1024;

          if (width > height) {
            if (width > MAX_SIZE) {
              height = Math.round(height * (MAX_SIZE / width));
              width = MAX_SIZE;
            }
          } else {
            if (height > MAX_SIZE) {
              width = Math.round(width * (MAX_SIZE / height));
              height = MAX_SIZE;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // Comprime para JPEG com 60% de qualidade para aliviar o localStorage
          const base64 = canvas.toDataURL('image/jpeg', 0.6);

          if (!appState.currentObs.photos) appState.currentObs.photos = {};
          if (!appState.currentObs.photos[appState.uploadTargetCritId]) {
            appState.currentObs.photos[appState.uploadTargetCritId] = [];
          }
          
          appState.currentObs.photos[appState.uploadTargetCritId].push(base64);
          
          const saved = saveState();
          if (saved) {
            const isSynth = document.getElementById('screenSynthesis') && document.getElementById('screenSynthesis').classList.contains('active');
            if (isSynth) {
              renderSynthesisScreen(true);
            } else {
              renderActiveObservation(true);
            }
            showToast('Foto anexada com sucesso!');
          } else {
            // Se falhar ao salvar (ex: localStorage lotado), remove a foto do estado em memória
            appState.currentObs.photos[appState.uploadTargetCritId].pop();
          }
        };
        img.src = evt.target.result;
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    }

    function removePhoto(critId, pIdx) {
      if (appState.isReadOnly || !appState.currentObs) return;
      if (appState.currentObs.photos && appState.currentObs.photos[critId]) {
        appState.currentObs.photos[critId].splice(pIdx, 1);
        if (appState.currentObs.photos[critId].length === 0) {
          delete appState.currentObs.photos[critId];
        }
        saveState();
        const isSynth = document.getElementById('screenSynthesis') && document.getElementById('screenSynthesis').classList.contains('active');
        if (isSynth) {
          renderSynthesisScreen(true);
        } else {
          renderActiveObservation(true);
        }
      }
    }

    function previewImage(src) {
      const modal = document.getElementById('modalImagePreview');
      const img = document.getElementById('modalImagePreviewImg');
      if (modal && img) {
        img.src = src || '';
        modal.classList.add('active');
      }
    }

    function closeImagePreviewModal() {
      const modal = document.getElementById('modalImagePreview');
      const img = document.getElementById('modalImagePreviewImg');
      if (modal) modal.classList.remove('active');
      if (img) img.src = '';
    }

    function closeDimQuickMenu() {
      const backdrop = document.getElementById('obsDimQuickBackdrop');
      const menu = document.getElementById('obsDimQuickMenu');
      if (backdrop) backdrop.style.display = 'none';
      if (menu) menu.style.display = 'none';
    }

    function toggleDimQuickMenu() {
      const backdrop = document.getElementById('obsDimQuickBackdrop');
      const menu = document.getElementById('obsDimQuickMenu');
      const obs = appState.currentObs;
      if (!backdrop || !menu || !obs) return;

      if (menu.style.display === 'flex') {
        closeDimQuickMenu();
        return;
      }

      const sections = getActiveSections(obs) || [];
      menu.innerHTML = '';
      sections.forEach((sec, idx) => {
        let filled = 0, total = 0;
        (sec.subSections || []).forEach(sub => (sub.criteria || []).forEach(c => {
          total++;
          if (isCriterionComplete(obs, c.id)) filled++;
        }));
        const isComplete = total > 0 && filled === total;
        const isActive = idx === appState.activeTabIndex;
        const rawTitle = (sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim() || `Dimensão ${idx + 1}`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `obs-dim-quick-item ${isActive ? 'is-active' : ''} ${isComplete ? 'is-complete' : ''}`;
        btn.setAttribute('role', 'menuitem');
        const labelSpan = document.createElement('span');
        labelSpan.textContent = `${idx + 1}. ${rawTitle}`;
        const statusSpan = document.createElement('span');
        statusSpan.className = 'obs-dim-quick-status';
        if (isComplete) {
          statusSpan.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
        } else {
          statusSpan.textContent = `${filled}/${total}`;
        }
        btn.appendChild(labelSpan);
        btn.appendChild(statusSpan);
        btn.onclick = () => {
          cancelSubdimAutoCollapse();
          closeDimQuickMenu();
          appState.activeTabIndex = idx;
          renderActiveObservation(false);
        };
        menu.appendChild(btn);
      });

      backdrop.style.display = 'block';
      menu.style.display = 'flex';
    }

    function nextDimension() {
      cancelSubdimAutoCollapse();
      closeDimQuickMenu();
      if (appState.activeTabIndex < getActiveSections(appState.currentObs).length - 1) {
        appState.activeTabIndex++;
        renderActiveObservation(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    function prevDimension() {
      cancelSubdimAutoCollapse();
      closeDimQuickMenu();
      if (appState.activeTabIndex > 0) {
        appState.activeTabIndex--;
        renderActiveObservation(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    function backToCriteria() {
      renderActiveObservation(false);
    }

    function goToFirstPending() {
      const obs = appState.currentObs;
      if (!obs) return;
      const pendencies = getObservationPendencies(obs);
      if (pendencies.length === 0) return;

      const target = pendencies[0];
      appState.activeTabIndex = target.dimensionIndex;

      // Garante que a subdimensão seja aberta
      const sections = getActiveSections(obs);
      const sec = sections[target.dimensionIndex];
      if (sec) {
        sec.subSections.forEach(sub => {
          if (sub.criteria.some(c => c.id === target.criterionId)) {
            if (!appState.openSubdimensions) appState.openSubdimensions = {};
            appState.openSubdimensions[sub.id] = true;
          }
        });
      }

      renderActiveObservation(false);

      setTimeout(() => {
        const el = document.getElementById(`crit-card-${target.criterionId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.style.boxShadow = '0 0 0 3px #EF4444';
          setTimeout(() => el.style.boxShadow = '', 2500);
        }
      }, 250);
    }

