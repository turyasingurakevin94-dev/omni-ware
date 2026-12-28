/* supplier-demo.js: the Supplier sample day, loaded only on ?demo (src/apps/supplier/shell/store.ts). */
import { supplierDemo } from './index.ts';

(window as unknown as { owSupplierDemo: unknown }).owSupplierDemo = { supplierDemo };
