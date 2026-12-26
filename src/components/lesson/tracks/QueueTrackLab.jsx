import {
  DequeueConceptLab,
  EnqueueConceptLab,
  FifoOrderLab,
  FrontIsEmptyLab,
  QueueEdgeCasesConceptLab,
  QueueIntroLab,
} from '../../QueueConceptLabs';
import {
  CircularWrapMemoryLab,
  FrontVsDequeueLab,
  LinearQueueDriftLab,
  QueueGrowthMemoryLab,
  QueueLazyMemoryLab,
} from '../../QueueMemoryVisualizer';
import { QueueRealWorldTracesLab } from '../QueueRealWorldTracesLab';

export function QueueTrackLab({ activeSubLesson, lang, onGoalComplete }) {
  if (!activeSubLesson) return null;
  switch (activeSubLesson.visualizerType) {
    case 'queue-intro':
      return <QueueIntroLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-fifo':
      return <FifoOrderLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-enqueue':
      return <EnqueueConceptLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-dequeue':
      return <DequeueConceptLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-front':
      return <FrontIsEmptyLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-edge':
      return <QueueEdgeCasesConceptLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-memory-linear':
      return <LinearQueueDriftLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-memory-circular':
      return <CircularWrapMemoryLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-memory-lazy':
      return <QueueLazyMemoryLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-memory-front':
      return <FrontVsDequeueLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'queue-memory-growth':
      return <QueueGrowthMemoryLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    default:
      return null;
  }
}

export function QueueTraceLab({ lang }) {
  return <QueueRealWorldTracesLab lang={lang} lockedTab="hotpotato" />;
}
