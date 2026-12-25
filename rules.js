/* Nivametric rules. Plain code, no AI: the same input always gives the same flag and order.
   Used by the app in the browser and by the tests in Node. */
(function (root) {
  const TAT = { // hours. All are assumptions, see the PRD
    'Custom search': 4, 'User activation': 4, 'Software issue': 8,
    'Backend extract': 24, 'Backend extract (long)': 48,
    'Missing data': 24, 'Missing data (survey)': 168,
    'Meeting': null, 'Demo session': null // fixed start time
  };
  const POINTS = { overdue: 50, dueSoon: 35, dueToday: 20, escalated: 30, blocked: 20, renewal: 15, High: 15, Medium: 5, Low: 0 };
  const IMMEDIATE = 50; // points
  const LIMIT = 14;     // queries a day for each RM
  const ORDER = { Immediate: 0, High: 1, Medium: 2, Low: 3 };
  const H = 36e5;

  const isDone = q => q.status === 'Closed' || q.status === 'Cancelled';
  const isHeld = q => q.status === 'On hold';
  const isSnoozed = (q, now) => !!q.snoozedUntil && q.snoozedUntil > now;
  const isLate = (q, now) => !isDone(q) && !isHeld(q) && q.due < now;
  /* Blocked = with a support team and 75% of the turnaround time is used. */
  const isBlocked = (q, now) => !isDone(q) && !isHeld(q) && !!q.waitingOn && (now - q.waitingSince) / H >= 0.75 * (TAT[q.type] || 24);

  function score(q, now) {
    const why = [], h = (q.due - now) / H, add = k => why.push({ key: k, points: POINTS[k] });
    if (h < 0) add('overdue'); else if (h <= 2) add('dueSoon'); else if (h <= 8) add('dueToday');
    if (q.escalated) add('escalated');
    if (isBlocked(q, now)) add('blocked');
    if (q.renewalDays <= 30) add('renewal');
    if (POINTS[q.priority]) add(q.priority);
    return { total: why.reduce((a, w) => a + w.points, 0), why };
  }
  /* One flag for each query. A flag chosen by the manager wins over the rule. */
  function flag(q, now) {
    if (isDone(q) || isHeld(q) || isSnoozed(q, now)) return q.priority;
    if (q.manual) return q.manual;
    return score(q, now).total >= IMMEDIATE ? 'Immediate' : q.priority;
  }
  /* Needs action now = Immediate, and nobody has started it: still Open, not acknowledged, not sent to a support team. */
  const needsAction = (q, now) => q.status === 'Open' && !q.assignee && !q.ack && !isSnoozed(q, now) && flag(q, now) === 'Immediate';
  /* Most urgent first. Work on hold or snoozed goes last inside its flag. */
  function rank(list, now) {
    const rest = q => (isHeld(q) || isSnoozed(q, now)) ? 1 : 0;
    return list.filter(q => !isDone(q)).map(q => ({ q, f: flag(q, now), s: score(q, now).total }))
      .sort((a, b) => ORDER[a.f] - ORDER[b.f] || rest(a.q) - rest(b.q) || (a.f === 'Immediate' ? b.s - a.s : 0) || a.q.due - b.q.due || a.q.id.localeCompare(b.q.id))
      .map(x => x.q);
  }
  /* Bandwidth = today's queries of one RM, open or closed. Cancelled ones do not count. */
  function bandwidth(list, name) {
    const c = s => list.filter(q => q.owner === name && q.status === s).length;
    const r = { closed: c('Closed'), partial: c('Partially closed'), hold: c('On hold'), open: c('Open') };
    r.total = r.closed + r.partial + r.hold + r.open; r.room = LIMIT - r.total;
    return r;
  }
  const api = { TAT, POINTS, LIMIT, ORDER, isDone, isHeld, isSnoozed, isLate, isBlocked, score, flag, needsAction, rank, bandwidth };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
