    // --- 1. REPOSITORY OF RUBRICS AND DIMENSIONS ---
    const DEFAULT_SECTIONS_TEACHER = [
  {
    key: 'estrategias',
    title: 'Estratégias Didáticas',
    subSections: [
      {
        id: '1.1',
        title: 'Ampliação de Repertório/ - Conecta a atividade às situações reais.',
        criteria: [
          { id: '1.1.1', text: 'Realiza leitura ou contação de histórias.' },
          { id: '1.1.2', text: 'Faz uso de perguntas abertas para instigar a curiosidade, o pensamento, o diálogo, e a formulação de hipóteses pelas crianças?' },
          { id: '1.1.3', text: 'Utiliza materiais adequados ao tema e/ou à faixa etária.' },
          { id: '1.1.4', text: 'Utiliza abordagem lúdica (brincadeiras, jogos, cantigas) promovendo aprendizagens.' },
          { id: '1.1.5', text: 'Busca envolver todas ou a maior parte das crianças, citando nomes, chamando para participar, incluindo-as nas decisões.' },
          { id: '1.1.6', text: 'Apresenta conteúdos novos conectando com o cotidiano/ realidade de vida das crianças fora da Unidade Escolar.' }
        ]
      },
      {
        id: '1.2',
        title: 'Brincadeira',
        criteria: [
          { id: '1.2.1', text: 'Brincadeira livre: organiza previamente materiais, tempos e espaços destinados a essa vivência.' },
          { id: '1.2.2', text: 'Brincadeira livre: observa e acompanha as escolhas das crianças, intervindo com mediações sutis para ampliar a aprendizagem, realizando escuta ativa das crianças' },
          { id: '1.2.3', text: 'Brincadeira dirigida e jogos: professor organiza as brincadeiras mediando as ações com clareza permitindo a interação entre as crianças favorecendo o alcance dos objetivos propostos, realizando escuta ativa das crianças' }
        ]
      },
      {
        id: '1.3',
        title: 'Tipos de Práticas Pedagógicas',
        criteria: [
          { id: '1.3.1', text: 'Práticas que promovem expressão e comunicação (práticas relacionadas à oralidade, leitura, registros gráficos - desenhos, garatujas, letras, palavras, nome, textos coletivos, etc.)' },
          { id: '1.3.2', text: 'Práticas que promovem autonomia, autocuidado, autoconfiança' },
          { id: '1.3.3', text: 'Práticas que promovem imaginação, investigação, transformações e criação (práticas relacionadas à contagem oral, relações de quantidade, levantamento de hipóteses, registros numéricos, etc.)' },
          { id: '1.3.4', text: 'Práticas que promovem socialização: empatia, cooperação e autorregulação' }
        ]
      }
    ]
  },
  {
    key: 'gestao_grupo',
    title: 'Gestão do Grupo',
    subSections: [
      {
        id: '2.1',
        title: 'Tempo e Rotina',
        criteria: [
          { id: '2.1.1', text: 'A rotina diária do professor (impressa ou afixada) contempla a prática da leitura e/ou contação de história.' },
          { id: '2.1.2', text: 'Alterna entre momentos coletivos e individuais com fluidez.' },
          { id: '2.1.3', text: 'Garante tempo de qualidade para interações entre crianças.' },
          { id: '2.1.4', text: 'Evita tempos de espera; propõe atividades paralelas durante atendimentos individuais.' },
          { id: '2.1.5', text: 'Durante a rotina, o ritmo das crianças é respeitado — evita acelerar, interromper ou conter.' },
          { id: '2.1.6', text: 'A área externa é utilizada pelo menos por 30 minutos. (Aqui fazer observação das UE que contém apenas uma área externa)' },
          { id: '2.1.7', text: 'As crianças não são deixadas sozinhas por mais de 5 minutos.' }
        ]
      },
      {
        id: '2.2',
        title: 'Espaço',
        criteria: [
          { id: '2.2.1', text: 'Organizar agrupamentos variados (duplas, trios, grandes grupos)' },
          { id: '2.2.2', text: 'Propõe atividades na área externa com organização e segurança para exploração ativa e segura e por pelo menos 30 minutos' }
        ]
      },
      {
        id: '2.3',
        title: 'Materiais',
        criteria: [
          { id: '2.3.1', text: 'Permite acesso livre aos materiais para criação e brincadeira.' },
          { id: '2.3.2', text: 'Seleciona os materiais de acordo com a proposta e faixa etária — a maioria das crianças consegue usar com autonomia.' },
          { id: '2.3.3', text: 'Há cartazes/painéis na parede na altura das crianças com intenção de retomar rotinas, registros e combinados feitos com elas. (Rotina, Calendário, Chamadinha, Palavras do Cotidiano, Alfabetos, Números)' },
          { id: '2.3.4', text: 'Os materiais estão acessíveis às crianças e são utilizados com intenção pedagógica (riscadores, pinceis, tintas, materiais não estruturados, brinquedos, blocos lógicos, alfabetos e números móveis), de forma variada, e favorecem a criação por parte das crianças.' },
          { id: '2.3.5', text: 'Nível de Predominância de Materiais', type: 'material_level' },
          { id: '2.3.6', text: 'Tipo de Material Predominante', type: 'material_type' }
        ]
      }
    ]
  },
  {
    key: 'mediacao_individual',
    title: 'Mediação Individual',
    subSections: [
      {
        id: '3',
        title: 'Mediação Individual',
        criteria: [
          { id: '3.1', text: 'Propõe estratégias para apoiar a criança que não consegue realizar a atividade.' },
          { id: '3.2', text: 'Estimula a autoconfiança e autonomia para realizar a atividade sem antecipar soluções.' },
          { id: '3.3', text: 'Atende com sensibilidade crianças com deficiência.' },
          { id: '3.4', text: 'Usa cantinhos ou pequenos grupos para mediação individualizada.' },
          { id: '3.5', text: 'Dar feedback para as produções individuais das crianças estimulando a autoconfiança e a autonomia.' }
        ]
      }
    ]
  },
  {
    key: 'respeito_integridade',
    title: 'Respeito e Proteção à Integridade',
    subSections: [
      {
        id: '4.1',
        title: 'Interações Verbais e Físicas',
        scaleType: 'binary',
        positiveValue: 'no',
        criteria: [
          { id: '4.1.1', text: 'Realiza interações verbais negativas.', scaleType: 'binary', positiveValue: 'no' },
          { id: '4.1.2', text: 'Utiliza interações físicas inadequadas.', scaleType: 'binary', positiveValue: 'no' }
        ]
      },
      {
        id: '4.2',
        title: 'Questões Étnico-raciais e de Gênero',
        scaleType: 'binary',
        positiveValue: 'yes',
        criteria: [
          { id: '4.2.1', text: 'Respeita a diversidade étnico-racial: Não faz estigmatização ou ofensas.', scaleType: 'binary', positiveValue: 'yes' },
          { id: '4.2.2', text: 'Respeita a diversidade de gênero: Não faz estigmatização ou ofensas.', scaleType: 'binary', positiveValue: 'yes' },
          { id: '4.2.3', text: 'Respeita pessoas com deficiência: Não faz estigmatização ou ofensas.', scaleType: 'binary', positiveValue: 'yes' },
          { id: '4.2.4', text: 'Promove discussões e reflexões que fortalecem o respeito às diferenças, a empatia e o pensamento crítico, reconduzindo de forma educativa e acolhedora comportamentos discriminatórios e incentivando atitudes respeitosas', scaleType: 'binary', positiveValue: 'yes' }
        ]
      },
      {
        id: '4.3',
        title: 'Gestão de Conflitos',
        criteria: [
          { id: '4.3.1', text: 'Percebe conflitos e escuta com empatia (abaixa na altura da criança, chama pelo nome, olha nos olhos).' },
          { id: '4.3.2', text: 'Nomeia sentimentos e busca compreender as necessidades das crianças.' },
          { id: '4.3.3', text: 'Oferece mediações respeitosas e construtivas.' }
        ]
      },
      {
        id: '4.4',
        title: 'Segurança Física da Criança',
        criteria: [
          { id: '4.4.1', text: 'Verifica o espaço antes da chegada das crianças, retirando ou (re)posicionando objetos perigosos ou inadequados. (Tapetes, cadeiras e brinquedos de forma a evitar tropeços e escorregões.) Tapetes soltos, cadeiras quebradas, móveis com quinas expostas, ou pequenos demais, tesoura muito afiada, fios elétricos aparentes, pisos molhados, brinquedos e materiais utilizados sejam adequados à faixa etária),' },
          { id: '4.4.2', text: 'Interrompe prontamente situações de risco físico, como empurrões, quedas ou uso indevido de brinquedos.' },
          { id: '4.4.3', text: 'Oferece ajuda durante a alimentação e troca, com cuidado e atenção individualizada.' }
        ]
      }
    ]
  },
  {
    key: 'gestao_cuidados',
    title: 'Gestão dos Cuidados e Promoção da Autonomia',
    subSections: [
      {
        id: '5',
        title: 'Gestão dos Cuidados',
        criteria: [
          { id: '5.1', text: 'Há acompanhamento adulto nos momentos de cuidado e transição entre espaços e ações.' },
          { id: '5.2', text: 'Incentiva práticas de higiene com apoio e orientação (ex: lavar as mãos antes das refeições).' },
          { id: '5.3', text: 'Estimula que as crianças organizem pertences, limpem-se e sirvam-se quando possível.' }
        ]
      }
    ]
  }
];

