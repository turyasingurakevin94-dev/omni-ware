-- 0195: an old debt-log line names its bill.
--
-- What a customer owes is their opening balance (the debt log's lines that name
-- no order) plus what each live invoice still owes (ow_customer_balance, 0169).
-- Lines written before the log carried quote_id name their bill only in the
-- note ("Auto-sync — INV-0197"), so the rule reads them as opening balance and
-- counts those bills twice. Live, 28 Dec 2026: 133 such lines; Mulongo owed
-- 3,095,000 and read 5,740,000.
--
-- This gives each such line its quote_id when the note's bill is this shop's
-- and this customer's. No amount, date or note changes, no line is added or
-- taken away, and customers.debt is not touched. Safe to run twice.

update customer_debt_log l
   set quote_id = q.id
  from saved_quotes q
 where l.quote_id is null
   and l.note ~ '^Auto-sync.{1,6}INV-\d+\s*$'
   and q.shop_id = l.shop_id
   and q.id = substring(l.note from 'INV-0*(\d+)')::bigint
   and q.payload ->> 'customerId' = l.customer_id;

notify pgrst, 'reload schema';
