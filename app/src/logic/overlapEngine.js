function toEpochMinutes(dateStr, timeStr, addDay = false) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hours, mins] = timeStr.split(':').map(Number);
  const utcMs = Date.UTC(year, month - 1, day + (addDay ? 1 : 0), hours, mins);
  return Math.floor(utcMs / 60000);
}

export function parseShiftInterval(shift) {
  const crossesMidnight = shift.end_time < shift.start_time;
  const start = toEpochMinutes(shift.date, shift.start_time, false);
  const end = toEpochMinutes(shift.date, shift.end_time, crossesMidnight);
  return { start, end, crossesMidnight };
}

export function getMyShiftsWithCoworkers(state) {
  const myPersonIds = new Set(
    Object.values(state.people)
      .filter((p) => p.is_me)
      .map((p) => p.person_id)
  );

  const enriched = state.shifts.map((s) => ({
    ...s,
    interval: parseShiftInterval(s),
    person: state.people[s.person_id],
  }));

  const myShifts = enriched.filter((s) => myPersonIds.has(s.person_id));

  return myShifts
    .map((mine) => {
      const coworkers = enriched
        .filter(
          (other) =>
            other.shift_id !== mine.shift_id &&
            other.workplace_id === mine.workplace_id &&
            mine.interval.start < other.interval.end &&
            other.interval.start < mine.interval.end
        )
        .map((other) => ({
          person_id: other.person_id,
          display_name: other.person?.display_name || 'Unknown',
          start_time: other.start_time,
          end_time: other.end_time,
        }));

      return { ...mine, coworkers };
    })
    .sort((a, b) => a.interval.start - b.interval.start);
}