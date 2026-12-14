import { useState } from 'react';
import { createNewPerson } from '../logic/peopleRegistry';

const SAMPLE_CALIBRATION_JSON = JSON.stringify(
  {
    shifts: [
      { raw_name: 'Ben', date: '2026-12-18', start_time: '17:00', end_time: '23:30' },
      { raw_name: 'Harry', date: '2026-12-18', start_time: '18:00', end_time: '23:30' },
      { raw_name: 'Chloe', date: '2026-12-19', start_time: '12:00', end_time: '18:00' },
    ],
  },
  null,
  2
);

export default function OnboardingWizard({ state, onComplete }) {
  const [step, setStep] = useState(1);
  const [userName, setUserName] = useState('');
  const [aliasesText, setAliasesText] = useState('');
  const [workplaceLabel, setWorkplaceLabel] = useState('');
  const [sampleImageName, setSampleImageName] = useState('');
  const [calibrationJson, setCalibrationJson] = useState(SAMPLE_CALIBRATION_JSON);
  const [error, setError] = useState('');

  const handleFinish = (e) => {
    e.preventDefault();
    setError('');

    let parsed;
    try {
      parsed = JSON.parse(calibrationJson);
      if (!Array.isArray(parsed.shifts)) throw new Error('JSON must contain a "shifts" array.');
    } catch (err) {
      setError(`Invalid JSON: ${err.message}`);
      return;
    }

    const nextState = structuredClone(state);
    const wpId = `wp_${crypto.randomUUID().slice(0, 6)}`;

    nextState.workplaces[wpId] = {
      id: wpId,
      location_label: workplaceLabel.trim() || 'Work',
      calibration_examples: [
        {
          id: `cal_${crypto.randomUUID().slice(0, 6)}`,
          image_name: sampleImageName || 'calibration_1.jpg',
          ocr_prompt_text: '[Placeholder OCR text — wired in Weekend 3]',
          verified_json: JSON.stringify(parsed),
        },
      ],
      alias_lookup: {},
    };

    // Create the user (is_me: true) + register any extra nicknames
    const myId = createNewPerson(nextState, wpId, userName.trim(), true);
    aliasesText
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean)
      .forEach((alias) => {
        if (!nextState.people[myId].aliases.includes(alias)) {
          nextState.people[myId].aliases.push(alias);
        }
        nextState.workplaces[wpId].alias_lookup[alias] = myId;
      });

    nextState.app_meta.onboarded = true;
    onComplete(nextState, wpId, parsed.shifts);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            Step {step} of 3
          </span>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 w-8 rounded-full ${
                  s <= step ? 'bg-indigo-500' : 'bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold">Who are you on the rota?</h1>
            <p className="text-sm text-slate-400">
              Your name is saved locally so the app knows which shifts are yours and who is working with you.
            </p>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Your Name</label>
              <input
                type="text"
                placeholder="e.g. Ben"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Nicknames / Rota Variations (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Ben B, Benjamin"
                value={aliasesText}
                onChange={(e) => setAliasesText(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="button"
              disabled={!userName.trim()}
              onClick={() => setStep(2)}
              className="w-full mt-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 font-semibold transition"
            >
              Next
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold">Where do you work?</h1>
            <p className="text-sm text-slate-400">
              Type any name you want—this goes straight into the Location field on your calendar events.
            </p>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Workplace / Location Label
              </label>
              <input
                type="text"
                placeholder="e.g. The Bobbin"
                value={workplaceLabel}
                onChange={(e) => setWorkplaceLabel(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-1/3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-medium"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!workplaceLabel.trim()}
                onClick={() => setStep(3)}
                className="w-2/3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 font-semibold"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <form onSubmit={handleFinish} className="space-y-4">
            <h1 className="text-2xl font-bold">Calibrate your rota</h1>
            <p className="text-sm text-slate-400">
              Upload 1–2 sample rota photos so the AI learns your table layout. (For Weekend 1 testing, edit or submit the sample JSON below.)
            </p>

            <label className="block border border-dashed border-slate-700 rounded-xl p-3 text-center cursor-pointer hover:border-indigo-500">
              <span className="text-sm text-indigo-400 font-medium">
                {sampleImageName ? `Selected: ${sampleImageName}` : '+ Attach sample rota photo'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setSampleImageName(e.target.files?.[0]?.name || '')}
              />
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Verified Calibration Shifts (JSON)
              </label>
              <textarea
                rows={7}
                value={calibrationJson}
                onChange={(e) => setCalibrationJson(e.target.value)}
                className="w-full font-mono text-xs rounded-xl bg-slate-950 border border-slate-700 p-3 text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-1/3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-medium"
              >
                Back
              </button>
              <button
                type="submit"
                className="w-2/3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold"
              >
                Save & Launch App
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}