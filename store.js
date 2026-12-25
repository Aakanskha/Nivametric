/* One shared record for every page. Pages read from here and change data only through here,
   so all numbers match. Only the changes are saved, in this browser. */
const Store = (() => {
  const H = 36e5, DAY = 24 * H, KEY = 'nivametric-v2', MANAGER = 'Meera';
  const BASE = Date.UTC(2026, 11, 24, 15, 30);          // demo clock: Thu 24 Dec 2026, 3:30 PM
  const NEXT = Date.UTC(2026, 11, 25, 11, 30);          // demo option: next day
  const blank = () => ({ day: 0, edits: {}, logs: {}, messages: [], synced: false, ticks: 0 });
  let S = blank(), list = [], undoTo = null, saveFailed = false;

  const load = () => { try { S = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { S = blank(); } build(); };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; } catch (e) { saveFailed = true; } };

  const now = () => S.day ? NEXT : BASE;
  const stamp = () => now() + (1 + S.ticks) * 6e4;      // time shown for an action
  const key = t => new Date(t).toISOString().slice(0, 10);
  const today = () => key(now());

  const clients = {}; RAW.forEach(q => { clients[q.client] = { clientType: q.clientType, plan: q.plan, renewalDays: q.renewalDays }; });
  const at = h => h == null ? null : BASE + Math.round(h * 60) * 6e4;
  const make = q => ({ ...clients[q.client], ...q, received: at(q.receivedH), due: at(q.dueH), waitingSince: at(q.waitingH), closedAt: at(q.closedH) });
  const past = HIST.map(([id, r, c, owner, priority, rec, due, status, closed]) => make({ id, type: HIST_REQ[r][0], title: HIST_REQ[r][1], client: HIST_CON[c][0], contact: HIST_CON[c][1], designation: HIST_CON[c][2], owner, priority, receivedH: rec, dueH: due, status, closedH: closed }));

  function build() {
    const cur = [...RAW, ...(S.synced ? SYNC : []), ...(S.day ? NEXTDAY : [])].map(make);
    if (S.day) for (const q of cur) {                   // the evening of 24 Dec: RMs finished their own short work
      if (q.received > BASE || q.status !== 'Open' || S.edits[q.id] || q.waitingOn || q.due > NEXT) continue;
      q.status = 'Closed'; q.closedAt = Math.max(BASE + 6e5, q.due - 18e5);
    }
    list = [...past, ...cur];
    for (const q of list) {
      if (S.edits[q.id]) Object.assign(q, S.edits[q.id]);
      if (S.day) q.renewalDays -= 1;
    }
  }

  const get = id => list.find(q => q.id === id);
  /* All queries that belong to a date.
     today: still not closed, or closed today. past: received on that day. future: not closed and due on that day. */
  function on(d) {
    const t = today();
    if (d === t) return list.filter(q => q.received <= now() && (!Rules.isDone(q) || key(q.closedAt || q.received) === t));
    if (d < t) return list.filter(q => key(q.received) === d);
    return list.filter(q => !Rules.isDone(q) && key(q.due) === d);
  }
  const current = () => on(today());
  const open = () => current().filter(q => !Rules.isDone(q));
  const isOld = q => key(q.received) < today();
  const flag = q => Rules.flag(q, now());
  const team = () => S.day ? TEAM_NEXT : TEAM;
  const canTake = n => !/Away|holiday/.test(team().find(p => p.name === n).state);

  function log(q) {
    const L = [{ t: q.received, x: 'Email received from ' + q.contact }];
    if (q.waitingSince) L.push({ t: q.waitingSince, x: `${q.owner0 || q.owner} sent it to ${q.assignee} in ${teamName(q.waitingOn)}` });
    if (q.id === 'Q-1001') L.push({ t: BASE - 29.25 * H, x: 'Chirag asked for the date' }, { t: BASE - 265 * 6e4, x: 'Chirag asked again for the date' });
    else if (q.escalated) L.push({ t: q.received + H, x: q.contact + ' escalated it' });
    if (q.due < now() && !Rules.isDone(q)) L.push({ t: q.due, x: 'Due time passed' });
    if (q.closedAt && !(S.edits[q.id] || {}).closedAt) L.push({ t: q.closedAt, x: q.status === 'Closed' ? q.owner + ' closed it' : 'Cancelled by the client' });
    return [...L, ...(S.logs[q.id] || [])].sort((a, b) => b.t - a.t);
  }

  /* Every change goes through here. It is saved, added to the history and can be undone. */
  function change(id, patch, text) {
    const q = get(id); if (!q) return;
    undoTo = JSON.stringify(S);
    S.edits[id] = { ...S.edits[id], ...patch };
    if (patch.owner && !q.owner0) S.edits[id].owner0 = q.owner;
    (S.logs[id] = S.logs[id] || []).push({ t: stamp(), x: text }); S.ticks++;
    save(); build();
  }
  function setStatus(id, status) {
    const p = { status, snoozedUntil: null };
    if (status === 'Closed' || status === 'Cancelled') p.closedAt = stamp(); else p.closedAt = null;
    const words = { Closed: 'Meera marked it done', 'Partially closed': 'Meera marked it partially closed', 'On hold': 'Meera put it on hold', Cancelled: 'Meera cancelled it', Open: 'Meera opened it again' };
    change(id, p, words[status]);
  }
  const snooze = id => { const t = Date.parse(today() + 'T09:00:00Z') + DAY; change(id, { snoozedUntil: t, status: 'Open' }, 'Meera snoozed it to ' + Fmt.when(t)); };
  const acknowledge = id => change(id, { ack: true }, 'Meera acknowledged it');
  function assign(id, { owner, remark, manual }) {
    const q = get(id), p = {}, w = [];
    if (owner && owner !== q.owner) { p.owner = owner; w.push(owner === MANAGER ? 'Meera kept it' : `Meera assigned it to ${owner} (before: ${q.owner})`); }
    if (manual && manual !== flag(q)) { p.manual = manual; w.push(`Flag changed to ${manual}`); }
    if (remark) { p.remark = remark; w.push(`Remark: ${remark}`); }
    if (w.length) change(id, p, w.join('. '));
    return w.length > 0;
  }
  /* A status question to one person. The email is simulated: it appears in that person's inbox page. */
  function ask(id, to, text, body, by) {
    undoTo = null;
    const m = { n: S.messages.length + 1, id, to, text, body, by, t: stamp(), reply: null };
    S.messages.push(m); (S.logs[id] = S.logs[id] || []).push({ t: m.t, x: `Meera asked ${to}: ${text}` }); S.ticks++; save(); return m;
  }
  function reply(n, text) {
    const m = S.messages.find(x => x.n === n); if (!m || m.reply) return;
    m.reply = text; m.replyT = stamp(); (S.logs[m.id] = S.logs[m.id] || []).push({ t: m.replyT, x: `${m.to} replied: ${text}` }); S.ticks++; save();
  }
  const undo = () => { if (undoTo) { S = JSON.parse(undoTo); undoTo = null; save(); build(); } };
  const sync = () => { S.synced = true; save(); build(); };
  const setDay = d => { S.day = d; save(); build(); };
  const reset = () => { S = blank(); undoTo = null; save(); build(); };
  const teamName = t => (t || '').replace(' data team', ' data').replace(' team', '');

  return { load, get, on, current, open, isOld, flag, team, canTake, log, setStatus, snooze, acknowledge, assign, ask, reply, undo, sync, setDay, reset, teamName, now, today, key, MANAGER,
    get messages() { return S.messages; }, get synced() { return S.synced; }, get day() { return S.day; }, get changed() { return Object.keys(S.edits).length > 0 || S.synced || S.day > 0; }, get saveFailed() { return saveFailed; }, get canUndo() { return !!undoTo; } };
})();

