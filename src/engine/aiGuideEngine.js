/**
 * Grounded AI Guide Engine (Knowledge-Base RAG + Live Simulator State + Gemini Hook)
 * Rules determine correctness; Simo retrieves grounded academic CS explanations from
 * SIMO_KNOWLEDGE_BASE (and enriches with Gemini when an API key is configured).
 */

import {
  callGeminiWithRag,
  checkGeminiAvailability,
  getConfiguredGeminiKey,
} from './geminiClient.js';
import {
  buildRagContextPrompt,
  getSuggestedChunksForContext,
  normalizeText,
  retrieveKnowledgeChunks,
  tokenize,
} from './simoKnowledgeRetriever.js';
import { getActiveVizCapabilities } from './simoVizBus.js';
import {
  buildChatVisualPlan,
  parseSimoDemoBlock,
  shouldAutoLaunchDemo,
} from './simoDemoPlanner.js';

function enrichQuestionWithPageContext(question, subLessonTitle, pageSnapshot, lessonResources) {
  const qTokens = tokenize(question);
  if (qTokens.length >= 3) return question;
  const pageHint = [
    subLessonTitle || '',
    lessonResources?.title || '',
    lessonResources?.summary || '',
    pageSnapshot?.headings?.slice(0, 3).join(' ') || '',
  ]
    .join(' ')
    .trim();
  return pageHint ? `${question} ${pageHint}` : question;
}