const DEFAULT_SECTIONS_COORDINATOR = [
  {
    key: 'planejamento',
    title: 'Acompanhamento do planejamento didático pedagógico',
    subSections: [
      {
        id: '1',
        title: 'Gestão do Planejamento',
        criteria: [
          { id: '1.1', text: 'Realiza acompanhamento da construção dos planos de aula dos professores?' },
          { id: '1.2', text: 'Realiza feedbacks pedagógicos sobre os planos de aula?' },
          { id: '1.3', text: 'Acompanha a execução das propostas previstas nos planos de aula?' },
          { id: '1.4', text: 'Identifica avanços na prática docente a partir das feedbacks realizadas?' }
        ]
      }
    ]
  },
  {
    key: 'pratica_docente',
    title: 'Acompanhamento da prática docente',
    subSections: [
      {
        id: '2',
        title: 'Acompanhamento',
        criteria: [
          { id: '2.1', text: 'Consegue acompanhar quantas turmas por mês?', scaleType: 'coverage_quantity' },
          { id: '2.2', text: 'Realiza devolutivas individuais aos professores?' },
          { id: '2.3', text: 'Propõe estratégias para o fortalecimento da prática pedagógica diante das dificuldades identificadas' },
          { id: '2.4', text: 'Utiliza quais estratégias para apoiar professores com maiores dificuldades?', type: 'open_text', excludeFromScore: true },
          {
            id: '2.5',
            text: 'O que você costuma observar quando visita as turmas? Marque todas as opções que se aplicam:',
            type: 'checklist',
            excludeFromScore: true,
            hasOtherInput: true,
            options: [
              'Mediações docentes intencionais e qualificadas, considerando as necessidades, interesses e possibilidades das crianças.',
              'Práticas permanentes sendo realizadas de forma significativa e com intencionalidade pedagógica.',
              'Mediação docente durante os momentos de alimentação, favorecendo autonomia, interação e experiências de aprendizagem.',
              'Tempo de espera reduzido e organizado, evitando períodos prolongados sem participação ou envolvimento das crianças.',
              'Diversidade de oportunidades de aprendizagem, contemplando diferentes experiências, linguagens e formas de expressão',
              'Interações entre crianças e adultos, com incentivo à participação, escuta e protagonismo das crianças.',
              'Organização dos espaços, favorecendo autonomia, exploração, interação e aprendizagem.',
              'Cantinhos de aprendizagem disponíveis e organizados (cantinho de leitura, materiais macios, jogos, faz de conta, entre outros).',
              'Riscadores e materiais gráficos disponíveis e acessíveis às crianças.',
              'Produções e construções das crianças expostas e valorizadas nos espaços da turma.',
              'Outros'
            ]
          }
        ]
      }
    ]
  },
  {
    key: 'formacoes',
    title: 'Implementação das formações',
    subSections: [
      {
        id: '3',
        title: 'Formações',
        criteria: [
          { id: '3.1', text: 'Identifica no acompanhamento do trabalho docente, a implementação das orientações formativas desenvolvidas (mês)?' },
          { id: '3.1.1', text: 'Como você identifica isso?', type: 'open_text', excludeFromScore: true },
          { id: '3.2', text: 'Incentiva a socialização de boas práticas?' }
        ]
      }
    ]
  },
  {
    key: 'qualificacao',
    title: 'Qualificação das práticas',
    subtitle: 'Durante o acompanhamento, o coordenador orienta os professores quanto a:',
    subSections: [
      {
        id: '4',
        title: 'Orientações',
        subtitle: 'Durante o acompanhamento, o coordenador orienta os professores quanto a:',
        criteria: [
          { id: '4.1', text: 'Organização da rotina' },
          { id: '4.2', text: 'Brincadeiras e interações' },
          { id: '4.3', text: 'Documentação pedagógica' }
        ]
      }
    ]
  },
  {
    key: 'acolhimento',
    title: 'Acolhimento e bem-estar das crianças',
    subSections: [
      {
        id: '5',
        title: 'Bem-estar',
        criteria: [
          { id: '5.1', text: 'Há planejamento e organização intencional para a chegada e a recepção das crianças e de suas famílias?' },
          { id: '5.2', text: 'É observado relações afetivas e respeitosas entre adultos e crianças?' }
        ]
      }
    ]
  },
  {
    key: 'ambientes_externos',
    title: 'Observação dos ambientes externos',
    subtitle: 'A partir da visita realizada',
    subSections: [
      {
        id: '6',
        title: 'Ambientes',
        subtitle: 'A partir da visita realizada',
        criteria: [
          { id: '6.1', text: 'Produções feitas pelas crianças estão expostas em diversos espaços das UEs?' },
          { id: '6.2', text: 'Cardápio disponível a altura da criança?' },
          { id: '6.3', text: 'Existem condições materiais que coloquem a segurança da criança em risco?', scaleType: 'binary', positiveValue: 'no' }
        ]
      }
    ]
  },
  {
    key: 'relacao',
    title: 'Relação coordenação/professores',
    subtitle: 'A partir da visita realizada',
    subSections: [
      {
        id: '7',
        title: 'Relação',
        subtitle: 'A partir da visita realizada',
        criteria: [
          { id: '7.1', text: 'Disponibilidade para apoiar os professores' },
          { id: '7.2', text: 'Escuta ativa' },
          { id: '7.3', text: 'Postura colaborativa' },
          { id: '7.4', text: 'Clareza nas orientações' },
          { id: '7.5', text: 'Incentivo à autonomia docente' }
        ]
      }
    ]
  }
];
function getActiveSections(obs) {
  if (!obs) return appState.activeSectionsTeacher || DEFAULT_SECTIONS_TEACHER;
  return obs.evaluatedType === "coordenador" ? (appState.activeSectionsCoordinator || DEFAULT_SECTIONS_COORDINATOR) : (appState.activeSectionsTeacher || DEFAULT_SECTIONS_TEACHER);
}

