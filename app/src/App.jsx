import { useEffect, useState } from 'react';
import { loadAppState, saveAppState } from './db/store';
import {
  resolvePersonId,
  linkAliasToPerson,
  createNewPerson,
} from './logic/peopleRegistry';
import OnboardingWizard from './components/OnboardingWizard';
import NameReviewModal from './components/NameReviewModal';
import UpcomingShifts from './components/UpcomingShifts';

export default function App() {
  const [state, setState] = useState(null);
  const [pendingBatch, setPendingBatch] = useState(null);
  // pendingBatch = { workingState, workplaceId, locationLabel, rawShifts }

  useEffect(() => {
    loadAppState().then(setState);
  }, []);

  const persist = async (nextState) => {
    setState(nextState);
    await saveAppState(nextState);
  };

  // Processes a batch of raw shifts; pauses if an unknown name is found
  const processIncomingBatch = async (baseState, workplaceId, locationLabel, rawShifts) => {
    const workingState = structuredClone(baseState);
    const workplace = workingState.workplaces[workplaceId];

    const unresolved = rawShifts.find((s) => !resolvePersonId(s.raw_name, workplace));
    if (unresolved) {
      setPendingBatch({
        workingState,
        workplaceId,
        locationLabel,
        rawShifts,
        unknownName: unresolved.raw_name,
        sampleShift: unresolved,
      });
      return;
    }

    // Every name resolved -> commit shifts to state
    rawShifts.forEach((s) => {
      const personId = resolvePersonId(s.raw_name, workplace);
      workingState.shifts.push({
        shift_id: `sh_${s.date}_${s.start_time}_${personId}_${crypto.randomUUID().slice(0, 4)}`,
        workplace_id: workplaceId,
        location: locationLabel,
        person_id: personId,
        date: s.date,
        start_time: s.start_time,
        end_time: s.end_time,
        crosses_midnight: s.end_time < s.start_time,
      });
    });

    setPendingBatch(null);
    await persist(workingState);
  };

  const handleLinkExisting = (rawName, personId) => {
    const next = structuredClone(pendingBatch.workingState);
    linkAliasToPerson(next, pendingBatch.workplaceId, rawName, personId);
    processIncomingBatch(next, pendingBatch.workplaceId, pendingBatch.locationLabel, pendingBatch.rawShifts);
  };

  const handleCreateNew = (rawName) => {
    const next = structuredClone(pendingBatch.workingState);
    createNewPerson(next, pendingBatch.workplaceId, rawName, false);
    processIncomingBatch(next, pendingBatch.workplaceId, pendingBatch.locationLabel, pendingBatch.rawShifts);
  };

  const handleResetApp = async () => {
    indexedDB.deleteDatabase('RotaSyncOfflineDB');
    const fresh = await loadAppState();
    setState(fresh);
  };

  if (!state) {
    return <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center">Loading...</div>;
  }

  if (!state.app_meta.onboarded) {
    return (
      <OnboardingWizard
        state={state}
        onComplete={async (onboardedState, wpId, initialShifts) => {
          await persist(onboardedState);
          const locationLabel = onboardedState.workplaces[wpId].location_label;
          await processIncomingBatch(onboardedState, wpId, locationLabel, initialShifts);
        }}
      />
    );
  }

  return (
    <>
      <UpcomingShifts
        state={state}
        onUploadBatch={(wpId, locationLabel, rawShifts) =>
          processIncomingBatch(state, wpId, locationLabel, rawShifts)
        }
        onResetApp={handleResetApp}
      />

      {pendingBatch && (
        <NameReviewModal
          unknownName={pendingBatch.unknownName}
          sampleShift={pendingBatch.sampleShift}
          state={pendingBatch.workingState}
          onLinkExisting={handleLinkExisting}
          onCreateNew={handleCreateNew}
        />
      )}
    </>
  );
}