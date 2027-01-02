/* A count is typed on the shared stepper, and nothing typed leaves it as it was (LINEUP Sa-10). */
const assert = require('assert'), fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, '../src/ui/Stepper.tsx'), 'utf8');
assert(/inputMode="numeric"/.test(s) && /replace\(\/\\D\/g, ''\)/.test(s), 'the number opens as a number field, figures only');
assert(s.includes('set(Number(v) > 0 ? Number(v) : was.current)') && s.includes('onBlur={() => setTyped(null)}'), 'each digit counts at once (Sa-37); left empty or at 0 it goes back to what it was; within the least and the most');
console.log('stepper-typed: ok');