/* Dates and times. UTC is used as the office clock, so the demo looks the same in every country. */
const Fmt = {
  D: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], M: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  time(t) { const d = new Date(t), h = d.getUTCHours(); return (h % 12 || 12) + ':' + String(d.getUTCMinutes()).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); },
  short(t) { const d = new Date(t); return d.getUTCDate() + ' ' + this.M[d.getUTCMonth()].slice(0, 3); },
  day(t) { return this.D[new Date(t).getUTCDay()] + ' ' + this.short(t); },
  when(t) { return (Store.key(t) === Store.today() ? 'Today' : this.day(t)) + ', ' + this.time(t); },
  span(ms) { const m = Math.round(Math.abs(ms) / 6e4), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), r = m % 60; return d ? d + ' d' + (h ? ' ' + h + ' h' : '') : h ? h + ' h' + (r ? ' ' + r + ' m' : '') : r + ' m'; },
  left(q) {
    if (q.status === 'Closed') return q.closedAt > q.due ? this.span(q.closedAt - q.due) + ' late' : 'Closed in time';
    if (q.status === 'Cancelled') return 'Cancelled';
    if (q.status === 'On hold') return 'Paused';
    if (Rules.isSnoozed(q, Store.now())) return 'Snoozed';
    return this.span(q.due - Store.now()) + (q.due < Store.now() ? ' late' : ' left');
  }
};
if (typeof module !== 'undefined') module.exports = { Store, Fmt };
