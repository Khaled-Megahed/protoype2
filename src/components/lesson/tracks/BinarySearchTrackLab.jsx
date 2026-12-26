import {
  BinarySearchBugLab,
  LogScaleExplorerLab,
  LowerBoundDuplicatesLab,
  NotFoundCollapseLab,
} from '../../BinarySearchAnalysisLabs';
import {
  BinarySearchIntroLab,
  HalvingDecisionGameLab,
  LinearVsBinaryRaceLab,
  SearchWindowPointersLab,
  SortedInvariantLab,
} from '../../BinarySearchConceptLabs';
import { BinarySearchRealWorldTracesLab } from '../BinarySearchRealWorldTracesLab';

export function BinarySearchTrackLab({ activeSubLesson, lang, onGoalComplete }) {
  if (!activeSubLesson) return null;
  switch (activeSubLesson.visualizerType) {
    case 'bs-intro':
      return <BinarySearchIntroLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'bs-race':
      return <LinearVsBinaryRaceLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'bs-sorted':
      return <SortedInvariantLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'bs-window':
      return <SearchWindowPointersLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'bs-decision':
      return <HalvingDecisionGameLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'bs-not-found':
      return <NotFoundCollapseLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'bs-bugs':
      return <BinarySearchBugLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'bs-complexity':
      return <LogScaleExplorerLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'bs-lower-bound':
      return <LowerBoundDuplicatesLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    default:
      return null;
  }
}

export function BinarySearchTraceLab({ lang }) {
  return <BinarySearchRealWorldTracesLab lang={lang} />;
}
