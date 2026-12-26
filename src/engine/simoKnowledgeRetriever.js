/**
 * Client-side Bilingual Retrieval Engine for Simo's Academic Knowledge Base.
 * Normalizes Arabic & English queries, applies lightweight stemming + IDF scoring,
 * and builds grounded RAG context prompts for either local synthesis or Gemini.
 */

import { SIMO_KNOWLEDGE_BASE } from '../data/simoKnowledgeBase.js';

const STOPWORDS = new Set([
  'في',
  'من',
  'الى',
  'إلى',
  'على',
  'عن',
  'ما',
  'هو',
  'هي',
  'هم',
  'هل',
  'كيف',
  'لماذا',
  'متى',
  'اين',
  'أين',
  'كم',
  'اي',
  'أي',
  'هذا',
  'هذه',
  'ذلك',
  'ان',
  'أن',
  'او',
  'أو',
  'مع',
  'عند',
  'بين',
  'لي',
  'لك',
  'اشرح',
  'وضح',
  'حدثني',
  'قل',
  'the',
  'is',
  'are',
  'was',
  'were',
  'what',
  'how',
  'why',
  'when',
  'where',
  'which',
  'who',
  'a',
  'an',
  'to',
  'of',
  'in',
  'on',
  'for',
  'with',
  'and',
  'or',
  'does',
  'do',
  'did',
  'can',
  'you',
  'me',
  'explain',
  'tell',
  'about',
  'please',
]);

