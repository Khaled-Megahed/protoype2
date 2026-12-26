import {
  DsAdtMachineLab,
  DsChooserLab,
  DsOpsBenchLab,
  DsOrganizeLab,
  DsRamGridLab,
  DsStorageCompareLab,
} from '../../DsIntroLabs';

export function DsIntroTrackLab({ activeSubLesson, lang, onGoalComplete }) {
  if (!activeSubLesson) return null;
  switch (activeSubLesson.visualizerType) {
    case 'ds-organize':
      return <DsOrganizeLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'ds-ram-grid':
      return <DsRamGridLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'ds-storage-compare':
      return <DsStorageCompareLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'ds-adt-machine':
      return <DsAdtMachineLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'ds-ops-bench':
      return <DsOpsBenchLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    case 'ds-chooser':
      return <DsChooserLab key={activeSubLesson.id} lang={lang} onGoalComplete={onGoalComplete} />;
    default:
      return null;
  }
}
