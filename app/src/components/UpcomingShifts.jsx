import { useState } from 'react';
import { getMyShiftsWithCoworkers } from '../logic/overlapEngine';
import { exportShiftsToCalendar } from '../logic/calendarExport';

export default function UpcomingShifts({ state, onUploadBatch, onResetApp }) {
  const [activeTab, setActiveTab] = useState('mine'); // 'mine' | 'all' | 'upload'
  const workplaces = Object.values(state.workplaces);
  const [selectedWpId, setSelectedWpId] = useState(workplaces[0]?.id || '');
  const [customLocation, setCustomLocation] = useState(workplaces[0]?.location_label || '');
  const [rawJsonInput, setRawJsonInput] = useState('');
  const [uploadError, setUploadError] = useState('');

  const myShifts = getMyShiftsWithCoworkers(state);

  const handleSelectWorkplace = (wpId) => {
    setSelectedWpId(wpId);
    setCustomLocation(state.workplaces[wpId]?.location_label || '');
  };

  const handleUploadSubmit = (e) => {
    e.preventDefault();
    setUploadError('');
    try {
      const parsed = JSON.parse(rawJsonInput);
      const list = Array.isArray(parsed) ? parsed : parsed.shifts;
      if (!Array.isArray(list)) throw new Error('Expected a JSON array or {"shifts": [...]}');
      onUploadBatch(selectedWpId, customLocation.trim() || 'Work', list);
      setRawJsonInput('');
      setActiveTab('mine');
    } catch (err) {
      setUploadError(err.message);
    }
  };

  // Group all shifts by date for the Full Rota view
  const shiftsByDate = state.shifts.reduce((acc, shift) => {
    (acc[shift.date] = acc[shift.date] || []).push(shift);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      <header className="sticky top-0 z-10 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-4 py-3.5">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight">RotaSync</h1>
            <p className="text-xs text-slate-400">
              {Object.keys(state.people).length} people tracked · Offline ready
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={myShifts.length === 0}
              onClick={() => exportShiftsToCalendar(myShifts)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-semibold transition"
            >
              Add to Calendar (.ics)
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto p-4 space-y-4">
        {/* Navigation Pills */}
        <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
          {[
            { id: 'mine', label: `My Shifts (${myShifts.length})` },
            { id: 'all', label: `Full Rota (${state.shifts.length})` },
            { id: 'upload', label: '+ Scan Rota' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: My Upcoming Shifts + Coworkers */}
        {activeTab === 'mine' && (
          <div className="space-y-3">
            {myShifts.length === 0 ? (
              <div className="text-center py-12 bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
                <p className="text-sm text-slate-400">No upcoming shifts found for your name yet.</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className="mt-3 px-4 py-2 rounded-xl bg-indigo-600 text-xs font-semibold"
                >
                  Upload a Rota
                </button>
              </div>
            ) : (
              myShifts.map((shift) => (
                <div
                  key={shift.shift_id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                        {shift.date}
                      </p>
                      <p className="text-lg font-bold text-slate-100 mt-0.5">
                        {shift.start_time} – {shift.end_time}
                      </p>
                    </div>
                    <span className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-medium">
                      {shift.location}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80">
                    <p className="text-xs text-slate-400 mb-1.5">Working with you:</p>
                    {shift.coworkers.length === 0 ? (
                      <span className="text-xs text-slate-500 italic">Solo shift / no overlaps</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {shift.coworkers.map((cw) => (
                          <span
                            key={cw.person_id}
                            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300"
                          >
                            <span className="font-semibold">{cw.display_name}</span>
                            <span className="text-emerald-400/75">
                              ({cw.start_time}–{cw.end_time})
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: Full Rota (Everyone Working) */}
        {activeTab === 'all' && (
          <div className="space-y-4">
            {Object.keys(shiftsByDate)
              .sort()
              .map((date) => (
                <div
                  key={date}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5"
                >
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                    {date}
                  </h3>
                  <div className="divide-y divide-slate-800">
                    {shiftsByDate[date].map((s) => {
                      const person = state.people[s.person_id];
                      return (
                        <div key={s.shift_id} className="py-2 flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-100">
                              {person?.display_name || 'Unknown'}
                            </span>
                            {person?.is_me && (
                              <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="text-slate-300 font-mono text-xs">
                              {s.start_time}–{s.end_time}
                            </span>
                            <span className="block text-[11px] text-slate-500">{s.location}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* TAB 3: Upload New Rota + Custom Location Override */}
        {activeTab === 'upload' && (
          <form
            onSubmit={handleUploadSubmit}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4"
          >
            <h2 className="text-base font-bold">Upload New Rota</h2>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Workplace Profile</label>
              <select
                value={selectedWpId}
                onChange={(e) => handleSelectWorkplace(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
              >
                {workplaces.map((wp) => (
                  <option key={wp.id} value={wp.id}>
                    {wp.location_label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Calendar Location Label (editable per upload)
              </label>
              <input
                type="text"
                value={customLocation}
                onChange={(e) => setCustomLocation(e.target.value)}
                placeholder="e.g. The Bobbin"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Extracted Shifts JSON (Weekend 1 stub — replaced by local OCR+LLM in Weekend 3)
              </label>
              <textarea
                rows={6}
                placeholder='[{"raw_name": "Ben B", "date": "2026-12-20", "start_time": "18:00", "end_time": "01:00"}]'
                value={rawJsonInput}
                onChange={(e) => setRawJsonInput(e.target.value)}
                className="w-full font-mono text-xs rounded-xl bg-slate-950 border border-slate-700 p-3"
              />
            </div>

            {uploadError && <p className="text-xs text-rose-400">{uploadError}</p>}

            <button
              type="submit"
              disabled={!rawJsonInput.trim()}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-sm font-semibold"
            >
              Parse & Check Names
            </button>
          </form>
        )}

        <div className="pt-6 text-center">
          <button
            type="button"
            onClick={onResetApp}
            className="text-xs text-slate-600 hover:text-rose-400 transition"
          >
            Reset Local App Data
          </button>
        </div>
      </main>
    </div>
  );
}