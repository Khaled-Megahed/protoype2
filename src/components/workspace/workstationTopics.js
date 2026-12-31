import { Columns2, Cpu, Layers, ListOrdered, Scale, Search, Sparkles } from 'lucide-react';

export const WORKSTATION_TOPIC_GROUPS = [
  {
    id: 'data-structures',
    ar: 'هياكل البيانات',
    en: 'Data Structures',
    items: [
      {
        id: 'stack',
        icon: Layers,
        ar: 'Stack',
        en: 'Stack',
        keywords: 'stack lifo push pop peek مكدس',
      },
      {
        id: 'queue',
        icon: ListOrdered,
        ar: 'Queue',
        en: 'Queue',
        keywords: 'queue fifo enqueue dequeue circular modulo طابور دائري',
      },
    ],
  },
  {
    id: 'algorithms',
    ar: 'الخوارزميات',
    en: 'Algorithms',
    items: [
      {
        id: 'linear-search',
        icon: Search,
        ar: 'Linear Search',
        en: 'Linear Search',
        keywords: 'linear search sequential unsorted scan array بحث خطي',
      },
      {
        id: 'binary-search',
        icon: Sparkles,
        ar: 'Binary Search',
        en: 'Binary Search',
        keywords: 'binary search sorted midpoint halving array بحث ثنائي',
      },
    ],
  },
  {
    id: 'systems',
    ar: 'نظم التشغيل',
    en: 'Operating Systems',
    items: [
      {
        id: 'cpu',
        icon: Cpu,
        ar: 'CPU Scheduling',
        en: 'CPU Scheduling',
        keywords: 'cpu scheduling fcfs round robin quantum gantt معالج جدولة',
      },
    ],
  },
];

export const WORKSTATION_COMPARISONS = [
  {
    id: 'compare-search',
    icon: Scale,
    groupId: 'algorithms',
    ar: 'Linear vs Binary Search',
    en: 'Linear vs Binary Search',
    keywords: 'compare linear binary search race speed مقارنة بحث خطي ثنائي',
  },
  {
    id: 'compare-ds',
    icon: Columns2,
    groupId: 'data-structures',
    ar: 'Stack vs Queue',
    en: 'Stack vs Queue',
    keywords: 'compare stack queue lifo fifo مقارنة مكدس طابور',
  },
  {
    id: 'compare-cpu',
    icon: Columns2,
    groupId: 'systems',
    ar: 'FCFS vs Round Robin',
    en: 'FCFS vs Round Robin',
    keywords: 'compare cpu fcfs round robin gantt quantum مقارنة معالج',
  },
];

export function findWorkstationItem(id) {
  for (const g of WORKSTATION_TOPIC_GROUPS) {
    const found = g.items.find((item) => item.id === id);
    if (found) {
      return { ...found, groupAr: g.ar, groupEn: g.en, isCompare: false };
    }
  }
  const cmp = WORKSTATION_COMPARISONS.find((item) => item.id === id);
  if (cmp) {
    return {
      ...cmp,
      groupAr: 'مقارنة',
      groupEn: 'Compare',
      isCompare: true,
    };
  }
  const fallback = WORKSTATION_TOPIC_GROUPS[0].items[0];
  return {
    ...fallback,
    groupAr: WORKSTATION_TOPIC_GROUPS[0].ar,
    groupEn: WORKSTATION_TOPIC_GROUPS[0].en,
    isCompare: false,
  };
}

export function getCompareModeForTopic(id) {
  if (id === 'linear-search' || id === 'binary-search') return 'compare-search';
  if (id === 'stack' || id === 'queue') return 'compare-ds';
  if (id === 'cpu') return 'compare-cpu';
  return null;
}

export function getDefaultSingleForCompare(id) {
  if (id === 'compare-search') return 'binary-search';
  if (id === 'compare-ds') return 'stack';
  if (id === 'compare-cpu') return 'cpu';
  return id;
}

const COMPARE_ENTITIES = {
  stack: { id: 'stack', label: 'Stack', tag: 'LIFO', icon: Layers, compareMode: 'compare-ds' },
  queue: { id: 'queue', label: 'Queue', tag: 'FIFO', icon: ListOrdered, compareMode: 'compare-ds' },
  'linear-search': { id: 'linear-search', label: 'Linear Search', tag: 'Sequential', icon: Search, compareMode: 'compare-search' },
  'binary-search': { id: 'binary-search', label: 'Binary Search', tag: 'Sorted', icon: Sparkles, compareMode: 'compare-search' },
  fcfs: { id: 'fcfs', label: 'FCFS', tag: 'FCFS', icon: Cpu, compareMode: 'compare-cpu' },
  rr: { id: 'rr', label: 'Round Robin', tag: 'Quantum', icon: Cpu, compareMode: 'compare-cpu' },
};

const COMPARE_MATRIX = {
  stack: ['queue'],
  queue: ['stack'],
  'linear-search': ['binary-search'],
  'binary-search': ['linear-search'],
  fcfs: ['rr'],
  rr: ['fcfs'],
};

/**
 * Derives context-aware comparison candidates strictly from the actually
 * supported Free Space comparison engine (never offers unsupported pairs).
 */
export function getComparisonContext(topicId, { cpuAlgo = 'rr', primarySide = null } = {}) {
  let primaryKey = null;
  let activeCandidateId = null;

  if (topicId === 'compare-ds') {
    primaryKey = primarySide === 'queue' ? 'queue' : 'stack';
    activeCandidateId = primaryKey === 'queue' ? 'stack' : 'queue';
  } else if (topicId === 'compare-search') {
    primaryKey = primarySide === 'binary-search' ? 'binary-search' : 'linear-search';
    activeCandidateId = primaryKey === 'binary-search' ? 'linear-search' : 'binary-search';
  } else if (topicId === 'compare-cpu') {
    primaryKey = primarySide === 'rr' ? 'rr' : 'fcfs';
    activeCandidateId = primaryKey === 'rr' ? 'fcfs' : 'rr';
  } else if (topicId === 'cpu') {
    primaryKey = cpuAlgo === 'fcfs' ? 'fcfs' : 'rr';
  } else if (COMPARE_MATRIX[topicId]) {
    primaryKey = topicId;
  }

  if (!primaryKey || !COMPARE_ENTITIES[primaryKey]) {
    return { primary: null, activeCandidateId: null, candidates: [] };
  }

  const candidateIds = COMPARE_MATRIX[primaryKey] || [];
  return {
    primary: COMPARE_ENTITIES[primaryKey],
    activeCandidateId,
    candidates: candidateIds.map((cid) => COMPARE_ENTITIES[cid]).filter(Boolean),
  };
}
