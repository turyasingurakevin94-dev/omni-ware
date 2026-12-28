/* next/accounts-demo.js: the Accounts sample day, loaded only on ?demo (src/apps/accounts/shell/store.ts). */
import { accountsDemo } from './index.ts';

(window as unknown as { owAccountsDemo: unknown }).owAccountsDemo = { accountsDemo };
