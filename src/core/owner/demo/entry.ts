/* owner-demo.js: the Owner's sample day, loaded only on ?demo (src/apps/owner/shell/store.ts). */
import { ownerDemo } from './index.ts';

(window as unknown as { owOwnerDemo: unknown }).owOwnerDemo = { ownerDemo };
