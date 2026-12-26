export const AVATAR_PRESETS = Object.freeze([
  { id: 'simo-owl', ar: 'سيمو البومة', en: 'Simo Owl', bg: '#1B4965', fg: '#FAF8F4', accent: '#B4843E' },
  { id: 'nile-compass', ar: 'بوصلة النيل', en: 'Nile Compass', bg: '#163A50', fg: '#E6F0F5', accent: '#C89B54' },
  { id: 'brass-node', ar: 'عقدة الشبكة', en: 'Brass Node', bg: '#6E5020', fg: '#FAF8F4', accent: '#E4C38A' },
  { id: 'stack-tower', ar: 'برج المكدس', en: 'Stack Tower', bg: '#2C4251', fg: '#F4F1EA', accent: '#79A8B8' },
  { id: 'binary-tree', ar: 'الشجرة الثنائية', en: 'Binary Tree', bg: '#1F4D3F', fg: '#EFF7F4', accent: '#95C4B4' },
  { id: 'circuit-crest', ar: 'شعار الدائرة', en: 'Circuit Crest', bg: '#3B342B', fg: '#F6F1E7', accent: '#C89B54' },
]);

export const AVATAR_PRESET_MAP = Object.fromEntries(AVATAR_PRESETS.map((p) => [p.id, p]));