function isSpecialMaterialCriterion(crit) {
  if (!crit) return false;
  return crit.type === 'material_level' || crit.type === 'material_type' || crit.id === '2.3.5' || crit.id === '2.3.6';
}

// Faixas calibradas para consistência pura (sem 50% de Parcial na pontuação)
const CONSISTENCY_THRESHOLDS = {
  strong: 75,
  attention: 50
};

/**
 * Classifica um percentual de consistência nas faixas semânticas vigentes.
 */
function getConsistencyBand(pct) {
  if (pct === null || pct === undefined || Number.isNaN(Number(pct))) {
    return {
      key: 'none',
      color: 'var(--text-secondary)',
      mutedColor: 'var(--ink-muted)',
      inkColor: 'var(--ink-muted)',
      bgColor: 'var(--bg-surface-subtle)',
      borderColor: 'var(--border-rule)',
      pillClass: 'pill-neutral',
      label: 'Sem Observações Finalizadas',
      severity: 'stable'
    };
  }
  const num = Number(pct);
  if (num >= CONSISTENCY_THRESHOLDS.strong) {
    return {
      key: 'strong',
      color: 'var(--green)',
      mutedColor: 'var(--green)',
      inkColor: 'var(--sem-green-ink)',
      bgColor: 'var(--sem-green-bg)',
      borderColor: 'var(--sem-green-border)',
      pillClass: 'pill-green',
      label: 'Consistência Forte',
      severity: 'stable'
    };
  }
  if (num >= CONSISTENCY_THRESHOLDS.attention) {
    return {
      key: 'attention',
      color: 'var(--yellow)',
      mutedColor: 'var(--yellow)',
      inkColor: 'var(--sem-amber-ink)',
      bgColor: 'var(--sem-amber-bg)',
      borderColor: 'var(--sem-amber-border)',
      pillClass: 'pill-amber',
      label: 'Atenção Necessária',
      severity: 'warning'
    };
  }
  return {
    key: 'alert',
    color: 'var(--red)',
    mutedColor: 'var(--red)',
    inkColor: 'var(--sem-red-ink)',
    bgColor: 'var(--sem-red-bg)',
    borderColor: 'var(--sem-red-border)',
    pillClass: 'pill-red',
    label: 'Alerta de Fragilidade',
    severity: 'critical'
  };
}

