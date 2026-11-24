    // --- 3. SEED SAMPLE OBSERVATION DATA ---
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
      appState.notes = JSON.parse(JSON.stringify(INITIAL_NOTES));
      appState.schedules = JSON.parse(JSON.stringify(INITIAL_SCHEDULES));
      appState.observations = [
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
            '4.1.1': 'consistent', '4.1.2': 'consistent', '4.2.1': 'consistent', '4.2.4': 'partial', '4.3.1': 'partial', '4.4.1': 'consistent',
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
            '4.1.1': 'consistent', '4.1.2': 'consistent', '4.2.1': 'consistent', '4.2.4': 'consistent', '4.3.1': 'consistent', '4.4.1': 'consistent',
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
            '4.1.1': 'consistent', '4.1.2': 'consistent', '4.2.1': 'consistent', '4.2.4': 'consistent', '4.3.1': 'consistent', '4.4.1': 'consistent',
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
            '4.1.1': 'consistent', '4.1.2': 'consistent', '4.2.1': 'consistent', '4.2.4': 'consistent', '4.3.1': 'consistent', '4.4.1': 'consistent',
            '5.1': 'consistent', '5.2': 'consistent', '5.3': 'consistent'
          },
          criterionComments: {},
          photos: {},
          linkedNotes: ['Avanço na autonomia das crianças na hora da roda.']
        }
      ];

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