export function buildProgressSummary(pageState, lang) {
  const isAr = lang === 'ar';
  const tracks = pageState?.tracksSummary || null;
  const predTotal = Number(pageState?.predictionsTotal || 0);
  const predCorrect = Number(pageState?.predictionsCorrect || 0);
  const accuracy = predTotal > 0 ? Math.round((predCorrect / predTotal) * 100) : null;
  const hints = Number(pageState?.hintCount || 0);
  const practice = pageState?.practiceSummary || null;
  const mistakeSummary = pageState?.mistakeSummary || null;
  const rawMistakes = Array.isArray(pageState?.diagnosedMistakes) ? pageState.diagnosedMistakes : [];

  const trackEntries = tracks
    ? [
        { ar: 'مقدمة هياكل البيانات', en: 'DS Intro', stats: tracks.dsIntro },
        { ar: 'المكدس (Stack)', en: 'Stack', stats: tracks.stack },
        { ar: 'الطابور (Queue)', en: 'Queue', stats: tracks.queue },
        { ar: 'مقدمة الخوارزميات', en: 'Algo Intro', stats: tracks.algoIntro },
        { ar: 'البحث الخطي', en: 'Linear Search', stats: tracks.linearSearch },
        { ar: 'البحث الثنائي', en: 'Binary Search', stats: tracks.binarySearch },
      ].filter((t) => t.stats && t.stats.total > 0)
    : [];

  if (isAr) {
    const lines = [];
    if (tracks) {
      const overallPct =
        tracks.totalLessons > 0
          ? Math.round((tracks.totalCompleted / tracks.totalLessons) * 100)
          : 0;
      lines.push(
        `تقدّمك الإجمالي عبر جميع المسارات: **${tracks.totalCompleted} / ${tracks.totalLessons}** درس مكتمل (${overallPct}%).`
      );
      const started = trackEntries.filter((t) => t.stats.completed > 0);
      if (started.length > 0) {
        lines.push(
          'تفصيل المسارات النشطة: ' +
            started.map((t) => `${t.ar} (${t.stats.completed}/${t.stats.total})`).join('، ') +
            '.'
        );
      }
      if (tracks.cpuVisited) {
        lines.push('نظم التشغيل (CPU Scheduling): تمت زيارة المحاكي.');
      }
    } else {
      const total = pageState?.totalStackLessons || 15;
      const completed = Number(pageState?.completedStagesCount || 0);
      const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
      lines.push(`تقدّمك الحالي في مسار المكدس (Stack): **${completed} / ${total}** درس مكتمل (${pct}%).`);
    }

    lines.push(
      accuracy !== null
        ? `دقّة نقاط التحقق: **${accuracy}%** (${predCorrect} من ${predTotal}).`
        : 'لم تجب عن أسئلة التحقق بعد — أجب عن الأسئلة داخل الدروس لقياس دقّتك.'
    );

    if (practice && practice.totalAnswered > 0) {
      lines.push(
        `التدريب العشوائي: **${practice.accuracyPct}%** (${practice.totalCorrect}/${practice.totalAnswered} عبر ${practice.sessionsCount} جلسة).`
      );
      if (practice.totalConceptsCount > 0) {
        lines.push(
          `إتقان المفاهيم (أدلة مستقلة): **${practice.masteredConceptsCount || 0} / ${practice.totalConceptsCount}** مفاهيم.`
        );
      }
    }

    lines.push(`عدد التلميحات المستخدمة: **${hints}**.`);

    if (mistakeSummary && (mistakeSummary.unresolvedCount > 0 || mistakeSummary.resolvedCount > 0)) {
      lines.push(
        `حالة الأخطاء: **${mistakeSummary.unresolvedCount}** نشط/يتحسن • **${mistakeSummary.resolvedCount}** تم تجاوزه.`
      );
      const topList = mistakeSummary.topRecurring || mistakeSummary.topActive || [];
      if (topList.length > 0) {
        const top = topList[0];
        lines.push(
          `أبرز نقطة تحتاج مراجعة: **${top.title || top.code}** (تكرّر ${top.count || 1}×).`
        );
      }
    } else if (rawMistakes.length > 0) {
      const top = rawMistakes[0];
      lines.push(`آخر خطأ تم رصده: **${top.title || top.code}**${top.detail ? ` — ${top.detail}` : ''}.`);
    } else {
      lines.push('لا توجد أخطاء مرصودة حالياً — أداء رائع!');
    }
    return lines.join('\n');
  }

  const lines = [];
  if (tracks) {
    const overallPct =
      tracks.totalLessons > 0
        ? Math.round((tracks.totalCompleted / tracks.totalLessons) * 100)
        : 0;
    lines.push(
      `Overall progress across all tracks: **${tracks.totalCompleted} / ${tracks.totalLessons}** lessons completed (${overallPct}%).`
    );
    const started = trackEntries.filter((t) => t.stats.completed > 0);
    if (started.length > 0) {
      lines.push(
        'Active tracks: ' +
          started.map((t) => `${t.en} (${t.stats.completed}/${t.stats.total})`).join(', ') +
          '.'
      );
    }
    if (tracks.cpuVisited) {
      lines.push('Operating Systems (CPU Scheduling): lab visited.');
    }
  } else {
    const total = pageState?.totalStackLessons || 15;
    const completed = Number(pageState?.completedStagesCount || 0);
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    lines.push(`Current Stack track progress: **${completed} / ${total}** lessons completed (${pct}%).`);
  }

  lines.push(
    accuracy !== null
      ? `Checkpoint accuracy: **${accuracy}%** (${predCorrect} of ${predTotal}).`
      : 'No checkpoint questions answered yet — try the in-lesson quick checks to measure your accuracy.'
  );

  if (practice && practice.totalAnswered > 0) {
    lines.push(
      `Practice mode: **${practice.accuracyPct}%** (${practice.totalCorrect}/${practice.totalAnswered} across ${practice.sessionsCount} session(s)).`
    );
    if (practice.totalConceptsCount > 0) {
      lines.push(
        `Concept mastery (distinct evidence): **${practice.masteredConceptsCount || 0} / ${practice.totalConceptsCount}** concepts.`
      );
    }
  }

  lines.push(`Hints used: **${hints}**.`);

  if (mistakeSummary && (mistakeSummary.unresolvedCount > 0 || mistakeSummary.resolvedCount > 0)) {
    lines.push(
      `Misconceptions: **${mistakeSummary.unresolvedCount}** active/improving • **${mistakeSummary.resolvedCount}** resolved.`
    );
    const topList = mistakeSummary.topRecurring || mistakeSummary.topActive || [];
    if (topList.length > 0) {
      const top = topList[0];
      lines.push(
        `Top recurring difficulty: **${top.title || top.code}** (${top.count || 1}×).`
      );
    }
  } else if (rawMistakes.length > 0) {
    const top = rawMistakes[0];
    lines.push(`Most recent diagnosed mistake: **${top.title || top.code}**${top.detail ? ` — ${top.detail}` : ''}.`);
  } else {
    lines.push('No diagnosed mistakes recorded yet — great work!');
  }
  return lines.join('\n');
}