/**
 * Resolve a configuração de escala de um critério (4 níveis padrão, binário Sim/Não/N/A, cobertura Todas/Maioria/Minoria ou qualitativo).
 */
function getCriterionScaleConfig(critOrId) {
  const id = typeof critOrId === 'string' ? critOrId : (critOrId && critOrId.id ? String(critOrId.id) : '');
  const critType = (typeof critOrId === 'object' && critOrId && critOrId.type) ? critOrId.type : null;
  const scaleType = (typeof critOrId === 'object' && critOrId && critOrId.scaleType) ? critOrId.scaleType : null;
  const positiveFromObj = (typeof critOrId === 'object' && critOrId && critOrId.positiveValue) ? critOrId.positiveValue : null;

  if (critType === 'open_text' || critType === 'checklist') {
    return {
      isBinary: false,
      isQualitative: true,
      scaleType: critType,
      positiveValue: null,
      negativeValue: null
    };
  }

  if (scaleType === 'coverage_quantity') {
    return {
      isBinary: false,
      isQualitative: false,
      scaleType: 'coverage_quantity',
      positiveValue: 'todas',
      negativeValue: 'minoria',
      options: [
        { value: 'todas', label: 'Todas', shortLabel: 'Todas', canonical: 'consistent', badgeClass: 'is-consistent' },
        { value: 'maioria', label: 'Maioria', shortLabel: 'Maioria', canonical: 'partial', badgeClass: 'is-partial' },
        { value: 'minoria', label: 'Minoria', shortLabel: 'Minoria', canonical: 'not_done', badgeClass: 'is-notdone' },
        { value: 'na', label: 'Não se Aplica', shortLabel: 'N/A', canonical: 'na', badgeClass: 'is-na' }
      ]
    };
  }

  if (scaleType === 'binary' || id.startsWith('4.1.') || id.startsWith('4.2.')) {
    const positiveValue = positiveFromObj || (id.startsWith('4.1.') ? 'no' : 'yes');
    return {
      isBinary: true,
      isQualitative: false,
      scaleType: 'binary',
      positiveValue,
      negativeValue: positiveValue === 'yes' ? 'no' : 'yes'
    };
  }
  return {
    isBinary: false,
    isQualitative: false,
    scaleType: 'standard',
    positiveValue: 'consistent',
    negativeValue: 'not_done'
  };
}

