/* A count is typed on the shared stepper, and nothing typed leaves it as it was (LINEUP Sa-10). */
const assert = require('assert'), fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, '../src/ui/Stepper.tsx'), 'utf8');
assert(/inputMode="numeric"/.test(s) && /replace\(\/\\D\/g, ''\)/.test(s), 'the number opens as a number field, figures only');
assert(/onBlur=\{\(\) => \{ const n = Number\(typed\); setTyped\(null\); if \(n > 0\) set\(n\); \}\}/.test(s), 'left empty or at 0: unchanged; else within the least and the most');
console.log('stepper-typed: ok');
