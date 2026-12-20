#!/usr/bin/env bash
# Runs all migrations + seed + scenario tests on a throwaway local PostgreSQL (no Supabase needed).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$HERE/.."
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
DATA="$(mktemp -d)"; PORT="${PGPORT_TEST:-54329}"
# initdb refuses to run as root; use the postgres OS user when we are root
RUN=""; if [ "$(id -u)" = "0" ]; then chown postgres "$DATA"; RUN="runuser -u postgres --"; fi
$RUN "$PGBIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
$RUN "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k $DATA" -l "$DATA/log" start -w >/dev/null
trap '$RUN "$PGBIN/pg_ctl" -D "$DATA" stop -m immediate >/dev/null; rm -rf "$DATA"' EXIT
export PGHOST="$DATA" PGPORT="$PORT" PGUSER=postgres
createdb im_test
PSQL="psql -X -q -v ON_ERROR_STOP=1 -d im_test"
$PSQL -f "$HERE/local_shim.sql"
for f in "$ROOT"/migrations/*.sql; do echo "migrate: $(basename "$f")"; $PSQL -f "$f"; done
$PSQL -f "$HERE/fixtures_auth_users.sql"
$PSQL -f "$ROOT/seed.sql"
$PSQL -c "select public.seed_test_data();"
echo "running scenarios"; $PSQL -f "$HERE/scenarios.sql"
echo "running security tests"; $PSQL -f "$HERE/security.sql"
echo "running TEST 11 concurrency (two riders accept at the same instant)"
$PSQL -f "$HERE/race_setup.sql" >/dev/null
ORDER="$(tr -d '[:space:]' < /tmp/im_race_order)"; START="$(( $(date +%s) + 2 ))"
for R in rider.test@im.local rider02.test@im.local; do
  psql -X -q -d im_test -v rider="$R" -v order="$ORDER" -v start="$START" -f "$HERE/race_accept.sql" > "/tmp/im_race_$R.log" 2>&1 &
done; wait
WINS=$(grep -l RIDER_ASSIGNED /tmp/im_race_*.log | wc -l); LOSSES=$(grep -l JOB_ALREADY_TAKEN /tmp/im_race_*.log | wc -l)
ASSIGN=$($PSQL -tA -c "select count(*) from public.rider_assignments where order_id = '$ORDER'")
echo "winners=$WINS losers=$LOSSES assignments=$ASSIGN"
[ "$WINS" = "1" ] && [ "$LOSSES" = "1" ] && [ "$ASSIGN" = "1" ] || { echo "RACE TEST FAILED"; cat /tmp/im_race_*.log; exit 1; }
echo "PASS T11 exactly one rider won the race"
echo "ALL DATABASE TESTS PASSED"