/**
 * Normaliza qualquer resposta bruta ('consistent', 'partial', 'not_done', 'yes', 'no', 'todas', 'maioria', 'minoria', 'na')
 * para a categoria canônica de pontuação ('consistent' | 'partial' | 'not_done' | 'na' | null).
 */
function normalizeResponseToCanonicalCategory(rawVal, critOrId) {
  if (!rawVal) return null;
  const cfg = getCriterionScaleConfig(critOrId);
  if (cfg.isQualitative) return null;

  const val = String(rawVal).trim();
  if (!val) return null;
  if (val === 'na' || val === 'nao_observado') return 'na';

  if (cfg.scaleType === 'coverage_quantity') {
    const lower = val.toLowerCase();
    if (lower === 'todas' || lower === 'all' || lower === 'consistent') return 'consistent';
    if (lower === 'maioria' || lower === 'majority' || lower === 'partial') return 'partial';
    if (lower === 'minoria' || lower === 'minority' || lower === 'not_done') return 'not_done';
    return null;
  }

  if (cfg.isBinary) {
    if (val === 'yes') return cfg.positiveValue === 'yes' ? 'consistent' : 'not_done';
    if (val === 'no') return cfg.positiveValue === 'no' ? 'consistent' : 'not_done';
    // Retrocompatibilidade com registros legados
    if (val === 'consistent' || val === 'partial' || val === 'not_done') return val;
    return null;
  }

  if (val === 'consistent' || val === 'yes') return 'consistent';
  if (val === 'partial') return 'partial';
  if (val === 'not_done' || val === 'no') return 'not_done';
  return null;
}

