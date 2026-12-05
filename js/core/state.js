    // --- 2. GLOBAL STATE ---
    let appState = {
      currentUserKey: 'mariana',
      activeSectionsTeacher: JSON.parse(JSON.stringify(DEFAULT_SECTIONS_TEACHER)), activeSectionsCoordinator: JSON.parse(JSON.stringify(DEFAULT_SECTIONS_COORDINATOR)),
      polos: JSON.parse(JSON.stringify(INITIAL_POLOS)), // <-- SSOT POLOS REGIONAIS
      units: JSON.parse(JSON.stringify(INITIAL_UNITS)),
      classes: JSON.parse(JSON.stringify(INITIAL_CLASSES)), // <-- PILAR 1: CATÁLOGO DE TURMAS
      deletedClassIds: [], // <-- PILAR 14: SSOT EXCLUSÕES
      bimesterPeriods: JSON.parse(JSON.stringify(DEFAULT_BIMESTER_PERIODS)), // <-- PILAR 15: SSOT CICLOS
      academicYears: [...DEFAULT_ACADEMIC_YEARS],
      selectedAcademicYear: DEFAULT_SELECTED_ACADEMIC_YEAR,
      statusLiberacaoRelatorios: 'liberado', // 'bloqueado' | 'liberado' (Pilar 22)
      reportReleaseByCycle: {}, // Mapa granular por ano letivo / bimestre
      currentPedagSubTab: 'units',
      teamMembers: JSON.parse(JSON.stringify(INITIAL_TEAM)),
      notes: JSON.parse(JSON.stringify(INITIAL_NOTES)),
      schedules: JSON.parse(JSON.stringify(INITIAL_SCHEDULES)),
      observations: [],
      currentObs: null,
      bottlenecksSortMode: 'absolute',
      indicatorsCompareMode: 'standard', // 'standard' | 'class_vs_class' (Pilar 20)
      indicatorsCompareClassA: '',
      indicatorsCompareClassB: '',
      indicatorsCompareClassBimA: 'ALL',
      indicatorsCompareClassBimB: 'ALL',
      indicatorsCompareSchoolA: '',
      indicatorsCompareSchoolB: '',
      indicatorsCompareSchoolBimA: 'ALL',
      indicatorsCompareSchoolBimB: 'ALL',
      indicatorsCoverageGroupMode: 'auto', // 'auto' | 'schools' | 'classes'
      infraChecklists: {}, // Pilar 21: Matriz de infraestrutura por escolaId
      semedDemands: [], // Pilar 21: Esteira centralizada SEMED
      activeInsumosSubTab: 'heatmap',
      insumosSemedStatusFilter: 'ALL',
      insumosPoloFilter: 'ALL',
      insumosExpandedSchools: {},
      insumosSelectedSchoolId: '',
      activeTabIndex: 0,
      isReadOnly: false,
      historyFilter: 'drafts',
      historySubTab: 'observations', // 'observations' | 'occurrences'
      uploadTargetCritId: null,
      expandedDrilldowns: {},
      desktopSecondaryModulesEnabled: false,
      indicatorsActiveLens: 'summary', // 'summary' | 'compare' | 'evolution' | 'coverage'
      indicatorsCompareSubMode: 'auto', // 'auto' | 'coordinators' | 'formadoras' | 'bimesters' | 'classes' | 'polos'
      indicatorsSystemicLevelFilter: 'all', // 'all' | 'dims' | 'subdims'
      indicatorsSystemicShowAll: false,
      indicatorsFormadoraCompareA: '',
      indicatorsFormadoraCompareB: '',
      coordCompareScopeMode: 'my_polo', // 'my_polo' | 'all_network'
      formadorasRankMetricKey: 'ALL',
      openCriterionExtras: {},
      sampleObsSeedVersion: 0,
      supportFeedbackRecords: [],
      supportFeedbackUI: {
        mode: 'feedback',
        activeRecordId: null,
        selectedTeacherIds: [],
        selectedObsByTeacher: {},
        searchQuery: '',
        historyFilterMode: 'ALL',
        historySearch: ''
      }
    };

    // --- UTILITÁRIOS DE CONTROLE TEMPORAL E ANOS LETIVOS (SSOT) ---
    function getLatestAcademicYear() {
      const defaultYears = (typeof DEFAULT_ACADEMIC_YEARS !== 'undefined' && Array.isArray(DEFAULT_ACADEMIC_YEARS)) 
        ? DEFAULT_ACADEMIC_YEARS 
        : ['2026', '2025'];
      const years = (appState && Array.isArray(appState.academicYears) && appState.academicYears.length > 0)
        ? appState.academicYears
        : defaultYears;
      const sorted = [...years].sort((a, b) => b.localeCompare(a));
      return sorted[0] || '2026';
    }

    function isCurrentAcademicYear(year = null) {
      const target = year || (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      return target === getLatestAcademicYear();
    }

    function isHistoricalAcademicYear(year = null) {
      return !isCurrentAcademicYear(year);
    }

    function loadState() {
      const saved = localStorage.getItem('SERTAO_CRIANCA_APP_STATE_V6') || localStorage.getItem('SERTAO_CRIANCA_APP_STATE_V4');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          appState = { ...appState, ...parsed };
          if (!appState.units || appState.units.length === 0) appState.units = JSON.parse(JSON.stringify(INITIAL_UNITS));
          if (!appState.polos || !Array.isArray(appState.polos) || appState.polos.length === 0) {
            const existingPolosNames = Array.from(new Set((appState.units || []).map(u => u.polo).filter(Boolean)));
            if (existingPolosNames.length > 0) {
              appState.polos = existingPolosNames.map((pName, idx) => ({
                id: 'polo-' + (idx + 1),
                name: pName,
                region: ''
              }));
            } else {
              appState.polos = JSON.parse(JSON.stringify(INITIAL_POLOS));
            }
          }
          if (!appState.deletedClassIds) appState.deletedClassIds = [];
          if (Array.isArray(appState.units)) {
            appState.units.forEach(u => {
              if (u.totalStudents === undefined) u.totalStudents = 120;
              if (u.inclusiveStudents === undefined) u.inclusiveStudents = 5;
              if (u.totalClasses === undefined) {
                u.totalClasses = (appState.classes || []).filter(c => c.school === u.name).length || 4;
              }
            });
          }
          if (!appState.bottlenecksSortMode) appState.bottlenecksSortMode = 'absolute';
          if (!appState.classes || !Array.isArray(appState.classes) || appState.classes.length === 0) {
            appState.classes = JSON.parse(JSON.stringify(INITIAL_CLASSES));
          } else {
            // Saneamento e deduplicação resiliente contra turmas órfãs com mesmo ID
            const seenClassIds = new Set();
            appState.classes = appState.classes.filter(c => {
              if (!c || !c.id) return false;
              if (seenClassIds.has(c.id)) return false;
              seenClassIds.add(c.id);
              return true;
            });
          }
          if (!appState.bimesterPeriods || typeof appState.bimesterPeriods !== 'object') {
            appState.bimesterPeriods = JSON.parse(JSON.stringify(DEFAULT_BIMESTER_PERIODS));
          } else {
            // Garante presença e integridade dos 4 bimestres canônicos
            ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'].forEach(bName => {
              if (!appState.bimesterPeriods[bName] || !appState.bimesterPeriods[bName].startDate || !appState.bimesterPeriods[bName].endDate) {
                appState.bimesterPeriods[bName] = JSON.parse(JSON.stringify(DEFAULT_BIMESTER_PERIODS[bName]));
              }
            });
          }
          if (!appState.academicYears || !Array.isArray(appState.academicYears) || appState.academicYears.length === 0) {
            appState.academicYears = [...DEFAULT_ACADEMIC_YEARS];
          }
          // Sanitização e Autocura contra Anos Letivos Futuros que ainda não iniciaram efetivamente
          const currentRealYear = new Date().getFullYear();
          if (Array.isArray(appState.academicYears)) {
            const hasFutureYears = appState.academicYears.some(y => parseInt(y, 10) > currentRealYear);
            if (hasFutureYears) {
              appState.academicYears = appState.academicYears.filter(y => {
                const parsed = parseInt(y, 10);
                return !isNaN(parsed) && parsed <= currentRealYear;
              });
              if (appState.academicYears.length === 0) {
                appState.academicYears = [...DEFAULT_ACADEMIC_YEARS].filter(y => parseInt(y, 10) <= currentRealYear);
              }
              // Expurgar períodos bimestrais de anos futuros
              if (appState.bimesterPeriods && typeof appState.bimesterPeriods === 'object') {
                Object.keys(appState.bimesterPeriods).forEach(k => {
                  if (/^\d{4}$/.test(k) && parseInt(k, 10) > currentRealYear) {
                    delete appState.bimesterPeriods[k];
                  }
                });
              }
              // Expurgar turmas vinculadas a anos futuros
              if (Array.isArray(appState.classes)) {
                appState.classes = appState.classes.filter(c => {
                  const clsYear = parseInt(c.academicYear, 10);
                  return isNaN(clsYear) || clsYear <= currentRealYear;
                });
              }
              saveState();
            }
          }
          if (!appState.selectedAcademicYear) {
            appState.selectedAcademicYear = DEFAULT_SELECTED_ACADEMIC_YEAR;
          }
          if (appState.selectedAcademicYear && parseInt(appState.selectedAcademicYear, 10) > currentRealYear) {
            const validSortedYears = [...(appState.academicYears || ['2026'])].map(y => parseInt(y, 10)).sort((a, b) => b - a);
            appState.selectedAcademicYear = (validSortedYears[0] || currentRealYear).toString();
            saveState();
          }
          if (appState.statusLiberacaoRelatorios !== 'bloqueado' && appState.statusLiberacaoRelatorios !== 'liberado') {
            appState.statusLiberacaoRelatorios = 'liberado';
          }
          if (!appState.reportReleaseByCycle || typeof appState.reportReleaseByCycle !== 'object') {
            appState.reportReleaseByCycle = {};
          }
          if (!appState.currentPedagSubTab) {
            appState.currentPedagSubTab = 'units';
          }
          if (appState.indicatorsCompareMode !== 'class_vs_class') {
            appState.indicatorsCompareMode = 'standard';
          }
          if (typeof appState.indicatorsCompareClassA !== 'string') appState.indicatorsCompareClassA = '';
          if (typeof appState.indicatorsCompareClassB !== 'string') appState.indicatorsCompareClassB = '';
          if (typeof appState.indicatorsCompareClassBimA !== 'string') appState.indicatorsCompareClassBimA = 'ALL';
          if (typeof appState.indicatorsCompareClassBimB !== 'string') appState.indicatorsCompareClassBimB = 'ALL';
          if (typeof appState.desktopSecondaryModulesEnabled !== 'boolean') appState.desktopSecondaryModulesEnabled = false;
          if (!['summary', 'compare', 'evolution', 'coverage'].includes(appState.indicatorsActiveLens)) {
            appState.indicatorsActiveLens = 'summary';
          }
          if (typeof appState.indicatorsCompareSchoolA !== 'string') appState.indicatorsCompareSchoolA = '';
          if (typeof appState.indicatorsCompareSchoolB !== 'string') appState.indicatorsCompareSchoolB = '';
          if (!appState.indicatorsCompareSchoolBimA) appState.indicatorsCompareSchoolBimA = 'ALL';
          if (!appState.indicatorsCompareSchoolBimB) appState.indicatorsCompareSchoolBimB = 'ALL';
          if (!['auto', 'schools', 'classes'].includes(appState.indicatorsCoverageGroupMode)) {
            appState.indicatorsCoverageGroupMode = 'auto';
          }
          if (!['auto', 'coordinators', 'formadoras', 'bimesters', 'classes', 'polos'].includes(appState.indicatorsCompareSubMode)) {
            appState.indicatorsCompareSubMode = 'auto';
          }
          if (!['all', 'dims', 'subdims'].includes(appState.indicatorsSystemicLevelFilter)) {
            appState.indicatorsSystemicLevelFilter = 'all';
          }
          if (typeof appState.indicatorsSystemicShowAll !== 'boolean') {
            appState.indicatorsSystemicShowAll = false;
          }
          if (typeof appState.indicatorsFormadoraCompareA !== 'string') appState.indicatorsFormadoraCompareA = '';
          if (typeof appState.indicatorsFormadoraCompareB !== 'string') appState.indicatorsFormadoraCompareB = '';
          if (!['my_polo', 'all_network'].includes(appState.coordCompareScopeMode)) {
            appState.coordCompareScopeMode = 'my_polo';
          }
          if (typeof appState.formadorasRankMetricKey !== 'string' || !appState.formadorasRankMetricKey) {
            appState.formadorasRankMetricKey = 'ALL';
          }
          if (!['observations', 'occurrences'].includes(appState.historySubTab)) {
            appState.historySubTab = 'observations';
          }
          if (!appState.openCriterionExtras || typeof appState.openCriterionExtras !== 'object') {
            appState.openCriterionExtras = {};
          }
          if (!Array.isArray(appState.supportFeedbackRecords)) {
            appState.supportFeedbackRecords = [];
          }
          if (!appState.supportFeedbackUI || typeof appState.supportFeedbackUI !== 'object') {
            appState.supportFeedbackUI = {
              mode: 'feedback',
              activeRecordId: null,
              selectedTeacherIds: [],
              selectedObsByTeacher: {},
              searchQuery: '',
              historyFilterMode: 'ALL',
              historySearch: ''
            };
          }
          if (!appState.teamMembers || appState.teamMembers.length === 0) appState.teamMembers = JSON.parse(JSON.stringify(INITIAL_TEAM));
          if (!appState.notes) appState.notes = JSON.parse(JSON.stringify(INITIAL_NOTES));
          if (!appState.schedules) appState.schedules = JSON.parse(JSON.stringify(INITIAL_SCHEDULES));
          if (!appState.activeSectionsTeacher) appState.activeSectionsTeacher = appState.customDefaultTeacher ? JSON.parse(JSON.stringify(appState.customDefaultTeacher)) : JSON.parse(JSON.stringify(DEFAULT_SECTIONS_TEACHER));
          if (Array.isArray(appState.activeSectionsTeacher)) {
            const dim2 = appState.activeSectionsTeacher.find(s => s && s.key === 'gestao_grupo') || appState.activeSectionsTeacher[1];
            const sub23 = dim2 && Array.isArray(dim2.subSections) ? dim2.subSections.find(sub => sub && String(sub.id) === '2.3') : null;
            if (sub23) {
              if (!Array.isArray(sub23.criteria)) sub23.criteria = [];
              let teacherRubricsMigrated = false;
              const existing235 = sub23.criteria.find(c => c && (c.id === '2.3.5' || c.type === 'material_level'));
              if (!existing235) {
                sub23.criteria.push({ id: '2.3.5', text: 'Nível de Predominância de Materiais', type: 'material_level' });
                teacherRubricsMigrated = true;
              } else if (!existing235.type) {
                existing235.type = 'material_level';
                teacherRubricsMigrated = true;
              }
              const existing236 = sub23.criteria.find(c => c && (c.id === '2.3.6' || c.type === 'material_type'));
              if (!existing236) {
                sub23.criteria.push({ id: '2.3.6', text: 'Tipo de Material Predominante', type: 'material_type' });
                teacherRubricsMigrated = true;
              } else if (!existing236.type) {
                existing236.type = 'material_type';
                teacherRubricsMigrated = true;
              }
              if (teacherRubricsMigrated) {
                saveState();
              }
            }
            // Garante metadados de escala binária (Sim/Não/N/A) nas subdimensões 4.1 e 4.2 ao carregar do localStorage
            let binaryScaleMigrated = false;
            appState.activeSectionsTeacher.forEach(sec => {
              if (!sec || !Array.isArray(sec.subSections)) return;
              sec.subSections.forEach(sub => {
                if (!sub || !Array.isArray(sub.criteria)) return;
                const subId = String(sub.id || '');
                if (subId === '4.1' || subId === '4.2') {
                  const posVal = subId === '4.1' ? 'no' : 'yes';
                  if (sub.scaleType !== 'binary' || sub.positiveValue !== posVal) {
                    sub.scaleType = 'binary';
                    sub.positiveValue = posVal;
                    binaryScaleMigrated = true;
                  }
                  sub.criteria.forEach(c => {
                    if (c && (c.scaleType !== 'binary' || c.positiveValue !== posVal)) {
                      c.scaleType = 'binary';
                      c.positiveValue = posVal;
                      binaryScaleMigrated = true;
                    }
                  });
                }
              });
            });
            if (binaryScaleMigrated) {
              saveState();
            }
            // Garante alinhamento dos enunciados padrão de 1.1 e 4.4.1 caso não haja matriz customizada
            if (!appState.customDefaultTeacher) {
              let teacherTextMigrated = false;
              const dim1 = appState.activeSectionsTeacher.find(s => s && s.key === 'estrategias') || appState.activeSectionsTeacher[0];
              const sub11 = dim1 && Array.isArray(dim1.subSections) ? dim1.subSections.find(sub => sub && String(sub.id) === '1.1') : null;
              if (sub11 && sub11.title === 'Ampliação de Repertório') {
                sub11.title = 'Ampliação de Repertório/ - Conecta a atividade às situações reais.';
                teacherTextMigrated = true;
              }
              const dim4 = appState.activeSectionsTeacher.find(s => s && s.key === 'respeito_integridade') || appState.activeSectionsTeacher[3];
              const sub44 = dim4 && Array.isArray(dim4.subSections) ? dim4.subSections.find(sub => sub && String(sub.id) === '4.4') : null;
              const crit441 = sub44 && Array.isArray(sub44.criteria) ? sub44.criteria.find(c => c && c.id === '4.4.1') : null;
              if (crit441 && crit441.text && !crit441.text.includes('Tapetes soltos')) {
                crit441.text = 'Verifica o espaço antes da chegada das crianças, retirando ou (re)posicionando objetos perigosos ou inadequados. (Tapetes, cadeiras e brinquedos de forma a evitar tropeços e escorregões.) Tapetes soltos, cadeiras quebradas, móveis com quinas expostas, ou pequenos demais, tesoura muito afiada, fios elétricos aparentes, pisos molhados, brinquedos e materiais utilizados sejam adequados à faixa etária),';
                teacherTextMigrated = true;
              }
              if (teacherTextMigrated) {
                saveState();
              }
            }
          }
          if (!appState.activeSectionsCoordinator) {
            appState.activeSectionsCoordinator = appState.customDefaultCoordinator
              ? JSON.parse(JSON.stringify(appState.customDefaultCoordinator))
              : JSON.parse(JSON.stringify(DEFAULT_SECTIONS_COORDINATOR));
          } else if (!appState.customDefaultCoordinator && Array.isArray(appState.activeSectionsCoordinator)) {
            const hasDim8 = appState.activeSectionsCoordinator.some(s => s && s.key === 'superacao_mecanicismo');
            const praticaSec = appState.activeSectionsCoordinator.find(s => s && s.key === 'pratica_docente');
            const praticaSub = praticaSec && Array.isArray(praticaSec.subSections) ? praticaSec.subSections[0] : null;
            const hasChecklist25 = Boolean(praticaSub && Array.isArray(praticaSub.criteria) && praticaSub.criteria.some(c => c && c.id === '2.5' && c.type === 'checklist'));
            const hasScale21 = Boolean(praticaSub && Array.isArray(praticaSub.criteria) && praticaSub.criteria.some(c => c && c.id === '2.1' && c.scaleType === 'coverage_quantity'));
            const ambSec = appState.activeSectionsCoordinator.find(s => s && s.key === 'ambientes_externos');
            const ambSub = ambSec && Array.isArray(ambSec.subSections) ? ambSec.subSections[0] : null;
            const hasNeg63 = Boolean(ambSub && Array.isArray(ambSub.criteria) && ambSub.criteria.some(c => c && c.id === '6.3' && c.scaleType === 'binary' && c.positiveValue === 'no'));
            if (hasDim8 || !hasChecklist25 || !hasScale21 || !hasNeg63) {
              appState.activeSectionsCoordinator = JSON.parse(JSON.stringify(DEFAULT_SECTIONS_COORDINATOR));
              saveState();
            }
          }
          
          if (!appState.customUsers) appState.customUsers = {};
          Object.assign(USERS_DB, appState.customUsers);

          // Saneamento transparente de agendamentos legados (Pilar 1: Turma)
          if (Array.isArray(appState.schedules)) {
            appState.schedules.forEach(s => {
              if (!s.targetType) {
                const targetCoord = (appState.teamMembers || []).find(m => m.name === s.targetName && m.roleKey === 'coordenador');
                if (targetCoord || (s.className && s.className.toLowerCase().includes('coord'))) {
                  s.targetType = 'coordenador';
                } else {
                  s.targetType = 'turma';
                  const teacherMember = (appState.teamMembers || []).find(m => m.name === s.targetName && m.roleKey === 'professora');
                  if (teacherMember) {
                    s.className = teacherMember.classAssigned || s.className || 'Infantil I - Turma A';
                    s.targetName = s.className;
                    s.teachers = [teacherMember.name];
                  } else if (s.className) {
                    s.targetName = s.className;
                  }
                }
              }
            });
          }

          // Saneamento transparente e sincronização de integridade relacional
          if (Array.isArray(appState.teamMembers)) {
            let sanitized = false;
            appState.teamMembers.forEach(m => {
              const canonicalName = resolveCanonicalUserName(m.name);
              if (canonicalName && canonicalName !== m.name) {
                m.name = canonicalName;
                sanitized = true;
              }
              const canonicalSup = resolveCanonicalUserName(m.supervisor);
              if (canonicalSup && canonicalSup !== m.supervisor && canonicalSup !== 'Nenhum' && canonicalSup !== 'Gestão Geral') {
                m.supervisor = canonicalSup;
                sanitized = true;
              }

              // Sincroniza dados com USERS_DB resolvendo por id canônico ou nome
              const dbKey = (typeof findUserDbKey === 'function' ? findUserDbKey(m.id) || findUserDbKey(m.name) || findUserDbKey(m.email) : null) || Object.keys(USERS_DB).find(k => 
                k === m.id || 
                USERS_DB[k].id === m.id || 
                (USERS_DB[k].name && USERS_DB[k].name.toLowerCase() === m.name.toLowerCase())
              );
              if (dbKey && USERS_DB[dbKey]) {
                if (USERS_DB[dbKey].school !== m.school) {
                  USERS_DB[dbKey].school = m.school;
                  sanitized = true;
                }
                if (USERS_DB[dbKey].supervisor !== m.supervisor) {
                  USERS_DB[dbKey].supervisor = m.supervisor;
                  sanitized = true;
                }
                if (USERS_DB[dbKey].roleKey !== m.roleKey) {
                  USERS_DB[dbKey].roleKey = m.roleKey;
                  sanitized = true;
                }
                // Sincronização bidirecional e autocura de e-mail e avatar
                if (!m.email && USERS_DB[dbKey].email) {
                  m.email = USERS_DB[dbKey].email;
                  sanitized = true;
                } else if (m.email && !USERS_DB[dbKey].email) {
                  USERS_DB[dbKey].email = m.email;
                  sanitized = true;
                }
                if (!m.avatarText && USERS_DB[dbKey].avatarText) {
                  m.avatarText = USERS_DB[dbKey].avatarText;
                  sanitized = true;
                }
                if (!appState.customUsers) appState.customUsers = {};
                if (!appState.customUsers[dbKey]) {
                  appState.customUsers[dbKey] = { ...USERS_DB[dbKey] };
                  sanitized = true;
                } else {
                  appState.customUsers[dbKey].school = m.school;
                  appState.customUsers[dbKey].supervisor = m.supervisor;
                  appState.customUsers[dbKey].roleKey = m.roleKey;
                  if (m.email && !appState.customUsers[dbKey].email) {
                    appState.customUsers[dbKey].email = m.email;
                    sanitized = true;
                  }
                  if (!appState.customUsers[dbKey].avatarText && m.avatarText) {
                    appState.customUsers[dbKey].avatarText = m.avatarText;
                    sanitized = true;
                  }
                }
              }
            });
            if (Array.isArray(appState.classes)) {
              appState.classes.forEach(c => {
                if (typeof c.totalStudents !== 'number' || isNaN(c.totalStudents)) {
                  c.totalStudents = 20;
                  sanitized = true;
                }
                if (typeof c.inclusiveStudents !== 'number' || isNaN(c.inclusiveStudents)) {
                  c.inclusiveStudents = 0;
                  sanitized = true;
                }
                if (c.inclusiveStudents > c.totalStudents) {
                  c.inclusiveStudents = c.totalStudents;
                  sanitized = true;
                }
              });
            }
            if (typeof syncUnitCharacterizationFromClasses === 'function') {
              syncUnitCharacterizationFromClasses();
            }

            // Saneamento transparente contra agendamentos duplicados pré-existentes
            if (typeof sanitizeDuplicateSchedules === 'function') {
              sanitizeDuplicateSchedules();
            }

            // Migração não-destrutiva de observações fictícias, turmas e membros canônicos
            const targetSeedVersion = (typeof SAMPLE_OBSERVATIONS_SEED_VERSION === 'number') ? SAMPLE_OBSERVATIONS_SEED_VERSION : 3;
            if ((appState.sampleObsSeedVersion || 0) < targetSeedVersion) {
              if (typeof INITIAL_TEAM !== 'undefined' && Array.isArray(INITIAL_TEAM)) {
                const existingMemberIds = new Set((appState.teamMembers || []).map(m => m && m.id).filter(Boolean));
                INITIAL_TEAM.forEach(initM => {
                  if (initM && initM.id && !existingMemberIds.has(initM.id)) {
                    appState.teamMembers.push(JSON.parse(JSON.stringify(initM)));
                    existingMemberIds.add(initM.id);
                  }
                });
              }
              if (typeof INITIAL_CLASSES !== 'undefined' && Array.isArray(INITIAL_CLASSES)) {
                if (!Array.isArray(appState.classes)) appState.classes = [];
                const deletedSet = new Set(appState.deletedClassIds || []);
                const existingClsIds = new Set(appState.classes.map(c => c && c.id).filter(Boolean));
                INITIAL_CLASSES.forEach(initC => {
                  if (initC && initC.id && !deletedSet.has(initC.id) && !existingClsIds.has(initC.id)) {
                    appState.classes.push(JSON.parse(JSON.stringify(initC)));
                    existingClsIds.add(initC.id);
                  }
                });
              }
              if (typeof getSeedSampleObservations === 'function') {
                if (!Array.isArray(appState.observations)) appState.observations = [];
                const existingObsIds = new Set(appState.observations.map(o => o && o.id).filter(Boolean));
                const sampleObsList = getSeedSampleObservations();
                sampleObsList.forEach(sampleObs => {
                  if (sampleObs && sampleObs.id && !existingObsIds.has(sampleObs.id)) {
                    appState.observations.push(sampleObs);
                    existingObsIds.add(sampleObs.id);
                  }
                });
              }
              appState.sampleObsSeedVersion = targetSeedVersion;
              sanitized = true;
            }

            // Pilar 24: Blindagem contínua de integridade relacional por IDs imutáveis
            if (typeof ensureRelationalIdsIntegrity === 'function') {
              if (ensureRelationalIdsIntegrity()) sanitized = true;
            }
            // Pilar 21: Saneamento do Módulo do Gestor / Insumos / SEMED
            if (typeof ensureInsumosState === 'function') {
              if (ensureInsumosState()) sanitized = true;
            }

            if (sanitized) saveState();
          }
        } catch (e) {
          seedSampleData();
        }
      } else {
        seedSampleData();
      }
      checkAndAutoArchive(true);
      applyUserRoleUI();
      const dateEl = document.getElementById('setupDate');
      if (dateEl) {
        const todayStr = getTodayDateString();
        dateEl.value = todayStr;
        dateEl.max = todayStr;
      }

      const loadedUserNav = typeof getCurrentUser === 'function' ? getCurrentUser() : {};
      if (loadedUserNav && (loadedUserNav.roleKey === 'gestor' || loadedUserNav.roleKey === 'suprimentos')) {
        navigateToTab('insumos');
      } else {
        navigateToTab('home');
      }
    }

    // Rotina central de auto-arquivamento após 4 dias de registro
    function checkAndAutoArchive(silent = true) {
      if (!appState) return 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const FOUR_DAYS_MS = 4 * 24 * 60 * 60 * 1000;
      let archivedCount = 0;

      // 1. Auto-arquivar Observações Concluídas registradas há 4 dias ou mais (respeitando desarquivamento manual)
      if (Array.isArray(appState.observations)) {
        appState.observations.forEach(obs => {
          if (obs.status === 'finalized' && !obs.archived && !obs.manuallyUnarchived && (obs.endDate || obs.date || obs.startDate)) {
            const obsDate = new Date((obs.endDate || obs.date || obs.startDate) + 'T00:00:00');
            if (!isNaN(obsDate.getTime())) {
              const diffMs = today.getTime() - obsDate.getTime();
              if (diffMs >= FOUR_DAYS_MS) {
                obs.archived = true;
                archivedCount++;
              }
            }
          }
        });
      }

      // 2. Auto-arquivar Ocorrências de Campo (Notes) registradas há 4 dias ou mais (respeitando desarquivamento manual)
      if (Array.isArray(appState.notes)) {
        appState.notes.forEach(note => {
          if (!note.archived && !note.manuallyUnarchived && note.date) {
            const noteDate = new Date(note.date + 'T00:00:00');
            if (!isNaN(noteDate.getTime())) {
              const diffMs = today.getTime() - noteDate.getTime();
              if (diffMs >= FOUR_DAYS_MS) {
                note.archived = true;
                archivedCount++;
              }
            }
          }
        });
      }

      if (archivedCount > 0) {
        saveState();
        if (!silent) {
          showToast(`${archivedCount} registro(s) com mais de 4 dias foram auto-arquivados.`);
        }
      }
      return archivedCount;
    }

    function saveState() {
      try {
        localStorage.setItem('SERTAO_CRIANCA_APP_STATE_V6', JSON.stringify(appState));
        return true;
      } catch (err) {
        console.error("Erro ao salvar no localStorage", err);
        alert("Erro crítico: Limite de armazenamento local atingido! Libere espaço (exclua observações antigas ou sincronize-as) para continuar salvando.");
        return false;
      }
    }

    // --- SSOT: CONSULTA CANÔNICA DE POLOS REGIONAIS ---
    function getAllPolosList() {
      if (Array.isArray(appState.polos) && appState.polos.length > 0) {
        const list = appState.polos.map(p => (typeof p === 'string' ? p : p.name)).filter(Boolean);
        // Garante inclusão de qualquer polo registrado em unidades existentes
        (appState.units || []).forEach(u => {
          if (u.polo && !list.includes(u.polo)) list.push(u.polo);
        });
        return Array.from(new Set(list));
      }
      const fromUnits = Array.from(new Set((appState.units || []).map(u => u.polo).filter(Boolean)));
      return fromUnits.length > 0 ? fromUnits : ['Polo Regional 1 (Norte)', 'Polo Regional 2 (Sul)'];
    }

    function showToast(msg) {
      const toast = document.getElementById('toastMessage');
      document.getElementById('toastText').innerText = msg;
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 2600);
    }

    // Helper central de data local no formato YYYY-MM-DD (imune a distorções de fuso horário UTC)
    function getTodayDateString() {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }

    // Helper central de horário local no formato HH:mm
    function getNowTimeString() {
      const now = new Date();
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      return `${hours}:${minutes}`;
    }

    // Formata string YYYY-MM-DD para DD/MM/AAAA
    function formatDateBR(dateStr) {
      if (!dateStr) return '';
      const parts = dateStr.split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      return dateStr;
    }

    // Regra canônica de datas: se início e fim forem iguais, exibe apenas uma. Se diferentes, exibe ambas.
    function formatObservationDateRange(obs) {
      if (!obs) return '';
      const startRaw = obs.startDate || obs.date || '';
      const endRaw = obs.endDate || (obs.status === 'finalized' || obs.status === 'concluida' ? (obs.date || '') : '');
      const startBR = formatDateBR(startRaw);
      const endBR = formatDateBR(endRaw);

      if (startBR && endBR && startBR !== endBR) {
        return `${startBR} a ${endBR}`;
      }
      return startBR || endBR || '';
    }

    // Helper robusto para cálculo da duração em minutos a partir de início e término
    function calculateObservationDuration(obs) {
      if (!obs || !obs.startTime) return 0;
      const sDate = obs.startDate || obs.date || getTodayDateString();
      const eDate = obs.endDate || sDate;
      const sTime = obs.startTime;
      const eTime = obs.endTime || getNowTimeString();
      try {
        const dStart = new Date(`${sDate}T${sTime}:00`);
        const dEnd = new Date(`${eDate}T${eTime}:00`);
        let diffMs = dEnd.getTime() - dStart.getTime();
        if (isNaN(diffMs) || diffMs < 0) {
          const [h1, m1] = sTime.split(':').map(Number);
          const [h2, m2] = eTime.split(':').map(Number);
          let diff = (h2 * 60 + m2) - (h1 * 60 + m1);
          return diff > 0 ? diff : 1;
        }
        return Math.max(1, Math.round(diffMs / 60000));
      } catch (e) {
        return 0;
      }
    }

    // Validação visual reativa dos campos de data e horários na tela de configuração de observação
    function validateSetupDateUI() {
      const dateEl = document.getElementById('setupDate');
      const startEl = document.getElementById('setupStartTime');
      const endEl = document.getElementById('setupEndTime');
      const hintEl = document.getElementById('setupDateValidationHint');
      if (!dateEl) return true;
      const todayStr = getTodayDateString();
      dateEl.max = todayStr;

      if (dateEl.value && dateEl.value > todayStr) {
        if (hintEl) {
          hintEl.style.display = 'block';
          hintEl.style.color = '#dc2626';
          hintEl.innerHTML = `🚫 Bloqueado: A data da observação não pode ser futura (data máxima permitida: ${formatDateBR(todayStr)}).`;
        }
        return false;
      }

      if (startEl && startEl.value && endEl && endEl.value) {
        if (endEl.value <= startEl.value) {
          if (hintEl) {
            hintEl.style.display = 'block';
            hintEl.style.color = '#dc2626';
            hintEl.innerHTML = `⚠️ Atenção aos Horários: O horário de término deve ser posterior ao horário de início.`;
          }
          return false;
        }
      }

      if (hintEl) {
        hintEl.style.display = 'none';
      }
      return true;
    }

    // --- PILAR 22: GOVERNANÇA DE LIBERAÇÃO DE RELATÓRIOS DIAGNÓSTICOS ---
    function getReportReleaseStatus(year = null, bimester = null) {
      const targetYear = year || (appState && appState.selectedAcademicYear) || getLatestAcademicYear();
      const byCycle = (appState && appState.reportReleaseByCycle) ? appState.reportReleaseByCycle : {};
      const cycleEntry = byCycle[targetYear];

      if (cycleEntry && typeof cycleEntry === 'object' && bimester && bimester !== 'ALL' && cycleEntry[bimester]) {
        return cycleEntry[bimester] === 'bloqueado' ? 'bloqueado' : 'liberado';
      }

      if (targetYear === getLatestAcademicYear() && appState && appState.statusLiberacaoRelatorios === 'bloqueado') {
        return 'bloqueado';
      }

      if (typeof cycleEntry === 'string') {
        return cycleEntry === 'bloqueado' ? 'bloqueado' : 'liberado';
      }
      if (cycleEntry && typeof cycleEntry === 'object' && cycleEntry.status) {
        return cycleEntry.status === 'bloqueado' ? 'bloqueado' : 'liberado';
      }

      if (!cycleEntry) {
        return (appState && appState.statusLiberacaoRelatorios === 'bloqueado') ? 'bloqueado' : 'liberado';
      }
      return 'liberado';
    }

    function isReportEmbargoedForUser(user = null, year = null, bimester = null) {
      const activeUser = user || (typeof getCurrentUser === 'function' ? getCurrentUser() : {});
      if (typeof isNucleoEI === 'function' && isNucleoEI(activeUser)) {
        return false; // Coordenação do Núcleo de EI sempre tem acesso para gestão prévia
      }
      return getReportReleaseStatus(year, bimester) === 'bloqueado';
    }

    // --- PILAR 24: BLINDAGEM DE INTEGRIDADE RELACIONAL POR IDS IMUTÁVEIS ---
    let _pilar24IdCounter = 0;
    function generateCanonicalId(prefix = 'id') {
      _pilar24IdCounter++;
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
      }
      return `${prefix}-${Date.now().toString(36)}-${_pilar24IdCounter}`;
    }

    function findPoloByIdOrName(idOrName) {
      if (!idOrName || !Array.isArray(appState?.polos)) return null;
      const needle = String(idOrName).trim().toLowerCase();
      return appState.polos.find(p =>
        p && ((p.id && String(p.id).toLowerCase() === needle) || (p.name && String(p.name).trim().toLowerCase() === needle))
      ) || null;
    }

    function resolvePoloId(idOrName) {
      const polo = findPoloByIdOrName(idOrName);
      return polo ? polo.id : null;
    }

    function findUnitByIdOrName(idOrName) {
      if (!idOrName || !Array.isArray(appState?.units)) return null;
      const needle = String(idOrName).trim().toLowerCase();
      return appState.units.find(u =>
        u && ((u.id && String(u.id).toLowerCase() === needle) || (u.name && String(u.name).trim().toLowerCase() === needle))
      ) || null;
    }

    function resolveUnitId(idOrName) {
      const unit = findUnitByIdOrName(idOrName);
      return unit ? unit.id : null;
    }

    function findClassByIdOrName(idOrName, schoolIdOrName = null) {
      if (!idOrName || !Array.isArray(appState?.classes)) return null;
      const needle = String(idOrName).trim().toLowerCase();
      const byId = appState.classes.find(c => c && c.id && String(c.id).toLowerCase() === needle);
      if (byId) return byId;

      const targetUnit = schoolIdOrName ? findUnitByIdOrName(schoolIdOrName) : null;
      const targetUnitName = targetUnit
        ? (targetUnit.name || '').trim().toLowerCase()
        : (schoolIdOrName ? String(schoolIdOrName).trim().toLowerCase() : null);

      return appState.classes.find(c => {
        if (!c || !c.name || c.name.trim().toLowerCase() !== needle) return false;
        if (!targetUnitName) return true;
        return (targetUnit && c.escolaId === targetUnit.id) ||
               (c.school && c.school.trim().toLowerCase() === targetUnitName);
      }) || null;
    }

    function resolveClassId(className, schoolIdOrName = null) {
      const cls = findClassByIdOrName(className, schoolIdOrName);
      return cls ? cls.id : null;
    }

    function findMemberByIdOrEmailOrName(identifier, preferredSchoolIdOrName = null) {
      if (!identifier || !Array.isArray(appState?.teamMembers)) return null;
      const needle = String(identifier).trim().toLowerCase();
      const targetUnit = preferredSchoolIdOrName ? findUnitByIdOrName(preferredSchoolIdOrName) : null;
      if (targetUnit) {
        const scopedMatch = appState.teamMembers.find(m =>
          m &&
          ((m.escolaId && m.escolaId === targetUnit.id) || (m.school && m.school.trim().toLowerCase() === targetUnit.name.trim().toLowerCase())) &&
          ((m.id && String(m.id).toLowerCase() === needle) ||
           (m.email && m.email.trim().toLowerCase() === needle) ||
           (m.name && m.name.trim().toLowerCase() === needle))
        );
        if (scopedMatch) return scopedMatch;
      }
      return appState.teamMembers.find(m =>
        m &&
        ((m.id && String(m.id).toLowerCase() === needle) ||
         (m.email && m.email.trim().toLowerCase() === needle) ||
         (m.name && m.name.trim().toLowerCase() === needle))
      ) || null;
    }

    function ensureRelationalIdsIntegrity() {
      if (!appState) return false;
      let changed = false;

      // 1. Polos Regionais (id imutável)
      if (!Array.isArray(appState.polos)) appState.polos = [];
      appState.polos = appState.polos.map((p, idx) => {
        if (typeof p === 'string') {
          changed = true;
          return { id: generateCanonicalId('polo'), name: p, region: '' };
        }
        if (p && !p.id) {
          p.id = `polo-auto-${idx + 1}`;
          changed = true;
        }
        return p;
      }).filter(Boolean);

      const poloById = new Map(appState.polos.map(p => [p.id, p]));

      // 2. Unidades Escolares (ue.id + ue.poloId)
      if (!Array.isArray(appState.units)) appState.units = [];
      appState.units.forEach(u => {
        if (!u) return;
        if (!u.id) {
          u.id = generateCanonicalId('ue');
          changed = true;
        }
        if (!u.poloId && u.polo) {
          const pId = resolvePoloId(u.polo);
          if (pId) { u.poloId = pId; changed = true; }
        } else if (u.poloId && poloById.has(u.poloId)) {
          const canonicalPolo = poloById.get(u.poloId).name;
          if (u.polo !== canonicalPolo) {
            u.polo = canonicalPolo;
            changed = true;
          }
        }
      });

      const unitById = new Map(appState.units.map(u => [u.id, u]));

      // 3. Profissionais (member.id + member.escolaId / member.poloId)
      if (!Array.isArray(appState.teamMembers)) appState.teamMembers = [];
      appState.teamMembers.forEach(m => {
        if (!m) return;
        if (!m.id) {
          m.id = generateCanonicalId('usr');
          changed = true;
        }
        if (m.roleKey === 'formador') {
          if (!m.poloId && m.school) {
            const pId = resolvePoloId(m.school);
            if (pId) { m.poloId = pId; changed = true; }
          } else if (m.poloId && poloById.has(m.poloId)) {
            const canonicalPolo = poloById.get(m.poloId).name;
            if (m.school !== canonicalPolo) {
              m.school = canonicalPolo;
              changed = true;
            }
          }
        } else if (m.roleKey === 'coordenador' || m.roleKey === 'professora' || m.roleKey === 'gestor') {
          if (!m.escolaId && m.school) {
            const uId = resolveUnitId(m.school);
            if (uId) { m.escolaId = uId; changed = true; }
          }
          if (m.escolaId && unitById.has(m.escolaId)) {
            const uObj = unitById.get(m.escolaId);
            if (m.school !== uObj.name) {
              m.school = uObj.name;
              changed = true;
            }
            if (uObj.poloId && m.poloId !== uObj.poloId) {
              m.poloId = uObj.poloId;
              changed = true;
            }
          }
        }
      });

      appState.teamMembers.forEach(m => {
        if (!m || !m.supervisor) return;
        const sup = findMemberByIdOrEmailOrName(m.supervisor);
        if (sup && m.supervisorId !== sup.id) {
          m.supervisorId = sup.id;
          changed = true;
        }
      });

      // 4. Sincroniza USERS_DB e customUsers com escolaId / poloId
      if (typeof USERS_DB === 'object' && USERS_DB) {
        Object.keys(USERS_DB).forEach(k => {
          const rec = USERS_DB[k];
          if (!rec) return;
          if (!rec.id) { rec.id = k; changed = true; }
          const member = findMemberByIdOrEmailOrName(rec.id) ||
                         findMemberByIdOrEmailOrName(rec.email) ||
                         findMemberByIdOrEmailOrName(rec.name);
          if (member) {
            if (member.escolaId && rec.escolaId !== member.escolaId) {
              rec.escolaId = member.escolaId;
              changed = true;
            }
            if (member.poloId && rec.poloId !== member.poloId) {
              rec.poloId = member.poloId;
              changed = true;
            }
          } else if (rec.roleKey === 'formador') {
            if (!rec.poloId && rec.school) {
              const pId = resolvePoloId(rec.school);
              if (pId) { rec.poloId = pId; changed = true; }
            }
          } else if (rec.roleKey === 'coordenador' || rec.roleKey === 'professora' || rec.roleKey === 'gestor') {
            if (!rec.escolaId && rec.school) {
              const uId = resolveUnitId(rec.school);
              if (uId) { rec.escolaId = uId; changed = true; }
            }
          }

          if (rec.escolaId && unitById.has(rec.escolaId)) {
            const uObj = unitById.get(rec.escolaId);
            if (rec.school !== uObj.name) rec.school = uObj.name;
            if (uObj.poloId) rec.poloId = uObj.poloId;
          } else if (rec.roleKey === 'formador' && rec.poloId && poloById.has(rec.poloId)) {
            const pObj = poloById.get(rec.poloId);
            if (rec.school !== pObj.name) rec.school = pObj.name;
          }

          if (appState.customUsers && appState.customUsers[k]) {
            if (rec.escolaId) appState.customUsers[k].escolaId = rec.escolaId;
            if (rec.poloId) appState.customUsers[k].poloId = rec.poloId;
            appState.customUsers[k].school = rec.school;
          }
        });
      }

      // 5. Turmas (cls.id + cls.escolaId + cls.teacherIds[])
      if (!Array.isArray(appState.classes)) appState.classes = [];
      appState.classes.forEach(c => {
        if (!c) return;
        if (!c.id) { c.id = generateCanonicalId('cls'); changed = true; }
        if (!c.escolaId && c.school) {
          const uId = resolveUnitId(c.school);
          if (uId) { c.escolaId = uId; changed = true; }
        } else if (c.escolaId && unitById.has(c.escolaId)) {
          const uObj = unitById.get(c.escolaId);
          if (c.school !== uObj.name) {
            c.school = uObj.name;
            changed = true;
          }
          if (uObj.poloId && c.poloId !== uObj.poloId) {
            c.poloId = uObj.poloId;
            changed = true;
          }
        }
        const tIds = [];
        (Array.isArray(c.teachers) ? c.teachers : []).forEach(tName => {
          const m = findMemberByIdOrEmailOrName(tName, c.escolaId || c.school);
          if (m && !tIds.includes(m.id)) tIds.push(m.id);
        });
        if (JSON.stringify(c.teacherIds || []) !== JSON.stringify(tIds)) {
          c.teacherIds = tIds;
          changed = true;
        }
      });

      const classById = new Map(appState.classes.map(c => [c.id, c]));

      // 6. Observações (observacaoId, escolaId, poloId, turmaId/classId, docenteIds, avaliadoId, avaliadorId)
      if (Array.isArray(appState.observations)) {
        appState.observations.forEach(o => {
          if (!o) return;
          if (!o.id) { o.id = generateCanonicalId('obs'); changed = true; }
          if (o.observacaoId !== o.id) { o.observacaoId = o.id; changed = true; }

          if (!o.escolaId && o.schoolName) {
            const uId = resolveUnitId(o.schoolName);
            if (uId) { o.escolaId = uId; changed = true; }
          }
          if (o.escolaId && unitById.has(o.escolaId)) {
            const uObj = unitById.get(o.escolaId);
            if (o.schoolName !== uObj.name) { o.schoolName = uObj.name; changed = true; }
            if (uObj.poloId && o.poloId !== uObj.poloId) { o.poloId = uObj.poloId; changed = true; }
          } else if (!o.poloId && o.schoolName) {
            const pId = resolvePoloId(o.schoolName);
            if (pId) { o.poloId = pId; changed = true; }
          }

          let tId = o.turmaId || o.classId || null;
          if (!tId && o.className && o.evaluatedType !== 'coordenador') {
            tId = resolveClassId(o.className, o.escolaId || o.schoolName);
          }
          if (tId) {
            if (o.turmaId !== tId) { o.turmaId = tId; changed = true; }
            if (o.classId !== tId) { o.classId = tId; changed = true; }
            if (classById.has(tId)) {
              const clsObj = classById.get(tId);
              if (clsObj.name && o.className !== clsObj.name) {
                o.className = clsObj.name;
                changed = true;
              }
            }
          }

          if (o.evaluatedType === 'coordenador') {
            if (!o.avaliadoId && o.teacherName) {
              const av = findMemberByIdOrEmailOrName(o.teacherName, o.escolaId || o.schoolName);
              if (av) { o.avaliadoId = av.id; changed = true; }
            }
          } else {
            const dIds = [];
            const tList = Array.isArray(o.teachers) && o.teachers.length > 0
              ? o.teachers
              : (o.teacherName ? o.teacherName.split(',').map(s => s.trim()).filter(Boolean) : []);
            tList.forEach(tName => {
              const dm = findMemberByIdOrEmailOrName(tName, o.escolaId || o.schoolName);
              if (dm && !dIds.includes(dm.id)) dIds.push(dm.id);
            });
            if (dIds.length > 0 && JSON.stringify(o.docenteIds || []) !== JSON.stringify(dIds)) {
              o.docenteIds = dIds;
              changed = true;
            }
          }

          if (!o.avaliadorId && o.evaluatedBy) {
            const evalM = findMemberByIdOrEmailOrName(o.evaluatedBy);
            if (evalM) { o.avaliadorId = evalM.id; changed = true; }
          }
        });
      }

      // 7. Cronograma e Registros Formativos
      if (Array.isArray(appState.schedules)) {
        appState.schedules.forEach(s => {
          if (!s) return;
          if (!s.id) { s.id = generateCanonicalId('sch'); changed = true; }
          if (!s.escolaId && s.schoolName) {
            const uId = resolveUnitId(s.schoolName);
            if (uId) { s.escolaId = uId; changed = true; }
          } else if (s.escolaId && unitById.has(s.escolaId)) {
            const uObj = unitById.get(s.escolaId);
            if (s.schoolName !== uObj.name) { s.schoolName = uObj.name; changed = true; }
            if (uObj.poloId) s.poloId = uObj.poloId;
          }
          let sTurmaId = s.turmaId || s.classId || null;
          if (!sTurmaId && s.className && s.targetType !== 'coordenador') {
            sTurmaId = resolveClassId(s.className, s.escolaId || s.schoolName);
          }
          if (sTurmaId) {
            if (s.turmaId !== sTurmaId) { s.turmaId = sTurmaId; changed = true; }
            if (s.classId !== sTurmaId) { s.classId = sTurmaId; changed = true; }
          }
          if (!s.targetMemberId && s.targetName) {
            const tm = findMemberByIdOrEmailOrName(s.targetName, s.escolaId || s.schoolName);
            if (tm) { s.targetMemberId = tm.id; changed = true; }
          }
        });
      }

      if (Array.isArray(appState.notes)) {
        appState.notes.forEach(n => {
          if (!n) return;
          if (!n.id) { n.id = generateCanonicalId('not'); changed = true; }
          if (!n.escolaId && n.schoolName) {
            const uId = resolveUnitId(n.schoolName);
            if (uId) { n.escolaId = uId; changed = true; }
          } else if (n.escolaId && unitById.has(n.escolaId)) {
            const uObj = unitById.get(n.escolaId);
            if (n.schoolName !== uObj.name) { n.schoolName = uObj.name; changed = true; }
            if (uObj.poloId) n.poloId = uObj.poloId;
          }
          let nTurmaId = n.turmaId || n.classId || null;
          if (!nTurmaId && n.className) {
            nTurmaId = resolveClassId(n.className, n.escolaId || n.schoolName);
          }
          if (nTurmaId) {
            if (n.turmaId !== nTurmaId) { n.turmaId = nTurmaId; changed = true; }
            if (n.classId !== nTurmaId) { n.classId = nTurmaId; changed = true; }
          }
        });
      }

      // 8. Registros de Feedback e Plano de Apoio
      if (!Array.isArray(appState.supportFeedbackRecords)) {
        appState.supportFeedbackRecords = [];
      }
      appState.supportFeedbackRecords.forEach(rec => {
        if (!rec) return;
        if (!rec.id) { rec.id = generateCanonicalId('sf'); changed = true; }
        if (!rec.escolaId && rec.schoolName) {
          const uId = resolveUnitId(rec.schoolName);
          if (uId) { rec.escolaId = uId; changed = true; }
        } else if (rec.escolaId && unitById.has(rec.escolaId)) {
          const uObj = unitById.get(rec.escolaId);
          if (rec.schoolName !== uObj.name) { rec.schoolName = uObj.name; changed = true; }
        }
        if (Array.isArray(rec.targets)) {
          rec.targets.forEach(t => {
            if (!t) return;
            if (!t.memberId && t.name) {
              const tm = findMemberByIdOrEmailOrName(t.name, rec.escolaId || rec.schoolName);
              if (tm) { t.memberId = tm.id; changed = true; }
            } else if (t.memberId) {
              const tm = findMemberByIdOrEmailOrName(t.memberId, rec.escolaId || rec.schoolName);
              if (tm && tm.name && t.name !== tm.name) { t.name = tm.name; changed = true; }
            }
          });
        }
      });

      return changed;
    }

    /**
     * Pilar 24: Substituição segura de ocupante de cargo / troca de e-mail institucional
     * mantendo intactos os IDs relacionais (escolaId / poloId) e toda a série histórica pregressa.
     */
    function replaceRoleHolderKeepingHistory(memberIdOrKey, newHolder = {}) {
      ensureRelationalIdsIntegrity();
      const member = (appState.teamMembers || []).find(m => m && m.id === memberIdOrKey) || null;
      const dbKey = (typeof findUserDbKey === 'function')
        ? (findUserDbKey(memberIdOrKey) || (member && (findUserDbKey(member.id) || findUserDbKey(member.name) || findUserDbKey(member.email))))
        : null;
      const authRecord = dbKey ? USERS_DB[dbKey] : null;
      if (!member && !authRecord) return null;

      const preservedEscolaId = newHolder.escolaId || (member && member.escolaId) || (authRecord && authRecord.escolaId) || null;
      const preservedPoloId = newHolder.poloId || (member && member.poloId) || (authRecord && authRecord.poloId) || null;
      const oldName = (member && member.name) || (authRecord && authRecord.name) || '';

      const nextName = newHolder.name ? String(newHolder.name).trim() : oldName;
      const nextEmail = newHolder.email ? String(newHolder.email).trim().toLowerCase() : ((member && member.email) || (authRecord && authRecord.email) || '');

      if (member) {
        member.name = nextName;
        if (nextEmail) member.email = nextEmail;
        if (preservedEscolaId) member.escolaId = preservedEscolaId;
        if (preservedPoloId) member.poloId = preservedPoloId;
        member.avatarText = nextName.split(' ').map(p => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || member.avatarText;

        if (member.roleKey === 'coordenador' && oldName && oldName !== nextName) {
          (appState.teamMembers || []).forEach(tm => {
            if (tm.roleKey === 'professora' && ((preservedEscolaId && tm.escolaId === preservedEscolaId) || tm.supervisor === oldName)) {
              tm.supervisor = nextName;
              tm.supervisorId = member.id;
            }
          });
        }
      }

      if (authRecord) {
        authRecord.name = nextName;
        if (nextEmail) authRecord.email = nextEmail;
        if (newHolder.password) authRecord.password = newHolder.password;
        if (preservedEscolaId) authRecord.escolaId = preservedEscolaId;
        if (preservedPoloId) authRecord.poloId = preservedPoloId;
        authRecord.avatarText = nextName.split(' ').map(p => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || authRecord.avatarText;
        if (!appState.customUsers) appState.customUsers = {};
        appState.customUsers[dbKey] = { ...authRecord };
      }

      ensureRelationalIdsIntegrity();
      saveState();
      return member || authRecord;
    }

