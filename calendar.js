let EV = [], month = today().slice(0, 7), picked = today(), evId = '', ask = '', from = '07:00', till = '22:00', ideas = [];
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const clock = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const dayEvents = d => EV.filter(e => e.on_date === d).sort((a, b) => a.start_time.localeCompare(b.start_time));
// [words, shortest, usual, preferred start times]
const KINDS = [
  [/walk/i, 30, 45, [[1020, 1200], [360, 540]]],
  [/paint|draw|sketch|art/i, 60, 90, [[900, 1140]]],
  [/study|revis|homework|assignment/i, 60, 90, [[1080, 1290], [480, 720]]],
  [/exercise|gym|yoga|run/i, 30, 45, [[360, 540], [1020, 1200]]],
  [/read/i, 20, 30, [[1200, 1320]]]
];
function suggest() {
  const now = new Date(), busy = dayEvents(picked).map(e => [mins(e.start_time), mins(e.end_time)]);
  const first = Math.max(mins(from), picked === today() ? Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15 : 0);
  return ask.split(/,|\n|\band\b|\bthen\b/i).map(s => s.trim()).filter(Boolean).map(text => {
    const k = KINDS.find(k => k[0].test(text));
    const h = text.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h)\b/i), m = text.match(/(\d+)\s*(minutes?|mins?|m)\b/i);
    const given = (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0);
    const lengths = given ? [given] : k ? [k[2], k[1]] : [60, 30];
    for (const len of lengths) {
      const free = [];
      for (let t = first; t + len <= mins(till); t += 15)
        if (busy.every(([a, b]) => t + len + 10 <= a || t >= b + 10)) free.push(t);
      let start;
      for (const [a, b] of k ? k[3] : []) start ??= free.find(t => t >= a && t <= b);
      start ??= free[0];
      if (start !== undefined) { busy.push([start, start + len]); return { text, start, len }; }
    }
    return { text };
  });
}
function calHTML() {
  const [y, m] = month.split('-').map(Number), blank = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate();
  let cells = 'SMTWTFS'.split('').map(d => `<b>${d}</b>`).join('') + '<span></span>'.repeat(blank);
  for (let i = 1; i <= n; i++) {
    const d = `${month}-${String(i).padStart(2, '0')}`;
    cells += `<button data-day="${d}" class="${d === picked ? 'on' : ''}">${i}${dayEvents(d).length ? '•' : ''}</button>`;
  }
  const e = EV.find(x => x.id === evId);
  return `<div><button data-move="-1" aria-label="Previous month">‹</button> <b>${new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' })}</b> <button data-move="1" aria-label="Next month">›</button></div>
  <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center">${cells}</div><h2>${picked}</h2>
  ${dayEvents(picked).map(x => `<div class="row">${x.start_time.slice(0, 5)} to ${x.end_time.slice(0, 5)}: <b>${esc(x.title)}</b>
    <button data-remind="${x.id}">Remind me</button> <button data-evedit="${x.id}">Edit</button> <button data-evdel="${x.id}">Delete</button></div>`).join('') || '<p>Nothing planned.</p>'}
  <form id="ev"><input id="title" placeholder="AI class" value="${esc(e?.title || '')}" required>
    <label>Date<input id="evdate" type="date" value="${e?.on_date || picked}" required></label>
    <label>From<input id="start" type="time" value="${e?.start_time.slice(0, 5) || ''}" required></label>
    <label>To<input id="end" type="time" value="${e?.end_time.slice(0, 5) || ''}" required></label>
    ${e ? '' : '<label>Repeat weekly, number of weeks<input id="weeks" type="number" min="1" max="30" value="1"></label>'}
    <button class="full on">${e ? 'Save changes' : 'Add to calendar'}</button></form>
  <h2>Plan my day</h2><form id="plan"><input id="ask" placeholder="study 2 hours, painting, walk" value="${esc(ask)}" required>
    <label>Day starts<input id="from" type="time" value="${from}" required></label><label>Day ends<input id="till" type="time" value="${till}" required></label>
    <button class="full">Suggest times</button></form>
  ${ideas.map((s, i) => `<div class="row">${s.len ? `${clock(s.start)} to ${clock(s.start + s.len)}: <b>${esc(s.text)}</b> <button data-take="${i}">Add</button>` : `No free slot for <b>${esc(s.text)}</b>`}</div>`).join('')}`;
}
function calWire() {
  const each = (sel, fn) => document.querySelectorAll(sel).forEach(el => el.onclick = () => fn(el.dataset));
  each('[data-move]', d => { const [y, m] = month.split('-').map(Number); month = new Date(y, m - 1 + +d.move, 1).toLocaleDateString('en-CA').slice(0, 7); draw(); });
  each('[data-day]', d => { picked = d.day; evId = ''; ideas = []; draw(); });
  each('[data-remind]', d => {
    const x = EV.find(e => e.id === d.remind);
    const at = t => x.on_date.replace(/-/g, '') + 'T' + t.slice(0, 5).replace(':', '') + '00';
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//attendance//EN', 'BEGIN:VEVENT', 'UID:' + x.id,
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART:' + at(x.start_time), 'DTEND:' + at(x.end_time),
      'SUMMARY:' + x.title.replace(/[\\;,]/g, '\\$&'), 'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'reminder.ics'; a.click();
    say('Reminder file saved. Open it to add it to your calendar.');
  });
  each('[data-evedit]', d => { evId = d.evedit; draw(); });
  each('[data-evdel]', async d => { if (!confirm('Delete this event?')) return; await run(db.from('events').delete().eq('id', d.evdel)); ideas = []; load(); });
  each('[data-take]', async d => {
    const s = ideas[d.take];
    await run(db.from('events').insert({ title: s.text, on_date: picked, start_time: clock(s.start), end_time: clock(s.start + s.len) }));
    ideas.splice(d.take, 1); load();
  });
  if ($('ev')) $('ev').onsubmit = async e => {
    e.preventDefault();
    const row = { title: $('title').value.trim(), on_date: $('evdate').value, start_time: $('start').value, end_time: $('end').value };
    if (row.end_time <= row.start_time) return say('The end time must be after the start time.');
    const rows = Array.from({ length: +($('weeks')?.value || 1) }, (_, i) => {
      const d = new Date(row.on_date + 'T00:00'); d.setDate(d.getDate() + 7 * i);
      return { ...row, on_date: d.toLocaleDateString('en-CA') };
    });
    await run(evId ? db.from('events').update(row).eq('id', evId) : db.from('events').insert(rows));
    picked = row.on_date; month = picked.slice(0, 7); evId = ''; ideas = []; say('Saved.'); load();
  };
  if ($('plan')) $('plan').onsubmit = e => { e.preventDefault(); ask = $('ask').value; from = $('from').value; till = $('till').value; ideas = suggest(); draw(); };
}
