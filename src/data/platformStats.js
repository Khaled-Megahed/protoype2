import { OFFICIAL_TRACKS, STANDALONE_LABS } from './officialTracks.js';
import { TRACK_META } from '../utils/trackProgress.js';

/**
 * Dynamic, source-driven platform statistics selector.
 *
 * Imported strictly by lazy views (never statically by App.jsx) to preserve
 * the entry bundle ceiling and keep a single source of truth for curriculum
 * tracks, official lesson totals, standalone labs, and published Arena problems.
 */

let cachedArenaStats = null;

export function getOfficialCurriculumStats({
  tracks = OFFICIAL_TRACKS,
  trackMeta = TRACK_META,
  standaloneLabs = STANDALONE_LABS,
} = {}) {
  const safeTracks = Array.isArray(tracks) ? tracks : [];
  const safeStandalone = Array.isArray(standaloneLabs) ? standaloneLabs : [];

  const lessonCountByTrack = {};
  let totalLessons = 0;

  for (const track of safeTracks) {
    const rawTotal = trackMeta?.[track.id]?.total;
    const count = Number.isInteger(rawTotal) && rawTotal >= 0 ? rawTotal : 0;
    lessonCountByTrack[track.id] = count;
    totalLessons += count;
  }

  return {
    trackCount: safeTracks.length,
    totalLessons,
    lessonCountByTrack,
    tracks: safeTracks,
    standaloneLabs: safeStandalone,
    standaloneLabCount: safeStandalone.length,
    cpuLab: safeStandalone.find((lab) => lab.id === 'cpu-scheduling') || null,
  };
}

export function getSubjectShowcaseMeta(subject, stats = getOfficialCurriculumStats()) {
  const lessons = Array.isArray(subject?.lessons) ? subject.lessons : [];
  const officialTracks = lessons.filter(
    (item) =>
      item.status === 'available' &&
      Object.prototype.hasOwnProperty.call(stats.lessonCountByTrack, item.id)
  );
  const officialLessonCount = officialTracks.reduce(
    (sum, item) => sum + (stats.lessonCountByTrack[item.id] || 0),
    0
  );
  const standaloneLabs = stats.standaloneLabs.filter(
    (lab) => lab.subjectId === subject?.id
  );
  const availableItems = lessons.filter((item) => item.status === 'available');

  return {
    officialTracks,
    officialTrackCount: officialTracks.length,
    officialLessonCount,
    standaloneLabs,
    availableItems,
  };
}

export async function fetchArenaCatalogStats({
  fetchImpl = typeof fetch !== 'undefined' ? fetch : null,
  signal,
  bypassCache = false,
} = {}) {
  if (!bypassCache && cachedArenaStats) {
    return cachedArenaStats;
  }
  if (!fetchImpl) {
    return { status: 'error', totalPublished: null };
  }

  try {
    const res = await fetchImpl('/api/arena/problems', {
      credentials: 'include',
      signal,
    });
    if (!res?.ok) {
      return { status: 'error', totalPublished: null };
    }
    const data = await res.json();
    const total = data?.totalPublished;
    if (!Number.isInteger(total) || total < 0) {
      return { status: 'error', totalPublished: null };
    }
    const result = { status: 'ready', totalPublished: total };
    cachedArenaStats = result;
    return result;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    return { status: 'error', totalPublished: null };
  }
}

export function resetArenaCatalogStatsCacheForTests() {
  cachedArenaStats = null;
}