/**
 * Retorna rótulos e classes visuais para exibição de uma resposta individual.
 */
function formatCriterionResponseMeta(rawVal, critOrId, isCoordinator = false) {
  const cfg = getCriterionScaleConfig(critOrId);
  const canonical = normalizeResponseToCanonicalCategory(rawVal, critOrId);

  if (!rawVal || !canonical) {
    return {
      label: 'Sem resposta',
      shortLabel: '—',
      badgeClass: 'is-empty',
      canonicalCategory: null,
      isBinary: cfg.isBinary,
      scaleType: cfg.scaleType
    };
  }

  if (canonical === 'na') {
    return {
      label: 'Não se Aplica',
      shortLabel: 'N/A',
      badgeClass: 'is-na',
      canonicalCategory: 'na',
      isBinary: cfg.isBinary,
      scaleType: cfg.scaleType
    };
  }

  if (cfg.scaleType === 'coverage_quantity') {
    if (canonical === 'consistent') {
      return {
        label: 'Todas',
        shortLabel: 'Todas',
        badgeClass: 'is-consistent',
        canonicalCategory: 'consistent',
        isBinary: false,
        scaleType: 'coverage_quantity'
      };
    }
    if (canonical === 'partial') {
      return {
        label: 'Maioria',
        shortLabel: 'Maioria',
        badgeClass: 'is-partial',
        canonicalCategory: 'partial',
        isBinary: false,
        scaleType: 'coverage_quantity'
      };
    }
    return {
      label: 'Minoria',
      shortLabel: 'Minoria',
      badgeClass: 'is-notdone',
      canonicalCategory: 'not_done',
      isBinary: false,
      scaleType: 'coverage_quantity'
    };
  }

  if (cfg.isBinary) {
    if (rawVal === 'yes') {
      return {
        label: 'Sim',
        shortLabel: 'Sim',
        badgeClass: cfg.positiveValue === 'yes' ? 'is-consistent' : 'is-notdone',
        canonicalCategory: canonical,
        isBinary: true,
        scaleType: 'binary'
      };
    }
    if (rawVal === 'no') {
      return {
        label: 'Não',
        shortLabel: 'Não',
        badgeClass: cfg.positiveValue === 'no' ? 'is-consistent' : 'is-notdone',
        canonicalCategory: canonical,
        isBinary: true,
        scaleType: 'binary'
      };
    }
  }

  if (canonical === 'consistent') {
    return {
      label: isCoordinator ? 'Sim / Consistente' : 'Consistente',
      shortLabel: 'Consist.',
      badgeClass: 'is-consistent',
      canonicalCategory: 'consistent',
      isBinary: cfg.isBinary,
      scaleType: cfg.scaleType
    };
  }
  if (canonical === 'partial') {
    return {
      label: 'Parcial',
      shortLabel: 'Parcial',
      badgeClass: 'is-partial',
      canonicalCategory: 'partial',
      isBinary: cfg.isBinary,
      scaleType: cfg.scaleType
    };
  }
  return {
    label: isCoordinator ? 'Não / Não Realizado' : 'Não Realizado',
    shortLabel: 'Não realiz.',
    badgeClass: 'is-notdone',
    canonicalCategory: 'not_done',
    isBinary: cfg.isBinary,
    scaleType: cfg.scaleType
  };
}