function buildCurrentPageHelp({ activeView, lessonResources, pageState, pageSnapshot, lang }) {
  const isAr = lang === 'ar';

  if (lessonResources?.explanation || lessonResources?.summary) {
    const lines = [];
    if (lessonResources.title) {
      lines.push(`**${lessonResources.title}**`);
    }
    if (lessonResources.explanation) {
      lines.push(lessonResources.explanation);
    } else if (lessonResources.summary) {
      lines.push(lessonResources.summary);
    }
    if (lessonResources.tryGoal) {
      lines.push(
        isAr
          ? `المطلوب منك الآن: ${lessonResources.tryGoal}`
          : `What to do now: ${lessonResources.tryGoal}`
      );
    }
    if (lessonResources.needsCheckpoint && !lessonResources.checkpointPassed) {
      lines.push(
        isAr
          ? 'بعد إكمال التجربة، أجب عن سؤال التحقق السريع لتتمكن من الانتقال للدرس التالي.'
          : 'After finishing the task, pass the Quick Check to unlock the next lesson.'
      );
    }
    return {
      text: lines.join('\n\n'),
      memoryNote: lessonResources.keyPoint || null,
      followUps: isAr
        ? ['اشرح لي مثالاً بسيطاً', 'ما الخطأ الشائع هنا؟']
        : ['Give me a simple example', 'What is a common mistake here?'],
    };
  }

  const effectiveView = pageState?.view || activeView;
  if (effectiveView === 'progress') {
    return {
      text: buildProgressSummary(pageState, lang),
      memoryNote: isAr
        ? 'نصيحة: راجع الدروس التي واجهت فيها أخطاء ثم أعد الإجابة عن أسئلة التحقق داخل الدرس.'
        : 'Tip: revisit any lesson tied to a diagnosed mistake and retry its in-lesson quick check.',
      followUps: isAr
        ? ['كيف أبدأ من جديد؟', 'اشرح لي المكدس بمثال بسيط']
        : ['Where should I start next?', 'Explain Stack simply'],
    };
  }

  if (effectiveView === 'lesson-roadmap' || lessonResources?.roadmapSummary) {
    const summary = lessonResources?.roadmapSummary || '';
    return {
      text: isAr
        ? `أنت الآن في خريطة دروس المكدس (Stack — 15 درساً متدرجاً).${summary ? `\n\n${summary}` : ''}\n\nاختر أي درس لفتحه، وسأرافقك خطوة بخطوة بجانب المحاكي أو محرر الكود.`
        : `You are on the Stack lessons roadmap (15 progressive lessons).${summary ? `\n\n${summary}` : ''}\n\nSelect any lesson to open it, and I will guide you step by step beside the visualizer or code editor.`,
      memoryNote: isAr
        ? 'بمجرد بدء درس معين لن تتمكن من تخطّيه إلا بعد إكماله، أو الخروج إلى «جميع الدروس».'
        : 'Once inside a lesson, finish it to unlock Next — or exit to All Lessons anytime.',
      followUps: isAr
        ? ['اشرح لي المكدس بمثال بسيط', 'لخّص تقدّمي الحالي']
        : ['Explain Stack simply', 'Summarize my current progress'],
    };
  }

  if (effectiveView === 'free-workspace') {
    const comp = pageState?.component || 'stack';
    return {
      text: isAr
        ? `أنت الآن في المساحة الحرة وتجرّب **${comp}**. هنا لديك حرية كاملة لتعديل القيم والسرعة وتجربة أي حالة، ويمكنك حفظ تجربتك للعودة لها لاحقاً.`
        : `You are in the Free Workspace testing **${comp}**. Experiment freely with values and speed, and save traces to revisit later.`,
      memoryNote: null,
      followUps: isAr
        ? ['اشرح لي آخر خطوة', 'ما الفرق بين Stack و Queue؟']
        : ['Explain the latest step', 'Stack vs Queue?'],
    };
  }

  const headingsLine = pageSnapshot?.headings?.slice(0, 3).join(' • ') || '';
  return {
    text: isAr
      ? `أنت تتصفح الآن: **${headingsLine || 'منصة سيميولار'}**.\n\nيمكنك البدء بمسار المكدس التفاعلي (15 درساً من الفكرة إلى الذاكرة ثم كتابة كود Python)، أو استكشاف البحث الثنائي وجدولة المعالج، أو التجربة بحرية في المساحة الحرة.`
      : `You are currently viewing: **${headingsLine || 'SIMULAR'}**.\n\nStart with the 15-lesson Stack track (concept → RAM → Python code), explore Binary Search or CPU Scheduling, or experiment freely in the Free Workspace.`,
    memoryNote: isAr
      ? 'اسألني عن أي مفهوم أو خطأ في أي صفحة وسأساعدك فوراً.'
      : 'Ask me about any concept or error on any page and I will help right away.',
    followUps: isAr
      ? ['اشرح لي المكدس بمثال بسيط', 'لخّص تقدّمي الحالي']
      : ['Explain Stack simply', 'Summarize my current progress'],
  };
}

