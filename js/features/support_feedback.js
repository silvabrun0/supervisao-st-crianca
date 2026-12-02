    // --- 14. FEEDBACK E PLANO DE APOIO PEDAGÓGICO (COORDENAÇÃO PEDAGÓGICA) ---
    let supportFeedbackDraft = {
      ownerUserKey: null,
      id: null,
      type: 'feedback', // 'feedback' | 'plano_apoio'
      selectedTeacherIds: [],
      teacherDropdownOpen: false,
      selectedObsByTeacher: {},
      interestItems: [],
      entries: [],
      activeEntryId: null,
      collapsedEntryIds: [],
      openDimKeys: [],
      openSubKeys: [],
      searchQuery: '',
      categoryFilter: 'ALL',
      isDirty: false,
      createdAt: null
    };
    let pendingSfTeacherSwitch = null;

    function escapeHtmlSf(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function generateSfEntryId() {
      return 'sfe-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    }

    function getTeacherIdentifierSf(teacher) {
      if (!teacher) return '';
      return teacher.id || teacher.name || '';
    }

    function ensureSupportFeedbackDraftOwner() {
      const curKey = (appState && appState.currentUserKey) || null;
      if (supportFeedbackDraft.ownerUserKey !== curKey) {
        supportFeedbackDraft = {
          ownerUserKey: curKey,
          id: null,
          type: 'feedback',
          selectedTeacherIds: [],
          teacherDropdownOpen: false,
          selectedObsByTeacher: {},
          interestItems: [],
          entries: [],
          activeEntryId: null,
          collapsedEntryIds: [],
          openDimKeys: [],
          openSubKeys: [],
          searchQuery: '',
          categoryFilter: 'ALL',
          isDirty: false,
          createdAt: null
        };
        pendingSfTeacherSwitch = null;
      }
    }

    function resetSupportFeedbackDraft(nextMode = null, keepFirstTeacher = false) {
      const user = getCurrentUser();
      const targetMode = nextMode || supportFeedbackDraft.type || 'feedback';
      let nextTeachers = [];
      let nextObsMap = {};
      if (keepFirstTeacher && Array.isArray(supportFeedbackDraft.selectedTeacherIds) && supportFeedbackDraft.selectedTeacherIds.length > 0) {
        nextTeachers = targetMode === 'feedback'
          ? [supportFeedbackDraft.selectedTeacherIds[0]]
          : [...supportFeedbackDraft.selectedTeacherIds];
        nextTeachers.forEach(tId => {
          if (supportFeedbackDraft.selectedObsByTeacher && supportFeedbackDraft.selectedObsByTeacher[tId]) {
            nextObsMap[tId] = supportFeedbackDraft.selectedObsByTeacher[tId];
          }
        });
      }
      const initialEntries = nextTeachers.length > 0 ? [{ id: generateSfEntryId(), linkedCritIds: [], text: '' }] : [];
      supportFeedbackDraft = {
        ownerUserKey: (appState && appState.currentUserKey) || (user && user.id) || null,
        id: null,
        type: targetMode,
        selectedTeacherIds: nextTeachers,
        teacherDropdownOpen: false,
        selectedObsByTeacher: nextObsMap,
        interestItems: [],
        entries: initialEntries,
        activeEntryId: initialEntries.length > 0 ? initialEntries[0].id : null,
        collapsedEntryIds: [],
        openDimKeys: [],
        openSubKeys: [],
        searchQuery: supportFeedbackDraft.searchQuery || '',
        categoryFilter: supportFeedbackDraft.categoryFilter || 'ALL',
        isDirty: false,
        createdAt: null
      };
      pendingSfTeacherSwitch = null;
    }

    function startNewSupportFeedbackDraft() {
      resetSupportFeedbackDraft(supportFeedbackDraft.type || 'feedback', false);
      renderSupportFeedbackScreen();
      showToast('Novo formulário iniciado.');
    }

    function getFinalizedObservationsForTeacher(teacher) {
      if (!teacher) return [];
      const scoped = typeof getScopedObservations === 'function' ? getScopedObservations() : [];
      const tNameLower = (teacher.name || '').trim().toLowerCase();
      const tId = teacher.id || null;

      const list = scoped.filter(obs => {
        if (!obs) return false;
        if (obs.status !== 'finalized' && obs.status !== 'concluida') return false;
        if (obs.evaluatedType === 'coordenador') return false;
        if (tId && Array.isArray(obs.docenteIds) && obs.docenteIds.includes(tId)) return true;
        if (Array.isArray(obs.teachers) && obs.teachers.some(tn => (tn || '').trim().toLowerCase() === tNameLower)) return true;
        if (obs.teacherName && obs.teacherName.trim().toLowerCase() === tNameLower) return true;
        return false;
      });

      list.sort((a, b) => {
        const da = (a.endDate || a.date || a.startDate || '') + ' ' + (a.endTime || '00:00') + ' ' + (a.id || '');
        const db = (b.endDate || b.date || b.startDate || '') + ' ' + (b.endTime || '00:00') + ' ' + (b.id || '');
        return db.localeCompare(da);
      });

      return list;
    }

    function getCriterionCanonicalOrderMap() {
      const sections = (appState && appState.activeSectionsTeacher) || DEFAULT_SECTIONS_TEACHER || [];
      const map = new Map();
      let idx = 0;
      sections.forEach((sec, sIdx) => {
        const dimTitleClean = (sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        (sec.subSections || []).forEach(sub => {
          const subTitleClean = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
          (sub.criteria || []).forEach(crit => {
            map.set(crit.id, {
              order: idx++,
              crit,
              dimensionKey: sec.key || `dim-${sIdx + 1}`,
              dimensionNumber: sIdx + 1,
              dimensionTitle: dimTitleClean,
              subId: sub.id || '',
              subTitle: subTitleClean
            });
          });
        });
      });
      return map;
    }

    function evaluateCriterionForTeacherObs(obs, crit, teacherName) {
      if (!obs) {
        return {
          raw: null,
          canonical: null,
          label: 'Sem observação',
          shortLabel: 'Sem obs.',
          badgeClass: 'is-empty',
          comment: '',
          isSpecial: false
        };
      }

      const isMatLevel = crit.id === '2.3.5' || crit.type === 'material_level';
      const isMatType = crit.id === '2.3.6' || crit.type === 'material_type';
      const classComment = ((obs.criterionComments && obs.criterionComments[crit.id]) || (obs.notes && obs.notes[crit.id]) || '').trim();

      if (isMatLevel) {
        const lvlNum = obs.synthesisMaterialDimension ? Number(obs.synthesisMaterialDimension) : null;
        const lvlObj = (typeof SYNTHESIS_LEVELS !== 'undefined' && lvlNum)
          ? SYNTHESIS_LEVELS.find(l => l.level === lvlNum)
          : null;
        const label = lvlObj ? `Nível ${lvlNum}` : (lvlNum ? `Nível ${lvlNum}` : 'Sem resposta');
        return {
          raw: lvlNum ? String(lvlNum) : null,
          canonical: null,
          label: lvlObj ? lvlObj.title : label,
          shortLabel: label,
          badgeClass: lvlNum ? 'is-info' : 'is-empty',
          comment: classComment,
          isSpecial: true
        };
      }

      if (isMatType) {
        const matText = (obs.synthesisPredominant || '').trim();
        return {
          raw: matText || null,
          canonical: null,
          label: matText || 'Sem resposta',
          shortLabel: matText ? (matText.length > 34 ? matText.slice(0, 32) + '...' : matText) : 'Sem resposta',
          badgeClass: matText ? 'is-info' : 'is-empty',
          comment: classComment,
          isSpecial: true
        };
      }

      const rating = (typeof resolveTeacherItemRating === 'function')
        ? resolveTeacherItemRating(obs, crit.id, teacherName)
        : { status: (obs.responses ? obs.responses[crit.id] : null), comment: '' };
      const meta = (typeof formatCriterionResponseMeta === 'function')
        ? formatCriterionResponseMeta(rating.status, crit, false)
        : { label: rating.status || 'Sem resposta', shortLabel: rating.status || '—', badgeClass: 'is-empty', canonicalCategory: null };

      const comment = (rating && rating.comment ? rating.comment.trim() : '') || classComment;

      return {
        raw: rating.status || null,
        canonical: meta.canonicalCategory || null,
        label: meta.label,
        shortLabel: meta.shortLabel || meta.label,
        badgeClass: meta.badgeClass || 'is-empty',
        comment,
        isSpecial: false
      };
    }

    function computeTeacherObsSummary(obs, sections, teacherName) {
      if (!obs) {
        return { consistent: 0, partial: 0, not_done: 0, na: 0, pct: null, band: getConsistencyBand(null) };
      }
      let consistent = 0;
      let partial = 0;
      let not_done = 0;
      let na = 0;

      (sections || []).forEach(sec => {
        (sec.subSections || []).forEach(sub => {
          (sub.criteria || []).forEach(crit => {
            if (typeof isSpecialMaterialCriterion === 'function' && isSpecialMaterialCriterion(crit)) return;
            const res = evaluateCriterionForTeacherObs(obs, crit, teacherName);
            if (res.canonical === 'consistent') consistent++;
            else if (res.canonical === 'partial') partial++;
            else if (res.canonical === 'not_done') not_done++;
            else if (res.canonical === 'na') na++;
          });
        });
      });

      const valid = consistent + partial + not_done;
      const pct = valid > 0 ? Math.round((consistent / valid) * 100) : null;
      const band = typeof getConsistencyBand === 'function' ? getConsistencyBand(pct) : { label: '--', pillClass: 'pill-neutral' };
      return { consistent, partial, not_done, na, pct, band };
    }

    /**
     * Provedor desacoplado de retrato do painel esquerdo.
     * Fase 1 (atual): Coordenadora -> retrato individual/multi-docente das professoras da escola.
     * Fase 2 (planejada): Formadora -> retrato agregado de coordenadoras/escolas a partir dos instrumentos das professoras.
     */
    function resolvePortraitProvider(user, mode, selectedTargetIds) {
      if (user && user.roleKey === 'formador') {
        return {
          targetType: 'coordenador',
          targets: [],
          dimensions: []
        };
      }
      return buildTeacherPortraitData(user, mode, selectedTargetIds);
    }

    function buildTeacherPortraitData(user, mode, selectedTargetIds) {
      const allTeachers = (typeof getScopedAvaliandos === 'function' ? getScopedAvaliandos('professora') : [])
        .slice()
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      const sections = (appState && appState.activeSectionsTeacher) || DEFAULT_SECTIONS_TEACHER || [];
      const selectedIds = Array.isArray(selectedTargetIds) ? selectedTargetIds : [];

      const selectedTeachers = allTeachers.filter(t => selectedIds.includes(getTeacherIdentifierSf(t)));
      const targets = selectedTeachers.map(teacher => {
        const tId = getTeacherIdentifierSf(teacher);
        const finalizedObs = getFinalizedObservationsForTeacher(teacher);
        const activeObs = finalizedObs[0] || null;
        if (activeObs && supportFeedbackDraft.selectedObsByTeacher) {
          supportFeedbackDraft.selectedObsByTeacher[tId] = activeObs.id;
        }
        const summary = computeTeacherObsSummary(activeObs, sections, teacher.name);
        return {
          memberId: teacher.id || tId,
          uiId: tId,
          name: teacher.name,
          shortName: (teacher.name || '').trim().split(/\s+/).slice(0, 2).join(' '),
          observations: finalizedObs,
          activeObs,
          summary
        };
      });

      const dimensions = sections.map((sec, sIdx) => {
        const dimTitleClean = (sec.title || '').replace(/^Dimens[aã]o\s*\d*\s*[:\.\-]?\s*/i, '').trim();
        const subSections = (sec.subSections || []).map(sub => {
          const subTitleClean = (sub.title || '').replace(/^Subdimens[aã]o\s*[\d\.]*\s*[:\.\-]?\s*/i, '').trim();
          const criteria = (sub.criteria || []).map(crit => {
            const perTeacher = {};
            targets.forEach(t => {
              perTeacher[t.name] = evaluateCriterionForTeacherObs(t.activeObs, crit, t.name);
            });
            return {
              crit,
              critId: crit.id,
              text: crit.text,
              perTeacher
            };
          });
          return {
            id: sub.id,
            title: subTitleClean,
            criteria
          };
        });
        return {
          key: sec.key || `dim-${sIdx + 1}`,
          number: sIdx + 1,
          title: dimTitleClean,
          subSections
        };
      });

      return {
        targetType: 'professora',
        allTeachers,
        targets,
        dimensions
      };
    }

    function syncDraftInterestRatingsSnapshots(portrait) {
      if (!portrait || !Array.isArray(supportFeedbackDraft.interestItems)) return;
      const orderMap = getCriterionCanonicalOrderMap();
      supportFeedbackDraft.interestItems.forEach(item => {
        const meta = orderMap.get(item.critId);
        if (meta) {
          item.dimensionKey = meta.dimensionKey;
          item.dimensionTitle = meta.dimensionTitle;
          item.subId = meta.subId;
          item.subTitle = meta.subTitle;
          item.critText = meta.crit.text;
        }
        const snap = {};
        (portrait.targets || []).forEach(t => {
          if (meta) {
            snap[t.name] = evaluateCriterionForTeacherObs(t.activeObs, meta.crit, t.name);
          } else if (item.ratingsSnapshot && item.ratingsSnapshot[t.name]) {
            snap[t.name] = item.ratingsSnapshot[t.name];
          }
        });
        item.ratingsSnapshot = snap;
      });
    }

    function setSupportFeedbackMode(nextMode) {
      if (nextMode !== 'feedback' && nextMode !== 'plano_apoio') return;
      ensureSupportFeedbackDraftOwner();
      if (supportFeedbackDraft.type === nextMode) return;

      if (supportFeedbackDraft.id && supportFeedbackDraft.type !== nextMode) {
        resetSupportFeedbackDraft(nextMode, true);
        renderSupportFeedbackScreen();
        showToast(`Novo rascunho iniciado no modo ${nextMode === 'feedback' ? 'Feedback' : 'Plano de Apoio'}.`);
        return;
      }

      supportFeedbackDraft.type = nextMode;
      supportFeedbackDraft.teacherDropdownOpen = false;
      if (nextMode === 'feedback' && supportFeedbackDraft.selectedTeacherIds.length > 1) {
        supportFeedbackDraft.selectedTeacherIds = [supportFeedbackDraft.selectedTeacherIds[0]];
        showToast('Modo Feedback: mantida apenas a primeira professora selecionada.');
      }

      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, nextMode, supportFeedbackDraft.selectedTeacherIds);
      syncDraftInterestRatingsSnapshots(portrait);
      renderSupportFeedbackScreen();
    }

    let sfMultiDropdownBound = false;

    function toggleSupportFeedbackTeacherDropdown(event) {
      if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
      ensureSupportFeedbackDraftOwner();
      supportFeedbackDraft.teacherDropdownOpen = !supportFeedbackDraft.teacherDropdownOpen;
      const picker = document.getElementById('sfMultiTeacherPicker');
      const trigger = document.getElementById('sfMultiTeacherTrigger');
      if (picker) picker.classList.toggle('is-open', supportFeedbackDraft.teacherDropdownOpen);
      if (trigger) trigger.setAttribute('aria-expanded', supportFeedbackDraft.teacherDropdownOpen ? 'true' : 'false');
    }

    function closeSupportFeedbackTeacherDropdown() {
      supportFeedbackDraft.teacherDropdownOpen = false;
      const picker = document.getElementById('sfMultiTeacherPicker');
      const trigger = document.getElementById('sfMultiTeacherTrigger');
      if (picker) picker.classList.remove('is-open');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    }

    function bindSupportFeedbackDropdownDismiss() {
      if (sfMultiDropdownBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
      sfMultiDropdownBound = true;
      document.addEventListener('click', (ev) => {
        if (!supportFeedbackDraft.teacherDropdownOpen) return;
        const picker = document.getElementById('sfMultiTeacherPicker');
        if (picker && typeof picker.contains === 'function' && !picker.contains(ev.target)) {
          closeSupportFeedbackTeacherDropdown();
        }
      });
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && supportFeedbackDraft.teacherDropdownOpen) {
          closeSupportFeedbackTeacherDropdown();
        }
      });
    }

    function hasSupportFeedbackDraftContent() {
      const entries = Array.isArray(supportFeedbackDraft.entries) ? supportFeedbackDraft.entries : [];
      const hasText = entries.some(e => (e && e.text ? e.text.trim().length > 0 : false));
      const hasLinked = entries.some(e => Array.isArray(e && e.linkedCritIds) && e.linkedCritIds.length > 0);
      const hasInterest = Array.isArray(supportFeedbackDraft.interestItems) && supportFeedbackDraft.interestItems.length > 0;
      return hasText || hasLinked || hasInterest;
    }

    function applyFreshDraftForSingleTeacher(teacherId) {
      const user = getCurrentUser();
      const targetMode = supportFeedbackDraft.type === 'plano_apoio' ? 'plano_apoio' : 'feedback';
      const nextTeachers = teacherId ? [teacherId] : [];
      const initialEntries = nextTeachers.length > 0 ? [{ id: generateSfEntryId(), linkedCritIds: [], text: '' }] : [];
      supportFeedbackDraft = {
        ownerUserKey: (appState && appState.currentUserKey) || (user && user.id) || null,
        id: null,
        type: targetMode,
        selectedTeacherIds: nextTeachers,
        teacherDropdownOpen: false,
        selectedObsByTeacher: {},
        interestItems: [],
        entries: initialEntries,
        activeEntryId: initialEntries.length > 0 ? initialEntries[0].id : null,
        collapsedEntryIds: [],
        openDimKeys: [],
        openSubKeys: [],
        searchQuery: '',
        categoryFilter: 'ALL',
        isDirty: false,
        createdAt: null
      };
      pendingSfTeacherSwitch = null;
      renderSupportFeedbackScreen();
    }

    function openSupportFeedbackSwitchModal() {
      const modal = document.getElementById('modalSupportFeedbackSwitchConfirm');
      if (!modal || !pendingSfTeacherSwitch) return;
      const allTeachers = (typeof getScopedAvaliandos === 'function' ? getScopedAvaliandos('professora') : []);
      const resolveName = (id) => {
        if (!id) return '';
        const found = allTeachers.find(t => getTeacherIdentifierSf(t) === id);
        return found ? found.name : id;
      };
      const prevName = resolveName(pendingSfTeacherSwitch.prevTeacherId);
      const nextName = resolveName(pendingSfTeacherSwitch.nextTeacherId);
      const isEdit = Boolean(supportFeedbackDraft.id);
      const isPlan = supportFeedbackDraft.type === 'plano_apoio';
      const docLabel = isPlan ? 'plano de apoio' : 'feedback';
      const isHistorical = typeof isHistoricalAcademicYear === 'function' && isHistoricalAcademicYear();

      const titleEl = document.getElementById('sfSwitchModalTitle');
      const descEl = document.getElementById('sfSwitchModalDesc');
      const saveBtn = document.getElementById('btnSfSwitchSaveAndNew');
      if (titleEl) {
        titleEl.textContent = isEdit ? 'Atualizar registro antes de trocar?' : 'Salvar antes de trocar de professora?';
      }
      if (descEl) {
        descEl.textContent = nextName
          ? `Existem alterações não salvas no ${docLabel} de ${prevName || 'professora atual'}. Deseja salvar antes de iniciar um novo registro zerado para ${nextName}?`
          : `Existem alterações não salvas no ${docLabel} de ${prevName || 'professora atual'}. Deseja salvar antes de limpar a seleção?`;
      }
      if (saveBtn) {
        saveBtn.style.display = isHistorical ? 'none' : '';
        saveBtn.textContent = isEdit ? 'Atualizar e iniciar novo' : 'Salvar e iniciar novo';
      }
      modal.classList.add('active');
    }

    function closeSupportFeedbackSwitchModal() {
      const modal = document.getElementById('modalSupportFeedbackSwitchConfirm');
      if (modal) modal.classList.remove('active');
      pendingSfTeacherSwitch = null;
    }

    function confirmSupportFeedbackSwitchWithoutSaving() {
      const nextId = pendingSfTeacherSwitch ? pendingSfTeacherSwitch.nextTeacherId : '';
      closeSupportFeedbackSwitchModal();
      applyFreshDraftForSingleTeacher(nextId);
    }

    function confirmSupportFeedbackSwitchAndSave() {
      const nextId = pendingSfTeacherSwitch ? pendingSfTeacherSwitch.nextTeacherId : '';
      const saved = saveSupportFeedbackRecord();
      if (!saved) {
        closeSupportFeedbackSwitchModal();
        return;
      }
      closeSupportFeedbackSwitchModal();
      applyFreshDraftForSingleTeacher(nextId);
    }

    function selectSingleSupportFeedbackTeacher(teacherId) {
      ensureSupportFeedbackDraftOwner();
      const prevTeacherId = (supportFeedbackDraft.selectedTeacherIds && supportFeedbackDraft.selectedTeacherIds[0]) || '';
      if (prevTeacherId && prevTeacherId !== teacherId) {
        if (hasSupportFeedbackDraftContent() && supportFeedbackDraft.isDirty) {
          const selEl = document.getElementById('sfSingleTeacherSelect');
          if (selEl) selEl.value = prevTeacherId;
          pendingSfTeacherSwitch = { nextTeacherId: teacherId, prevTeacherId };
          openSupportFeedbackSwitchModal();
          return;
        }
        applyFreshDraftForSingleTeacher(teacherId);
        return;
      }
      if (!prevTeacherId) {
        applyFreshDraftForSingleTeacher(teacherId);
        return;
      }
      renderSupportFeedbackScreen();
    }

    function toggleSupportFeedbackTeacher(teacherId, keepDropdownOpen = false) {
      ensureSupportFeedbackDraftOwner();
      if (supportFeedbackDraft.type === 'feedback') {
        selectSingleSupportFeedbackTeacher(teacherId);
        return;
      }
      const idx = supportFeedbackDraft.selectedTeacherIds.indexOf(teacherId);
      if (idx >= 0) {
        supportFeedbackDraft.selectedTeacherIds.splice(idx, 1);
      } else {
        supportFeedbackDraft.selectedTeacherIds.push(teacherId);
      }
      if (supportFeedbackDraft.selectedTeacherIds.length > 0 && supportFeedbackDraft.entries.length === 0) {
        supportFeedbackDraft.entries = [{ id: generateSfEntryId(), linkedCritIds: [], text: '' }];
      }
      supportFeedbackDraft.teacherDropdownOpen = Boolean(keepDropdownOpen);
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      syncDraftInterestRatingsSnapshots(portrait);
      renderSupportFeedbackScreen();
    }

    function selectAllSupportFeedbackTeachers(selectAll, keepDropdownOpen = false) {
      ensureSupportFeedbackDraftOwner();
      if (supportFeedbackDraft.type !== 'plano_apoio') return;
      const allTeachers = (typeof getScopedAvaliandos === 'function' ? getScopedAvaliandos('professora') : []);
      supportFeedbackDraft.selectedTeacherIds = selectAll
        ? allTeachers.map(t => getTeacherIdentifierSf(t)).filter(Boolean)
        : [];
      if (supportFeedbackDraft.selectedTeacherIds.length > 0 && supportFeedbackDraft.entries.length === 0) {
        supportFeedbackDraft.entries = [{ id: generateSfEntryId(), linkedCritIds: [], text: '' }];
      }
      supportFeedbackDraft.teacherDropdownOpen = Boolean(keepDropdownOpen);
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      syncDraftInterestRatingsSnapshots(portrait);
      renderSupportFeedbackScreen();
    }

    function setSupportFeedbackTeacherObs(teacherId, obsId) {
      ensureSupportFeedbackDraftOwner();
      if (!supportFeedbackDraft.selectedObsByTeacher) supportFeedbackDraft.selectedObsByTeacher = {};
      supportFeedbackDraft.selectedObsByTeacher[teacherId] = obsId;
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      syncDraftInterestRatingsSnapshots(portrait);
      renderSupportFeedbackScreen();
    }

    function toggleSupportFeedbackInterestItem(critId) {
      ensureSupportFeedbackDraftOwner();
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      const existingIdx = supportFeedbackDraft.interestItems.findIndex(item => item.critId === critId);

      if (existingIdx >= 0) {
        supportFeedbackDraft.interestItems.splice(existingIdx, 1);
        let unlinkedCount = 0;
        supportFeedbackDraft.entries.forEach(entry => {
          if (Array.isArray(entry.linkedCritIds) && entry.linkedCritIds.includes(critId)) {
            entry.linkedCritIds = entry.linkedCritIds.filter(id => id !== critId);
            unlinkedCount++;
          }
        });
        if (unlinkedCount > 0) {
          showToast(`Item ${critId} removido dos interesses e desvinculado de ${unlinkedCount} registro(s).`);
        }
      } else {
        const orderMap = getCriterionCanonicalOrderMap();
        const meta = orderMap.get(critId);
        if (!meta) return;
        const ratingsSnapshot = {};
        (portrait.targets || []).forEach(t => {
          ratingsSnapshot[t.name] = evaluateCriterionForTeacherObs(t.activeObs, meta.crit, t.name);
        });
        supportFeedbackDraft.interestItems.push({
          critId: meta.crit.id,
          dimensionKey: meta.dimensionKey,
          dimensionTitle: meta.dimensionTitle,
          subId: meta.subId,
          subTitle: meta.subTitle,
          critText: meta.crit.text,
          ratingsSnapshot
        });
        supportFeedbackDraft.interestItems.sort((a, b) => {
          const oa = orderMap.has(a.critId) ? orderMap.get(a.critId).order : 9999;
          const ob = orderMap.has(b.critId) ? orderMap.get(b.critId).order : 9999;
          return oa - ob;
        });
        if (supportFeedbackDraft.entries.length === 0) {
          supportFeedbackDraft.entries.push({ id: generateSfEntryId(), linkedCritIds: [], text: '' });
        }
      }

      supportFeedbackDraft.isDirty = true;
      renderSupportFeedbackScreen();
    }

    function ensureActiveSupportFeedbackEntry() {
      const entries = Array.isArray(supportFeedbackDraft.entries) ? supportFeedbackDraft.entries : [];
      if (entries.length === 0) {
        supportFeedbackDraft.activeEntryId = null;
        return null;
      }
      const found = entries.find(e => e.id === supportFeedbackDraft.activeEntryId);
      if (!found) {
        supportFeedbackDraft.activeEntryId = entries[0].id;
        return entries[0];
      }
      return found;
    }

    function syncInterestItemsFromEntries(portrait) {
      const orderMap = getCriterionCanonicalOrderMap();
      const existingById = new Map((supportFeedbackDraft.interestItems || []).map(i => [i.critId, i]));
      const uniqueIds = new Set();
      (supportFeedbackDraft.entries || []).forEach(entry => {
        (entry.linkedCritIds || []).forEach(cId => {
          if (cId) uniqueIds.add(cId);
        });
      });

      const nextItems = [];
      uniqueIds.forEach(critId => {
        const meta = orderMap.get(critId);
        const prev = existingById.get(critId);
        const ratingsSnapshot = {};
        if (portrait && Array.isArray(portrait.targets)) {
          portrait.targets.forEach(t => {
            if (meta) {
              ratingsSnapshot[t.name] = evaluateCriterionForTeacherObs(t.activeObs, meta.crit, t.name);
            } else if (prev && prev.ratingsSnapshot && prev.ratingsSnapshot[t.name]) {
              ratingsSnapshot[t.name] = prev.ratingsSnapshot[t.name];
            }
          });
        } else if (prev && prev.ratingsSnapshot) {
          Object.assign(ratingsSnapshot, prev.ratingsSnapshot);
        }

        nextItems.push({
          critId,
          dimensionKey: meta ? meta.dimensionKey : (prev ? prev.dimensionKey : ''),
          dimensionTitle: meta ? meta.dimensionTitle : (prev ? prev.dimensionTitle : ''),
          subId: meta ? meta.subId : (prev ? prev.subId : ''),
          subTitle: meta ? meta.subTitle : (prev ? prev.subTitle : ''),
          critText: meta ? meta.crit.text : (prev ? prev.critText : ''),
          ratingsSnapshot
        });
      });

      nextItems.sort((a, b) => {
        const oa = orderMap.has(a.critId) ? orderMap.get(a.critId).order : 9999;
        const ob = orderMap.has(b.critId) ? orderMap.get(b.critId).order : 9999;
        return oa - ob;
      });

      supportFeedbackDraft.interestItems = nextItems;
    }

    function setActiveSupportFeedbackEntry(entryId) {
      ensureSupportFeedbackDraftOwner();
      if (!entryId || supportFeedbackDraft.activeEntryId === entryId) return;
      const entries = supportFeedbackDraft.entries || [];
      const idx = entries.findIndex(e => e.id === entryId);
      if (idx < 0) return;
      supportFeedbackDraft.activeEntryId = entryId;

      document.querySelectorAll('#sfEntriesListContainer .sf-entry-card').forEach(card => {
        card.classList.toggle('is-active-entry', card.dataset.entryId === entryId);
      });

      const hintEl = document.getElementById('sfRightActiveHint');
      if (hintEl) {
        const entryWordUi = supportFeedbackDraft.type === 'plano_apoio' ? 'Intervenção' : 'Feedback';
        hintEl.innerHTML = `Itens marcados com “+ Vincular” à esquerda entram em <strong>${entryWordUi} ${idx + 1}</strong>.`;
      }

      const leftScrollEl = document.querySelector('#screenSupportFeedback .sf-left-scroll-body');
      const leftScrollTop = leftScrollEl ? leftScrollEl.scrollTop : 0;
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      renderSupportFeedbackPortraitListOnly(portrait);
      if (leftScrollEl) leftScrollEl.scrollTop = leftScrollTop;
    }

    function toggleSupportFeedbackPortraitCriterion(critId) {
      ensureSupportFeedbackDraftOwner();
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);

      if (!Array.isArray(supportFeedbackDraft.entries) || supportFeedbackDraft.entries.length === 0) {
        const newEntry = { id: generateSfEntryId(), linkedCritIds: [], text: '' };
        supportFeedbackDraft.entries = [newEntry];
        supportFeedbackDraft.activeEntryId = newEntry.id;
      }

      const activeEntry = ensureActiveSupportFeedbackEntry();
      if (!activeEntry) return;

      if (Array.isArray(supportFeedbackDraft.collapsedEntryIds)) {
        supportFeedbackDraft.collapsedEntryIds = supportFeedbackDraft.collapsedEntryIds.filter(id => id !== activeEntry.id);
      }

      if (!Array.isArray(activeEntry.linkedCritIds)) activeEntry.linkedCritIds = [];
      const idx = activeEntry.linkedCritIds.indexOf(critId);
      if (idx >= 0) {
        activeEntry.linkedCritIds.splice(idx, 1);
      } else {
        activeEntry.linkedCritIds.push(critId);
      }

      syncInterestItemsFromEntries(portrait);
      supportFeedbackDraft.isDirty = true;
      renderSupportFeedbackScreen();
    }

    function addSupportFeedbackEntry() {
      ensureSupportFeedbackDraftOwner();
      const existingIds = (supportFeedbackDraft.entries || []).map(e => e && e.id).filter(Boolean);
      supportFeedbackDraft.collapsedEntryIds = Array.from(new Set([...(supportFeedbackDraft.collapsedEntryIds || []), ...existingIds]));
      const newEntry = {
        id: generateSfEntryId(),
        linkedCritIds: [],
        text: ''
      };
      supportFeedbackDraft.entries.push(newEntry);
      supportFeedbackDraft.activeEntryId = newEntry.id;
      renderSupportFeedbackScreen();
      const entriesEl = document.getElementById('sfEntriesListContainer');
      if (entriesEl) entriesEl.scrollTop = entriesEl.scrollHeight;
      const textEl = document.getElementById('sfEntryText-' + newEntry.id);
      if (textEl) textEl.focus();
    }

    function removeSupportFeedbackEntry(entryId) {
      ensureSupportFeedbackDraftOwner();
      supportFeedbackDraft.entries = supportFeedbackDraft.entries.filter(e => e.id !== entryId);
      if (Array.isArray(supportFeedbackDraft.collapsedEntryIds)) {
        supportFeedbackDraft.collapsedEntryIds = supportFeedbackDraft.collapsedEntryIds.filter(id => id !== entryId);
      }
      ensureActiveSupportFeedbackEntry();
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      syncInterestItemsFromEntries(portrait);
      supportFeedbackDraft.isDirty = true;
      renderSupportFeedbackScreen();
    }

    function toggleSupportFeedbackEntryCollapse(entryId) {
      ensureSupportFeedbackDraftOwner();
      const entries = supportFeedbackDraft.entries || [];
      if (!Array.isArray(supportFeedbackDraft.collapsedEntryIds)) {
        supportFeedbackDraft.collapsedEntryIds = [];
      }
      const idx = supportFeedbackDraft.collapsedEntryIds.indexOf(entryId);
      if (idx >= 0) {
        supportFeedbackDraft.collapsedEntryIds = entries.map(e => e.id).filter(id => id !== entryId);
        supportFeedbackDraft.activeEntryId = entryId;
      } else {
        supportFeedbackDraft.collapsedEntryIds.push(entryId);
      }
      renderSupportFeedbackScreen();
    }

    function toggleAllSupportFeedbackEntriesCollapse() {
      ensureSupportFeedbackDraftOwner();
      const entries = supportFeedbackDraft.entries || [];
      if (entries.length === 0) return;
      const collapsedSet = new Set(supportFeedbackDraft.collapsedEntryIds || []);
      const allCollapsed = entries.every(e => collapsedSet.has(e.id));
      supportFeedbackDraft.collapsedEntryIds = allCollapsed ? [] : entries.map(e => e.id);
      renderSupportFeedbackScreen();
    }

    function hideSfChipTooltip() {
      if (typeof document === 'undefined') return;
      const tip = document.getElementById('sfChipTooltip');
      if (tip) tip.classList.remove('is-visible');
    }

    function showSfChipTooltip(triggerEl) {
      if (!triggerEl || typeof document === 'undefined' || !document.body) return;
      let tip = document.getElementById('sfChipTooltip');
      if (!tip) {
        tip = document.createElement('div');
        tip.id = 'sfChipTooltip';
        tip.className = 'sf-chip-tooltip';
        tip.setAttribute('role', 'tooltip');
        document.body.appendChild(tip);
      }
      const code = triggerEl.getAttribute('data-sf-code') || '';
      const text = triggerEl.getAttribute('data-sf-text') || '';
      const status = triggerEl.getAttribute('data-sf-status') || '';
      const cat = triggerEl.getAttribute('data-sf-cat') || '';
      const dotHtml = cat ? `<i class="sf-dot sf-idx-${escapeHtmlSf(cat)}" aria-hidden="true"></i>` : '';
      const statusBadge = status
        ? `<span class="sf-chip-tooltip-status ${cat ? 'sf-tt-' + escapeHtmlSf(cat) : ''}">${dotHtml}${escapeHtmlSf(status)}</span>`
        : '';

      tip.innerHTML = `
        <div class="sf-chip-tooltip-head">
          <span class="sf-chip-tooltip-code">${escapeHtmlSf(code)}</span>
          ${statusBadge}
        </div>
        ${text ? `<div class="sf-chip-tooltip-body">${escapeHtmlSf(text)}</div>` : ''}
      `;
      tip.classList.add('is-visible');

      const rect = typeof triggerEl.getBoundingClientRect === 'function'
        ? triggerEl.getBoundingClientRect()
        : { left: 16, top: 60, width: 48, bottom: 84 };
      const vw = (typeof window !== 'undefined' && window.innerWidth) || 1280;
      const vh = (typeof window !== 'undefined' && window.innerHeight) || 800;
      const tw = tip.offsetWidth || 260;
      const th = tip.offsetHeight || 72;
      let left = rect.left + rect.width / 2 - tw / 2;
      left = Math.max(12, Math.min(left, vw - tw - 12));
      let top = rect.top - th - 8;
      if (top < 12) top = Math.min(vh - th - 12, rect.bottom + 8);
      tip.style.left = `${Math.round(left)}px`;
      tip.style.top = `${Math.round(top)}px`;
    }

    function toggleSupportFeedbackEntryCrit(entryId, critId) {
      ensureSupportFeedbackDraftOwner();
      hideSfChipTooltip();
      const entry = supportFeedbackDraft.entries.find(e => e.id === entryId);
      if (!entry) return;
      if (!Array.isArray(entry.linkedCritIds)) entry.linkedCritIds = [];
      const idx = entry.linkedCritIds.indexOf(critId);
      if (idx >= 0) {
        entry.linkedCritIds.splice(idx, 1);
      } else {
        entry.linkedCritIds.push(critId);
      }
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      syncInterestItemsFromEntries(portrait);
      supportFeedbackDraft.isDirty = true;
      renderSupportFeedbackScreen();
    }

    function selectAllInterestCritsForEntry(entryId) {
      ensureSupportFeedbackDraftOwner();
      const entry = supportFeedbackDraft.entries.find(e => e.id === entryId);
      if (!entry) return;
      const allIds = supportFeedbackDraft.interestItems.map(i => i.critId);
      const allSelected = allIds.length > 0 && allIds.every(id => (entry.linkedCritIds || []).includes(id));
      entry.linkedCritIds = allSelected ? [] : [...allIds];
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      syncInterestItemsFromEntries(portrait);
      supportFeedbackDraft.isDirty = true;
      renderSupportFeedbackScreen();
    }

    function updateSupportFeedbackEntryText(entryId, value) {
      const entry = supportFeedbackDraft.entries.find(e => e.id === entryId);
      if (entry) {
        if (entry.text !== value) supportFeedbackDraft.isDirty = true;
        entry.text = value;
      }
    }

    function buildRecordFromCurrentDraft(requireComplete = true) {
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      const selectedTargets = portrait.targets || [];

      if (selectedTargets.length === 0) {
        if (requireComplete) showToast('Selecione ao menos uma professora antes de continuar.');
        return null;
      }
      if (supportFeedbackDraft.type === 'feedback' && selectedTargets.length > 1) {
        if (requireComplete) showToast('O Feedback é individual: selecione apenas uma professora.');
        return null;
      }
      syncInterestItemsFromEntries(portrait);
      if (!Array.isArray(supportFeedbackDraft.entries) || supportFeedbackDraft.entries.length === 0) {
        const labelPlural = supportFeedbackDraft.type === 'feedback' ? 'um feedback' : 'uma intervenção';
        if (requireComplete) showToast(`Adicione ao menos ${labelPlural} no painel direito.`);
        return null;
      }
      if (!Array.isArray(supportFeedbackDraft.interestItems) || supportFeedbackDraft.interestItems.length === 0) {
        if (requireComplete) showToast('Vincule ao menos um item do retrato à esquerda antes de continuar.');
        return null;
      }

      const validInterestIds = new Set(supportFeedbackDraft.interestItems.map(i => i.critId));
      for (let i = 0; i < supportFeedbackDraft.entries.length; i++) {
        const entry = supportFeedbackDraft.entries[i];
        const linked = (entry.linkedCritIds || []).filter(id => validInterestIds.has(id));
        const text = (entry.text || '').trim();
        const entityLabel = supportFeedbackDraft.type === 'feedback' ? `Feedback ${i + 1}` : `Intervenção ${i + 1}`;
        if (linked.length === 0) {
          if (requireComplete) showToast(`${entityLabel}: vincule ao menos um item à esquerda.`);
          return null;
        }
        if (text.length < 3) {
          if (requireComplete) showToast(`${entityLabel}: descreva o texto (mínimo de 3 caracteres).`);
          return null;
        }
      }

      syncDraftInterestRatingsSnapshots(portrait);

      const nowIso = new Date().toISOString();
      const activeYear = (appState && appState.selectedAcademicYear) || (typeof getLatestAcademicYear === 'function' ? getLatestAcademicYear() : '2026');
      const unitObj = (typeof findUnitByIdOrName === 'function') ? findUnitByIdOrName(user.escolaId || user.school) : null;

      return {
        id: supportFeedbackDraft.id || (typeof generateCanonicalId === 'function' ? generateCanonicalId('sf') : ('sf-' + Date.now())),
        type: supportFeedbackDraft.type,
        targetType: 'professora',
        authorRole: user.roleKey || 'coordenador',
        academicYear: activeYear,
        escolaId: (unitObj && unitObj.id) || user.escolaId || null,
        schoolName: (unitObj && unitObj.name) || user.school || '',
        createdBy: user.name || '',
        createdById: user.id || appState.currentUserKey || null,
        createdAt: supportFeedbackDraft.createdAt || nowIso,
        updatedAt: nowIso,
        targets: selectedTargets.map(t => ({
          memberId: t.memberId,
          name: t.name,
          obsId: t.activeObs ? t.activeObs.id : null,
          obsDate: t.activeObs ? (t.activeObs.endDate || t.activeObs.date || t.activeObs.startDate || '') : '',
          className: t.activeObs ? (t.activeObs.className || '') : '',
          bimester: t.activeObs ? (t.activeObs.bimester || '') : ''
        })),
        interestItems: JSON.parse(JSON.stringify(supportFeedbackDraft.interestItems)),
        entries: supportFeedbackDraft.entries.map(e => ({
          id: e.id || generateSfEntryId(),
          linkedCritIds: (e.linkedCritIds || []).filter(id => validInterestIds.has(id)),
          text: (e.text || '').trim()
        }))
      };
    }

    function saveSupportFeedbackRecord() {
      if (typeof isHistoricalAcademicYear === 'function' && isHistoricalAcademicYear()) {
        showToast('Ano letivo encerrado (Modo Consulta): não é possível salvar alterações.');
        return null;
      }

      const record = buildRecordFromCurrentDraft(true);
      if (!record) return null;

      if (!Array.isArray(appState.supportFeedbackRecords)) {
        appState.supportFeedbackRecords = [];
      }

      const existingIdx = appState.supportFeedbackRecords.findIndex(r => r && r.id === record.id);
      if (existingIdx >= 0) {
        appState.supportFeedbackRecords[existingIdx] = record;
      } else {
        appState.supportFeedbackRecords.unshift(record);
      }

      supportFeedbackDraft.id = record.id;
      supportFeedbackDraft.createdAt = record.createdAt;
      supportFeedbackDraft.isDirty = false;

      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      saveState();
      renderSupportFeedbackScreen();
      showToast(record.type === 'feedback' ? 'Feedback salvo no histórico!' : 'Plano de apoio salvo no histórico!');
      return record;
    }

    function loadSupportFeedbackRecordIntoEditor(recordId) {
      const rec = (appState.supportFeedbackRecords || []).find(r => r && r.id === recordId);
      if (!rec) {
        showToast('Registro não encontrado.');
        return;
      }
      const user = getCurrentUser();
      const allTeachers = (typeof getScopedAvaliandos === 'function' ? getScopedAvaliandos('professora') : []);

      const selectedTeacherIds = [];
      const selectedObsByTeacher = {};

      (rec.targets || []).forEach(t => {
        const match = allTeachers.find(m =>
          (t.memberId && m.id === t.memberId) ||
          (t.name && m.name && m.name.trim().toLowerCase() === t.name.trim().toLowerCase())
        );
        const uiId = match ? getTeacherIdentifierSf(match) : (t.memberId || t.name);
        if (uiId && !selectedTeacherIds.includes(uiId)) {
          selectedTeacherIds.push(uiId);
          if (t.obsId) selectedObsByTeacher[uiId] = t.obsId;
        }
      });

      const loadedEntries = JSON.parse(JSON.stringify(rec.entries || []));
      supportFeedbackDraft = {
        ownerUserKey: (appState && appState.currentUserKey) || (user && user.id) || null,
        id: rec.id,
        type: rec.type === 'plano_apoio' ? 'plano_apoio' : 'feedback',
        selectedTeacherIds,
        teacherDropdownOpen: false,
        selectedObsByTeacher,
        interestItems: JSON.parse(JSON.stringify(rec.interestItems || [])),
        entries: loadedEntries,
        activeEntryId: loadedEntries.length > 0 ? loadedEntries[0].id : null,
        collapsedEntryIds: [],
        openDimKeys: [],
        openSubKeys: [],
        searchQuery: '',
        categoryFilter: 'ALL',
        isDirty: false,
        createdAt: rec.createdAt || null
      };
      pendingSfTeacherSwitch = null;

      closeSupportFeedbackHistoryModal();
      renderSupportFeedbackScreen();
      showToast(rec.type === 'feedback' ? 'Feedback carregado no editor.' : 'Plano de apoio carregado no editor.');
    }

    function deleteSupportFeedbackRecord(recordId) {
      if (typeof isHistoricalAcademicYear === 'function' && isHistoricalAcademicYear()) {
        showToast('Ano letivo encerrado (Modo Consulta): exclusão bloqueada.');
        return;
      }
      const idx = (appState.supportFeedbackRecords || []).findIndex(r => r && r.id === recordId);
      if (idx < 0) return;
      if (typeof confirm === 'function' && !confirm('Deseja excluir este registro do histórico? Esta ação não pode ser desfeita.')) {
        return;
      }
      appState.supportFeedbackRecords.splice(idx, 1);
      if (supportFeedbackDraft.id === recordId) {
        supportFeedbackDraft.id = null;
        supportFeedbackDraft.createdAt = null;
      }
      saveState();
      renderSupportFeedbackHistoryModal();
      renderSupportFeedbackScreen();
      showToast('Registro excluído do histórico.');
    }

    function buildSupportFeedbackPrintHtml(record) {
      if (!record) return '';
      const isPlan = record.type === 'plano_apoio';
      const docTitle = isPlan ? 'Plano de Apoio Pedagógico' : 'Feedback Pedagógico';
      const section2Title = isPlan ? '2. Intervenções Pedagógicas' : '2. Feedbacks';
      const todayStr = new Date().toLocaleDateString('pt-BR');
      const refDateStr = record.updatedAt
        ? new Date(record.updatedAt).toLocaleDateString('pt-BR')
        : todayStr;

      const interestById = new Map((record.interestItems || []).map(i => [i.critId, i]));
      const targets = Array.isArray(record.targets) ? record.targets : [];

      const targetsHtml = targets.map(t => {
        const obsRef = t.obsId
          ? `${escapeHtmlSf(t.className || 'Turma')} · ${escapeHtmlSf(t.bimester || '')} · ${escapeHtmlSf(formatDateBR(t.obsDate) || '')}`
          : 'Sem observação finalizada vinculada';
        return `<div class="sf-print-target-row"><strong>${escapeHtmlSf(t.name)}</strong> <span class="sf-print-target-obs">(${obsRef})</span></div>`;
      }).join('');

      const interestsHtml = (record.interestItems || []).map((item, idx) => {
        const snap = item.ratingsSnapshot || {};
        const ratingsBadges = targets.map(t => {
          const r = snap[t.name];
          const label = r ? r.label : 'Sem registro';
          const badgeCls = r ? (r.badgeClass || 'is-empty') : 'is-empty';
          const commentTxt = r && r.comment ? r.comment.trim() : '';
          const prefix = targets.length > 1 ? `<strong>${escapeHtmlSf(t.name)}:</strong> ` : '';
          return `
            <div class="sf-print-rating-line">
              ${prefix}<span class="synth-badge ${escapeHtmlSf(badgeCls)}">${escapeHtmlSf(label)}</span>
              ${commentTxt ? `<span class="sf-print-comment">(${escapeHtmlSf(commentTxt)})</span>` : ''}
            </div>
          `;
        }).join('');

        return `
          <div class="sf-print-interest-card">
            <div class="sf-print-interest-head">
              <span class="sf-print-crit-code">${idx + 1}. Item ${escapeHtmlSf(item.critId)}</span>
              <span class="sf-print-crit-dim">${escapeHtmlSf(item.dimensionTitle || '')}${item.subTitle ? ' · ' + escapeHtmlSf(item.subTitle) : ''}</span>
            </div>
            <div class="sf-print-crit-text">${escapeHtmlSf(item.critText || '')}</div>
            <div class="sf-print-ratings-wrap">${ratingsBadges}</div>
          </div>
        `;
      }).join('');

      const entriesHtml = (record.entries || []).map((entry, idx) => {
        const itemLabel = isPlan ? `Intervenção ${idx + 1}` : `Feedback ${idx + 1}`;
        const linkedChips = (entry.linkedCritIds || []).map(cId => {
          const itemObj = interestById.get(cId);
          const shortDesc = itemObj && itemObj.subTitle ? ` · ${itemObj.subTitle}` : '';
          return `<span class="sf-print-linked-chip">Item ${escapeHtmlSf(cId)}${escapeHtmlSf(shortDesc)}</span>`;
        }).join('');

        return `
          <div class="sf-print-entry-card">
            <div class="sf-print-entry-header">${escapeHtmlSf(itemLabel)}</div>
            <div class="sf-print-entry-chips">${linkedChips}</div>
            <div class="sf-print-entry-text">${escapeHtmlSf(entry.text || '')}</div>
          </div>
        `;
      }).join('');

      return `
        <div class="sf-print-sheet">
          <div class="sf-print-header">
            <div>
              <div class="sf-print-org">Prefeitura Municipal de Patos · Paraíba</div>
              <div class="sf-print-program">Secretaria Municipal de Educação · Programa SerTão Criança</div>
              <div class="sf-print-doc-title">${escapeHtmlSf(docTitle)}</div>
            </div>
            <div class="sf-print-emission">
              <strong>Emissão</strong><br>
              ${escapeHtmlSf(todayStr)}
            </div>
          </div>

          <div class="sf-print-meta-box">
            <table class="sf-print-meta-table">
              <tr>
                <td><strong>Unidade Escolar:</strong> ${escapeHtmlSf(record.schoolName || '--')}</td>
                <td><strong>Coordenação Pedagógica:</strong> ${escapeHtmlSf(record.createdBy || '--')}</td>
              </tr>
              <tr>
                <td><strong>Ano Letivo:</strong> ${escapeHtmlSf(record.academicYear || '2026')}</td>
                <td><strong>Referência do Registro:</strong> ${escapeHtmlSf(refDateStr)}</td>
              </tr>
              <tr>
                <td colspan="2">
                  <strong>${targets.length > 1 ? 'Professoras Contempladas:' : 'Professora Contemplada:'}</strong>
                  ${targetsHtml}
                </td>
              </tr>
            </table>
          </div>

          <div class="sf-print-section">
            <div class="sf-print-section-title">1. Itens Selecionados</div>
            ${interestsHtml}
          </div>

          <div class="sf-print-section">
            <div class="sf-print-section-title">${escapeHtmlSf(section2Title)}</div>
            ${entriesHtml}
          </div>
        </div>
      `;
    }

    function clearSupportFeedbackPrintState() {
      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.remove('printing-support-feedback');
      }
      const printEl = typeof document !== 'undefined' ? document.getElementById('supportFeedbackPrintSection') : null;
      if (printEl) printEl.innerHTML = '';
    }

    function printSupportFeedbackDocument(recordId = null) {
      let targetRecord = null;
      if (recordId) {
        targetRecord = (appState.supportFeedbackRecords || []).find(r => r && r.id === recordId) || null;
        if (!targetRecord) {
          showToast('Registro não encontrado para impressão.');
          return;
        }
      } else {
        targetRecord = buildRecordFromCurrentDraft(true);
        if (!targetRecord) return;
      }

      const printEl = document.getElementById('supportFeedbackPrintSection');
      if (!printEl) return;

      printEl.innerHTML = buildSupportFeedbackPrintHtml(targetRecord);

      if (typeof triggerSmartPdfPrint === 'function') {
        triggerSmartPdfPrint({
          rootEl: printEl,
          bodyClass: 'printing-support-feedback',
          delayMs: 150,
          onAfterPrint: clearSupportFeedbackPrintState
        });
      } else {
        document.body.classList.add('printing-support-feedback');

        let cleaned = false;
        const cleanup = () => {
          if (cleaned) return;
          cleaned = true;
          clearSupportFeedbackPrintState();
          window.removeEventListener('afterprint', cleanup);
          window.removeEventListener('focus', onFocusBack);
        };
        const onFocusBack = () => setTimeout(cleanup, 600);

        window.addEventListener('afterprint', cleanup, { once: true });
        setTimeout(() => {
          window.print();
          window.addEventListener('focus', onFocusBack, { once: true });
          setTimeout(cleanup, 45000);
        }, 150);
      }
    }

    function openSupportFeedbackHistoryModal() {
      const modal = document.getElementById('modalSupportFeedbackHistory');
      if (!modal) return;
      renderSupportFeedbackHistoryModal();
      modal.classList.add('active');
    }

    function closeSupportFeedbackHistoryModal() {
      const modal = document.getElementById('modalSupportFeedbackHistory');
      if (modal) modal.classList.remove('active');
    }

    function setSupportFeedbackHistoryFilter(mode) {
      if (!appState.supportFeedbackUI) appState.supportFeedbackUI = {};
      appState.supportFeedbackUI.historyFilterMode = mode || 'ALL';
      renderSupportFeedbackHistoryModal();
    }

    function onSupportFeedbackHistorySearchInput(val) {
      if (!appState.supportFeedbackUI) appState.supportFeedbackUI = {};
      appState.supportFeedbackUI.historySearch = val || '';
      renderSupportFeedbackHistoryListOnly();
    }

    function renderSupportFeedbackHistoryModal() {
      const ui = appState.supportFeedbackUI || {};
      const filterMode = ui.historyFilterMode || 'ALL';
      const searchVal = ui.historySearch || '';

      const filterBtns = document.querySelectorAll('#modalSupportFeedbackHistory .sf-hist-filter-btn');
      filterBtns.forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.mode === filterMode);
      });
      const searchInput = document.getElementById('sfHistorySearchInput');
      if (searchInput && searchInput.value !== searchVal) {
        searchInput.value = searchVal;
      }
      renderSupportFeedbackHistoryListOnly();
    }

    function renderSupportFeedbackHistoryListOnly() {
      const listEl = document.getElementById('sfHistoryListContainer');
      if (!listEl) return;
      const ui = appState.supportFeedbackUI || {};
      const filterMode = ui.historyFilterMode || 'ALL';
      const query = (ui.historySearch || '').trim().toLowerCase();
      const isHistorical = typeof isHistoricalAcademicYear === 'function' && isHistoricalAcademicYear();

      const scoped = typeof getScopedSupportFeedbackRecords === 'function'
        ? getScopedSupportFeedbackRecords()
        : [];

      const filtered = scoped.filter(rec => {
        if (filterMode !== 'ALL' && rec.type !== filterMode) return false;
        if (!query) return true;
        const targetNames = (rec.targets || []).map(t => (t.name || '').toLowerCase()).join(' ');
        const entriesText = (rec.entries || []).map(e => (e.text || '').toLowerCase()).join(' ');
        return targetNames.includes(query) || entriesText.includes(query);
      });

      if (filtered.length === 0) {
        listEl.innerHTML = `
          <div class="sf-empty-state">
            Nenhum registro salvo encontrado para os filtros atuais.
          </div>
        `;
        return;
      }

      listEl.innerHTML = filtered.map(rec => {
        const isPlan = rec.type === 'plano_apoio';
        const typeLabel = isPlan ? 'Plano de Apoio' : 'Feedback';
        const typeClass = isPlan ? 'is-plan' : 'is-feedback';
        const dateStr = rec.updatedAt ? new Date(rec.updatedAt).toLocaleDateString('pt-BR') : '--';
        const teacherNames = (rec.targets || []).map(t => t.name).filter(Boolean).join(', ') || 'Sem professora';
        const intCount = (rec.interestItems || []).length;
        const entCount = (rec.entries || []).length;
        const entLabel = isPlan
          ? `${entCount} intervenç${entCount === 1 ? 'ão' : 'ões'}`
          : `${entCount} feedback${entCount === 1 ? '' : 's'}`;

        return `
          <div class="sf-history-item">
            <div class="sf-history-item-main">
              <div class="sf-history-item-top">
                <span class="sf-type-pill ${typeClass}">${escapeHtmlSf(typeLabel)}</span>
                <span class="sf-history-date">Atualizado em ${escapeHtmlSf(dateStr)}</span>
              </div>
              <div class="sf-history-teachers">${escapeHtmlSf(teacherNames)}</div>
              <div class="sf-history-meta">${intCount} item(ns) de interesse · ${escapeHtmlSf(entLabel)}</div>
            </div>
            <div class="sf-history-item-actions">
              <button type="button" class="btn btn-secondary sf-btn-sm" onclick="loadSupportFeedbackRecordIntoEditor('${escapeHtmlSf(rec.id)}')">
                ${isHistorical ? 'Visualizar' : 'Abrir'}
              </button>
              <button type="button" class="btn btn-secondary sf-btn-sm" onclick="printSupportFeedbackDocument('${escapeHtmlSf(rec.id)}')">
                Imprimir / PDF
              </button>
              ${!isHistorical ? `
                <button type="button" class="btn btn-secondary sf-btn-sm sf-btn-danger" onclick="deleteSupportFeedbackRecord('${escapeHtmlSf(rec.id)}')">
                  Excluir
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');
    }

    function onSupportFeedbackLeftSearchInput(val) {
      supportFeedbackDraft.searchQuery = val || '';
      const clearBtn = document.getElementById('sfSearchClearBtn');
      if (clearBtn) clearBtn.hidden = !supportFeedbackDraft.searchQuery.trim();
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      renderSupportFeedbackPortraitListOnly(portrait);
    }

    function clearSupportFeedbackLeftSearch() {
      supportFeedbackDraft.searchQuery = '';
      const input = document.getElementById('sfPortraitSearchInput');
      if (input) {
        input.value = '';
        input.focus();
      }
      const clearBtn = document.getElementById('sfSearchClearBtn');
      if (clearBtn) clearBtn.hidden = true;
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      renderSupportFeedbackPortraitListOnly(portrait);
    }

    function resetSupportFeedbackPortraitFilters() {
      supportFeedbackDraft.categoryFilter = 'ALL';
      supportFeedbackDraft.searchQuery = '';
      const input = document.getElementById('sfPortraitSearchInput');
      if (input) input.value = '';
      const clearBtn = document.getElementById('sfSearchClearBtn');
      if (clearBtn) clearBtn.hidden = true;
      document.querySelectorAll('#sfCategoryFilters .sf-cat-filter-btn').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.cat === 'ALL');
      });
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      renderSupportFeedbackPortraitListOnly(portrait);
    }

    function setSupportFeedbackCategoryFilter(category) {
      ensureSupportFeedbackDraftOwner();
      supportFeedbackDraft.categoryFilter = category || 'ALL';
      const buttons = document.querySelectorAll('#sfCategoryFilters .sf-cat-filter-btn');
      buttons.forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.cat === supportFeedbackDraft.categoryFilter);
      });
      const user = getCurrentUser();
      const portrait = resolvePortraitProvider(user, supportFeedbackDraft.type, supportFeedbackDraft.selectedTeacherIds);
      renderSupportFeedbackPortraitListOnly(portrait);
    }

    function toggleSupportFeedbackDim(dimKey) {
      ensureSupportFeedbackDraftOwner();
      if (!Array.isArray(supportFeedbackDraft.openDimKeys)) supportFeedbackDraft.openDimKeys = [];
      const el = Array.from(document.querySelectorAll('#sfPortraitListContainer .sf-portrait-dim'))
        .find(node => node.dataset.dimKey === dimKey);
      const isOpening = el ? !el.classList.contains('is-open') : !supportFeedbackDraft.openDimKeys.includes(dimKey);
      const idx = supportFeedbackDraft.openDimKeys.indexOf(dimKey);
      if (isOpening && idx < 0) supportFeedbackDraft.openDimKeys.push(dimKey);
      else if (!isOpening && idx >= 0) supportFeedbackDraft.openDimKeys.splice(idx, 1);

      if (el) {
        el.classList.toggle('is-open', isOpening);
        const btn = el.querySelector('.sf-portrait-dim-toggle');
        if (btn) btn.setAttribute('aria-expanded', isOpening ? 'true' : 'false');
      }
      updateSfExpandAllBtnLabel();
    }

    function toggleSupportFeedbackSub(subKey) {
      ensureSupportFeedbackDraftOwner();
      if (!Array.isArray(supportFeedbackDraft.openSubKeys)) supportFeedbackDraft.openSubKeys = [];
      const el = Array.from(document.querySelectorAll('#sfPortraitListContainer .sf-portrait-sub'))
        .find(node => node.dataset.subKey === subKey);
      const isOpening = el ? !el.classList.contains('is-open') : !supportFeedbackDraft.openSubKeys.includes(subKey);
      const idx = supportFeedbackDraft.openSubKeys.indexOf(subKey);
      if (isOpening && idx < 0) supportFeedbackDraft.openSubKeys.push(subKey);
      else if (!isOpening && idx >= 0) supportFeedbackDraft.openSubKeys.splice(idx, 1);

      if (el) {
        el.classList.toggle('is-open', isOpening);
        const btn = el.querySelector('.sf-portrait-sub-toggle');
        if (btn) btn.setAttribute('aria-expanded', isOpening ? 'true' : 'false');
      }
    }

    function updateSfExpandAllBtnLabel() {
      const btn = document.getElementById('btnSfToggleAllDims');
      if (!btn) return;
      const dims = Array.from(document.querySelectorAll('#sfPortraitListContainer .sf-portrait-dim'));
      const allOpen = dims.length > 0 && dims.every(d => d.classList.contains('is-open'));
      btn.textContent = allOpen ? 'Recolher tudo' : 'Expandir tudo';
    }

    function toggleAllSupportFeedbackDims() {
      ensureSupportFeedbackDraftOwner();
      const dims = Array.from(document.querySelectorAll('#sfPortraitListContainer .sf-portrait-dim'));
      const subs = Array.from(document.querySelectorAll('#sfPortraitListContainer .sf-portrait-sub'));
      if (dims.length === 0) return;
      const shouldOpen = !dims.every(d => d.classList.contains('is-open'));

      supportFeedbackDraft.openDimKeys = shouldOpen ? dims.map(d => d.dataset.dimKey).filter(Boolean) : [];
      supportFeedbackDraft.openSubKeys = shouldOpen ? subs.map(s => s.dataset.subKey).filter(Boolean) : [];

      dims.forEach(d => {
        d.classList.toggle('is-open', shouldOpen);
        const btn = d.querySelector('.sf-portrait-dim-toggle');
        if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
      });
      subs.forEach(s => {
        s.classList.toggle('is-open', shouldOpen);
        const btn = s.querySelector('.sf-portrait-sub-toggle');
        if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
      });
      updateSfExpandAllBtnLabel();
    }

    function computeCriteriaListCounts(criteriaList, targets) {
      const counts = { consistent: 0, partial: 0, not_done: 0, na: 0 };
      (criteriaList || []).forEach(item => {
        (targets || []).forEach(t => {
          const res = item.perTeacher && item.perTeacher[t.name];
          if (!res) return;
          if (res.canonical === 'consistent') counts.consistent++;
          else if (res.canonical === 'partial') counts.partial++;
          else if (res.canonical === 'not_done') counts.not_done++;
          else if (res.canonical === 'na') counts.na++;
        });
      });
      return counts;
    }

    function renderSfIndexPillsHtml(counts, includeMiniBar = false) {
      const fullTitle = `Consistente: ${counts.consistent} · Parcial: ${counts.partial} · Não realizado: ${counts.not_done} · Não se aplica: ${counts.na}`;
      const total = counts.consistent + counts.partial + counts.not_done + counts.na;
      const allGood = counts.not_done === 0 && counts.partial === 0 && counts.consistent > 0;
      const stats = [
        { key: 'not_done', label: 'Não realizado', val: counts.not_done },
        { key: 'partial', label: 'Parcial', val: counts.partial },
        { key: 'consistent', label: 'Consistente', val: counts.consistent },
        { key: 'na', label: 'N/A', val: counts.na }
      ];
      const barHtml = includeMiniBar && total > 0
        ? `<span class="sf-mini-bar" aria-hidden="true">${[
            { key: 'consistent', val: counts.consistent },
            { key: 'partial', val: counts.partial },
            { key: 'not_done', val: counts.not_done },
            { key: 'na', val: counts.na }
          ].filter(s => s.val > 0).map(s => `<span class="sf-dist-seg sf-idx-${s.key}" style="flex:${s.val}"></span>`).join('')}</span>`
        : '';
      return `
        <div class="sf-idx-summary-line" title="${escapeHtmlSf(fullTitle)}">
          ${barHtml}
          ${allGood ? `<span class="sf-idx-allgood">Tudo consistente (${counts.consistent})</span>` : stats.filter(s => s.val > 0 || s.key === 'not_done' || s.key === 'partial').map(s => `
            <span class="sf-idx-stat sf-idx-${s.key} ${s.val === 0 ? 'is-zero' : ''}"><i class="sf-dot" aria-hidden="true"></i>${s.label} <strong>${s.val}</strong></span>
          `).join('')}
        </div>
      `;
    }

    function renderSupportFeedbackPortraitListOnly(portrait) {
      const container = document.getElementById('sfPortraitListContainer');
      if (!container) return;

      const activeEntry = ensureActiveSupportFeedbackEntry();
      const entries = supportFeedbackDraft.entries || [];
      const activeIdxZero = activeEntry ? entries.findIndex(e => e.id === activeEntry.id) : -1;
      const activeEntryNum = activeIdxZero >= 0 ? activeIdxZero + 1 : null;
      const activeLinkedSet = new Set(activeEntry && Array.isArray(activeEntry.linkedCritIds) ? activeEntry.linkedCritIds : []);

      const critToEntryNums = new Map();
      entries.forEach((entry, idx) => {
        (entry.linkedCritIds || []).forEach(cId => {
          if (!critToEntryNums.has(cId)) critToEntryNums.set(cId, []);
          critToEntryNums.get(cId).push(idx + 1);
        });
      });

      const openDimSet = new Set(supportFeedbackDraft.openDimKeys || []);
      const openSubSet = new Set(supportFeedbackDraft.openSubKeys || []);
      const query = (supportFeedbackDraft.searchQuery || '').trim().toLowerCase();
      const catFilter = supportFeedbackDraft.categoryFilter || 'ALL';
      const isFiltered = catFilter !== 'ALL' || Boolean(query);
      const targets = portrait.targets || [];
      const isMulti = targets.length > 1;

      if (targets.length === 0) {
        container.innerHTML = `
          <div class="sf-empty-state sf-empty-rich">
            <svg class="sf-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <strong>Nenhuma professora selecionada</strong>
            <span>Escolha ${supportFeedbackDraft.type === 'plano_apoio' ? 'uma ou mais professoras' : 'uma professora'} acima para ver o retrato da última observação finalizada, com os pontos de atenção destacados.</span>
          </div>
        `;
        return;
      }

      let renderedCount = 0;
      let html = '';

      (portrait.dimensions || []).forEach(dim => {
        const allDimCriteria = [];
        (dim.subSections || []).forEach(s => {
          (s.criteria || []).forEach(c => allDimCriteria.push(c));
        });
        const dimCounts = computeCriteriaListCounts(allDimCriteria, targets);
        const dimOpen = isFiltered || openDimSet.has(dim.key);

        let dimHtml = '';
        (dim.subSections || []).forEach(sub => {
          const subCounts = computeCriteriaListCounts(sub.criteria || [], targets);
          const subKey = `${dim.key}::${sub.id}`;
          const subOpen = isFiltered || openSubSet.has(subKey);

          let subHtml = '';
          (sub.criteria || []).forEach(item => {
            if (catFilter !== 'ALL') {
              const matchesCat = targets.some(t => {
                const res = item.perTeacher[t.name];
                return res && res.canonical === catFilter;
              });
              if (!matchesCat) return;
            }
            if (query) {
              const hay = `${item.critId} ${item.text} ${sub.title} ${dim.title}`.toLowerCase();
              if (!hay.includes(query)) return;
            }
            renderedCount++;
            const isInActive = activeLinkedSet.has(item.critId);
            const linkedNums = critToEntryNums.get(item.critId) || [];
            const isCovered = linkedNums.length > 0;
            const tagsHtml = linkedNums.length > 0
              ? `<span class="sf-linked-entry-tags">${linkedNums.map(n => `<span class="sf-linked-entry-tag">#${n}</span>`).join('')}</span>`
              : '';
            const entryWord = supportFeedbackDraft.type === 'plano_apoio' ? 'Intervenção' : 'Feedback';
            const multiEntries = entries.length > 1 && activeEntryNum;
            const btnLabel = isInActive
              ? (multiEntries ? `✓ No #${activeEntryNum}` : '✓ Vinculado')
              : (multiEntries ? `+ Vincular ao #${activeEntryNum}` : '+ Vincular');
            const btnTitle = activeEntryNum
              ? (isInActive ? `Desvincular de ${entryWord} ${activeEntryNum}` : `Vincular este item a ${entryWord} ${activeEntryNum}`)
              : 'Vincular este item ao registro';
            const sevRank = { not_done: 3, partial: 2, consistent: 1, na: 0 };
            let worstCat = null;
            targets.forEach(t => {
              const r = item.perTeacher[t.name];
              if (r && r.canonical && sevRank[r.canonical] !== undefined && (worstCat === null || sevRank[r.canonical] > sevRank[worstCat])) {
                worstCat = r.canonical;
              }
            });
            const sevClass = worstCat ? `sf-st-${worstCat}` : '';

            let statusHtml = '';
            if (!isMulti && targets.length === 1) {
              const t = targets[0];
              const res = item.perTeacher[t.name] || { label: 'Sem observação', badgeClass: 'is-empty', comment: '' };
              statusHtml = `
                <div class="sf-portrait-rating-single">
                  <span class="synth-badge ${escapeHtmlSf(res.badgeClass)}">${escapeHtmlSf(res.label)}</span>
                  ${res.comment ? `<div class="sf-portrait-comment"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>${escapeHtmlSf(res.comment)}</span></div>` : ''}
                </div>
              `;
            } else {
              statusHtml = `
                <div class="sf-portrait-rating-multi">
                  ${targets.map(t => {
                    const res = item.perTeacher[t.name] || { shortLabel: 'Sem obs.', badgeClass: 'is-empty', comment: '' };
                    return `
                      <div class="sf-multi-teacher-chip-wrap">
                        <span class="sf-multi-teacher-chip">
                          <span class="sf-multi-teacher-name">${escapeHtmlSf(t.shortName)}:</span>
                          <span class="synth-badge ${escapeHtmlSf(res.badgeClass)}">${escapeHtmlSf(res.shortLabel || res.label)}</span>
                        </span>
                        ${res.comment ? `<span class="sf-portrait-comment-inline">“${escapeHtmlSf(res.comment)}”</span>` : ''}
                      </div>
                    `;
                  }).join('')}
                </div>
              `;
            }

            subHtml += `
              <div class="sf-portrait-item ${sevClass} ${isInActive ? 'is-selected' : ''} ${isCovered ? 'is-covered' : ''}" data-crit-id="${escapeHtmlSf(item.critId)}">
                <div class="sf-portrait-item-body">
                  <div class="sf-portrait-item-head">
                    <span class="sf-crit-code">${escapeHtmlSf(item.critId)}</span>
                    <span class="sf-crit-text">${escapeHtmlSf(item.text)}</span>
                    ${tagsHtml}
                  </div>
                  ${statusHtml}
                </div>
                <div class="sf-portrait-item-action">
                  <button type="button" class="sf-select-interest-btn ${isInActive ? 'is-selected' : ''}" title="${escapeHtmlSf(btnTitle)}" onclick="toggleSupportFeedbackPortraitCriterion('${escapeHtmlSf(item.critId)}')">
                    ${escapeHtmlSf(btnLabel)}
                  </button>
                </div>
              </div>
            `;
          });

          if (subHtml) {
            dimHtml += `
              <div class="sf-portrait-sub ${subOpen ? 'is-open' : ''}" data-sub-key="${escapeHtmlSf(subKey)}">
                <button type="button" class="sf-portrait-sub-toggle" onclick="toggleSupportFeedbackSub('${escapeHtmlSf(subKey)}')" aria-expanded="${subOpen ? 'true' : 'false'}">
                  <div class="sf-accordion-title-row">
                    <svg class="sf-accordion-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                    <span class="sf-portrait-sub-title">Subdimensão ${escapeHtmlSf(sub.id)} · ${escapeHtmlSf(sub.title)}</span>
                  </div>
                  ${renderSfIndexPillsHtml(subCounts, false)}
                </button>
                <div class="sf-portrait-sub-body">
                  ${subHtml}
                </div>
              </div>
            `;
          }
        });

        if (dimHtml) {
          const dimAttnClass = dimCounts.not_done > 0 ? 'has-attn' : (dimCounts.partial > 0 ? 'has-partial' : '');
          html += `
            <div class="sf-portrait-dim ${dimOpen ? 'is-open' : ''} ${dimAttnClass}" data-dim-key="${escapeHtmlSf(dim.key)}">
              <button type="button" class="sf-portrait-dim-toggle" onclick="toggleSupportFeedbackDim('${escapeHtmlSf(dim.key)}')" aria-expanded="${dimOpen ? 'true' : 'false'}">
                <div class="sf-accordion-title-row">
                  <svg class="sf-accordion-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                  <span class="sf-portrait-dim-title">Dimensão ${dim.number} · ${escapeHtmlSf(dim.title)}</span>
                </div>
                ${renderSfIndexPillsHtml(dimCounts, true)}
              </button>
              <div class="sf-portrait-dim-body">
                ${dimHtml}
              </div>
            </div>
          `;
        }
      });

      if (renderedCount === 0) {
        container.innerHTML = `
          <div class="sf-empty-state sf-empty-compact">
            <div>Nenhum critério encontrado para o filtro atual.</div>
            <button type="button" class="btn btn-secondary sf-btn-xs sf-clear-filter-btn" onclick="resetSupportFeedbackPortraitFilters()">Limpar filtros</button>
          </div>
        `;
        updateSfExpandAllBtnLabel();
        return;
      }

      container.innerHTML = html;
      updateSfExpandAllBtnLabel();
    }

    function renderSupportFeedbackScreen() {
      hideSfChipTooltip();
      const root = document.getElementById('supportFeedbackRootContainer');
      if (!root) return;
      const user = getCurrentUser();

      if (!user || user.roleKey !== 'coordenador') {
        root.innerHTML = `
          <div class="card" style="padding:24px; text-align:center;">
            <h3 style="color:var(--ink-primary); margin-bottom:8px;">Acesso restrito</h3>
            <p style="color:var(--text-secondary); font-size:13px;">Este módulo está disponível para a Coordenação Pedagógica.</p>
          </div>
        `;
        return;
      }

      ensureSupportFeedbackDraftOwner();
      ensureActiveSupportFeedbackEntry();
      const prevLeftEl = root.querySelector('.sf-left-scroll-body');
      const prevEntriesEl = root.querySelector('#sfEntriesListContainer');
      const prevMultiListEl = root.querySelector('.sf-multi-select-list');
      const savedScroll = {
        left: prevLeftEl ? prevLeftEl.scrollTop : 0,
        entries: prevEntriesEl ? prevEntriesEl.scrollTop : 0,
        multiList: prevMultiListEl ? prevMultiListEl.scrollTop : 0
      };

      const mode = supportFeedbackDraft.type === 'plano_apoio' ? 'plano_apoio' : 'feedback';
      const isPlan = mode === 'plano_apoio';
      const isHistorical = typeof isHistoricalAcademicYear === 'function' && isHistoricalAcademicYear();
      const activeYear = (appState && appState.selectedAcademicYear) || '2026';

      const portrait = resolvePortraitProvider(user, mode, supportFeedbackDraft.selectedTeacherIds);
      const allTeachers = portrait.allTeachers || [];
      const targets = portrait.targets || [];
      const scopedRecords = typeof getScopedSupportFeedbackRecords === 'function'
        ? getScopedSupportFeedbackRecords()
        : [];

      // Bloco de Seleção de Professora(s) compacto dentro do bloco esquerdo
      let targetPickerHtml = '';
      if (!isPlan) {
        const selectedId = supportFeedbackDraft.selectedTeacherIds[0] || '';
        targetPickerHtml = `
          <div class="sf-target-compact">
            <select id="sfSingleTeacherSelect" class="form-select sf-compact-select" aria-label="Selecionar professora" onchange="selectSingleSupportFeedbackTeacher(this.value)">
              <option value="">Selecione uma professora...</option>
              ${allTeachers.map(t => {
                const tId = getTeacherIdentifierSf(t);
                const sel = tId === selectedId ? 'selected' : '';
                return `<option value="${escapeHtmlSf(tId)}" ${sel}>${escapeHtmlSf(t.name)}</option>`;
              }).join('')}
            </select>
          </div>
        `;
      } else {
        const selectedIds = Array.isArray(supportFeedbackDraft.selectedTeacherIds) ? supportFeedbackDraft.selectedTeacherIds : [];
        const selectedSet = new Set(selectedIds);
        const selectedNames = allTeachers
          .filter(t => selectedSet.has(getTeacherIdentifierSf(t)))
          .map(t => t.name)
          .filter(Boolean);
        const isDropdownOpen = Boolean(supportFeedbackDraft.teacherDropdownOpen);
        const triggerText = selectedNames.length > 0
          ? selectedNames.join(', ')
          : 'Selecione uma ou mais professoras...';

        targetPickerHtml = `
          <div id="sfMultiTeacherPicker" class="sf-multi-select ${isDropdownOpen ? 'is-open' : ''}">
            <button type="button" id="sfMultiTeacherTrigger" class="sf-multi-select-trigger" aria-haspopup="listbox" aria-expanded="${isDropdownOpen ? 'true' : 'false'}" onclick="toggleSupportFeedbackTeacherDropdown(event)">
              <span class="sf-multi-select-value ${selectedNames.length === 0 ? 'is-placeholder' : ''}" title="${escapeHtmlSf(triggerText)}">${escapeHtmlSf(triggerText)}</span>
              ${selectedNames.length > 0 ? `<span class="sf-multi-count">${selectedNames.length}</span>` : ''}
              <svg class="sf-multi-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <div class="sf-multi-select-menu" role="listbox" aria-multiselectable="true" onclick="event.stopPropagation()">
              <div class="sf-multi-select-head">
                <span class="sf-multi-select-stat">${selectedNames.length} de ${allTeachers.length} selecionada(s)</span>
                <div class="sf-multi-select-quick">
                  <button type="button" class="sf-ghost-link-btn" onclick="selectAllSupportFeedbackTeachers(true, true)">Todas</button>
                  <button type="button" class="sf-ghost-link-btn" onclick="selectAllSupportFeedbackTeachers(false, true)">Limpar</button>
                </div>
              </div>
              <div class="sf-multi-select-list">
                ${allTeachers.length === 0
                  ? `<div class="sf-multi-empty">Nenhuma professora cadastrada na unidade.</div>`
                  : allTeachers.map(t => {
                      const tId = getTeacherIdentifierSf(t);
                      const isChecked = selectedSet.has(tId);
                      return `
                        <label class="sf-multi-option ${isChecked ? 'is-checked' : ''}">
                          <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="toggleSupportFeedbackTeacher('${escapeHtmlSf(tId)}', true)">
                          <span>${escapeHtmlSf(t.name)}</span>
                        </label>
                      `;
                    }).join('')}
              </div>
              <div class="sf-multi-select-foot">
                <button type="button" class="btn btn-primary sf-btn-xs" onclick="closeSupportFeedbackTeacherDropdown()">Concluir</button>
              </div>
            </div>
          </div>
        `;
      }

      // Mapa de severidade mais alta e texto de classificação por critério para chips e tooltip instantâneo
      const sevRankMap = { not_done: 3, partial: 2, consistent: 1, na: 0 };
      const critWorstCatMap = new Map();
      const critStatusTextMap = new Map();
      (portrait.dimensions || []).forEach(dim => {
        (dim.subSections || []).forEach(sub => {
          (sub.criteria || []).forEach(item => {
            let worst = null;
            const statusParts = [];
            targets.forEach(t => {
              const r = item.perTeacher && item.perTeacher[t.name];
              if (r && r.canonical && sevRankMap[r.canonical] !== undefined && (worst === null || sevRankMap[r.canonical] > sevRankMap[worst])) {
                worst = r.canonical;
              }
              if (targets.length === 1 && r) {
                statusParts.push(r.label || '');
              } else if (targets.length > 1) {
                const lbl = (r && (r.shortLabel || r.label)) || 'Sem obs.';
                statusParts.push(`${t.shortName}: ${lbl}`);
              }
            });
            if (worst) critWorstCatMap.set(item.critId, worst);
            const statusText = statusParts.filter(Boolean).join(' · ');
            if (statusText) critStatusTextMap.set(item.critId, statusText);
          });
        });
      });

      // Resumo das últimas observações selecionadas (Lado Esquerdo)
      const getSfInitials = (name) => (name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('') || '?';
      const isMultiTargets = targets.length > 1;
      const teacherSummariesHtml = targets.map(t => {
        const obs = t.activeObs;
        if (!obs) {
          return `
            <div class="sf-obs-summary-card is-empty ${isMultiTargets ? 'is-compact' : ''}">
              <div class="sf-obs-summary-top">
                <span class="sf-avatar is-muted" aria-hidden="true">${escapeHtmlSf(getSfInitials(t.name))}</span>
                <div class="sf-obs-id">
                  <strong>${escapeHtmlSf(t.name)}</strong>
                  <div class="sf-obs-summary-meta">Nenhuma observação finalizada em ${escapeHtmlSf(activeYear)}.</div>
                </div>
                <span class="synth-badge is-empty">Sem observação</span>
              </div>
            </div>
          `;
        }
        const dateLabel = typeof formatObservationDateRange === 'function'
          ? formatObservationDateRange(obs)
          : formatDateBR(obs.date || '');
        const s = t.summary || { consistent: 0, partial: 0, not_done: 0, na: 0, pct: null };
        const pctText = s.pct !== null && s.pct !== undefined ? `${s.pct}%` : '--';
        const band = s.band || { label: 'Sem nota' };
        const bandStyle = `color:${band.inkColor || 'var(--ink-muted)'}; background:${band.bgColor || 'var(--bg-surface-subtle)'}; border-color:${band.borderColor || 'var(--border-rule)'};`;
        const total = s.consistent + s.partial + s.not_done + s.na;
        const segs = [
          { key: 'not_done', label: 'Não realizado', val: s.not_done },
          { key: 'partial', label: 'Parcial', val: s.partial },
          { key: 'consistent', label: 'Consistente', val: s.consistent },
          { key: 'na', label: 'N/A', val: s.na }
        ];
        const barSegs = [
          { key: 'consistent', label: 'Consistente', val: s.consistent },
          { key: 'partial', label: 'Parcial', val: s.partial },
          { key: 'not_done', label: 'Não realizado', val: s.not_done },
          { key: 'na', label: 'N/A', val: s.na }
        ];

        return `
          <div class="sf-obs-summary-card ${isMultiTargets ? 'is-compact' : ''}">
            <div class="sf-obs-summary-top">
              <span class="sf-avatar" aria-hidden="true">${escapeHtmlSf(getSfInitials(t.name))}</span>
              <div class="sf-obs-id">
                <strong>${escapeHtmlSf(t.name)}</strong>
                <div class="sf-obs-summary-meta">
                  ${escapeHtmlSf(obs.className || 'Turma')} · ${escapeHtmlSf(obs.bimester || '')} · ${escapeHtmlSf(dateLabel)}
                </div>
              </div>
              <div class="sf-score" title="Índice de consistência da última observação">
                <span class="sf-score-num">${escapeHtmlSf(pctText)}</span>
                <span class="sf-score-band" style="${bandStyle}">${escapeHtmlSf(band.label)}</span>
              </div>
            </div>
            ${total > 0 ? `
              <div class="sf-dist-bar" role="group" aria-label="Distribuição da observação: clique para filtrar">
                ${barSegs.filter(g => g.val > 0).map(g => `<button type="button" class="sf-dist-seg sf-idx-${g.key}" style="flex:${g.val}" title="${g.label}: ${g.val} (clique para filtrar)" aria-label="Filtrar por ${g.label}: ${g.val}" onclick="setSupportFeedbackCategoryFilter('${g.key}')"></button>`).join('')}
              </div>
            ` : ''}
            ${isMultiTargets ? `
              <div class="sf-obs-counts-row">
                ${segs.filter(g => g.val > 0).map(g => `<span class="sf-idx-stat sf-idx-${g.key}"><i class="sf-dot" aria-hidden="true"></i>${g.label} <strong>${g.val}</strong></span>`).join('')}
              </div>
            ` : ''}
          </div>
        `;
      }).join('');

      const orderMap = getCriterionCanonicalOrderMap();
      const entries = supportFeedbackDraft.entries || [];
      const activeEntry = ensureActiveSupportFeedbackEntry();
      const activeEntryId = activeEntry ? activeEntry.id : null;
      const collapsedSet = new Set(supportFeedbackDraft.collapsedEntryIds || []);
      const allEntriesCollapsed = entries.length > 0 && entries.every(e => collapsedSet.has(e.id));

      const entriesHtml = entries.length === 0
        ? `<div class="sf-empty-state sf-empty-compact">Clique em "${isPlan ? '+ Nova intervenção' : '+ Novo feedback'}" para começar.</div>`
        : entries.map((entry, idx) => {
            const entryTitle = isPlan ? `Intervenção ${idx + 1}` : `Feedback ${idx + 1}`;
            const placeholder = isPlan
              ? 'Descreva a intervenção pedagógica combinada com a(s) professora(s)...'
              : 'Escreva a devolutiva formativa destacando pontos fortes e encaminhamentos...';
            const linkedIds = Array.isArray(entry.linkedCritIds) ? entry.linkedCritIds : [];
            const isCollapsed = collapsedSet.has(entry.id);
            const isActiveEntry = entry.id === activeEntryId;
            const previewText = (entry.text || '').trim();

            const linkedChipsHtml = linkedIds.length === 0
              ? `<span class="sf-entry-empty-link">Use “+ Vincular” nos itens do retrato à esquerda</span>`
              : linkedIds.map(cId => {
                  const meta = orderMap.get(cId);
                  const critTxt = meta && meta.crit ? meta.crit.text : '';
                  const catKey = critWorstCatMap.get(cId) || '';
                  const statusTxt = critStatusTextMap.get(cId) || '';
                  const dotHtml = catKey ? `<i class="sf-dot sf-chip-dot sf-idx-${catKey}" aria-hidden="true"></i>` : '';
                  const ariaLbl = `${cId}${critTxt ? ' · ' + critTxt : ''} — clique para desvincular`;
                  return `
                    <button type="button" class="sf-chip sf-chip-sm sf-chip-linked sf-chip-removable" data-sf-code="${escapeHtmlSf(cId)}" data-sf-text="${escapeHtmlSf(critTxt)}" data-sf-status="${escapeHtmlSf(statusTxt)}" data-sf-cat="${escapeHtmlSf(catKey)}" aria-label="${escapeHtmlSf(ariaLbl)}" onmouseenter="showSfChipTooltip(this)" onmouseleave="hideSfChipTooltip()" onfocus="showSfChipTooltip(this)" onblur="hideSfChipTooltip()" onclick="event.stopPropagation(); toggleSupportFeedbackEntryCrit('${escapeHtmlSf(entry.id)}', '${escapeHtmlSf(cId)}')">
                      ${dotHtml}
                      <strong class="sf-chip-code">${escapeHtmlSf(cId)}</strong>
                      <span class="sf-chip-x" aria-hidden="true">✕</span>
                    </button>
                  `;
                }).join('');

            if (isCollapsed) {
              const collapsedChips = linkedIds.length === 0
                ? `<span class="sf-entry-empty-link">Sem itens</span>`
                : linkedIds.map(cId => {
                    const meta = orderMap.get(cId);
                    const critTxt = meta && meta.crit ? meta.crit.text : '';
                    const catKey = critWorstCatMap.get(cId) || '';
                    const statusTxt = critStatusTextMap.get(cId) || '';
                    const dotHtml = catKey ? `<i class="sf-dot sf-chip-dot sf-idx-${catKey}" aria-hidden="true"></i>` : '';
                    return `<span class="sf-chip sf-chip-sm sf-chip-linked" data-sf-code="${escapeHtmlSf(cId)}" data-sf-text="${escapeHtmlSf(critTxt)}" data-sf-status="${escapeHtmlSf(statusTxt)}" data-sf-cat="${escapeHtmlSf(catKey)}" onmouseenter="showSfChipTooltip(this)" onmouseleave="hideSfChipTooltip()">${dotHtml}<strong class="sf-chip-code">${escapeHtmlSf(cId)}</strong></span>`;
                  }).join('');
              return `
                <div class="sf-entry-card is-collapsed ${isActiveEntry ? 'is-active-entry' : ''}" data-entry-id="${escapeHtmlSf(entry.id)}">
                  <div class="sf-entry-collapsed-row" onclick="toggleSupportFeedbackEntryCollapse('${escapeHtmlSf(entry.id)}')" title="Clique para expandir">
                    <span class="sf-entry-num" aria-hidden="true">${idx + 1}</span>
                    <div class="sf-entry-chips-inline">${collapsedChips}</div>
                    <span class="sf-entry-preview">${escapeHtmlSf(previewText || '(Sem texto preenchido)')}</span>
                  </div>
                  <div class="sf-entry-card-actions">
                    <button type="button" class="sf-collapse-btn" onclick="event.stopPropagation(); toggleSupportFeedbackEntryCollapse('${escapeHtmlSf(entry.id)}')" title="Expandir" aria-label="Expandir">▾</button>
                    <button type="button" class="sf-remove-icon-btn" onclick="event.stopPropagation(); removeSupportFeedbackEntry('${escapeHtmlSf(entry.id)}')" title="Remover" aria-label="Remover">✕</button>
                  </div>
                </div>
              `;
            }

            const hasCardContent = linkedIds.length > 0 || previewText.length > 0;
            return `
              <div class="sf-entry-card ${isActiveEntry ? 'is-active-entry' : ''}" data-entry-id="${escapeHtmlSf(entry.id)}" onclick="setActiveSupportFeedbackEntry('${escapeHtmlSf(entry.id)}')">
                <div class="sf-entry-card-head">
                  <div class="sf-entry-head-left">
                    <span class="sf-entry-num" aria-hidden="true">${idx + 1}</span>
                    <strong class="sf-entry-idx">${escapeHtmlSf(entryTitle)}</strong>
                    <span class="sf-entry-active-tag">Recebendo vínculos</span>
                  </div>
                  <div class="sf-entry-card-actions">
                    ${hasCardContent ? `<button type="button" class="sf-done-entry-btn" onclick="event.stopPropagation(); toggleSupportFeedbackEntryCollapse('${escapeHtmlSf(entry.id)}')" title="Concluir e recolher este bloco">Concluir</button>` : ''}
                    <button type="button" class="sf-collapse-btn" onclick="event.stopPropagation(); toggleSupportFeedbackEntryCollapse('${escapeHtmlSf(entry.id)}')" title="Recolher" aria-label="Recolher">▴</button>
                    <button type="button" class="sf-remove-icon-btn" onclick="event.stopPropagation(); removeSupportFeedbackEntry('${escapeHtmlSf(entry.id)}')" title="Remover" aria-label="Remover">✕</button>
                  </div>
                </div>
                <div class="sf-entry-links">
                  <span class="sf-entry-links-label">Itens vinculados</span>
                  <div class="sf-entry-chips-inline">
                    ${linkedChipsHtml}
                  </div>
                </div>

                <textarea id="sfEntryText-${escapeHtmlSf(entry.id)}" rows="4" class="form-textarea sf-entry-textarea" placeholder="${escapeHtmlSf(placeholder)}" onfocus="setActiveSupportFeedbackEntry('${escapeHtmlSf(entry.id)}')" oninput="updateSupportFeedbackEntryText('${escapeHtmlSf(entry.id)}', this.value)">${escapeHtmlSf(entry.text || '')}</textarea>
              </div>
            `;
          }).join('');

      const editingBanner = supportFeedbackDraft.id
        ? `<div class="sf-editing-banner"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg><span>Editando registro salvo (${isPlan ? 'Plano de Apoio' : 'Feedback'}) · As alterações atualizam este registro ao salvar.</span></div>`
        : '';

      // Contadores de rodapé
      const linkedUniqueSet = new Set();
      entries.forEach(e => (e.linkedCritIds || []).forEach(cId => { if (cId) linkedUniqueSet.add(cId); }));
      const writtenCount = entries.filter(e => (e.text || '').trim()).length;

      // Contagem por categoria (critérios em que ao menos uma professora se enquadra)
      const catCounts = { ALL: 0, consistent: 0, partial: 0, not_done: 0, na: 0 };
      if (targets.length > 0) {
        (portrait.dimensions || []).forEach(dim => (dim.subSections || []).forEach(sub => (sub.criteria || []).forEach(item => {
          catCounts.ALL++;
          ['consistent', 'partial', 'not_done', 'na'].forEach(cat => {
            if (targets.some(t => item.perTeacher[t.name] && item.perTeacher[t.name].canonical === cat)) catCounts[cat]++;
          });
        })));
      }
      const filtersHtml = targets.length > 0 ? `
        <div class="sf-filter-row">
          <div id="sfCategoryFilters" class="sf-category-filters" role="group" aria-label="Filtrar por categoria">
            ${[
              { key: 'ALL', label: 'Todos' },
              { key: 'not_done', label: 'Não realizado' },
              { key: 'partial', label: 'Parcial' },
              { key: 'consistent', label: 'Consistente' },
              { key: 'na', label: 'N/A' }
            ].map(opt => {
              const activeCat = (supportFeedbackDraft.categoryFilter || 'ALL') === opt.key;
              return `<button type="button" class="sf-cat-filter-btn ${activeCat ? 'is-active' : ''}" data-cat="${opt.key}" onclick="setSupportFeedbackCategoryFilter('${opt.key}')">${opt.key !== 'ALL' ? '<i class="sf-dot" aria-hidden="true"></i>' : ''}${opt.label}<span class="sf-cat-count">${catCounts[opt.key]}</span></button>`;
            }).join('')}
          </div>
        </div>
      ` : '';

      const activeEntryIdx = activeEntry ? entries.findIndex(e => e.id === activeEntry.id) : -1;
      const entryWordUi = isPlan ? 'Intervenção' : 'Feedback';
      const rightHint = targets.length === 0
        ? (isPlan ? 'Selecione as professoras no painel ao lado para começar.' : 'Selecione a professora no painel ao lado para começar.')
        : (activeEntryIdx >= 0
          ? `Itens marcados com “+ Vincular” à esquerda entram em <strong>${entryWordUi} ${activeEntryIdx + 1}</strong>.`
          : `Crie ${isPlan ? 'uma intervenção' : 'um feedback'} para vincular itens do retrato.`);

      const recipientsHtml = targets.length > 0 ? `
        <div class="sf-recipients">
          <span class="sf-recipients-label">${isPlan ? 'Professoras:' : 'Para:'}</span>
          ${targets.map(t => `<span class="sf-recipient-chip"><span class="sf-avatar sf-avatar-xs" aria-hidden="true">${escapeHtmlSf(getSfInitials(t.name))}</span>${escapeHtmlSf(t.name)}</span>`).join('')}
        </div>
      ` : '';

      const hasAnyText = writtenCount > 0;
      const rightBodyHtml = (targets.length === 0 && !hasAnyText)
        ? `
          <div class="sf-empty-state sf-empty-rich sf-empty-guide">
            <svg class="sf-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="13" y2="13"/></svg>
            <strong>${isPlan ? 'Monte o plano de apoio em 3 passos' : 'Monte o feedback em 3 passos'}</strong>
            <ol class="sf-guide-list">
              <li><span>1</span>${isPlan ? 'Selecione as professoras' : 'Selecione a professora'} acima.</li>
              <li><span>2</span>Filtre os pontos <strong class="sf-hint-red">não realizados</strong> ou <strong class="sf-hint-amber">parciais</strong> da última observação.</li>
              <li><span>3</span>Vincule os critérios relevantes e redija ${isPlan ? 'as intervenções combinadas' : 'a devolutiva formativa'}.</li>
            </ol>
          </div>
        `
        : (entries.length === 0
          ? `<div class="sf-empty-state sf-empty-compact">Clique em “${isPlan ? '+ Nova intervenção' : '+ Novo feedback'}” para começar.</div>`
          : entriesHtml);

      const modeSwitchHtml = `
        <div class="sf-mode-switch" role="tablist" aria-label="Alternar entre Feedback e Plano de Apoio">
          <button type="button" class="sf-mode-btn ${!isPlan ? 'is-active' : ''}" role="tab" aria-selected="${!isPlan ? 'true' : 'false'}" onclick="setSupportFeedbackMode('feedback')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            <span>Feedback</span>
          </button>
          <button type="button" class="sf-mode-btn ${isPlan ? 'is-active' : ''}" role="tab" aria-selected="${isPlan ? 'true' : 'false'}" onclick="setSupportFeedbackMode('plano_apoio')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <span>Plano de Apoio</span>
          </button>
        </div>
      `;

      const currentSearchVal = supportFeedbackDraft.searchQuery || '';

      root.innerHTML = `
        <div class="sf-screen-shell">
          <header class="sf-topbar">
            <div class="sf-topbar-picker">
              ${targetPickerHtml}
            </div>
            ${modeSwitchHtml}
            <div class="sf-topbar-actions">
              <button type="button" class="btn btn-secondary sf-btn-sm sf-topbar-btn" id="btnSfHistory" onclick="openSupportFeedbackHistoryModal()" title="Histórico salvo (${scopedRecords.length})" aria-label="Histórico salvo (${scopedRecords.length})">
                <svg class="btn-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                <span>Histórico</span>
                <span class="sf-count-badge">${scopedRecords.length}</span>
              </button>
              <button type="button" class="btn btn-secondary sf-btn-sm sf-topbar-btn" id="btnSfNewDraft" onclick="startNewSupportFeedbackDraft()" title="Iniciar um novo registro em branco" aria-label="Novo registro">
                <svg class="btn-icon" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
                <span>Novo</span>
              </button>
            </div>
          </header>

          <div class="sf-workspace-grid">
            <!-- BLOCO 1 (ESQUERDO): Retrato Completo da Última Observação + Busca e Filtros -->
            <div class="card sf-left-panel">
              <div class="sf-left-scroll-body">
                ${teacherSummariesHtml ? `<div class="sf-obs-summaries-stack">${teacherSummariesHtml}</div>` : ''}
                ${targets.length > 0 ? `
                  <div class="sf-portrait-head">
                    <div class="sf-portrait-tools-row">
                      <span class="sf-section-title">Retrato da observação</span>
                      <div class="sf-portrait-tools-right">
                        <div class="sf-search-box">
                          <svg class="sf-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                          <input type="text" id="sfPortraitSearchInput" class="sf-search-input" value="${escapeHtmlSf(currentSearchVal)}" placeholder="Buscar código ou critério..." aria-label="Buscar critério" oninput="onSupportFeedbackLeftSearchInput(this.value)">
                          <button type="button" id="sfSearchClearBtn" class="sf-search-clear" ${currentSearchVal.trim() ? '' : 'hidden'} onclick="clearSupportFeedbackLeftSearch()" title="Limpar busca" aria-label="Limpar busca">✕</button>
                        </div>
                        <button type="button" class="sf-ghost-link-btn" id="btnSfToggleAllDims" onclick="toggleAllSupportFeedbackDims()">Expandir tudo</button>
                      </div>
                    </div>
                    ${filtersHtml}
                  </div>
                ` : ''}
                <div id="sfPortraitListContainer" class="sf-portrait-list"></div>
              </div>
            </div>

            <!-- COLUNA DIREITA: Bloco de Feedbacks / Intervenções (Altura total) + Rodapé -->
            <div class="sf-right-panel">
              ${editingBanner}

              <div class="card sf-entries-box">
                <div class="sf-panel-header">
                  <div class="sf-panel-header-row">
                    <div class="sf-right-title-block">
                      <h3 class="sf-panel-title">${isPlan ? 'Intervenções' : 'Feedbacks'} <span class="sf-count-badge is-soft">${entries.length}</span></h3>
                      <div id="sfRightActiveHint" class="sf-section-hint">${rightHint}</div>
                    </div>
                    <div class="sf-entries-head-actions">
                      ${entries.length > 1 ? `
                        <button type="button" class="btn btn-secondary sf-btn-xs" id="btnSfToggleAllEntries" onclick="toggleAllSupportFeedbackEntriesCollapse()">
                          ${allEntriesCollapsed ? 'Expandir todos' : 'Recolher todos'}
                        </button>
                      ` : ''}
                      <button type="button" class="btn btn-secondary sf-btn-sm sf-add-entry-btn" id="btnSfAddEntry" onclick="addSupportFeedbackEntry()" ${targets.length === 0 ? 'disabled title="Selecione uma professora primeiro"' : ''}>
                        ${isPlan ? '+ Nova intervenção' : '+ Novo feedback'}
                      </button>
                    </div>
                  </div>
                  ${recipientsHtml}
                </div>
                <div id="sfEntriesListContainer" class="sf-entries-list">
                  ${rightBodyHtml}
                </div>
              </div>

              <div class="sf-right-footer-bar">
                <div class="sf-footer-left-actions">
                  <span class="sf-footer-meta">
                    ${isHistorical
                      ? '<span class="sf-readonly-tag">Ano histórico · somente leitura</span>'
                      : `<strong>${entries.length}</strong> ${isPlan ? (entries.length === 1 ? 'intervenção' : 'intervenções') : (entries.length === 1 ? 'feedback' : 'feedbacks')} · <strong>${linkedUniqueSet.size}</strong> ${linkedUniqueSet.size === 1 ? 'item vinculado' : 'itens vinculados'}`}
                  </span>
                </div>
                <div class="sf-footer-right-actions">
                  <button type="button" class="btn btn-secondary" id="btnSfPrintRight" onclick="printSupportFeedbackDocument()">
                    <svg class="btn-icon" viewBox="0 0 24 24"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                    Imprimir PDF
                  </button>
                  ${!isHistorical ? `
                    <button type="button" class="btn btn-primary sf-save-btn" id="btnSfSaveRecord" onclick="saveSupportFeedbackRecord()">
                      <svg class="btn-icon" viewBox="0 0 24 24"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
                      ${supportFeedbackDraft.id ? 'Atualizar registro' : 'Salvar registro'}
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      renderSupportFeedbackPortraitListOnly(portrait);
      if (isPlan) bindSupportFeedbackDropdownDismiss();

      const newLeftEl = root.querySelector('.sf-left-scroll-body');
      const newEntriesEl = root.querySelector('#sfEntriesListContainer');
      const newMultiListEl = root.querySelector('.sf-multi-select-list');
      if (newLeftEl) newLeftEl.scrollTop = savedScroll.left;
      if (newEntriesEl) newEntriesEl.scrollTop = savedScroll.entries;
      if (newMultiListEl) newMultiListEl.scrollTop = savedScroll.multiList;
    }