export function normalizeText(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic diacritics & tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[؟?!.,:;'"،؛()[\]{}<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemArabicToken(tok) {
  if (/^[\u0600-\u06FF]+$/.test(tok) && tok.length >= 4) {
    return tok.replace(/^(ال|وال|بال|كال|فال|لل|و|ب|ل|ك|ف)/, '');
  }
  return tok;
}

export function tokenize(text = '') {
  const norm = normalizeText(text);
  if (!norm) return [];
  const rawTokens = norm.split(' ').filter(Boolean);
  const out = [];
  for (const raw of rawTokens) {
    if (STOPWORDS.has(raw)) continue;
    const stemmed = stemArabicToken(raw);
    if (stemmed && !STOPWORDS.has(stemmed)) {
      out.push(raw);
      if (stemmed !== raw && stemmed.length >= 2) {
        out.push(stemmed);
      }
    }
  }
  return [...new Set(out)];
}

// Precompute document-level term sets and IDF weights once at load time.
const PREPARED_CHUNKS = SIMO_KNOWLEDGE_BASE.map((chunk) => {
  const normKeywords = chunk.keywords.map((k) => normalizeText(k)).filter(Boolean);
  const keywordTokens = new Set(chunk.keywords.flatMap((k) => tokenize(k)));
  const titleTokens = new Set([
    ...tokenize(chunk.titleAr),
    ...tokenize(chunk.titleEn),
  ]);
  const bodyTokens = new Set([
    ...tokenize(chunk.summaryAr),
    ...tokenize(chunk.summaryEn),
    ...tokenize(chunk.memoryNoteAr || ''),
    ...tokenize(chunk.memoryNoteEn || ''),
  ]);
  const allTokens = new Set([...keywordTokens, ...titleTokens, ...bodyTokens]);

  return {
    chunk,
    normKeywords,
    keywordTokens,
    titleTokens,
    bodyTokens,
    allTokens,
  };
});

const DOC_FREQ = new Map();
for (const entry of PREPARED_CHUNKS) {
  for (const tok of entry.allTokens) {
    DOC_FREQ.set(tok, (DOC_FREQ.get(tok) || 0) + 1);
  }
}
const TOTAL_DOCS = PREPARED_CHUNKS.length;

function getIdf(tok) {
  const df = DOC_FREQ.get(tok) || 0;
  return Math.log((TOTAL_DOCS + 1) / (df + 1)) + 1;
}

export function retrieveKnowledgeChunks(
  question,
  { lessonId = null, workspaceComponent = null, topK = 3 } = {}
) {
  const normQ = normalizeText(question);
  const queryTokens = tokenize(question);

  if (!normQ || queryTokens.length === 0) {
    return { hits: [], confidence: 'low', queryTokens };
  }

  const scored = [];

  for (const entry of PREPARED_CHUNKS) {
    let lexicalScore = 0;

    // 1. Exact phrase / keyword hit inside normalized question
    for (const kw of entry.normKeywords) {
      if (kw.length >= 3 && normQ.includes(kw)) {
        lexicalScore += kw.includes(' ') ? 6.5 : 4.2;
      }
    }

    // 2. Token-level IDF weighted matching across keywords, title, and body
    for (const qt of queryTokens) {
      const idf = getIdf(qt);
      if (entry.keywordTokens.has(qt)) {
        lexicalScore += 3.5 * idf;
      } else if (qt.length >= 3) {
        for (const kt of entry.keywordTokens) {
          if (kt.length >= 3 && (kt.includes(qt) || qt.includes(kt))) {
            lexicalScore += 1.7 * idf;
            break;
          }
        }
      }

      if (entry.titleTokens.has(qt)) {
        lexicalScore += 2.6 * idf;
      }
      if (entry.bodyTokens.has(qt)) {
        lexicalScore += 1.0 * idf;
      }
    }

    if (lexicalScore <= 0) continue;

    // 3. Mild topic affinity tie-breaker only when there is already a lexical match
    let totalScore = lexicalScore;
    if (
      (lessonId && entry.chunk.topics.includes(lessonId)) ||
      (workspaceComponent && entry.chunk.topics.includes(workspaceComponent))
    ) {
      totalScore += 1.2;
    }

    scored.push({
      chunk: entry.chunk,
      score: Number(totalScore.toFixed(2)),
    });
  }

  scored.sort((a, b) => b.score - a.score);
  const hits = scored.slice(0, topK);
  const topScore = hits[0]?.score || 0;
  const confidence = topScore >= 6 ? 'high' : topScore >= 2.5 ? 'medium' : 'low';

  return { hits, confidence, queryTokens };
}

export function getSuggestedChunksForContext({
  lessonId = null,
  workspaceComponent = null,
  activeView = null,
  limit = 4,
} = {}) {
  if (!workspaceComponent && ['landing', 'home', 'explore', 'progress', 'design-system'].includes(activeView)) {
    const platformChunks = SIMO_KNOWLEDGE_BASE.filter(
      (c) => c.topics.includes('platform') || c.topics.includes(activeView)
    );
    const coreChunks = SIMO_KNOWLEDGE_BASE.filter((c) => c.topics.includes('stack'));
    return [...platformChunks, ...coreChunks].slice(0, limit);
  }
  const targetTopic = workspaceComponent || lessonId || 'stack';
  const matched = SIMO_KNOWLEDGE_BASE.filter((c) => c.topics.includes(targetTopic));
  const pool = matched.length > 0 ? matched : SIMO_KNOWLEDGE_BASE;
  return pool.slice(0, limit);
}

export function buildRagContextPrompt({
  hits = [],
  activeView = null,
  lessonId = 'stack',
  subLessonTitle = null,
  workspaceComponent = null,
  stage = 1,
  currentEvent = null,
  lastDiagnostics = [],
  studentCode = null,
  pageState = null,
  pageSnapshot = null,
  lessonResources = null,
  vizCapabilities = null,
}) {
  const sections = [];

  sections.push(
    `Active Context: view=${activeView || 'unknown'}, lessonId=${lessonId || 'none'}, subLesson=${subLessonTitle || 'none'}, workspace=${workspaceComponent || 'none'}, stage=${stage}`
  );

  if (lessonResources && typeof lessonResources === 'object') {
    const resLines = [];
    if (lessonResources.title) resLines.push(`Title: ${lessonResources.title}`);
    if (lessonResources.summary) resLines.push(`Summary: ${lessonResources.summary}`);
    if (lessonResources.explanation) resLines.push(`Explanation: ${lessonResources.explanation}`);
    if (lessonResources.keyPoint) resLines.push(`Key Takeaway: ${lessonResources.keyPoint}`);
    if (lessonResources.tryGoal) resLines.push(`Hands-on Goal: ${lessonResources.tryGoal}`);
    if (typeof lessonResources.isFinished === 'boolean') {
      resLines.push(`Lesson Finished: ${lessonResources.isFinished}`);
    }
    if (lessonResources.checkpointQuestion) {
      resLines.push(
        `Active Quick Check Question (do NOT reveal the correct answer directly; guide the student): ${lessonResources.checkpointQuestion}`
      );
    }
    if (lessonResources.roadmapSummary) {
      resLines.push(`Roadmap Summary: ${lessonResources.roadmapSummary}`);
    }
    if (lessonResources.practiceContext && typeof lessonResources.practiceContext === 'object') {
      const pc = lessonResources.practiceContext;
      if (pc.answered) {
        resLines.push(
          `Practice Question (ALREADY ANSWERED — explain why the verified deterministic answer is correct, NEVER contradict it): ${pc.prompt} | Verified Correct Answer: ${pc.correctAnswer} | Student Picked: ${pc.chosenAnswer || 'none'} (${pc.isCorrect ? 'CORRECT' : 'INCORRECT'}) | Verified Explanation: ${pc.explanation}`
        );
      } else {
        resLines.push(
          `Active Practice Question (NOT YET ANSWERED — give hints only, NEVER reveal the exact answer directly): ${pc.prompt}`
        );
      }
    }
    if (resLines.length > 0) {
      sections.push(`Current Lesson & Page Resources:\n${resLines.join('\n')}`);
    }
  }

  if (pageState?.tracksSummary || pageState?.mistakeSummary || pageState?.practiceSummary) {
    const progParts = [];
    const ts = pageState.tracksSummary;
    if (ts) {
      progParts.push(
        `Overall: ${ts.totalCompleted}/${ts.totalLessons} lessons (DS-Intro ${ts.dsIntro?.completed}/${ts.dsIntro?.total}, Stack ${ts.stack?.completed}/${ts.stack?.total}, Queue ${ts.queue?.completed}/${ts.queue?.total}, Algo-Intro ${ts.algoIntro?.completed}/${ts.algoIntro?.total}, Linear ${ts.linearSearch?.completed}/${ts.linearSearch?.total}, Binary ${ts.binarySearch?.completed}/${ts.binarySearch?.total}, CPU visited=${Boolean(ts.cpuVisited)})`
      );
    }
    if (pageState.practiceSummary?.totalAnswered > 0) {
      progParts.push(
        `Practice: ${pageState.practiceSummary.accuracyPct}% (${pageState.practiceSummary.totalCorrect}/${pageState.practiceSummary.totalAnswered} across ${pageState.practiceSummary.sessionsCount} sessions)` +
          (pageState.practiceSummary.totalConceptsCount > 0
            ? ` | Mastered concepts: ${pageState.practiceSummary.masteredConceptsCount || 0}/${pageState.practiceSummary.totalConceptsCount}`
            : '')
      );
    }
    const ms = pageState.mistakeSummary;
    if (ms) {
      const topList = ms.topRecurring || ms.topActive || [];
      progParts.push(
        `Misconceptions: active=${ms.unresolvedCount}, resolved=${ms.resolvedCount}` +
          (topList.length
            ? ` | top: ${topList.map((m) => `${m.code}(${m.count}x,${m.status})`).join(', ')}`
            : '')
      );
    }
    if (progParts.length > 0) {
      sections.push(`Student Cross-Track Progress & Misconceptions:\n${progParts.join('\n')}`);
    }
  }

  if (pageState && typeof pageState === 'object') {
    try {
      const compactState = JSON.stringify(pageState);
      sections.push(
        `Live Page State (Structured):\n${
          compactState.length > 1400 ? `${compactState.slice(0, 1400)}...` : compactState
        }`
      );
    } catch {
      // Ignore unserializable objects.
    }
  }

  if (pageSnapshot) {
    const pageParts = [];
    if (pageSnapshot.headings?.length > 0) {
      pageParts.push(`Headings: ${pageSnapshot.headings.join(' | ')}`);
    }
    if (pageSnapshot.activeInputs?.length > 0) {
      pageParts.push(
        `Active Inputs: ${pageSnapshot.activeInputs
          .map((i) => `${i.label}=${i.value}`)
          .join(', ')}`
      );
    }
    if (pageSnapshot.activeAlerts?.length > 0) {
      pageParts.push(`Active Alerts / Missions:\n- ${pageSnapshot.activeAlerts.join('\n- ')}`);
    }
    if (pageSnapshot.visibleText) {
      pageParts.push(`Visible Text:\n${pageSnapshot.visibleText}`);
    }
    if (pageParts.length > 0) {
      sections.push(`Visible Page Content Currently On Screen:\n${pageParts.join('\n')}`);
    }
  }

  if (studentCode && typeof studentCode === 'string' && studentCode.trim()) {
    sections.push(
      `Student Python Code Currently in IDE:\n\`\`\`python\n${studentCode.trim().slice(0, 1400)}\n\`\`\``
    );
  }

  if (currentEvent) {
    sections.push(
      `Live Execution Snapshot: step=${currentEvent.step ?? '?'}, op=${currentEvent.op ?? 'none'}, value=${
        currentEvent.value ?? 'null'
      }, stack=${JSON.stringify(currentEvent.stack || currentEvent.queue || [])}, error=${
        currentEvent.error || 'none'
      }`
    );
  }

  if (lastDiagnostics.length > 0) {
    sections.push(
      `Rule Engine Diagnostics: ${lastDiagnostics
        .map((d) => `[${d.code}] ${d.detailAr || d.detail || d.titleAr || ''}`)
        .join(' | ')}`
    );
  }

  if (vizCapabilities && Array.isArray(vizCapabilities.actions) && vizCapabilities.actions.length > 0) {
    sections.push(
      [
        `Available Live Visualizer Actions On Screen: kind=${vizCapabilities.kind}, actions=[${vizCapabilities.actions.join(', ')}]`,
        'Valid spotlight targets: viz-stage, stack-chamber, ram-strip, ram-counters, ws-controls, code-editor, run-btn, live-stack, demo-btn',
        'Action payload hints: switch_component{value:"stack"|"queue"|"linear-search"|"binary-search"|"compare-search"|"compare-ds"|"compare-cpu"|"cpu"}, set_array_algo{value:"linear-search"|"binary-search"|"compare-search"}, set_array_input{array:"4, 10, 18", target:10}, set_cpu_algo{algo:"fcfs"|"rr", quantum:2}, timeline_step{step:1|"next"|"prev"|"reset"|"play"}, push{value:42}, enqueue{value:10}, set_base{value:8192}, select_index{value:0}, switch_impl{value:"linked"|"array"}',
      ].join('\n')
    );
  }

  if (hits.length > 0) {
    sections.push(
      'Retrieved Academic Knowledge Base Chunks:\n' +
        hits
          .map(
            ({ chunk }, idx) =>
              `(${idx + 1}) [${chunk.reference}] ${chunk.titleEn} / ${chunk.titleAr}\n` +
              `EN: ${chunk.summaryEn}\n` +
              `AR: ${chunk.summaryAr}` +
              (chunk.memoryNoteEn ? `\nMemory: ${chunk.memoryNoteEn}` : '')
          )
          .join('\n\n')
    );
  }

  return sections.join('\n\n');
}
