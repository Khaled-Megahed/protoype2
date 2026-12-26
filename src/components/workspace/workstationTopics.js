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
        ar: 'المكدس (Stack)',
        en: 'Stack (LIFO)',
        fullAr: 'المكدس (Stack — LIFO)',
        fullEn: 'Stack (LIFO)',
        time: 'O(1)',
        space: 'O(n)',
        keywords: 'stack lifo push pop peek memory ram heap مكدس',
      },
      {
        id: 'queue',
        icon: ListOrdered,
        ar: 'الطابور (Queue)',
        en: 'Queue (FIFO)',
        fullAr: 'الطابور (Queue — FIFO)',
        fullEn: 'Queue (FIFO)',
        time: 'O(1)',
        space: 'O(n)',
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
        ar: 'البحث الخطي',
        en: 'Linear Search',
        fullAr: 'البحث الخطي — Linear Search O(n)',
        fullEn: 'Linear Search (O(n))',
        time: 'O(n)',
        space: 'O(1)',
        keywords: 'linear search sequential unsorted scan array بحث خطي',
      },
      {
        id: 'binary-search',
        icon: Sparkles,
        ar: 'البحث الثنائي',
        en: 'Binary Search',
        fullAr: 'البحث الثنائي — Binary Search O(log n)',
        fullEn: 'Binary Search (O(log n))',
        time: 'O(log n)',
        space: 'O(1)',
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
        ar: 'جدولة المعالج (CPU)',
        en: 'CPU Scheduling',
        fullAr: 'جدولة المعالج (FCFS / Round Robin)',
        fullEn: 'CPU Scheduling (FCFS / Round Robin)',
        time: 'O(n)',
        space: 'O(n)',
        keywords: 'cpu scheduling fcfs round robin quantum gantt pcb معالج جدولة',
      },
    ],
  },
];

export const WORKSTATION_COMPARISONS = [
  {
    id: 'compare-search',
    icon: Scale,
    groupId: 'algorithms',
    ar: 'الخطي ضد الثنائي',
    en: 'Linear vs Binary Search',
    fullAr: 'مقارنة: البحث الخطي ضد البحث الثنائي',
    fullEn: 'Compare: Linear vs Binary Search',
    descAr: 'نفس المصفوفة والهدف • عدّاد المقارنات والتسريع',
    descEn: 'Same array & target • comparison race & speedup',
    time: 'O(n) vs O(log n)',
    space: 'O(1)',
    keywords: 'compare linear binary search race speed مقارنة بحث خطي ثنائي',
  },
  {
    id: 'compare-ds',
    icon: Columns2,
    groupId: 'data-structures',
    ar: 'المكدس ضد الطابور',
    en: 'Stack vs Queue',
    fullAr: 'مقارنة: المكدس (LIFO) ضد الطابور (FIFO)',
    fullEn: 'Compare: Stack (LIFO) vs Queue (FIFO)',
    descAr: 'نفس العناصر المدخلة • مقارنة ترتيب الخروج',
    descEn: 'Same inputs • compare exit order live',
    time: 'O(1)',
    space: 'O(n)',
    keywords: 'compare stack queue lifo fifo مقارنة مكدس طابور',
  },
  {
    id: 'compare-cpu',
    icon: Columns2,
    groupId: 'systems',
    ar: 'FCFS ضد Round Robin',
    en: 'FCFS vs Round Robin',
    fullAr: 'مقارنة: FCFS ضد Round Robin',
    fullEn: 'Compare: FCFS vs Round Robin',
    descAr: 'نفس العمليات • Gantt ومعدل الانتظار والتبديل',
    descEn: 'Same processes • Gantt, Avg Wait & switches',
    time: 'O(n)',
    space: 'O(n)',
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
