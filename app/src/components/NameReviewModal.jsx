import { useState, useEffect } from 'react';
import { getSuggestedMatches } from '../logic/peopleRegistry';

export default function NameReviewModal({ unknownName, sampleShift, state, onLinkExisting, onCreateNew }) {
  const suggestions = getSuggestedMatches(unknownName, state);
  const [selectedPersonId, setSelectedPersonId] = useState(suggestions[0]?.person_id || '');

  useEffect(() => {
    setSelectedPersonId(suggestions[0]?.person_id || '');
  }, [unknownName]);

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl space-y-5">
        <div>
          <span className="inline-block text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 mb-2">
            New Name Spotted
          </span>
          <h2 className="text-xl font-bold text-slate-100">
            Who is <span className="text-indigo-400">"{unknownName}"</span>?
          </h2>
          {sampleShift && (
            <p className="text-xs text-slate-400 mt-1">
              Spotted on {sampleShift.date} ({sampleShift.start_time} – {sampleShift.end_time})
            </p>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            <label className="block text-xs font-medium text-slate-300">
              Should this have been someone you already know? (Adds as nickname)
            </label>
            <select
              value={selectedPersonId}
              onChange={(e) => setSelectedPersonId(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
            >
              {suggestions.map((p) => (
                <option key={p.person_id} value={p.person_id}>
                  {p.display_name} {p.is_me ? '(You)' : ''} — aliases: [{p.aliases.join(', ')}]
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedPersonId}
              onClick={() => onLinkExisting(unknownName, selectedPersonId)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-sm font-semibold transition"
            >
              Link "{unknownName}" as Nickname
            </button>
          </div>
        )}

        <div className="relative flex items-center justify-center">
          <div className="border-t border-slate-800 w-full" />
          <span className="bg-slate-900 px-3 text-xs text-slate-500 uppercase">or</span>
          <div className="border-t border-slate-800 w-full" />
        </div>

        <button
          type="button"
          onClick={() => onCreateNew(unknownName)}
          className="w-full py-2.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 hover:bg-emerald-600/30 text-emerald-300 text-sm font-semibold transition"
        >
          + Add "{unknownName}" as a New Person
        </button>
      </div>
    </div>
  );
}