export function generateGroundedAiReply({
  activeView = null,
  lessonId = 'stack',
  subLessonTitle = null,
  workspaceComponent = null,
  stage = 1,
  currentEvent = null,
  lastDiagnostics = [],
  pageState = null,
  pageSnapshot = null,
  lessonResources = null,
  question = '',
  lang = 'ar',
}) {
  const isAr = lang === 'ar';
  const normQ = normalizeText(question);

  // 1. Live Rule-Engine Diagnostic Questions (Balanced Brackets / IDE Errors)
  const asksDebugOrDiag =
    lastDiagnostics.length > 0 &&
    (!normQ || /خطا|فشل|اختبار|تحدي|error|fail|debug|why|لماذا|تتبع/.test(normQ));

  if (asksDebugOrDiag) {
    const first = lastDiagnostics[0];
    const { hits } = retrieveKnowledgeChunks(
      `${first.code || ''} ${first.detailAr || ''} ${question}`,
      { lessonId, workspaceComponent, topK: 1 }
    );
    const kb = hits[0]?.chunk || null;
    const kbText = kb ? `\n\n${isAr ? kb.summaryAr : kb.summaryEn}` : '';

    return {
      mode: 'kb',
      sourceTag: isAr
        ? `قاعدة المعرفة + القواعد • ${first.code}`
        : `KB + Rule Engine • ${first.code}`,
      text:
        (isAr
          ? `رصد محرك القواعد (${first.titleAr || first.title || first.code}): ${first.detailAr || first.detail || ''}`
          : `Rule engine classified (${first.code}): ${first.detailAr || first.detail || ''}`) + kbText,
      memoryNote: kb ? (isAr ? kb.memoryNoteAr : kb.memoryNoteEn) : null,
      codeSnippet: null,
      references: kb ? [kb.reference] : [],
      followUps: kb
        ? [isAr ? kb.followUpAr : kb.followUpEn].filter(Boolean)
        : [],
    };
  }

  // 2. Live Execution Step Snapshot ("explain latest step")
  const asksLatestStep =
    Boolean(currentEvent) &&
    /اخر خطوه|الخطوه الحاليه|هذه الخطوه|ماذا حدث|latest step|last step|current step|this step|what happened/.test(
      normQ
    );

  if (asksLatestStep) {
    const snapshotText = describeLiveSnapshot(currentEvent, lang);
    const opSeed = currentEvent.error
      ? `${currentEvent.op || 'pop'} underflow`
      : currentEvent.op || 'stack lifo';
    const { hits } = retrieveKnowledgeChunks(opSeed, {
      lessonId,
      workspaceComponent,
      topK: 1,
    });
    const kb = hits[0]?.chunk || null;

    return {
      mode: 'kb',
      sourceTag: isAr
        ? `المحرك الحي + ${kb ? kb.reference : 'لقطة التنفيذ'}`
        : `Live Engine + ${kb ? kb.reference : 'Snapshot'}`,
      text: `${snapshotText}${kb ? `\n\n${isAr ? kb.summaryAr : kb.summaryEn}` : ''}`,
      memoryNote: kb ? (isAr ? kb.memoryNoteAr : kb.memoryNoteEn) : null,
      codeSnippet: null,
      references: kb ? [kb.reference] : [],
      followUps: kb
        ? [isAr ? kb.followUpAr : kb.followUpEn].filter(Boolean)
        : [],
    };
  }

  // 3. Live Progress & Mistakes Summary
  const asksProgress =
    /تقدمي|مستواي|اخطائي|درجاتي|احصائيات|دقه|كم درس|my progress|progress|score|mistake|stats|how am i doing/.test(
      normQ
    );

  if (asksProgress && pageState) {
    return {
      mode: 'page-context',
      sourceTag: isAr ? 'سياق الصفحة' : 'Page Context',
      text: buildProgressSummary(pageState, lang),
      memoryNote: isAr
        ? 'يمكنك الضغط على «استكشف الدروس» لاستكمال أي درس غير مكتمل.'
        : 'Open Explore Lessons to continue any unfinished lesson.',
      codeSnippet: null,
      references: [],
      followUps: isAr
        ? ['ماذا أفعل هنا؟', 'اشرح لي المكدس بمثال بسيط']
        : ['What should I do here?', 'Explain Stack simply'],
    };
  }

  // 4. Current-Page / Current-Lesson / "What do I do here?"
  const asksPageHelp =
    /هذه الصفحه|هذا الدرس|الدرس ده|الصفحه دي|هنا|المطلوب|ماذا افعل|اعمل ايه|اشرح لي ده|اشرح الصفحه|اشرح الدرس|من اين ابدا|كيف ابدا|this page|this lesson|what should i do|what do i do|where do i start|explain this|help me here/.test(
      normQ
    );

  if (asksPageHelp) {
    const pageHelp = buildCurrentPageHelp({
      activeView,
      lessonResources,
      pageState,
      pageSnapshot,
      lang,
    });
    return {
      mode: 'page-context',
      sourceTag: isAr ? 'سياق الصفحة' : 'Page Context',
      text: pageHelp.text,
      memoryNote: pageHelp.memoryNote,
      codeSnippet: null,
      references: [],
      followUps: pageHelp.followUps,
    };
  }

  // 5. Knowledge-Base Retrieval (RAG)
  const effectiveQuery = enrichQuestionWithPageContext(
    question,
    subLessonTitle,
    pageSnapshot,
    lessonResources
  );
  const { hits, confidence } = retrieveKnowledgeChunks(effectiveQuery, {
    lessonId,
    workspaceComponent,
    topK: 3,
  });

  if (hits.length > 0 && confidence !== 'low') {
    const primary = hits[0].chunk;
    const secondary = hits[1]?.chunk || null;
    const isComparison = /فرق|مقارن|مقابل|ايهما|vs|versus|compare|differ/.test(normQ);

    let answerText = isAr ? primary.summaryAr : primary.summaryEn;

    if (
      isComparison &&
      secondary &&
      secondary.id !== primary.id &&
      hits[1].score >= hits[0].score * 0.48
    ) {
      answerText += `\n\n• ${isAr ? secondary.titleAr : secondary.titleEn}: ${
        isAr ? secondary.summaryAr : secondary.summaryEn
      }`;
    }

    const references = [
      ...new Set(
        [primary.reference, isComparison && secondary ? secondary.reference : null].filter(Boolean)
      ),
    ];

    const hideCodeForSpoiler =
      stage === 4 && primary.id === 'stack-balanced-brackets';

    const followUps = [
      ...new Set(
        hits
          .slice(0, 2)
          .map((h) => (isAr ? h.chunk.followUpAr : h.chunk.followUpEn))
          .filter(Boolean)
      ),
    ];

    return {
      mode: 'kb',
      sourceTag: isAr
        ? `قاعدة المعرفة • ${primary.reference}`
        : `Knowledge Base • ${primary.reference}`,
      text: answerText,
      memoryNote: isAr ? primary.memoryNoteAr : primary.memoryNoteEn,
      codeSnippet: hideCodeForSpoiler ? null : primary.codeSnippet || null,
      references,
      followUps,
    };
  }

  // 6. Low-confidence or off-topic fallback grounded in active context topics
  const contextSuggestions = getSuggestedChunksForContext({
    lessonId,
    workspaceComponent,
    activeView,
    limit: 3,
  });
  const liveFallback = describeLiveSnapshot(currentEvent, lang);
  const suggestionFollowUps = contextSuggestions
    .map((c) => (isAr ? c.followUpAr : c.followUpEn))
    .filter(Boolean);

  return {
    mode: 'kb',
    sourceTag: isAr ? 'قاعدة المعرفة • استكشف الموضوع' : 'Knowledge Base • Suggested Topics',
    text: liveFallback
      ? `${liveFallback}\n\n${
          isAr
            ? 'لم أجد تطابقاً مباشراً لسؤالك حالياً. اختر أحد المواضيع المقترحة أدناه أو صِغ سؤالك بكلمات مثل (push، pop، الرام، Loitering، PyListObject):'
            : 'No direct match found right now. Pick a suggested topic below or try terms like push, pop, RAM offset, Loitering, or PyListObject:'
        }`
      : isAr
      ? 'لم أجد تطابقاً مباشراً لهذا السؤال حالياً. جرّب أحد المواضيع المقترحة أدناه (أو أضف مفتاح Gemini للأسئلة المفتوحة):'
      : 'I could not find a direct match right now. Try one of the suggested topics below (or connect a Gemini API key for open-ended queries):',
    memoryNote: null,
    codeSnippet: null,
    references: [],
    followUps: suggestionFollowUps,
  };
}

