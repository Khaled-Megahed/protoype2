import {
  EdgeCasesConceptLab,
  LifoReversalLab,
  PeekIsEmptyLab,
  PopConceptLab,
  PushConceptLab,
  StackIntroLab,
} from '../../StackConceptLabs';
import {
  EdgeCasesMemoryLab,
  PeekVsPopLab,
  PushAddressMemoryLab,
  RamLayoutLab,
  UnderTheHoodMemoryLab,
} from '../../StackMemoryVisualizer';
import { RealWorldTracesLab } from '../RealWorldTracesLab';

export function StackTrackLab({ activeSubLesson, lang, onGoalComplete }) {
  if (!activeSubLesson) return null;
  switch (activeSubLesson.visualizerType) {
    case 'concept-intro':
      return <StackIntroLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'concept-lifo':
      return <LifoReversalLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'concept-push':
      return <PushConceptLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'concept-pop':
      return <PopConceptLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'concept-peek':
      return <PeekIsEmptyLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'concept-edge':
      return <EdgeCasesConceptLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'memory-layout':
      return <RamLayoutLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'memory-push':
      return <PushAddressMemoryLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'memory-pop':
      return <EdgeCasesMemoryLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'memory-peek':
      return <PeekVsPopLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'memory-growth':
      return <UnderTheHoodMemoryLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    default:
      return null;
  }
}

export function StackTraceLab({ lang }) {
  return <RealWorldTracesLab lang={lang} lockedTab="brackets" />;
}
