export const ARENA_TOPICS = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'stack', ar: 'المكدس', en: 'Stack' },
  { id: 'queue', ar: 'الطابور', en: 'Queue' },
  { id: 'linear-search', ar: 'البحث الخطي', en: 'Linear Search' },
  { id: 'binary-search', ar: 'البحث الثنائي', en: 'Binary Search' },
  { id: 'memory', ar: 'الذاكرة', en: 'Memory' },
];

const EXTRA_TOPIC_LABELS = {
  simulation: { ar: 'محاكاة', en: 'Simulation' },
  strings: { ar: 'سلاسل نصية', en: 'Strings' },
  arrays: { ar: 'مصفوفات', en: 'Arrays' },
  'sliding-window': { ar: 'نافذة منزلقة', en: 'Sliding Window' },
  'data-structures': { ar: 'هياكل البيانات', en: 'Data Structures' },
};

const TOPIC_LABEL_MAP = {
  ...EXTRA_TOPIC_LABELS,
  ...Object.fromEntries(ARENA_TOPICS.map((t) => [t.id, t])),
};

const LESSON_LABEL_MAP = {
  stack: { ar: 'درس المكدس', en: 'Stack Lesson' },
  queue: { ar: 'درس الطابور', en: 'Queue Lesson' },
  'linear-search': { ar: 'درس البحث الخطي', en: 'Linear Search Lesson' },
  'binary-search': { ar: 'درس البحث الثنائي', en: 'Binary Search Lesson' },
  'ds-intro': { ar: 'مقدمة الهياكل', en: 'DS Intro' },
  'algo-intro': { ar: 'مقدمة الخوارزميات', en: 'Algorithms Intro' },
  'cpu-scheduling': { ar: 'جدولة المعالج', en: 'CPU Scheduling' },
};

export function getArenaTopicLabel(topicId, isAr) {
  const entry = TOPIC_LABEL_MAP[topicId];
  if (entry) return isAr ? entry.ar : entry.en;
  return String(topicId || '');
}

export function getArenaLessonLabel(lessonId, isAr) {
  const entry = LESSON_LABEL_MAP[lessonId];
  if (entry) return isAr ? entry.ar : entry.en;
  return String(lessonId || '');
}