export async function askSimoTutor({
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
  history = [],
  question = '',
  lang = 'ar',
  apiKey = '',
}) {
  const isAr = lang === 'ar';
  const effectiveQuery = enrichQuestionWithPageContext(
    question,
    subLessonTitle,
    pageSnapshot,
    lessonResources
  );
  const retrieval = retrieveKnowledgeChunks(effectiveQuery, {
    lessonId,
    workspaceComponent,
    topK: 3,
  });

  const kbReply = generateGroundedAiReply({
    activeView,
    lessonId,
    subLessonTitle,
    workspaceComponent,
    stage,
    currentEvent,
    lastDiagnostics,
    pageState,
    pageSnapshot,
    lessonResources,
    question,
    lang,
  });

  const resolvedKey = getConfiguredGeminiKey(apiKey);
  const canCallGemini = Boolean(resolvedKey) || (await checkGeminiAvailability());
  const vizCapabilities = getActiveVizCapabilities();
  const planContext = {
    activeView,
    lessonId,
    subLessonTitle,
    lessonResources,
    workspaceComponent,
    pageState,
  };
  const fallbackPlan = buildChatVisualPlan(question, vizCapabilities, lang, planContext);

  const finalizeFallbackReply = (baseReply, extra = {}) => {
    const isLowMatchFallback =
      typeof baseReply.text === 'string' &&
      (/لم أجد تطابقاً مباشراً/.test(baseReply.text) ||
        /No direct match found|could not find a direct match/i.test(baseReply.text));

    if (isLowMatchFallback && fallbackPlan?.steps?.length > 1) {
      const count = fallbackPlan.steps.length;
      const lessonTitle = isAr
        ? fallbackPlan.titleAr || 'شرح تفاعلي خطوة بخطوة'
        : fallbackPlan.titleEn || 'Interactive Step-by-Step Walkthrough';
      return {
        ...baseReply,
        ...extra,
        text: isAr
          ? `أعددت لك **${lessonTitle}** في ${count} خطوات تفاعلية مباشرة على المحاكي — اضغط «التالي» لمتابعة كل خطوة!`
          : `I prepared **${lessonTitle}** as a ${count}-step interactive walkthrough right on the visualizer — use Next to follow every step!`,
        visualPlan: fallbackPlan,
      };
    }

    return {
      ...baseReply,
      ...extra,
      visualPlan: fallbackPlan,
    };
  };

  if (!canCallGemini) {
    return finalizeFallbackReply(kbReply);
  }

  const ragContext = buildRagContextPrompt({
    hits: retrieval.hits,
    activeView,
    lessonId,
    subLessonTitle,
    workspaceComponent,
    stage,
    currentEvent,
    lastDiagnostics,
    studentCode,
    pageState,
    pageSnapshot,
    lessonResources,
    vizCapabilities,
  });

  const hasExecutionError = Boolean(
    pageState?.execution?.error || lastDiagnostics?.length > 0 || currentEvent?.error
  );
  const hasPageContext = Boolean(pageSnapshot?.visibleText || pageState);

  const geminiRes = await callGeminiWithRag({
    apiKey: resolvedKey,
    question,
    history,
    ragContext,
    lang,
    route: 'auto',
    hasCode: Boolean((studentCode && studentCode.trim()) || hasExecutionError),
    hasPageContext,
  });

  if (geminiRes.ok && geminiRes.text) {
    const parsed = parseSimoDemoBlock(geminiRes.text, vizCapabilities);
    const visualPlan =
      parsed.steps.length > 0
        ? {
            titleAr: parsed.titleAr,
            titleEn: parsed.titleEn,
            steps: parsed.steps,
            autoLaunch: shouldAutoLaunchDemo(question, parsed.steps.length),
          }
        : fallbackPlan;

    return {
      mode: 'gemini',
      model: geminiRes.model,
      quota: geminiRes.quota || null,
      sourceTag: isAr
        ? `سيمو • ${geminiRes.model}`
        : `Simo • ${geminiRes.model}`,
      text: parsed.cleanText,
      memoryNote: null,
      codeSnippet: null,
      references: [
        ...new Set(retrieval.hits.slice(0, 2).map((h) => h.chunk.reference).filter(Boolean)),
      ],
      followUps: [],
      visualPlan,
    };
  }

  if (geminiRes.quotaExhausted) {
    return finalizeFallbackReply(kbReply, {
      quotaExhausted: true,
      quota: geminiRes.quota || null,
      geminiError: null,
      text: `${
        isAr
          ? 'تم الوصول إلى الحد المؤقت لمساعد الذكاء الاصطناعي — تم التحويل تلقائياً إلى قاعدة المعرفة المحلية:\n\n'
          : 'AI quota reached — switched automatically to the local knowledge base:\n\n'
      }${kbReply.text}`,
      sourceTag: isAr ? `${kbReply.sourceTag} (الوضع المحلي)` : `${kbReply.sourceTag} (Local KB Fallback)`,
    });
  }

  return finalizeFallbackReply(kbReply, {
    quota: geminiRes.quota || null,
    geminiError: geminiRes.error,
    sourceTag: isAr
      ? `${kbReply.sourceTag} (احتياطي)`
      : `${kbReply.sourceTag} (KB Fallback)`,
  });
}