// Mantido vazio para compatibilidade com referências existentes na UI após alinhamento 100% aos PDFs oficiais.
const ANTI_MECHANISM_GUIDANCE = {};

    const SYNTHESIS_LEVELS = [
      { level: 1, title: 'Uso exclusivo de folhas com propostas pré-prontas', desc: 'O professor utiliza apenas xerox com atividades estruturadas (ligue, pinte, complete etc.). Não há variação de material ao longo do tempo.' },
      { level: 2, title: 'Uso predominante de folhas com propostas pré-prontas', desc: 'A maior parte do tempo é dedicada a propostas em folhas estruturadas, mesmo que haja algum momento pontual de produção livre.' },
      { level: 3, title: 'Uso de materiais não estruturados para produções individuais', desc: 'O professor propõe com regularidade produções em que a criança escolhe materiais como papéis diversos, lápis de cor, tintas, colagens, etc.' },
      { level: 4, title: 'Uso de materiais bidimensionais e tridimensionais com intencionalidade', desc: 'A criança tem tempo significativo de acesso a argila, massinha, tecidos, madeira, carvão, giz, tintas etc., para explorar formas de expressão variadas.' }
    ];

    const SYNTHESIS_MATERIALS = [
      'Folhas pré-prontas (xerox)',
      'Materiais bidimensionais (papel, lápis, tinta etc.)',
      'Materiais tridimensionais (argila, massinha, etc.)',
      'Combinação equilibrada de diferentes materiais'
    ];

    const SYNTHESIS_ORGANIZATION = [
      'Plano de Aula, com adaptação ao contexto',
      'Não seguiu o Plano de Aula'
    ];

    // Base Única de Usuários (Autenticação + Perfil)
    let USERS_DB = {
      bruno: {
        id: 'bruno',
        email: 'bruno.silva@lepes.org',
        password: '123456',
        name: 'Bruno Silva',
        roleKey: 'nucleo_ei',
        roleTitle: 'Administrador do Sistema (Núcleo de EI)',
        avatarText: 'BS',
        school: 'Geral',
        supervisor: 'Nenhum'
      },
      mariana: {
        id: 'mariana',
        email: 'mariana@teste.com',
        password: '123456',
        name: 'Mariana Ferreira',
        roleKey: 'coordenador',
        roleTitle: 'Coordenação Pedagógica',
        avatarText: 'CP',
        school: 'CEI Professora Maria de Lourdes',
        supervisor: 'Clarice Barbosa'
      },
      clarice: {
        id: 'clarice',
        email: 'clarice@teste.com',
        password: '123456',
        name: 'Clarice Barbosa',
        roleKey: 'formador',
        roleTitle: 'Formadora Pedagógica',
        avatarText: 'FP',
        school: 'Polo Regional 1 (Norte)',
        supervisor: 'Helena Martins'
      },
      beatriz: {
        id: 'beatriz',
        email: 'beatriz@teste.com',
        password: '123456',
        name: 'Beatriz Nogueira',
        roleKey: 'formador',
        roleTitle: 'Formadora Pedagógica',
        avatarText: 'BN',
        school: 'Polo Regional 2 (Sul)',
        supervisor: 'Helena Martins'
      },
      helena: {
        id: 'helena',
        email: 'helena@teste.com',
        password: '123456',
        name: 'Helena Martins',
        roleKey: 'nucleo_ei',
        roleTitle: 'Coordenadora do Núcleo de EI',
        avatarText: 'NE',
        school: 'Secretaria Municipal de Educação',
        supervisor: 'Secretário de Educação'
      },
      rodrigo: {
        id: 'rodrigo',
        email: 'rodrigo@teste.com',
        password: '123456',
        name: 'Rodrigo Toledo',
        roleKey: 'nucleo_ei',
        roleTitle: 'Núcleo de EI (Governança & Dados)',
        avatarText: 'NE',
        school: 'Núcleo de Educação Infantil',
        supervisor: 'Helena Martins'
      },
      coord_teste: {
        id: 'coord_teste',
        email: 'coordenador.teste@patos.pb',
        password: '123456',
        name: 'Coordenação Teste (Homologação)',
        roleKey: 'coordenador',
        roleTitle: 'Coordenação Pedagógica (Homologação)',
        avatarText: 'CH',
        school: 'CEI Professora Maria de Lourdes',
        supervisor: 'Clarice Barbosa',
        isSandbox: true
      },
      formador_teste: {
        id: 'formador_teste',
        email: 'formador.teste@patos.pb',
        password: '123456',
        name: 'Formadora Teste (Homologação)',
        roleKey: 'formador',
        roleTitle: 'Formadora Pedagógica (Homologação)',
        avatarText: 'FH',
        school: 'Polo Regional 1 (Norte)',
        supervisor: 'Helena Martins',
        isSandbox: true
      },
      nucleo_teste: {
        id: 'nucleo_teste',
        email: 'nucleo.teste@patos.pb',
        password: '123456',
        name: 'Núcleo EI Teste (Homologação)',
        roleKey: 'nucleo_ei',
        roleTitle: 'Coordenação do Núcleo de EI (Homologação)',
        avatarText: 'NH',
        school: 'Secretaria Municipal de Educação',
        supervisor: 'Secretário de Educação',
        isSandbox: true
      },
      gestor_teste: {
        id: 'gestor_teste',
        email: 'gestor.teste@patos.pb',
        password: '123456',
        name: 'Gestor Escolar Teste (Homologação)',
        roleKey: 'gestor',
        roleTitle: 'Gestor(a) Escolar',
        avatarText: 'GE',
        escolaId: 'ue-1',
        school: 'CEI Professora Maria de Lourdes',
        supervisor: 'Secretaria Municipal de Educação',
        isSandbox: true
      },
      rafael_suprimentos: {
        id: 'rafael_suprimentos',
        email: 'suprimentos.teste@patos.pb',
        password: '123456',
        name: 'Rafael · Suprimentos SEMED',
        roleKey: 'suprimentos',
        roleTitle: 'Setor de Suprimentos (SEMED)',
        avatarText: 'RS',
        school: 'Secretaria Municipal de Educação (SEMED)',
        supervisor: 'Helena Martins',
        isSandbox: true
      }
    };

    // Helper canônico global de resolução de perfil do Núcleo de Educação Infantil (Retrocompatível com 'tecnico')
    function isNucleoEI(user) {
      if (!user) return false;
      const key = typeof user === 'string' ? user : (user.roleKey || '');
      return key === 'nucleo_ei' || key === 'tecnico';
    }

    // Helper canônico global para identificação de turmas em Tempo Integral (Pilar 4)
    function isClassIntegral(target) {
      if (!target) return false;
      if (typeof target === 'string') {
        return target.toLowerCase().includes('integral');
      }
      const shiftStr = target.classShift || target.shift || target.name || '';
      return shiftStr.toLowerCase().includes('integral');
    }

