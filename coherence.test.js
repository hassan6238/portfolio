// Run: node coherence.test.js
const assert = require('assert');
const { access, RESET } = require('./coherence.js');
let s = RESET;
for (let i = 0; i < 20000; i++) {
  const c = Math.random() < 0.5 ? 0 : 1, op = Math.random() < 0.5 ? 'read' : 'write';
  s = access(s, c, op).next;
  const st = s.l1.map(l => l.st);
  if (st.some(x => x === 'M' || x === 'E')) assert(st.includes('I'), 'single owner: ' + st);
  for (const l of s.l1) if (l.st !== 'I') assert.strictEqual(l.val, s.latest, 'no stale valid copy');
  if (!st.includes('M')) assert.strictEqual(s.l2, s.latest, 'L2 current unless a core is Modified');
}
console.log('coherence ok');
