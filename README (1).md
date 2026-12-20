# Integration tests (database)

The database layer is tested on a real PostgreSQL with every migration and the seed applied:

    npm run test:db

- `supabase/tests/scenarios.sql` — TEST 01–15 from the spec plus coupons, mock payments, privacy, earnings, test-center helpers
- `supabase/tests/security.sql` — RLS, column privileges, admin/test function guards, rate limits, production lock
- TEST 11 is run with two real concurrent sessions racing for the same job (see `run_local.sh`)
