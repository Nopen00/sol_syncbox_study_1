# -*- coding: utf-8 -*-
"""6-2: changes.csv를 DB와 대조(ID·시설·완료 시각·최종 값·수정 시각, 건수).
사용: PW=<실습 계정 비밀번호> DB_PASSWORD=<DB 비밀번호> WEB=http://localhost:5174 DB=facility_complaint_test python tests/changes_check.py
"""
import csv, io, json, os, subprocess, sys, urllib.request
from datetime import datetime
from decimal import Decimal

sys.stdout.reconfigure(encoding="utf-8")
WEB = os.environ.get("WEB", "http://localhost:5173")
DB = os.environ.get("DB", "facility_complaint")
MYSQL = os.environ.get("MYSQL", r"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe")

req = urllib.request.Request(WEB + "/api/login", json.dumps({"loginId": "super", "password": os.environ["PW"]}).encode(),
                             {"content-type": "application/json"})
cookie = urllib.request.urlopen(req).headers["set-cookie"].split(";")[0]
res = urllib.request.urlopen(urllib.request.Request(WEB + "/api/complaints/changes.csv", headers={"cookie": cookie}))
text = res.read().decode("utf-8") if res.status == 200 else ""
rows = list(csv.DictReader(io.StringIO(text)))
local = lambda s: datetime.fromisoformat(s).replace(tzinfo=None)  # +09:00 → DB의 한국시간 값과 비교
api = {r["record_id"]: (r["entity_id"], local(r["observed_at"]), Decimal(r["value"]), local(r["updated_at"])) for r in rows}

sql = ("select c.record_id, c.entity_id, c.observed_at, c.value, c.updated_at from complaint c "
       "where c.deleted = 0 and exists (select 1 from complaint_revision r where r.record_id = c.record_id)")
out = subprocess.run([MYSQL, "-uroot", "-N", "-B", DB, "-e", sql], capture_output=True, text=True,
                     env={**os.environ, "MYSQL_PWD": os.environ["DB_PASSWORD"]}, check=True).stdout
db = {}
for line in out.strip().splitlines():
    rid, eid, obs, val, upd = line.split("\t")
    db[rid] = (eid, datetime.fromisoformat(obs), Decimal(val), datetime.fromisoformat(upd))

ok = True
def check(what, cond):
    global ok
    ok &= cond
    print(("PASS" if cond else "FAIL"), what)

check(f"헤더 record_id,entity_id,observed_at,value,updated_at", text.splitlines()[0] == "record_id,entity_id,observed_at,value,updated_at" if text else True)
check(f"건수 CSV {len(api)} = DB {len(db)} (기록당 1행)", len(api) == len(db) == len(rows))
diff = [k for k in db if api.get(k) != db[k]]
for k in diff[:3]: print("  CSV", api.get(k), "\n  DB ", db[k])
check(f"ID·시설·완료 시각·최종 값·수정 시각 일치 (불일치 {len(diff)}건 {diff[:3]})", not diff)
sys.exit(0 if ok else 1)
