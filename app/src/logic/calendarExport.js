function formatICSDateTime(dateStr, timeStr, addOneDay = false) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hours, mins] = timeStr.split(':').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + (addOneDay ? 1 : 0), hours, mins));

  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00`
  );
}

function escapeICS(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

export async function exportShiftsToCalendar(myEnrichedShifts) {
  const events = myEnrichedShifts.map((s) => {
    const crossesMidnight = s.end_time < s.start_time;
    const dtStart = formatICSDateTime(s.date, s.start_time, false);
    const dtEnd = formatICSDateTime(s.date, s.end_time, crossesMidnight);
    const coworkerText = s.coworkers?.length
      ? s.coworkers.map((c) => `${c.display_name} (${c.start_time}-${c.end_time})`).join(', ')
      : 'Solo shift';

    return [
      'BEGIN:VEVENT',
      `UID:${s.shift_id}@rotasync.local`,
      `DTSTAMP:${formatICSDateTime(s.date, '00:00', false)}Z`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeICS(`Work Shift (${s.location})`)}`,
      `LOCATION:${escapeICS(s.location)}`,
      `DESCRIPTION:${escapeICS(`Working with: ${coworkerText}`)}`,
      'END:VEVENT',
    ].join('\r\n');
  });

  const icsBody = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RotaSync Offline//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const file = new File([icsBody], 'upcoming-shifts.ics', { type: 'text/calendar' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      files: [file],
      title: 'Add Shifts to Calendar',
    });
    return;
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'upcoming-shifts.ics';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
