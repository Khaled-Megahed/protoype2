import {
  AlgoBigOLab,
  AlgoCasesLab,
  AlgoEdgeTesterLab,
  AlgoPipelineLab,
  AlgoStepCounterLab,
  AlgoTimeSpaceLab,
} from '../../AlgoIntroLabs';

export function AlgoIntroTrackLab({ activeSubLesson, lang, onGoalComplete }) {
  if (!activeSubLesson) return null;
  switch (activeSubLesson.visualizerType) {
    case 'algo-pipeline':
      return <AlgoPipelineLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'algo-step-counter':
      return <AlgoStepCounterLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'algo-big-o':
      return <AlgoBigOLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'algo-cases':
      return <AlgoCasesLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'algo-time-space':
      return <AlgoTimeSpaceLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'algo-edge-tester':
      return <AlgoEdgeTesterLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    default:
      return null;
  }
}
