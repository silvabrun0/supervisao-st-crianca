    // --- 3. SEED SAMPLE OBSERVATION DATA ---
    const SAMPLE_OBSERVATIONS_SEED_VERSION = 3;

    const SEED_TEACHER_CRITERIA_IDS = [
      '1.1.1', '1.1.2', '1.1.3', '1.1.4', '1.1.5', '1.1.6',
      '1.2.1', '1.2.2', '1.2.3',
      '1.3.1', '1.3.2', '1.3.3', '1.3.4',
      '2.1.1', '2.1.2', '2.1.3', '2.1.4', '2.1.5', '2.1.6', '2.1.7',
      '2.2.1', '2.2.2',
      '2.3.1', '2.3.2', '2.3.3', '2.3.4',
      '3.1', '3.2', '3.3', '3.4', '3.5',
      '4.1.1', '4.1.2',
      '4.2.1', '4.2.2', '4.2.3', '4.2.4',
      '4.3.1', '4.3.2', '4.3.3',
      '4.4.1', '4.4.2', '4.4.3',
      '5.1', '5.2', '5.3'
    ];

    const SEED_BINARY_41_IDS = new Set(['4.1.1', '4.1.2']);
    const SEED_BINARY_42_IDS = new Set(['4.2.1', '4.2.2', '4.2.3', '4.2.4']);

    function buildFullResponsesMap(defaultStandard, overrides = {}) {
      const responses = {};
      SEED_TEACHER_CRITERIA_IDS.forEach(cid => {
        if (overrides[cid] !== undefined) {
          responses[cid] = overrides[cid];
        } else if (SEED_BINARY_41_IDS.has(cid)) {
          responses[cid] = 'no';
        } else if (SEED_BINARY_42_IDS.has(cid)) {
          responses[cid] = 'yes';
        } else {
          responses[cid] = defaultStandard;
        }
      });
      return responses;
    }

    function buildSingleTeacherResponses(teachers, responses, criterionComments = {}) {
      const teacherResponses = {};
      if (!Array.isArray(teachers) || teachers.length === 0) return teacherResponses;
      SEED_TEACHER_CRITERIA_IDS.forEach(cid => {
        const val = responses[cid];
        if (!val) return;
        const isBinary = SEED_BINARY_41_IDS.has(cid) || SEED_BINARY_42_IDS.has(cid);
        const needsBreakdown = isBinary
          ? (val === 'yes' || val === 'no' || val === 'consistent' || val === 'partial')
          : (val === 'consistent' || val === 'partial');
        if (!needsBreakdown) return;
        teacherResponses[cid] = {};
        teachers.forEach(tName => {
          const explicitComment = (criterionComments[cid] || '').trim();
          const comment = explicitComment || (val === 'partial'
            ? 'Prática observada parcialmente no momento da visita; alinhado ponto de aprimoramento na devolutiva.'
            : (val === 'na' ? 'Critério não aplicável à dinâmica observada neste turno.' : ''));
          teacherResponses[cid][tName] = { status: val, comment };
        });
      });
      return teacherResponses;
    }

    function buildIntegralSampleObservation(cfg) {
      const teachers = ['Mariana Santos', 'Roberta Dias', 'Patricia Souza', 'Camila Vasconcelos'];
      const responses = {};
      const teacherResponses = {};
      const perTeacherMaps = {
        'Mariana Santos': cfg.teacherMaps['Mariana Santos'],
        'Roberta Dias': cfg.teacherMaps['Roberta Dias'],
        'Patricia Souza': cfg.teacherMaps['Patricia Souza'],
        'Camila Vasconcelos': cfg.teacherMaps['Camila Vasconcelos']
      };
      const perTeacherComments = cfg.teacherComments || {};

      SEED_TEACHER_CRITERIA_IDS.forEach(cid => {
        const isBin41 = SEED_BINARY_41_IDS.has(cid);
        const isBin42 = SEED_BINARY_42_IDS.has(cid);
        const isBinary = isBin41 || isBin42;
        const tStatuses = teachers.map(tName => perTeacherMaps[tName][cid]);

        if (isBinary) {
          const positiveVal = isBin41 ? 'no' : 'yes';
          const alertVal = isBin41 ? 'yes' : 'no';
          if (tStatuses.every(s => s === 'na')) {
            responses[cid] = 'na';
          } else if (tStatuses.some(s => s === alertVal)) {
            responses[cid] = alertVal;
          } else {
            responses[cid] = positiveVal;
          }
        } else {
          if (tStatuses.every(s => s === 'na')) {
            responses[cid] = 'na';
          } else if (tStatuses.every(s => s === 'not_done' || s === 'na')) {
            responses[cid] = 'not_done';
          } else if (tStatuses.every(s => s === 'consistent' || s === 'na')) {
            responses[cid] = 'consistent';
          } else {
            responses[cid] = 'partial';
          }
        }

        const val = responses[cid];
        const needsBreakdown = isBinary
          ? (val === 'yes' || val === 'no')
          : (val === 'consistent' || val === 'partial');
        if (needsBreakdown) {
          teacherResponses[cid] = {};
          teachers.forEach(tName => {
            const st = perTeacherMaps[tName][cid];
            const customCmt = perTeacherComments[tName] && perTeacherComments[tName][cid];
            let comment = customCmt ? String(customCmt).trim() : '';
            if (!comment && (st === 'partial' || st === 'na')) {
              comment = st === 'partial'
                ? `Atuação parcial registrada para ${tName} durante o acompanhamento do turno.`
                : `Critério não aplicável às atividades conduzidas por ${tName} neste período.`;
            }
            teacherResponses[cid][tName] = { status: st, comment };
          });
        }
      });

      return {
        id: cfg.id,
        observacaoId: cfg.id,
        evaluatedType: 'turma',
        unitOfAnalysis: 'turma',
        escolaId: 'ue-1',
        poloId: 'polo-1',
        turmaId: 'cls-pml-04',
        classId: 'cls-pml-04',
        docenteIds: ['usr-9', 'usr-10', 'usr-11', 'usr-12'],
        avaliadorId: 'usr-5',
        teachers,
        teacherName: teachers.join(', '),
        teachersMorning: ['Mariana Santos', 'Roberta Dias'],
        teachersAfternoon: ['Patricia Souza', 'Camila Vasconcelos'],
        isIntegral: true,
        integralStage: 'concluido',
        className: 'Maternal II - Turma Integral',
        classShift: 'Tempo Integral',
        classStage: '3 anos a 3 anos e 11 meses (Creche IV / Pré-escola Inicial)',
        schoolName: 'CEI Professora Maria de Lourdes',
        evaluatedBy: 'Mariana Ferreira',
        bimester: cfg.bimester,
        academicYear: '2026',
        startDate: cfg.date,
        endDate: cfg.date,
        date: cfg.date,
        startTime: cfg.startTime,
        endTime: cfg.endTime,
        durationMinutes: cfg.durationMinutes,
        totalIntegralDurationMinutes: cfg.durationMinutes,
        morningObs: {
          date: cfg.date,
          startTime: cfg.startTime,
          endTime: '11:30',
          durationMinutes: 195,
          completed: true,
          completedAt: cfg.date + 'T11:30:00'
        },
        afternoonObs: {
          date: cfg.date,
          startTime: '13:30',
          endTime: cfg.endTime,
          durationMinutes: cfg.durationMinutes - 195,
          completed: true,
          completedAt: cfg.date + 'T' + cfg.endTime + ':00'
        },
        status: 'finalized',
        synthesisMaterialDimension: cfg.synthesisMaterialDimension,
        synthesisPredominant: cfg.synthesisPredominant,
        synthesisOrg: cfg.synthesisOrg,
        comments: cfg.comments,
        responses,
        teacherResponses,
        criterionComments: cfg.criterionComments || {},
        photos: {},
        linkedNotes: cfg.linkedNotes || []
      };
    }

    function buildPartialTeacherObservation(cfg) {
      const responses = buildFullResponsesMap(cfg.defaultStandard || 'consistent', cfg.overrides || {});
      const criterionComments = cfg.criterionComments || {};
      const teacherResponses = buildSingleTeacherResponses([cfg.teacherName], responses, criterionComments);
      return {
        id: cfg.id,
        observacaoId: cfg.id,
        evaluatedType: 'turma',
        unitOfAnalysis: 'turma',
        escolaId: cfg.escolaId,
        poloId: cfg.poloId || 'polo-1',
        turmaId: cfg.classId,
        classId: cfg.classId,
        docenteIds: [cfg.docenteId],
        avaliadorId: cfg.avaliadorId,
        teachers: [cfg.teacherName],
        teacherName: cfg.teacherName,
        className: cfg.className,
        classShift: cfg.classShift,
        classStage: cfg.classStage,
        schoolName: cfg.schoolName,
        evaluatedBy: cfg.evaluatedBy,
        bimester: cfg.bimester,
        academicYear: '2026',
        startDate: cfg.date,
        endDate: cfg.date,
        date: cfg.date,
        startTime: cfg.startTime,
        endTime: cfg.endTime,
        durationMinutes: cfg.durationMinutes,
        status: 'finalized',
        synthesisMaterialDimension: cfg.synthesisMaterialDimension,
        synthesisPredominant: cfg.synthesisPredominant,
        synthesisOrg: cfg.synthesisOrg,
        comments: cfg.comments,
        responses,
        teacherResponses,
        criterionComments,
        photos: {},
        linkedNotes: cfg.linkedNotes || []
      };
    }

    function getSeedSampleObservations() {
      const canonical = [
        {
          id: 'obs-001',
          evaluatedType: 'professora',
          teacherName: 'Ana Carolina Silva',
          className: 'Infantil I - Turma A',
          schoolName: 'CEI Professora Maria de Lourdes',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '1º Bimestre',
          academicYear: '2026',
          date: '2026-03-12',
          startTime: '08:00',
          endTime: '09:45',
          durationMinutes: 105,
          status: 'finalized',
          synthesisMaterialDimension: 2,
          synthesisPredominant: 'Folhas pré-prontas (xerox e apostilados)',
          synthesisOrg: 'Atividades padronizadas para todos simultaneamente',
          comments: 'Diagnóstico inicial do 1º Bimestre: professora acolhedora, com necessidade de ampliar materiais concretos.',
          responses: {
            '1.1.1': 'partial', '1.1.2': 'not_done', '1.1.3': 'partial', '1.1.4': 'consistent', '1.1.5': 'partial',
            '1.2.1': 'partial', '1.2.2': 'not_done', '1.3.1': 'partial', '1.3.2': 'partial',
            '2.1.1': 'consistent', '2.1.2': 'partial', '2.1.4': 'not_done', '2.2.1': 'not_done', '2.3.1': 'na',
            '3.1': 'partial', '3.2': 'not_done', '3.3': 'consistent', '3.4': 'not_done',
            '4.1.1': 'no', '4.1.2': 'no', '4.2.1': 'yes', '4.2.4': 'no', '4.3.1': 'partial', '4.4.1': 'consistent',
            '5.1': 'consistent', '5.2': 'consistent', '5.3': 'partial'
          },
          criterionComments: {
            '1.1.2': 'Poucas perguntas abertas no momento da roda.',
            '2.3.1': 'Materiais guardados no armário neste dia.'
          },
          photos: {},
          linkedNotes: []
        },
        {
          id: 'obs-002',
          evaluatedType: 'professora',
          teacherName: 'Ana Carolina Silva',
          className: 'Infantil I',
          schoolName: 'CEI Professora Maria de Lourdes',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '2º Bimestre',
          date: '2026-05-20',
          startTime: '08:15',
          endTime: '10:00',
          durationMinutes: 105,
          status: 'finalized',
          synthesisMaterialDimension: 3,
          synthesisPredominant: 'Materiais bidimensionais (papel, lápis, giz, tintas)',
          synthesisOrg: 'Pequenos grupos com atividades diversificadas e cantos',
          comments: 'Avanço nítido: incorporou cantos de leitura e tintas naturais.',
          responses: {
            '1.1.1': 'consistent', '1.1.2': 'partial', '1.1.3': 'consistent', '1.1.4': 'consistent', '1.1.5': 'consistent',
            '1.2.1': 'consistent', '1.2.2': 'partial', '1.3.1': 'consistent', '1.3.2': 'consistent',
            '2.1.1': 'consistent', '2.1.2': 'consistent', '2.1.4': 'partial', '2.2.1': 'consistent', '2.3.1': 'consistent',
            '3.1': 'consistent', '3.2': 'partial', '3.3': 'consistent', '3.4': 'partial',
            '4.1.1': 'no', '4.1.2': 'no', '4.2.1': 'yes', '4.2.4': 'yes', '4.3.1': 'consistent', '4.4.1': 'consistent',
            '5.1': 'consistent', '5.2': 'consistent', '5.3': 'consistent'
          },
          criterionComments: {},
          photos: {},
          linkedNotes: ['Ajuste da transição entre atividades acolheu as crianças mais agitadas.']
        },
        {
          id: 'obs-003',
          evaluatedType: 'professora',
          teacherName: 'Juliana Roberta Rocha',
          className: 'Infantil II',
          schoolName: 'CEI Professora Maria de Lourdes',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '4º Bimestre',
          date: '2026-10-06',
          startTime: '08:00',
          endTime: '09:30',
          durationMinutes: 90,
          status: 'draft',
          synthesisMaterialDimension: null,
          synthesisPredominant: null,
          synthesisOrg: null,
          comments: '',
          responses: {
            '1.1.1': 'consistent', '1.1.2': 'partial', '1.1.3': 'consistent'
          },
          criterionComments: {},
          photos: {},
          linkedNotes: []
        },
        {
          id: 'obs-004',
          evaluatedType: 'professora',
          teacherName: 'Fernanda Lima',
          className: 'Maternal I - Turma A',
          schoolName: 'EMEI Pequeno Príncipe',
          evaluatedBy: 'Sônia Regina Alcantara',
          bimester: '1º Bimestre',
          date: '2026-03-18',
          startTime: '08:00',
          endTime: '09:40',
          durationMinutes: 100,
          status: 'finalized',
          synthesisMaterialDimension: 3,
          synthesisPredominant: 'Materiais tridimensionais e estruturados',
          synthesisOrg: 'Grandes grupos com atividades coletivas',
          comments: 'Prática expressiva e acolhedora em linguagem e contação; rotinas e cantos em estruturação.',
          responses: {
            '1.1.1': 'consistent', '1.1.2': 'consistent', '1.1.3': 'consistent', '1.1.4': 'consistent', '1.1.5': 'consistent',
            '1.2.1': 'consistent', '1.2.2': 'consistent', '1.3.1': 'consistent', '1.3.2': 'consistent',
            '2.1.1': 'partial', '2.1.2': 'not_done', '2.1.4': 'not_done', '2.2.1': 'not_done', '2.3.1': 'partial',
            '3.1': 'consistent', '3.2': 'not_done', '3.3': 'consistent', '3.4': 'not_done',
            '4.1.1': 'no', '4.1.2': 'no', '4.2.1': 'yes', '4.2.4': 'yes', '4.3.1': 'consistent', '4.4.1': 'consistent',
            '5.1': 'consistent', '5.2': 'consistent', '5.3': 'consistent'
          },
          criterionComments: {
            '2.1.2': 'Cantos com materiais inacessíveis.',
            '2.2.1': 'Transição sem aviso prévio gerou agitação.'
          },
          photos: {},
          linkedNotes: []
        },
        {
          id: 'obs-005',
          evaluatedType: 'professora',
          teacherName: 'Fernanda Lima',
          className: 'Maternal I - Turma A',
          schoolName: 'EMEI Pequeno Príncipe',
          evaluatedBy: 'Sônia Regina Alcantara',
          bimester: '2º Bimestre',
          date: '2026-05-25',
          startTime: '08:00',
          endTime: '09:45',
          durationMinutes: 105,
          status: 'finalized',
          synthesisMaterialDimension: 3,
          synthesisPredominant: 'Materiais concretos e cantos de leitura',
          synthesisOrg: 'Pequenos grupos e cantos temáticos',
          comments: 'Evolução significativa na organização dos cantos e mediação.',
          responses: {
            '1.1.1': 'consistent', '1.1.2': 'consistent', '1.1.3': 'consistent', '1.1.4': 'consistent', '1.1.5': 'consistent',
            '1.2.1': 'consistent', '1.2.2': 'consistent', '1.3.1': 'consistent', '1.3.2': 'consistent',
            '2.1.1': 'consistent', '2.1.2': 'partial', '2.1.4': 'not_done', '2.2.1': 'partial', '2.3.1': 'consistent',
            '3.1': 'consistent', '3.2': 'not_done', '3.3': 'consistent', '3.4': 'not_done',
            '4.1.1': 'no', '4.1.2': 'no', '4.2.1': 'yes', '4.2.4': 'yes', '4.3.1': 'consistent', '4.4.1': 'consistent',
            '5.1': 'consistent', '5.2': 'consistent', '5.3': 'consistent'
          },
          criterionComments: {},
          photos: {},
          linkedNotes: ['Avanço na autonomia das crianças na hora da roda.']
        }
      ];

      const extraObservations = [
        // obs-006: Ana Carolina Silva · 3º Bimestre · Consistência Forte (~85%)
        buildPartialTeacherObservation({
          id: 'obs-006',
          escolaId: 'ue-1',
          schoolName: 'CEI Professora Maria de Lourdes',
          classId: 'cls-pml-01',
          className: 'Infantil I - Turma A',
          classShift: 'Tempo Parcial (Matutino)',
          classStage: '4 anos a 4 anos e 11 meses (Pré-escola 1)',
          docenteId: 'usr-1',
          teacherName: 'Ana Carolina Silva',
          avaliadorId: 'usr-5',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '3º Bimestre',
          date: '2026-08-19',
          startTime: '08:10',
          endTime: '09:50',
          durationMinutes: 100,
          synthesisMaterialDimension: 4,
          synthesisPredominant: 'Combinação equilibrada de diferentes suportes e materiais naturais',
          synthesisOrg: 'Propostas de livre escolha e pesquisa pelas crianças',
          comments: 'Consolidação dos cantos investigativos com materiais da natureza e registros autorais das crianças.',
          defaultStandard: 'consistent',
          overrides: {
            '1.1.2': 'partial',
            '1.3.3': 'partial',
            '2.1.4': 'partial',
            '2.1.6': 'not_done',
            '3.2': 'partial',
            '3.4': 'partial',
            '5.3': 'partial'
          },
          criterionComments: {
            '1.1.2': 'Boas perguntas na roda inicial; ampliar tempo de escuta entre pares.',
            '2.1.6': 'Chuva intensa impossibilitou uso da área externa neste dia; previsto plano B no pátio coberto.',
            '3.2': 'Em duas mesas ainda houve antecipação da resposta ao recortar.'
          },
          linkedNotes: ['Crianças escolheram livremente gravetos, folhas secas e argila para compor maquete do bairro.']
        }),

        // obs-007: Ana Carolina Silva · 4º Bimestre · Recente (2026-11-25) · Consistência Muito Forte (~91%)
        buildPartialTeacherObservation({
          id: 'obs-007',
          escolaId: 'ue-1',
          schoolName: 'CEI Professora Maria de Lourdes',
          classId: 'cls-pml-01',
          className: 'Infantil I - Turma A',
          classShift: 'Tempo Parcial (Matutino)',
          classStage: '4 anos a 4 anos e 11 meses (Pré-escola 1)',
          docenteId: 'usr-1',
          teacherName: 'Ana Carolina Silva',
          avaliadorId: 'usr-5',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '4º Bimestre',
          date: '2026-11-25',
          startTime: '08:05',
          endTime: '09:45',
          durationMinutes: 100,
          synthesisMaterialDimension: 4,
          synthesisPredominant: 'Combinação equilibrada de diferentes suportes e materiais naturais',
          synthesisOrg: 'Propostas de livre escolha e pesquisa pelas crianças',
          comments: 'Prática de referência na escola: escuta ativa, autonomia nos cantos e mediação inclusiva exemplar.',
          defaultStandard: 'consistent',
          overrides: {
            '1.1.6': 'partial',
            '2.2.2': 'partial',
            '3.4': 'partial',
            '5.3': 'consistent'
          },
          criterionComments: {
            '1.1.6': 'Conexão com o cotidiano do bairro pode ser aprofundada com entrevistas às famílias.',
            '2.2.2': 'Área externa utilizada por 35 min com circuitos motores bem distribuídos.'
          },
          linkedNotes: ['Convidar Ana Carolina para compartilhar relato de cantos investigativos na formação de polo.']
        }),

        // obs-008: Carla Beatriz Mendes · 2º Bimestre (não usar 1º Bimestre!) · Alerta de Fragilidade (~39%)
        buildPartialTeacherObservation({
          id: 'obs-008',
          escolaId: 'ue-1',
          schoolName: 'CEI Professora Maria de Lourdes',
          classId: 'cls-pml-02',
          className: 'Berçário II - Turma Única',
          classShift: 'Tempo Parcial (Matutino)',
          classStage: '1 ano a 1 ano e 11 meses (Creche II)',
          docenteId: 'usr-2',
          teacherName: 'Carla Beatriz Mendes',
          avaliadorId: 'usr-5',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '2º Bimestre',
          date: '2026-05-28',
          startTime: '08:00',
          endTime: '09:30',
          durationMinutes: 90,
          synthesisMaterialDimension: 2,
          synthesisPredominant: 'Folhas pré-prontas (xerox e apostilados)',
          synthesisOrg: 'Atividades padronizadas para todos simultaneamente',
          comments: 'Vínculo afetivo e cuidados básicos muito seguros, porém com excesso de contenção em cadeirões e pouca exploração sensorial livre.',
          defaultStandard: 'not_done',
          overrides: {
            '1.1.1': 'partial',
            '1.1.4': 'partial',
            '1.1.5': 'consistent',
            '1.3.2': 'partial',
            '1.3.3': 'na',
            '1.3.4': 'partial',
            '2.1.1': 'consistent',
            '2.1.5': 'partial',
            '2.1.7': 'consistent',
            '2.3.2': 'partial',
            '3.1': 'partial',
            '3.3': 'na',
            '4.1.1': 'no',
            '4.1.2': 'no',
            '4.2.1': 'yes',
            '4.2.2': 'yes',
            '4.2.3': 'yes',
            '4.2.4': 'na',
            '4.3.1': 'consistent',
            '4.3.2': 'partial',
            '4.3.3': 'consistent',
            '4.4.1': 'consistent',
            '4.4.2': 'consistent',
            '4.4.3': 'consistent',
            '5.1': 'consistent',
            '5.2': 'consistent',
            '5.3': 'not_done'
          },
          criterionComments: {
            '1.1.4': 'Cantigas presentes apenas na chegada; ampliar repertório corporal no tatame.',
            '1.3.3': 'Critério voltado a registros numéricos não aplicável diretamente aos bebês de 1 ano.',
            '2.1.4': 'Bebês aguardaram cerca de 15 minutos no tapete sem cestos de exploração durante as trocas.',
            '2.3.1': 'Cestos heurísticos permaneciam em prateleira alta fora do alcance das crianças.'
          },
          linkedNotes: ['Planejar com a coordenação cestos de tesouros ao nível do chão para o tempo de trocas.']
        }),

        // obs-009: Carla Beatriz Mendes · 3º Bimestre · Atenção Necessária (~63%)
        buildPartialTeacherObservation({
          id: 'obs-009',
          escolaId: 'ue-1',
          schoolName: 'CEI Professora Maria de Lourdes',
          classId: 'cls-pml-02',
          className: 'Berçário II - Turma Única',
          classShift: 'Tempo Parcial (Matutino)',
          classStage: '1 ano a 1 ano e 11 meses (Creche II)',
          docenteId: 'usr-2',
          teacherName: 'Carla Beatriz Mendes',
          avaliadorId: 'usr-5',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '3º Bimestre',
          date: '2026-09-09',
          startTime: '08:15',
          endTime: '09:50',
          durationMinutes: 95,
          synthesisMaterialDimension: 3,
          synthesisPredominant: 'Materiais tridimensionais (argila, massinha, blocos de madeira, sucatas)',
          synthesisOrg: 'Pequenos grupos com atividades diversificadas e cantos',
          comments: 'Substituiu folhas de colagem pronta por cestos sensoriais de madeira, tecidos e potes sonoros; reduzir tempo de espera nas trocas.',
          defaultStandard: 'consistent',
          overrides: {
            '1.1.2': 'partial',
            '1.1.6': 'partial',
            '1.2.2': 'partial',
            '1.2.3': 'na',
            '1.3.1': 'partial',
            '1.3.3': 'na',
            '2.1.2': 'partial',
            '2.1.4': 'not_done',
            '2.1.6': 'not_done',
            '2.2.1': 'partial',
            '2.2.2': 'not_done',
            '2.3.3': 'not_done',
            '2.3.4': 'partial',
            '3.2': 'partial',
            '3.3': 'na',
            '3.4': 'not_done',
            '3.5': 'partial',
            '4.2.4': 'na',
            '5.3': 'partial'
          },
          criterionComments: {
            '2.1.4': 'Durante higienização, auxiliar ainda concentra todas as crianças sentadas aguardando.',
            '2.1.6': 'Solário não foi utilizado nesta manhã.',
            '2.3.3': 'Painel de fotos das famílias ainda está acima da linha de visão dos bebês.'
          },
          linkedNotes: []
        }),

        // obs-010: Carla Beatriz Mendes · 4º Bimestre · Recente (2026-11-26) · Atenção em Evolução (~72%)
        buildPartialTeacherObservation({
          id: 'obs-010',
          escolaId: 'ue-1',
          schoolName: 'CEI Professora Maria de Lourdes',
          classId: 'cls-pml-02',
          className: 'Berçário II - Turma Única',
          classShift: 'Tempo Parcial (Matutino)',
          classStage: '1 ano a 1 ano e 11 meses (Creche II)',
          docenteId: 'usr-2',
          teacherName: 'Carla Beatriz Mendes',
          avaliadorId: 'usr-5',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '4º Bimestre',
          date: '2026-11-26',
          startTime: '08:10',
          endTime: '09:40',
          durationMinutes: 90,
          synthesisMaterialDimension: 3,
          synthesisPredominant: 'Materiais tridimensionais (argila, massinha, blocos de madeira, sucatas)',
          synthesisOrg: 'Pequenos grupos com atividades diversificadas e cantos',
          comments: 'Evolução consistente: solário incorporado com túneis de tecido, livros cartonados acessíveis e mediação afetiva atenta.',
          defaultStandard: 'consistent',
          overrides: {
            '1.1.2': 'partial',
            '1.2.2': 'partial',
            '1.3.3': 'na',
            '2.1.4': 'partial',
            '2.2.1': 'partial',
            '2.3.1': 'consistent',
            '2.3.3': 'partial',
            '3.2': 'partial',
            '3.3': 'na',
            '3.4': 'partial',
            '3.5': 'not_done',
            '4.2.4': 'na',
            '5.3': 'partial'
          },
          criterionComments: {
            '1.2.2': 'Acompanha bem o engatinhar e as explorações; nomear mais as descobertas dos bebês.',
            '2.1.4': 'Melhorou com cesto de livros cartonados disponível durante as trocas individuais.',
            '2.3.1': 'Livros de pano e blocos grandes na altura dos bebês durante toda a manhã.',
            '5.3': 'Começou a incentivar que guardem os chocalhos na caixa após a música.'
          },
          linkedNotes: ['Ótima transição do 2º para o 4º bimestre com apoio quinzenal.']
        }),

        // obs-011: Juliana Roberta Rocha · 2º Bimestre (não usar 1º Bimestre!) · Alerta Mecanicista (~41%)
        buildPartialTeacherObservation({
          id: 'obs-011',
          escolaId: 'ue-1',
          schoolName: 'CEI Professora Maria de Lourdes',
          classId: 'cls-pml-03',
          className: 'Infantil II - Turma B',
          classShift: 'Tempo Parcial (Vespertino)',
          classStage: '5 anos a 5 anos e 11 meses (Pré-escola 2)',
          docenteId: 'usr-3',
          teacherName: 'Juliana Roberta Rocha',
          avaliadorId: 'usr-5',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '2º Bimestre',
          date: '2026-06-10',
          startTime: '13:30',
          endTime: '15:10',
          durationMinutes: 100,
          synthesisMaterialDimension: 1,
          synthesisPredominant: 'Folhas pré-prontas (xerox e apostilados)',
          synthesisOrg: 'Atividades padronizadas para todos simultaneamente',
          comments: 'Alerta prioritário (Ficha Denise): turma permaneceu 50 min em cópia de vogais pontilhadas no caderno e fila de espera prolongada.',
          defaultStandard: 'partial',
          overrides: {
            '1.1.1': 'partial',
            '1.1.2': 'not_done',
            '1.1.3': 'not_done',
            '1.1.4': 'not_done',
            '1.1.6': 'not_done',
            '1.2.1': 'not_done',
            '1.2.2': 'not_done',
            '1.2.3': 'partial',
            '1.3.1': 'not_done',
            '1.3.3': 'not_done',
            '2.1.1': 'partial',
            '2.1.2': 'not_done',
            '2.1.3': 'not_done',
            '2.1.4': 'not_done',
            '2.1.5': 'not_done',
            '2.1.6': 'not_done',
            '2.1.7': 'consistent',
            '2.2.1': 'not_done',
            '2.2.2': 'not_done',
            '2.3.1': 'not_done',
            '2.3.2': 'not_done',
            '2.3.3': 'consistent',
            '2.3.4': 'not_done',
            '3.1': 'partial',
            '3.2': 'not_done',
            '3.3': 'consistent',
            '3.4': 'not_done',
            '3.5': 'not_done',
            '4.1.1': 'yes',
            '4.1.2': 'no',
            '4.2.1': 'yes',
            '4.2.2': 'yes',
            '4.2.3': 'yes',
            '4.2.4': 'no',
            '4.3.1': 'partial',
            '4.3.2': 'not_done',
            '4.3.3': 'partial',
            '4.4.1': 'consistent',
            '4.4.2': 'consistent',
            '4.4.3': 'consistent',
            '5.1': 'consistent',
            '5.2': 'consistent',
            '5.3': 'partial'
          },
          criterionComments: {
            '1.1.2': 'Perguntas fechadas em coro ("Que letra é essa?").',
            '1.3.1': 'Predomínio de cópia mecânica do nome e pontilhado em folha xerocada.',
            '2.1.4': 'Crianças que terminam a folha aguardam sentadas de braços cruzados até todas concluírem.',
            '2.3.4': 'Lápis de cor e jogos de encaixe trancados no armário durante a tarde.',
            '4.1.1': 'Tom de voz elevado e cobrança por silêncio absoluto durante a cópia.'
          },
          linkedNotes: ['Encaminhar Plano de Apoio imediato para transição da rotina mecanicista para cantos de escrita espontânea.']
        }),

        // obs-012: Juliana Roberta Rocha · 3º Bimestre · Atenção Necessária (~65%)
        buildPartialTeacherObservation({
          id: 'obs-012',
          escolaId: 'ue-1',
          schoolName: 'CEI Professora Maria de Lourdes',
          classId: 'cls-pml-03',
          className: 'Infantil II - Turma B',
          classShift: 'Tempo Parcial (Vespertino)',
          classStage: '5 anos a 5 anos e 11 meses (Pré-escola 2)',
          docenteId: 'usr-3',
          teacherName: 'Juliana Roberta Rocha',
          avaliadorId: 'usr-5',
          evaluatedBy: 'Mariana Ferreira',
          bimester: '3º Bimestre',
          date: '2026-09-22',
          startTime: '13:40',
          endTime: '15:20',
          durationMinutes: 100,
          synthesisMaterialDimension: 2,
          synthesisPredominant: 'Materiais bidimensionais (papel, lápis, giz, tintas)',
          synthesisOrg: 'Pequenos grupos com atividades diversificadas e cantos',
          comments: 'Superou interação verbal punitiva e introduziu alfabeto móvel e roda de história diária; ainda recorre a folhas prontas na segunda metade da tarde.',
          defaultStandard: 'consistent',
          overrides: {
            '1.1.2': 'partial',
            '1.1.6': 'partial',
            '1.2.1': 'partial',
            '1.2.2': 'partial',
            '1.3.1': 'partial',
            '1.3.3': 'partial',
            '2.1.2': 'partial',
            '2.1.4': 'partial',
            '2.1.5': 'partial',
            '2.2.1': 'partial',
            '2.3.1': 'partial',
            '2.3.4': 'partial',
            '3.2': 'not_done',
            '3.4': 'partial',
            '3.5': 'partial',
            '4.1.1': 'no',
            '4.1.2': 'no',
            '4.2.4': 'yes',
            '4.3.2': 'partial'
          },
          criterionComments: {
            '1.3.1': 'Produção de lista de compras da feira com escrita espontânea conviveu com folha de caligrafia no final.',
            '2.3.4': 'Alfabeto móvel e tintas disponibilizados em dois cantos.',
            '3.2': 'Ao atender criança com dúvida na escrita do nome, ainda escreve por cima para ela copiar.'
          },
          linkedNotes: ['Avanço visível no clima da turma após oficina de perguntas abertas.']
        }),

        // obs-013: Maternal II - Turma Integral (4 docentes) · 2º Bimestre
        buildIntegralSampleObservation({
          id: 'obs-013',
          bimester: '2º Bimestre',
          date: '2026-06-16',
          startTime: '08:15',
          endTime: '16:00',
          durationMinutes: 345,
          synthesisMaterialDimension: 3,
          synthesisPredominant: 'Materiais bidimensionais (papel, lápis, giz, tintas)',
          synthesisOrg: 'Pequenos grupos com atividades diversificadas e cantos',
          comments: 'Turma integral com grande contraste entre turnos: manhã bem estruturada em cantos (Mariana Santos) e tarde necessitando apoio na gestão de conflitos e materiais (Patricia Souza).',
          criterionComments: {
            '2.1.4': 'Manhã manteve fluxo contínuo; à tarde houve espera prolongada antes do lanche.'
          },
          linkedNotes: ['Realizar alinhamento conjunto entre as duplas da manhã e da tarde.'],
          teacherMaps: {
            // ~83% consistente
            'Mariana Santos': buildFullResponsesMap('consistent', {
              '1.1.2': 'partial', '1.3.3': 'partial', '2.1.4': 'partial', '2.3.4': 'partial', '3.2': 'partial', '3.4': 'partial', '5.3': 'partial'
            }),
            // ~61% consistente
            'Roberta Dias': buildFullResponsesMap('consistent', {
              '1.1.2': 'partial', '1.1.6': 'partial', '1.2.2': 'partial', '1.2.3': 'not_done', '1.3.1': 'partial', '1.3.3': 'not_done',
              '2.1.2': 'partial', '2.1.4': 'partial', '2.1.6': 'partial', '2.2.1': 'partial', '2.3.1': 'partial', '2.3.4': 'not_done',
              '3.1': 'partial', '3.2': 'not_done', '3.4': 'not_done', '3.5': 'partial', '4.3.2': 'partial', '5.3': 'partial'
            }),
            // ~43% consistente
            'Patricia Souza': buildFullResponsesMap('partial', {
              '1.1.2': 'not_done', '1.1.3': 'not_done', '1.1.6': 'not_done', '1.2.1': 'not_done', '1.2.2': 'not_done', '1.3.1': 'not_done', '1.3.3': 'not_done',
              '2.1.2': 'not_done', '2.1.4': 'not_done', '2.1.5': 'not_done', '2.1.7': 'consistent', '2.2.1': 'not_done', '2.3.1': 'not_done', '2.3.3': 'consistent', '2.3.4': 'not_done',
              '3.2': 'not_done', '3.3': 'consistent', '3.4': 'not_done', '3.5': 'not_done',
              '4.1.1': 'no', '4.1.2': 'no', '4.2.1': 'yes', '4.2.2': 'yes', '4.2.3': 'yes', '4.2.4': 'no',
              '4.3.1': 'partial', '4.3.2': 'not_done', '4.3.3': 'partial', '4.4.1': 'consistent', '4.4.2': 'consistent', '4.4.3': 'consistent',
              '5.1': 'consistent', '5.2': 'consistent', '5.3': 'not_done'
            }),
            // ~70% consistente
            'Camila Vasconcelos': buildFullResponsesMap('consistent', {
              '1.1.2': 'partial', '1.1.6': 'partial', '1.2.2': 'partial', '1.3.1': 'partial', '1.3.3': 'partial',
              '2.1.4': 'not_done', '2.1.6': 'partial', '2.2.1': 'partial', '2.2.2': 'partial', '2.3.1': 'partial',
              '3.2': 'partial', '3.4': 'not_done', '4.3.2': 'partial', '5.3': 'partial'
            })
          },
          teacherComments: {
            'Patricia Souza': {
              '4.2.4': 'Não interveio quando crianças separaram brinquedos por menino e menina.',
              '2.1.4': 'Manteve grupo aguardando em fila por 15 minutos antes do banho/lanche.'
            },
            'Roberta Dias': {
              '2.3.4': 'Materiais ficaram centralizados na mesa da professora sem cantos acessíveis.'
            }
          }
        }),

        // obs-014: Maternal II - Turma Integral (4 docentes) · 3º Bimestre
        buildIntegralSampleObservation({
          id: 'obs-014',
          bimester: '3º Bimestre',
          date: '2026-09-29',
          startTime: '08:15',
          endTime: '15:45',
          durationMinutes: 330,
          synthesisMaterialDimension: 3,
          synthesisPredominant: 'Materiais tridimensionais (argila, massinha, blocos de madeira, sucatas)',
          synthesisOrg: 'Pequenos grupos com atividades diversificadas e cantos',
          comments: 'Progresso conjunto no uso de blocos de madeira e massinha caseira; turno da tarde ampliou mediação afetiva, mantendo desafio nos tempos de espera.',
          criterionComments: {},
          linkedNotes: [],
          teacherMaps: {
            // ~89% consistente
            'Mariana Santos': buildFullResponsesMap('consistent', {
              '1.1.2': 'partial', '1.3.3': 'partial', '2.1.4': 'partial', '3.2': 'partial', '3.4': 'partial'
            }),
            // ~78% consistente
            'Roberta Dias': buildFullResponsesMap('consistent', {
              '1.1.2': 'partial', '1.2.2': 'partial', '1.3.1': 'partial', '1.3.3': 'partial',
              '2.1.4': 'partial', '2.2.1': 'partial', '2.3.4': 'partial', '3.2': 'partial', '3.4': 'not_done', '5.3': 'partial'
            }),
            // ~58% consistente
            'Patricia Souza': buildFullResponsesMap('consistent', {
              '1.1.2': 'not_done', '1.1.6': 'partial', '1.2.1': 'partial', '1.2.2': 'partial', '1.3.1': 'partial', '1.3.3': 'not_done',
              '2.1.2': 'partial', '2.1.4': 'not_done', '2.1.5': 'partial', '2.1.6': 'partial', '2.2.1': 'not_done', '2.3.1': 'partial', '2.3.4': 'not_done',
              '3.1': 'partial', '3.2': 'not_done', '3.4': 'not_done', '3.5': 'partial', '4.3.2': 'partial', '5.3': 'partial'
            }),
            // ~80% consistente
            'Camila Vasconcelos': buildFullResponsesMap('consistent', {
              '1.1.2': 'partial', '1.3.1': 'partial', '1.3.3': 'partial', '2.1.4': 'partial',
              '2.2.1': 'partial', '2.3.1': 'partial', '3.2': 'partial', '3.4': 'partial', '5.3': 'partial'
            })
          },
          teacherComments: {
            'Patricia Souza': {
              '2.1.4': 'Transição para o repouso ainda gera espera coletiva.',
              '2.3.4': 'Cantos vespertinos com pouca variedade de riscadores.'
            }
          }
        }),

        // obs-015: Maternal II - Turma Integral (4 docentes) · 4º Bimestre · Recente (2026-11-26)
        buildIntegralSampleObservation({
          id: 'obs-015',
          bimester: '4º Bimestre',
          date: '2026-11-26',
          startTime: '08:00',
          endTime: '15:30',
          durationMinutes: 330,
          synthesisMaterialDimension: 4,
          synthesisPredominant: 'Combinação equilibrada de diferentes suportes e materiais naturais',
          synthesisOrg: 'Propostas de livre escolha e pesquisa pelas crianças',
          comments: 'Fechamento anual da turma integral com cantos permanentes em ambos os turnos; foco de apoio segue na mediação de autonomia com Patricia Souza e documentação com Roberta Dias.',
          criterionComments: {
            '1.1.2': 'Manhã com perguntas investigativas ricas; tarde ainda alterna perguntas abertas e fechadas.'
          },
          linkedNotes: ['Usar esta observação recente para Feedback individual e Plano de Apoio conjunto do turno vespertino.'],
          teacherMaps: {
            // ~91% consistente
            'Mariana Santos': buildFullResponsesMap('consistent', {
              '1.3.3': 'partial', '2.1.4': 'partial', '3.2': 'partial', '3.4': 'partial'
            }),
            // ~80% consistente
            'Roberta Dias': buildFullResponsesMap('consistent', {
              '1.1.2': 'partial', '1.2.2': 'partial', '1.3.1': 'partial', '2.1.4': 'partial',
              '2.2.1': 'partial', '2.3.3': 'partial', '3.2': 'partial', '3.4': 'partial', '5.3': 'partial'
            }),
            // ~63% consistente
            'Patricia Souza': buildFullResponsesMap('consistent', {
              '1.1.2': 'not_done', '1.1.6': 'partial', '1.2.1': 'partial', '1.2.2': 'partial', '1.3.1': 'partial', '1.3.3': 'partial',
              '2.1.4': 'not_done', '2.1.5': 'partial', '2.2.1': 'partial', '2.3.1': 'partial', '2.3.4': 'partial',
              '3.1': 'partial', '3.2': 'not_done', '3.4': 'not_done', '3.5': 'partial', '4.3.2': 'partial', '5.3': 'partial'
            }),
            // ~76% consistente
            'Camila Vasconcelos': buildFullResponsesMap('consistent', {
              '1.1.2': 'partial', '1.1.6': 'partial', '1.2.2': 'partial', '1.3.1': 'partial', '1.3.3': 'partial',
              '2.1.4': 'partial', '2.2.1': 'partial', '2.3.4': 'partial', '3.2': 'partial', '3.4': 'partial', '5.3': 'partial'
            })
          },
          teacherComments: {
            'Mariana Santos': {
              '3.4': 'Mediação individualizada em pequenos grupos foi muito bem conduzida nos cantos da manhã.'
            },
            'Roberta Dias': {
              '1.3.1': 'Ampliar registros gráficos espontâneos das crianças nos murais da sala.',
              '2.3.3': 'Atualizar calendário e combinados ilustrados na altura das crianças.'
            },
            'Patricia Souza': {
              '1.1.2': 'Priorizar perguntas abertas na roda de retorno da tarde em vez de respostas em coro.',
              '2.1.4': 'Disponibilizar livros ou jogos tranquilos durante a saída escalonada.',
              '3.2': 'Evitar concluir o desenho ou encaixe pela criança quando ela demonstra hesitação.'
            },
            'Camila Vasconcelos': {
              '2.3.4': 'Excelente oferta de argila e elementos naturais no pátio; manter organização acessível no retorno à sala.'
            }
          }
        }),

        // obs-016: Fernanda Lima (EMEI Pequeno Príncipe) · 3º Bimestre · Consistência Forte (~85%)
        buildPartialTeacherObservation({
          id: 'obs-016',
          escolaId: 'ue-2',
          schoolName: 'EMEI Pequeno Príncipe',
          classId: 'cls-pp-01',
          className: 'Maternal I - Turma A',
          classShift: 'Tempo Parcial (Matutino)',
          classStage: '2 anos a 2 anos e 11 meses (Creche III)',
          docenteId: 'usr-4',
          teacherName: 'Fernanda Lima',
          avaliadorId: 'usr-6',
          evaluatedBy: 'Sônia Regina Alcantara',
          bimester: '3º Bimestre',
          date: '2026-08-26',
          startTime: '08:00',
          endTime: '09:45',
          durationMinutes: 105,
          synthesisMaterialDimension: 4,
          synthesisPredominant: 'Combinação equilibrada de diferentes suportes e materiais naturais',
          synthesisOrg: 'Pequenos grupos com atividades diversificadas e cantos',
          comments: 'Superou tempos de espera do 1º semestre; cantos com tecidos, potes e livros na altura das crianças.',
          defaultStandard: 'consistent',
          overrides: {
            '1.1.2': 'partial',
            '1.3.3': 'partial',
            '2.1.4': 'partial',
            '2.2.1': 'partial',
            '3.2': 'partial',
            '3.4': 'partial',
            '5.3': 'partial'
          },
          criterionComments: {
            '1.1.2': 'Explorar mais perguntas de curiosidade sobre sons e texturas.',
            '2.1.4': 'Pequena espera na fila da água; resolvida com cantiga coletiva.'
          },
          linkedNotes: []
        }),

        // obs-017: Fernanda Lima (EMEI Pequeno Príncipe) · 4º Bimestre · Recente (2026-11-25) · Muito Forte (~89%)
        buildPartialTeacherObservation({
          id: 'obs-017',
          escolaId: 'ue-2',
          schoolName: 'EMEI Pequeno Príncipe',
          classId: 'cls-pp-01',
          className: 'Maternal I - Turma A',
          classShift: 'Tempo Parcial (Matutino)',
          classStage: '2 anos a 2 anos e 11 meses (Creche III)',
          docenteId: 'usr-4',
          teacherName: 'Fernanda Lima',
          avaliadorId: 'usr-6',
          evaluatedBy: 'Sônia Regina Alcantara',
          bimester: '4º Bimestre',
          date: '2026-11-25',
          startTime: '08:15',
          endTime: '09:55',
          durationMinutes: 100,
          synthesisMaterialDimension: 4,
          synthesisPredominant: 'Combinação equilibrada de diferentes suportes e materiais naturais',
          synthesisOrg: 'Propostas de livre escolha e pesquisa pelas crianças',
          comments: 'Excelente autonomia das crianças de 2 anos no parque sonoro e na guarda de pertences.',
          defaultStandard: 'consistent',
          overrides: {
            '1.3.3': 'partial',
            '2.1.4': 'partial',
            '3.2': 'partial',
            '3.4': 'partial',
            '4.3.2': 'partial'
          },
          criterionComments: {
            '4.3.2': 'Nomeou sentimentos com empatia na maioria dos conflitos; seguir reforçando na disputa por brinquedos.'
          },
          linkedNotes: ['Prática exemplar de adaptação e respeito ao ritmo infantil na EMEI Pequeno Príncipe.']
        }),

        // obs-018: Luciana Ramos (EMEI Pequeno Príncipe) · 1º Bimestre · Alerta de Fragilidade (~46%)
        buildPartialTeacherObservation({
          id: 'obs-018',
          escolaId: 'ue-2',
          schoolName: 'EMEI Pequeno Príncipe',
          classId: 'cls-pp-02',
          className: 'Infantil I - Turma B',
          classShift: 'Tempo Parcial (Vespertino)',
          classStage: '4 anos a 4 anos e 11 meses (Pré-escola 1)',
          docenteId: 'usr-8',
          teacherName: 'Luciana Ramos',
          avaliadorId: 'usr-6',
          evaluatedBy: 'Sônia Regina Alcantara',
          bimester: '1º Bimestre',
          date: '2026-03-25',
          startTime: '13:30',
          endTime: '15:10',
          durationMinutes: 100,
          synthesisMaterialDimension: 1,
          synthesisPredominant: 'Folhas pré-prontas (xerox e apostilados)',
          synthesisOrg: 'Atividades padronizadas para todos simultaneamente',
          comments: 'Diagnóstico inicial aponta rotina centrada em atividades xerocadas e ausência de mediação educativa diante de comentários estereotipados na casinha.',
          defaultStandard: 'partial',
          overrides: {
            '1.1.2': 'not_done',
            '1.1.3': 'not_done',
            '1.1.6': 'not_done',
            '1.2.1': 'not_done',
            '1.2.2': 'not_done',
            '1.3.1': 'not_done',
            '1.3.3': 'not_done',
            '2.1.2': 'not_done',
            '2.1.4': 'not_done',
            '2.1.6': 'not_done',
            '2.1.7': 'consistent',
            '2.2.1': 'not_done',
            '2.2.2': 'not_done',
            '2.3.1': 'not_done',
            '2.3.3': 'consistent',
            '2.3.4': 'not_done',
            '3.2': 'not_done',
            '3.3': 'consistent',
            '3.4': 'not_done',
            '3.5': 'not_done',
            '4.1.1': 'no',
            '4.1.2': 'no',
            '4.2.1': 'yes',
            '4.2.2': 'yes',
            '4.2.3': 'yes',
            '4.2.4': 'no',
            '4.3.2': 'not_done',
            '4.4.1': 'consistent',
            '4.4.2': 'consistent',
            '4.4.3': 'consistent',
            '5.1': 'consistent',
            '5.2': 'consistent',
            '5.3': 'partial'
          },
          criterionComments: {
            '1.3.1': 'Uso de folha pronta para colorir dentro das margens.',
            '2.1.6': 'Turma permaneceu exclusivamente em sala durante toda a tarde.',
            '4.2.4': 'Crianças disseram que "cozinha é só de menina" e não houve problematização acolhedora.'
          },
          linkedNotes: ['Alinhar formação sobre diversidade de papéis nas brincadeiras simbólicas.']
        }),

        // obs-019: Luciana Ramos (EMEI Pequeno Príncipe) · 3º Bimestre · Atenção / Evolução (~69%)
        buildPartialTeacherObservation({
          id: 'obs-019',
          escolaId: 'ue-2',
          schoolName: 'EMEI Pequeno Príncipe',
          classId: 'cls-pp-02',
          className: 'Infantil I - Turma B',
          classShift: 'Tempo Parcial (Vespertino)',
          classStage: '4 anos a 4 anos e 11 meses (Pré-escola 1)',
          docenteId: 'usr-8',
          teacherName: 'Luciana Ramos',
          avaliadorId: 'usr-6',
          evaluatedBy: 'Sônia Regina Alcantara',
          bimester: '3º Bimestre',
          date: '2026-09-16',
          startTime: '13:35',
          endTime: '15:15',
          durationMinutes: 100,
          synthesisMaterialDimension: 3,
          synthesisPredominant: 'Materiais bidimensionais (papel, lápis, giz, tintas)',
          synthesisOrg: 'Pequenos grupos com atividades diversificadas e cantos',
          comments: 'Boa retomada: passou a mediar brincadeira livre com escuta ativa, garantiu 35 min na área externa e interveio positivamente em questão de gênero.',
          defaultStandard: 'consistent',
          overrides: {
            '1.1.2': 'partial',
            '1.1.6': 'partial',
            '1.2.2': 'partial',
            '1.3.1': 'partial',
            '1.3.3': 'partial',
            '2.1.2': 'partial',
            '2.1.4': 'partial',
            '2.2.1': 'partial',
            '2.3.1': 'partial',
            '2.3.4': 'partial',
            '3.2': 'not_done',
            '3.4': 'partial',
            '3.5': 'partial',
            '4.2.4': 'yes',
            '4.3.2': 'partial'
          },
          criterionComments: {
            '1.3.1': 'Produção de cartazes coletivos com desenho e escrita espontânea dos nomes.',
            '2.3.4': 'Guache, giz de cera grosso e papéis variados à disposição em dois cantos.',
            '3.2': 'Ainda tende a orientar passo a passo quando a criança hesita na montagem.'
          },
          linkedNotes: ['Evolução expressiva comparada ao diagnóstico do 1º bimestre.']
        }),

        // obs-020: Aline Costa (CEI Vovó Zezé · Polo Regional 2) · 1º Bimestre · Contraste em Materiais e Mediação
        buildPartialTeacherObservation({
          id: 'obs-020',
          escolaId: 'ue-3',
          poloId: 'polo-2',
          schoolName: 'CEI Vovó Zezé',
          classId: 'cls-vz-02',
          className: 'Infantil I - Turma A',
          classShift: 'Tempo Parcial (Matutino)',
          classStage: '4 anos a 4 anos e 11 meses (Pré-escola 1)',
          docenteId: 'usr-15',
          teacherName: 'Aline Costa',
          avaliadorId: 'usr-14',
          evaluatedBy: 'Renata Alencar',
          bimester: '1º Bimestre',
          date: '2026-03-20',
          startTime: '08:00',
          endTime: '09:40',
          durationMinutes: 100,
          synthesisMaterialDimension: 2,
          synthesisPredominant: 'Folhas pré-prontas (xerox e apostilados)',
          synthesisOrg: 'Rodas de conversa e interação dialógica coletiva',
          comments: 'Boa condução de roda de histórias e rotina estruturada, mas com baixa oferta de materiais diversificados e mediação individual pontual.',
          defaultStandard: 'consistent',
          overrides: {
            '1.1.2': 'partial',
            '1.3.3': 'partial',
            '2.2.1': 'partial',
            '2.3.1': 'not_done',
            '2.3.2': 'not_done',
            '2.3.3': 'consistent',
            '2.3.4': 'not_done',
            '3.1': 'not_done',
            '3.2': 'not_done',
            '3.3': 'consistent',
            '3.4': 'partial',
            '3.5': 'not_done',
            '4.3.2': 'partial'
          },
          criterionComments: {
            '2.3.1': 'Materiais de criação ainda guardados fora do alcance das crianças.',
            '3.1': 'Necessita estratégias diferenciadas para crianças com mais dificuldade na proposta.'
          },
          linkedNotes: []
        }),

        // obs-021: Aline Costa (CEI Vovó Zezé · Polo Regional 2) · 3º Bimestre · Virtude em Estratégias/Rotina e Dificuldade Sistêmica em 2.3 Materiais / 3 Mediação
        buildPartialTeacherObservation({
          id: 'obs-021',
          escolaId: 'ue-3',
          poloId: 'polo-2',
          schoolName: 'CEI Vovó Zezé',
          classId: 'cls-vz-02',
          className: 'Infantil I - Turma A',
          classShift: 'Tempo Parcial (Matutino)',
          classStage: '4 anos a 4 anos e 11 meses (Pré-escola 1)',
          docenteId: 'usr-15',
          teacherName: 'Aline Costa',
          avaliadorId: 'usr-14',
          evaluatedBy: 'Renata Alencar',
          bimester: '3º Bimestre',
          date: '2026-09-10',
          startTime: '08:05',
          endTime: '09:45',
          durationMinutes: 100,
          synthesisMaterialDimension: 2,
          synthesisPredominant: 'Materiais bidimensionais (papel, lápis, giz, tintas)',
          synthesisOrg: 'Rodas de conversa e interação dialógica coletiva',
          comments: 'Excelente evolução na ampliação de repertório, brincadeiras e respeito ao ritmo das crianças; persiste fragilidade no acesso autônomo a materiais e mediação individual.',
          defaultStandard: 'consistent',
          overrides: {
            '2.3.1': 'not_done',
            '2.3.2': 'not_done',
            '2.3.3': 'consistent',
            '2.3.4': 'not_done',
            '3.1': 'partial',
            '3.2': 'not_done',
            '3.3': 'consistent',
            '3.4': 'not_done',
            '3.5': 'consistent'
          },
          criterionComments: {
            '2.3.4': 'Poucos suportes expressivos acessíveis para criação livre.',
            '3.4': 'Atividades ainda majoritariamente em grande grupo sem cantos de mediação individual.'
          },
          linkedNotes: []
        }),

        // obs-022: Priscila Medeiros (CEI Vovó Zezé · Polo Regional 2) · 3º Bimestre · Forte em Estratégias/Cuidados, Frágil em 2.3 Materiais e 3 Mediação
        buildPartialTeacherObservation({
          id: 'obs-022',
          escolaId: 'ue-3',
          poloId: 'polo-2',
          schoolName: 'CEI Vovó Zezé',
          classId: 'cls-vz-03',
          className: 'Infantil II - Turma B',
          classShift: 'Tempo Parcial (Vespertino)',
          classStage: '5 anos a 5 anos e 11 meses (Pré-escola 2)',
          docenteId: 'usr-16',
          teacherName: 'Priscila Medeiros',
          avaliadorId: 'usr-14',
          evaluatedBy: 'Renata Alencar',
          bimester: '3º Bimestre',
          date: '2026-09-18',
          startTime: '13:30',
          endTime: '15:10',
          durationMinutes: 100,
          synthesisMaterialDimension: 2,
          synthesisPredominant: 'Materiais bidimensionais (papel, lápis, giz, tintas)',
          synthesisOrg: 'Pequenos grupos com atividades diversificadas e cantos',
          comments: 'Ótima mediação de brincadeiras, interações e autonomia nos cuidados; acesso a materiais diversificados e atendimento individualizado seguem como prioridade formativa do polo.',
          defaultStandard: 'consistent',
          overrides: {
            '2.2.1': 'partial',
            '2.3.1': 'not_done',
            '2.3.2': 'not_done',
            '2.3.3': 'consistent',
            '2.3.4': 'not_done',
            '3.1': 'not_done',
            '3.2': 'not_done',
            '3.3': 'consistent',
            '3.4': 'partial',
            '3.5': 'consistent'
          },
          criterionComments: {
            '2.3.2': 'Pincéis e tesouras disponíveis em quantidade insuficiente para autonomia.',
            '3.2': 'Antecipa respostas quando a criança encontra obstáculo na escrita espontânea.'
          },
          linkedNotes: []
        })
      ];

      return [...canonical, ...extraObservations];
    }

    function seedSampleData() {
      if (!appState.customUsers) appState.customUsers = {};
      Object.assign(USERS_DB, appState.customUsers);
      appState.activeSectionsTeacher = JSON.parse(JSON.stringify(DEFAULT_SECTIONS_TEACHER)); appState.activeSectionsCoordinator = JSON.parse(JSON.stringify(DEFAULT_SECTIONS_COORDINATOR));
      appState.polos = JSON.parse(JSON.stringify(INITIAL_POLOS));
      appState.units = JSON.parse(JSON.stringify(INITIAL_UNITS));
      appState.teamMembers = JSON.parse(JSON.stringify(INITIAL_TEAM));
      appState.classes = JSON.parse(JSON.stringify(INITIAL_CLASSES));
      appState.deletedClassIds = [];
      appState.statusLiberacaoRelatorios = 'liberado';
      appState.reportReleaseByCycle = {};
      appState.indicatorsCompareMode = 'standard';
      appState.indicatorsCompareClassA = '';
      appState.indicatorsCompareClassB = '';
      appState.indicatorsCompareClassBimA = 'ALL';
      appState.indicatorsCompareClassBimB = 'ALL';
      appState.notes = JSON.parse(JSON.stringify(INITIAL_NOTES));
      appState.schedules = JSON.parse(JSON.stringify(INITIAL_SCHEDULES));
      appState.supportFeedbackRecords = [];
      appState.sampleObsSeedVersion = SAMPLE_OBSERVATIONS_SEED_VERSION;
      appState.observations = getSeedSampleObservations();

      // Pilar 21: Base inicial de conformidade de infraestrutura e esteira SEMED
      appState.infraChecklists = {};
      appState.semedDemands = [];
      appState.activeInsumosSubTab = 'heatmap';
      appState.insumosSemedStatusFilter = 'ALL';
      appState.insumosPoloFilter = 'ALL';
      appState.insumosExpandedSchools = {};
      if (typeof ensureInsumosState === 'function') {
        ensureInsumosState();
        if (appState.infraChecklists['ue-1']) {
          appState.infraChecklists['ue-1']['inf-areia-parque'] = {
            status: 'conforme',
            resolutionChannel: 'pdde',
            pddeStatus: 'concluido',
            semedDemandId: null,
            note: 'Areia tratada adquirida internamente com verba PDDE da escola.',
            updatedAt: '2026-11-10',
            updatedBy: 'Gestão Escolar'
          };
          appState.infraChecklists['ue-1']['inf-tomadas'] = {
            status: 'pendente',
            resolutionChannel: 'semed',
            pddeStatus: null,
            semedDemandId: 'dem-001',
            note: 'Solicitado lote de 200 tampas de tomada protetoras para todas as salas.',
            updatedAt: '2026-11-12',
            updatedBy: 'Gestão Escolar'
          };
        }
        if (appState.infraChecklists['ue-2']) {
          appState.infraChecklists['ue-2']['inf-pias-vasos'] = {
            status: 'pendente',
            resolutionChannel: 'semed',
            pddeStatus: null,
            semedDemandId: 'dem-002',
            note: 'Adequação hidráulica de 2 pias e 2 vasos infantis.',
            updatedAt: '2026-11-15',
            updatedBy: 'Gestão Escolar'
          };
        }
        if (appState.infraChecklists['ue-3']) {
          appState.infraChecklists['ue-3']['inf-brinquedos'] = {
            status: 'pendente',
            resolutionChannel: 'semed',
            pddeStatus: null,
            semedDemandId: 'dem-003',
            note: 'Conjunto de brinquedos educativos em distribuição pelo almoxarifado.',
            updatedAt: '2026-11-14',
            updatedBy: 'Gestão Escolar'
          };
        }
        appState.semedDemands = [
          {
            id: 'dem-001',
            escolaId: 'ue-1',
            schoolName: 'CEI Professora Maria de Lourdes',
            poloId: 'polo-1',
            poloName: 'Polo Regional 1 (Norte)',
            itemId: 'inf-tomadas',
            itemTitle: 'Tampas de tomada protegidas nas salas e áreas de circulação infantil',
            category: 'Segurança Elétrica e Predial',
            quantity: '200 tampas protetoras',
            priority: 'alta',
            description: 'Lote padronizado de 200 protetores de tomada para salas e corredores.',
            status: 'em_cotacao',
            requestedBy: 'Gestão UE · Maria de Lourdes',
            createdAt: '2026-11-12',
            updatedAt: '2026-11-16',
            history: [
              { status: 'recebido', note: 'Protocolado pela unidade escolar.', at: '2026-11-12', by: 'Gestão UE' },
              { status: 'em_cotacao', note: 'Incluído no pregão centralizado da SEMED.', at: '2026-11-16', by: 'Rafael · Suprimentos SEMED' }
            ]
          },
          {
            id: 'dem-002',
            escolaId: 'ue-2',
            schoolName: 'EMEI Pequeno Príncipe',
            poloId: 'polo-1',
            poloName: 'Polo Regional 1 (Norte)',
            itemId: 'inf-pias-vasos',
            itemTitle: 'Pias e vasos sanitários na altura da criança em pleno funcionamento',
            category: 'Higiene e Acessibilidade Infantil',
            quantity: '2 pias e 2 vasos infantis',
            priority: 'alta',
            description: 'Substituição de louças sanitárias inadequadas à altura da Creche.',
            status: 'recebido',
            requestedBy: 'Gestão UE · Pequeno Príncipe',
            createdAt: '2026-11-15',
            updatedAt: '2026-11-15',
            history: [
              { status: 'recebido', note: 'Recebido na fila do Setor de Suprimentos (SEMED).', at: '2026-11-15', by: 'Gestão UE' }
            ]
          },
          {
            id: 'dem-003',
            escolaId: 'ue-3',
            schoolName: 'CEI Vovó Zezé',
            poloId: 'polo-2',
            poloName: 'Polo Regional 2 (Sul)',
            itemId: 'inf-brinquedos',
            itemTitle: 'Brinquedos higienizados, seguros e em quantidade proporcional às crianças',
            category: 'Salas, Conforto e Insumos',
            quantity: '4 kits lúdicos',
            priority: 'media',
            description: 'Reposição de acervos seguros para salas da Zona Rural.',
            status: 'em_distribuicao',
            requestedBy: 'Gestão UE · Vovó Zezé',
            createdAt: '2026-11-14',
            updatedAt: '2026-11-18',
            history: [
              { status: 'recebido', note: 'Solicitado pela UE.', at: '2026-11-14', by: 'Gestão UE' },
              { status: 'em_cotacao', note: 'Empenhado pelo setor de compras.', at: '2026-11-15', by: 'Rafael · Suprimentos SEMED' },
              { status: 'em_distribuicao', note: 'Em rota logística para o Polo Sul.', at: '2026-11-18', by: 'Rafael · Suprimentos SEMED' }
            ]
          }
        ];
      }

      if (typeof syncUnitCharacterizationFromClasses === 'function') {
        syncUnitCharacterizationFromClasses();
      }
      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      saveState();
      renderHomeScreen();
      showToast('Dados do SerTão Criança recarregados!');
    }

    function resetDataPrompt() {
      appState.observations = [];
      appState.currentObs = null;
      appState.notes = [];
      appState.sampleObsSeedVersion = SAMPLE_OBSERVATIONS_SEED_VERSION;
      if (typeof syncUnitCharacterizationFromClasses === 'function') {
        syncUnitCharacterizationFromClasses();
      }
      if (typeof ensureRelationalIdsIntegrity === 'function') {
        ensureRelationalIdsIntegrity();
      }
      saveState();
      renderHomeScreen();
      showToast('Banco de dados local reinicializado.');
    }

    function confirmRestoreSandboxData() {
      if (!confirm('Deseja restaurar os dados iniciais de demonstração e homologação? Todas as alterações locais da rodada de testes serão reiniciadas para o padrão de fábrica.')) {
        return false;
      }
      const activeUserKey = appState.currentUserKey;
      seedSampleData();
      if (activeUserKey) {
        appState.currentUserKey = activeUserKey;
        saveState();
      }
      if (typeof applyUserRoleUI === 'function') applyUserRoleUI();
      if (typeof closeProfileModal === 'function') closeProfileModal();
      if (typeof navigateToTab === 'function') navigateToTab('home');
      showToast('Dados de teste e homologação restaurados ao estado inicial!');
      return true;
    }

