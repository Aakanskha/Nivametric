/* Search: understands a client, a person, an ID and plain words such as "late with Backend". */
const Search = (() => {
  const done = Rules.isDone, live = q => !done(q) && !Rules.isHeld(q);
  const WORDS = [
    ['not started', q => Support.of(q) && Support.of(q).st === 'N'], ['not closed', q => !done(q)], ['partially closed', q => q.status === 'Partially closed'], ['on hold', q => q.status === 'On hold'],
    ['due soon', q => live(q) && q.due >= Store.now() && q.due - Store.now() <= 72e5], ['contract ending', q => !done(q) && q.renewalDays <= 30], ['kept with me', q => !done(q) && q.owner === Store.MANAGER], ['cancelled', q => q.status === 'Cancelled'], ['closed', q => q.status === 'Closed'], ['open', q => q.status === 'Open'],
    ['late', q => Rules.isLate(q, Store.now())], ['immediate', q => !done(q) && Store.flag(q) === 'Immediate'], ['high', q => !done(q) && Store.flag(q) === 'High'], ['medium', q => !done(q) && Store.flag(q) === 'Medium'], ['low', q => !done(q) && Store.flag(q) === 'Low'],
    ...['Backend', 'Residential', 'Commercial'].map(t => [t.toLowerCase(), q => !done(q) && (q.waitingOn || '').startsWith(t)]), ['it team', q => !done(q) && q.waitingOn === 'IT team']];
  const STOP = 'with by the of in show all queries query for me my which who has what are is team now today and from to'.split(' ');
  const CHIPS = [['Late now', 'late'], ['Due in 2 hours', 'due soon'], ['Not started by Backend', 'not started backend'], ['Contract ends in 30 days', 'contract ending'], ['Closed today', 'closed']];

  function find(text) {
    let rest = ' ' + text.toLowerCase().replace(/[?.,!]/g, ' ').replace(/\s+/g, ' ').trim() + ' '; const tests = [];
    for (const [w, t] of WORDS) if (rest.includes(` ${w} `)) { rest = rest.replace(` ${w} `, ' '); tests.push(t); }
    const words = rest.split(' ').filter(w => w && !STOP.includes(w)), all = Store.current();
    const hay = q => ' ' + [q.client, q.contact, q.owner, done(q) ? '' : q.assignee || '', q.id, q.title, q.designation].join(' ').toLowerCase();
    const any = tests.length + words.length > 0;
    const hit = any ? all.filter(q => tests.every(t => t(q)) && words.every(w => hay(q).includes(' ' + w) || q.id.slice(2) === w)) : [];
    const openHits = Rules.rank(hit, Store.now()), shut = hit.filter(done).sort((a, b) => b.closedAt - a.closedAt);
    return { any, words, hit, open: openHits, shut, guess: any && !hit.length && words.length ? guess(words[0], all) : null, answer: hit.length ? answer(hit, openHits, shut, words) : null };
  }
  function answer(hit, open, shut, words) {
    const n = (k, s) => k + (k === 1 ? ` ${s}y` : ` ${s}ies`), im = open.filter(q => Store.flag(q) === 'Immediate').length, late = open.filter(q => Rules.isLate(q, Store.now())).length;
    const facts = [im && im + ' Immediate', late && late + ' late'].filter(Boolean).join(' and '), one = new Set(hit.map(q => q.client)).size === 1 && words.length && hit[0].client.toLowerCase().startsWith(words[0]);
    const first = open[0], who = first && (first.assignee || first.owner);
    if (hit.length === 1) return { h: `${hit[0].id} is with ${done(hit[0]) ? hit[0].owner : who}, ${done(hit[0]) ? hit[0].status.toLowerCase() : Fmt.left(hit[0]).toLowerCase()}`, t: `${AI.short(hit[0])}, for ${hit[0].client}. RM: ${hit[0].owner}.` };
    const act = first && live(first) ? ` Do first: ${AI.short(first)}${one ? '' : ' for ' + first.client}, with ${who}.` : '';
    if (one) return { h: `${hit[0].client}: ${n(open.length, 'quer')} not closed${facts ? ', ' + facts : ''}`, t: `Contract ends in ${hit[0].renewalDays} days. ${shut.length} closed or cancelled today.${act}` };
    return { h: `${n(hit.length, 'quer')} found${facts ? ', ' + facts : ''}`, t: open.length ? act.trim() || 'Nothing here needs action now.' : 'All of these are finished.' };
  }
  function near(a, b) { const m = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 1; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length]; }
  function guess(w, all) { const names = [...new Set(all.flatMap(q => [q.client.split(' ')[0], q.contact, q.owner, q.assignee]).filter(Boolean))]; const g = names.map(n => [near(w, n.toLowerCase()), n]).sort((a, b) => a[0] - b[0])[0]; return g && g[0] <= 2 && g[0] < w.length / 2 ? g[1] : null; }
  /* A closed query with the same request, so the RM can ask that colleague. Not useful for account changes. */
  const similar = q => done(q) || q.assignee || q.type === 'User activation' ? null : Store.current().find(x => x.status === 'Closed' && x.title === q.title && x.owner !== q.owner);
  return { find, similar, CHIPS };
})();

/* Notes from the support teams: kind of query, status and remark. */
const Support = {
  KINDS: ['Custom file', 'Transaction', 'Project mapping', 'Project details', 'Cost sheet', 'Agreement required', 'Software not working', 'Teams not working', 'Outlook not working', 'New user'],
  of(q) {
    const s = SUPPORT[q.id]; if (!s && !q.assignee) return null;
    if (q.status === 'Cancelled') return null;
    const shut = q.status === 'Closed', by = q.assignee || s.by; if (!by) return null;
    const kind = s ? s.kind : /Backend/.test(q.type) ? 'Custom file' : /Software/.test(q.type) ? 'Software not working' : 'Project details';
    const m = Store.messages.filter(m => m.id === q.id && m.to === by).pop();
    return { by, team: q.waitingOn || s.team, kind, st: shut ? 'C' : s ? s.st : 'N', remark: shut ? (s && s.st === 'C' ? s.remark : 'Closed') : q.status === 'On hold' ? 'On hold, waiting for client' : s ? s.remark : 'No remark yet', msg: m };
  },
  list() {
    const L = Store.current().map(q => ({ q, s: this.of(q) })).filter(x => x.s);
    const it = Store.day ? [] : ITREQ.map(r => ({ q: { ...r, client: 'CE team', internal: true, status: 'Open', type: 'Software issue', received: Store.now() + r.receivedH * 36e5, due: Store.now() + r.dueH * 36e5 }, s: { by: r.by, team: r.team, kind: r.kind, st: r.st, remark: r.remark, msg: Store.messages.filter(m => m.id === r.id).pop() } }));
    return [...L, ...it].sort((a, b) => (a.s.st === 'C') - (b.s.st === 'C') || a.q.due - b.q.due);
  }
};
if (typeof module !== 'undefined') module.exports = { Search, Support };
