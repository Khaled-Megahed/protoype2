import { useEffect, useState } from "react";
import { AppFooter } from "./components/AppFooter";
import { AppHeader } from "./components/AppHeader";
import { AiLabView } from "./views/AiLabView";
import { DesignSystemView } from "./views/DesignSystemView";
import { ExploreView } from "./views/ExploreView";
import { FreeWorkspaceView } from "./views/FreeWorkspaceView";
import { LandingView } from "./views/LandingView";
import { LessonStudyView } from "./views/LessonStudyView";
import { ProgressView } from "./views/ProgressView";
import { StudentHomeView } from "./views/StudentHomeView";
import { AiGuideDrawer } from "./components/AiGuideDrawer";
import { SimoFab } from "./components/SimoFab";

export function App() {
  const [activeView, setActiveView] = useState("landing");
  const [activeLessonId, setActiveLessonId] = useState("stack");
  const [studyingLessonId, setStudyingLessonId] = useState(null);
  const [workspaceInitComp, setWorkspaceInitComp] = useState("stack");
  const [lang, setLang] = useState("ar");
  const [theme, setTheme] = useState("light");
  const [globalSimoOpen, setGlobalSimoOpen] = useState(false);

  const [completedStagesCount, setCompletedStagesCount] = useState(1);
  const [predictionsCorrect, setPredictionsCorrect] = useState(0);
  const [predictionsTotal, setPredictionsTotal] = useState(0);
  const [hintCount, setHintCount] = useState(0);
  const [diagnosedMistakes, setDiagnosedMistakes] = useState([]);
  const [savedLabsCount, setSavedLabsCount] = useState(0);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const handleNavigate = (view) => {
    if (view === "explore") {
      setStudyingLessonId(null);
    }
    setActiveView(view);
  };

  const handleOpenLesson = (lessonId) => {
    setActiveLessonId(lessonId);
    setStudyingLessonId(lessonId);
    setActiveView("explore");
  };

  const handleOpenWorkspaceComponent = (compId) => {
    setWorkspaceInitComp(compId === "bubble-sort" ? "array" : compId);
    setActiveView("workspace");
  };

  const handleRecordPrediction = ({ passed, mistakeTag, hintLevelUsed }) => {
    setPredictionsTotal((n) => n + 1);
    if (passed) {
      setPredictionsCorrect((n) => n + 1);
    } else if (mistakeTag) {
      setDiagnosedMistakes((prev) => [
        {
          code: mistakeTag,
          title:
            lang === "ar"
              ? `خطأ توقّع (${mistakeTag})`
              : `Prediction Mistake (${mistakeTag})`,
          detail:
            lang === "ar"
              ? "رصد المحرك اختلافاً بين توقّعك وقواعد التنفيذ الفعلية."
              : "Rule engine detected a divergence between your prediction and true execution.",
        },
        ...prev,
      ]);
    }
    if (hintLevelUsed > 0) {
      setHintCount((h) => h + hintLevelUsed);
    }
  };

  const handleRecordDiagnostics = (items) => {
    if (!Array.isArray(items) || items.length === 0) return;
    setDiagnosedMistakes((prev) => [...items, ...prev].slice(0, 12));
  };

  const isLabLayout =
    activeView === "workspace" ||
    activeView === "lab" ||
    (activeView === "explore" && Boolean(studyingLessonId));

  const pageHasOwnSimo =
    (activeView === "explore" && studyingLessonId) ||
    activeView === "workspace" ||
    activeView === "lab";

  return (
    <div className="app-shell">
      <AppHeader
        activeView={activeView}
        onNavigate={handleNavigate}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === "ar" ? "en" : "ar"))}
        theme={theme}
        onToggleTheme={() =>
          setTheme((t) => (t === "light" ? "dark" : "light"))
        }
      />

      <main
        className={`page-container ${isLabLayout ? "page-container--lab" : ""}`}
      >
        {activeView === "landing" && (
          <LandingView
            lang={lang}
            onNavigate={handleNavigate}
            onOpenLesson={handleOpenLesson}
          />
        )}

        {activeView === "explore" && !studyingLessonId && (
          <ExploreView
            lang={lang}
            completedStagesCount={completedStagesCount}
            onSelectLessonToStudy={handleOpenLesson}
            onOpenWorkspaceComponent={handleOpenWorkspaceComponent}
          />
        )}

        {activeView === "explore" && studyingLessonId && (
          <LessonStudyView
            key={studyingLessonId}
            lessonId={studyingLessonId}
            onBackToExplore={() => setStudyingLessonId(null)}
            onGoToAiLab={() => setActiveView("lab")}
            lang={lang}
            theme={theme}
            onStepVisited={(st) =>
              setCompletedStagesCount((prev) => Math.max(prev, st))
            }
            onRecordDiagnostics={handleRecordDiagnostics}
            onHintUsed={() => setHintCount((h) => h + 1)}
          />
        )}

        {activeView === "lab" && (
          <AiLabView
            lang={lang}
            theme={theme}
            onRecordPrediction={handleRecordPrediction}
            onRecordDiagnostics={handleRecordDiagnostics}
            onHintUsed={() => setHintCount((h) => h + 1)}
          />
        )}

        {activeView === "home" && (
          <StudentHomeView
            lang={lang}
            activeLessonId={activeLessonId}
            completedStagesCount={completedStagesCount}
            predictionsCorrect={predictionsCorrect}
            predictionsTotal={predictionsTotal}
            savedLabsCount={savedLabsCount}
            onOpenLesson={handleOpenLesson}
            onNavigate={handleNavigate}
            onRecordDailyChallenge={(ok) => {
              setPredictionsTotal((n) => n + 1);
              if (ok) setPredictionsCorrect((n) => n + 1);
            }}
          />
        )}

        {activeView === "workspace" && (
          <FreeWorkspaceView
            key={workspaceInitComp}
            lang={lang}
            initialComponent={workspaceInitComp}
            onSavedCountChange={setSavedLabsCount}
          />
        )}

        {activeView === "progress" && (
          <ProgressView
            lang={lang}
            completedStagesCount={completedStagesCount}
            predictionsCorrect={predictionsCorrect}
            predictionsTotal={predictionsTotal}
            hintCount={hintCount}
            diagnosedMistakes={diagnosedMistakes}
            onOpenLesson={handleOpenLesson}
          />
        )}

        {activeView === "design-system" && (
          <DesignSystemView
            lang={lang}
            theme={theme}
            onToggleTheme={() =>
              setTheme((t) => (t === "light" ? "dark" : "light"))
            }
          />
        )}
      </main>
      {!pageHasOwnSimo && (
        <>
          <SimoFab onClick={() => setGlobalSimoOpen(true)} lang={lang} />
          <AiGuideDrawer
            open={globalSimoOpen}
            onClose={() => setGlobalSimoOpen(false)}
            lessonId={activeLessonId}
            lang={lang}
            unlimited={true}
          />
        </>
      )}
      <AppFooter
        lang={lang}
        theme={theme}
        onNavigate={handleNavigate}
        onOpenLesson={handleOpenLesson}
        onToggleLang={() => setLang((l) => (l === "ar" ? "en" : "ar"))}
        onToggleTheme={() =>
          setTheme((t) => (t === "light" ? "dark" : "light"))
        }
      />
    </div>
  );
}

export default App;
