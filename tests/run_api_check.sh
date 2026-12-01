#!/usr/bin/env bash
# 테스트 전용 DB(facility_complaint_test)로 서버를 띄우고 api.py의 단계를 실행한 뒤 종료.
# 사용: run.sh <단계...>   예) run.sh stage3   /  RESET=1 run.sh stage3 (테스트 DB를 새로 만들기)
SP="$(cd "$(dirname "$0")" && pwd)"; TMP="${TMPDIR:-$TEMP}"
cd "$SP/../backend" || exit 1
[ -f "$TMP/complaint_test_pw.txt" ] || python -c "import secrets;print(secrets.token_urlsafe(12))" > "$TMP/complaint_test_pw.txt"
export PW=$(cat "$TMP/complaint_test_pw.txt") STATE="$TMP/complaint_test_state.json" HIST="$SP/../history.csv"
DDL=update; [ -n "$RESET" ] && DDL=create
LOG="$TMP/complaint_test_server.log"
DB_URL="jdbc:mariadb://localhost:3306/facility_complaint_test?createDatabaseIfNotExist=true" \
DB_DIALECT=org.hibernate.dialect.MySQLDialect SEED_PASSWORD="$PW" \
  java -jar target/complaint-0.0.1-SNAPSHOT.jar --spring.jpa.hibernate.ddl-auto=$DDL > "$LOG" 2>&1 &
for t in $(seq 1 120); do grep -qE "Started Complaint|APPLICATION FAILED" "$LOG" && break; sleep 1; done
for t in $(seq 1 60); do grep -qE "history.csv loaded|complaint rows" "$LOG" && break; sleep 1; done
grep -E "APPLICATION FAILED|WARN.*DDL|ERROR" "$LOG" | cut -c1-220 | head -5
rc=0
for st in "$@"; do PYTHONIOENCODING=utf-8 python -I "$SP/api_check.py" "$st" || rc=1; done
PID=$(netstat -ano | grep ':8080 .*LISTENING' | awk '{print $5}' | head -1); [ -n "$PID" ] && taskkill //PID $PID //F >/dev/null
for t in $(seq 1 15); do netstat -ano | grep -q ':8080 .*LISTENING' || break; sleep 1; done
exit $rc
