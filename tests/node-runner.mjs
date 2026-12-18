import { runCases } from './calc.cases.js';
const r = runCases();
let bad = 0;
for (const c of r) { if (!c.ok) bad++; console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${c.name}${c.ok ? '' : ` (obtuvo ${c.got}, esperaba ${c.want})`}`); }
console.log(`\n${r.length - bad}/${r.length} pruebas correctas`);
process.exit(bad ? 1 : 0);
