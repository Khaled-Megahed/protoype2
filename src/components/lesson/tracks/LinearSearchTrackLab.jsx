import {
  EarlyExitLab,
  LinearComplexityLab,
  LinearScanIntroLab,
  LinearVariantsLab,
  UnsortedStrengthLab,
} from '../../LinearSearchLabs';
import { LinearSearchRealWorldTracesLab } from '../LinearSearchRealWorldTracesLab';

export function LinearSearchTrackLab({ activeSubLesson, lang, onGoalComplete }) {
  if (!activeSubLesson) return null;
  switch (activeSubLesson.visualizerType) {
    case 'ls-intro':
      return <LinearScanIntroLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'ls-unsorted':
      return <UnsortedStrengthLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'ls-early-exit':
      return <EarlyExitLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'ls-complexity':
      return <LinearComplexityLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'ls-variants':
      return <LinearVariantsLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    default:
      return null;
  }
}

export function LinearSearchTraceLab({ lang }) {
  return <LinearSearchRealWorldTracesLab lang={lang} />;
}
