// Simplified MESI model: two L1 caches, one line "x", shared L2.
// access() is pure; hops are [from, to, kind] for the animation.
function access(s, c, op) {
  const o = 1 - c, me = s.l1[c].st, them = s.l1[o].st;
  const A = 'Core ' + c, B = 'Core ' + o, cn = 'c' + c, on = 'c' + o;
  const next = { l1: s.l1.map(l => ({ ...l })), l2: s.l2, latest: s.latest };
  const set = (i, st, val) => { next.l1[i] = { st, val }; };
  const done = (name, hops, note) => ({ next, name, hops, note });

  if (op === 'read') {
    if (me !== 'I') return done('L1 hit', [], `${A} already holds a valid copy, so nothing reaches the interconnect.`);
    if (them === 'I') {
      set(c, 'E', s.l2);
      return done('ReadShared', [[cn, 'l2', 'req'], ['l2', cn, 'data']], `No other cache has the line. L2 supplies it and ${A} holds it Exclusive.`);
    }
    const val = s.l1[o].val;
    set(c, 'S', val); set(o, 'S', val);
    if (them === 'M') {
      next.l2 = val;
      return done('ReadShared', [[cn, on, 'req'], [on, cn, 'data'], [on, 'l2', 'data']], `The snoop finds modified data in ${B}. It supplies the line, L2 is updated, and both cores share it.`);
    }
    return done('ReadShared', [[cn, on, 'req'], [on, cn, 'data']], `The snoop hits a clean copy in ${B}. Both cores now share the line.`);
  }

  next.latest = s.latest + 1;
  set(c, 'M', next.latest);
  if (me === 'M') return done('L1 hit', [], `${A} already owns the line, so it writes again without any traffic.`);
  if (me === 'E') return done('Silent upgrade', [], `${A} has the only copy, so it moves from Exclusive to Modified without asking anyone.`);
  if (them !== 'I') set(o, 'I', null);
  if (me === 'S') return done('CleanUnique', [[cn, on, 'req']], `${A} needs ownership first, so the copy in ${B} is invalidated.`);
  if (them === 'I') return done('ReadUnique', [[cn, 'l2', 'req'], ['l2', cn, 'data']], `${A} fetches the line from L2 with ownership, then writes. L2 is now stale.`);
  return done('ReadUnique', [[cn, on, 'req'], [on, cn, 'data']], `${B} hands over the line and invalidates its copy. ${A} now owns it.`);
}
const RESET = { l1: [{ st: 'I', val: null }, { st: 'I', val: null }], l2: 0, latest: 0 };
if (typeof module !== 'undefined') module.exports = { access, RESET };
