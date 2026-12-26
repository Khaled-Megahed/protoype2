/**
 * Single authoritative catalog of SIMULAR's 6 official structured curriculum tracks
 * (62 lessons total) and separate standalone interactive labs (e.g., CPU Scheduling).
 *
 * Imported strictly by lazy views & profile aggregation (never statically by App.jsx)
 * so the entry chunk remains well within the bundle budget.
 */

export const OFFICIAL_TRACKS = Object.freeze([
  {
    id: 'ds-intro',
    summaryKey: 'dsIntro',
    titleAr: 'هياكل البيانات: المقدمة الأساسية',
    titleEn: 'Data Structures: Foundations Intro',
    shortAr: 'مقدمة هياكل البيانات',
    shortEn: 'Data Structures Intro',
    bridgeAr: 'يربط مع: الذاكرة RAM، ADT، واختيار البنية الأنسب',
    bridgeEn: 'Bridges to: RAM, ADTs & structure selection',
  },
  {
    id: 'stack',
    summaryKey: 'stack',
    titleAr: 'هياكل البيانات: Stack (LIFO)',
    titleEn: 'Data Structures: Stack (LIFO)',
    shortAr: 'المكدس (Stack)',
    shortEn: 'Stack (LIFO)',
    bridgeAr: 'يربط مع: تحدي الأقواس المتوازنة',
    bridgeEn: 'Bridges to: Balanced Brackets',
  },
  {
    id: 'queue',
    summaryKey: 'queue',
    titleAr: 'هياكل البيانات: Queue (FIFO)',
    titleEn: 'Data Structures: Queue (FIFO)',
    shortAr: 'الطابور (Queue)',
    shortEn: 'Queue (FIFO)',
    bridgeAr: 'يربط مع: تحدي البطاطا الساخنة والذاكرة الدائرية',
    bridgeEn: 'Bridges to: Hot Potato & Circular Memory',
  },
  {
    id: 'algo-intro',
    summaryKey: 'algoIntro',
    titleAr: 'الخوارزميات: المقدمة الأساسية',
    titleEn: 'Algorithms: Foundations Intro',
    shortAr: 'مقدمة الخوارزميات',
    shortEn: 'Algorithms Intro',
    bridgeAr: 'يربط مع: عدّ الخطوات، Big-O، والحالات الحدّية',
    bridgeEn: 'Bridges to: Step counting, Big-O & edge cases',
  },
  {
    id: 'linear-search',
    summaryKey: 'linearSearch',
    titleAr: 'الخوارزميات: Linear Search',
    titleEn: 'Algorithms: Linear Search',
    shortAr: 'البحث الخطي',
    shortEn: 'Linear Search',
    bridgeAr: 'يربط مع: الفحص التسلسلي O(n) وتمهيد البحث الثنائي',
    bridgeEn: 'Bridges to: Sequential O(n) scan & Binary Search',
  },
  {
    id: 'binary-search',
    summaryKey: 'binarySearch',
    titleAr: 'الخوارزميات: Binary Search',
    titleEn: 'Algorithms: Binary Search',
    shortAr: 'البحث الثنائي',
    shortEn: 'Binary Search',
    bridgeAr: 'يربط مع: المصفوفات المرتبة O(log n)',
    bridgeEn: 'Bridges to: Sorted Arrays O(log n)',
  },
]);

export const STANDALONE_LABS = Object.freeze([
  {
    id: 'cpu-scheduling',
    kind: 'standalone-lab',
    subjectId: 'operating-systems',
    titleAr: 'جدولة المعالج (CPU Scheduling)',
    titleEn: 'CPU Scheduling: FCFS & Round Robin',
    bridgeAr: 'مختبر تفاعلي مستقل — يرتبط بطابور FIFO (Ready Queue)',
    bridgeEn: 'Standalone interactive lab — connects to FIFO Ready Queue',
  },
]);

/**
 * Maps the 6 official tracks against the trackProgress summary object.
 * Guarantees standalone labs never leak into the 6-track official curriculum list.
 */
export function getOfficialTracksWithProgress(tracksSummary = null) {
  return OFFICIAL_TRACKS.map((meta) => {
    const stats = tracksSummary?.[meta.summaryKey] || { completed: 0, total: 0, pct: 0 };
    const total = Number.isFinite(stats.total) ? stats.total : 0;
    const completed = Number.isFinite(stats.completed) ? stats.completed : 0;
    const pct = Number.isFinite(stats.pct) ? stats.pct : 0;
    const state =
      total > 0 && completed >= total
        ? 'completed'
        : completed > 0
        ? 'in-progress'
        : 'not-started';
    return {
      ...meta,
      completed,
      total,
      pct,
      state,
    };
  });
}

/**
 * Honest representation for standalone interactive labs (never 100% completion on visit
 * and never counted toward the 62 official curriculum lessons).
 */
export function getStandaloneLabStatus(labId, visitedStandalone = []) {
  const lab = STANDALONE_LABS.find((item) => item.id === labId);
  if (!lab) return null;
  const visited = Array.isArray(visitedStandalone) && visitedStandalone.includes(labId);
  return {
    ...lab,
    isStandalone: true,
    countsTowardOfficialTotal: false,
    visited,
    completionPct: null,
    statusAr: visited ? 'مختبر مستقل • تمت الزيارة' : 'متاح للاستكشاف',
    statusEn: visited ? 'Standalone Lab • Explored' : 'Available to Explore',
  };
}
