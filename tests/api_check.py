# -*- coding: utf-8 -*-
"""API 검증용 작은 클라이언트. 사용: python -I api.py <단계> (비밀번호는 환경변수 PW)"""
import json, os, sys, io, urllib.request, urllib.error, http.cookiejar
from datetime import datetime, timedelta, timezone

sys.stdout.reconfigure(encoding="utf-8")
BASE = "http://localhost:8080"
PW = os.environ["PW"]
KST = timezone(timedelta(hours=9))
fails = []


class Client:
    def __init__(self, login):
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        s, _ = self.call("POST", "/api/login", {"loginId": login, "password": PW})
        assert s == 200, (login, s)

    def call(self, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(BASE + path, data=data, method=method,
                                     headers={"Content-Type": "application/json"} if data else {})
        try:
            r = self.op.open(req)
            raw = r.read()
            return r.status, (json.loads(raw) if raw and "json" in r.headers.get("Content-Type", "") else raw.decode("utf-8"))
        except urllib.error.HTTPError as e:
            raw = e.read()
            try:
                return e.code, json.loads(raw)
            except Exception:
                return e.code, raw.decode("utf-8", "replace")


def check(name, cond, extra=""):
    print(("OK   " if cond else "FAIL ") + name + (f"  {extra}" if extra and not cond else ""))
    if not cond:
        fails.append(name)


def t(dt):
    return dt.strftime("%Y-%m-%dT%H:%M:%S.000+09:00")


def stage3():
    now = datetime.now(KST).replace(microsecond=0)
    su, mid, adm, usr = Client("super"), Client("mid"), Client("admin"), Client("user")

    s, b = usr.call("GET", "/api/complaints?size=5")
    check("user 조회 200, history 50,000건", s == 200 and b["totalElements"] == 50000, (s, b if s != 200 else b["totalElements"]))
    s, b = usr.call("GET", "/api/complaints?groupName=" + urllib.parse.quote("도서관") + "&from=2026-10-01&to=2026-10-31")
    check("시설 유형·기간 필터", s == 200 and all(r["groupName"] == "도서관" and r["observedAt"].startswith("2026-10") for r in b["content"]) and b["totalElements"] > 0, b)

    s, b = usr.call("POST", "/api/complaints", {})
    check("빈 입력 400 + 사유", s == 400 and set(b["errors"]) >= {"entityId", "observedAt", "value", "title", "content"}, b)
    s, b = usr.call("POST", "/api/complaints", {"entityId": "T5-E01", "observedAt": t(now + timedelta(hours=1)), "value": "abc", "title": "x" * 101, "content": "c"})
    check("미래 시각·숫자 아님·제목 101자 거부", s == 400 and set(b["errors"]) == {"observedAt", "value", "title"}, b)
    s, b = usr.call("POST", "/api/complaints", {"entityId": "T5-E01", "observedAt": t(now - timedelta(days=365 * 5 + 2)), "value": "10", "title": "a", "content": "b"})
    check("5년 이전 시각 거부", s == 400 and "observedAt" in b["errors"], b)

    obs = now - timedelta(minutes=10)
    s, rec = usr.call("POST", "/api/complaints", {"entityId": "T5-E01", "observedAt": t(obs), "value": "130", "title": "실습 민원", "content": "실습 내용"})
    check("user 등록 200, APP- ID, updatedAt NULL", s == 200 and rec["recordId"].startswith("APP-") and rec["updatedAt"] is None and rec["exceeded"], rec)
    rid = rec["recordId"]
    check("접수 시각 = 완료 − 소요시간", rec["receivedAt"] == t(obs - timedelta(minutes=130)), rec)

    s, b = usr.call("PUT", f"/api/complaints/{rid}", {"observedAt": t(obs), "title": "x", "content": "y"})
    check("user 수정 403(기본 차단)", s == 403, (s, b))
    s, _ = usr.call("DELETE", f"/api/complaints/{rid}")
    check("user 삭제 403", s == 403)
    s, _ = usr.call("GET", "/api/complaints/changes.csv")
    check("user CSV 403", s == 403)
    s, _ = adm.call("GET", "/api/complaints/changes.csv")
    check("admin CSV 403(기본 차단)", s == 403)
    s, _ = adm.call("DELETE", f"/api/complaints/{rid}")
    check("admin 삭제 403(F4)", s == 403)

    obs2 = obs - timedelta(minutes=30)
    s, b = adm.call("PUT", f"/api/complaints/{rid}", {"observedAt": t(obs2), "title": "실습 민원(수정)", "content": "실습 내용"})
    check("admin 수정 200, 소요시간 재계산 130→100, ID 유지", s == 200 and b["value"] == "100" and b["recordId"] == rid and b["updatedBy"] == "admin" and not b["exceeded"], b)
    s, b = adm.call("PUT", f"/api/complaints/{rid}", {"observedAt": t(obs2 + timedelta(minutes=5)), "title": "실습 민원(2차 수정)", "content": "실습 내용"})
    check("두 번째 수정 105", s == 200 and b["value"] == "105", b)
    last = b

    s, b = adm.call("PUT", "/api/complaints/T5-R00001", {"observedAt": "2026-11-01T09:00:00.000+09:00", "title": "", "content": ""})
    check("history 기록 수정(제목·내용 없이) 200", s == 200, b)

    s, csv = mid.call("GET", "/api/complaints/changes.csv")
    lines = csv.strip().split("\n") if s == 200 else []
    mine = [l for l in lines if l.startswith(rid + ",")]
    check("mid CSV: 헤더·수정 기록 2건·실습 기록 1행(최신)", s == 200 and lines[0] == "record_id,entity_id,observed_at,value,updated_at"
          and len(lines) == 3 and len(mine) == 1 and mine[0].split(",")[3] == "105" and mine[0].split(",")[4] == last["updatedAt"], csv)

    s, _ = mid.call("DELETE", "/api/complaints/T5-R00001")
    check("mid 삭제 204", s == 204)
    s, csv = mid.call("GET", "/api/complaints/changes.csv")
    check("삭제 기록은 CSV 제외", s == 200 and "T5-R00001" not in csv and rid in csv, csv)
    s, b = su.call("GET", "/api/complaints?size=1")
    check("삭제 기록은 목록 제외(50,000)", b["totalElements"] == 50000, b["totalElements"])  # 50,000 - 1 + 1(APP)
    with open(os.environ.get("STATE", "state.json"), "w") as f:
        json.dump({"rid": rid, "value": "105", "updatedAt": last["updatedAt"]}, f)


def stage3_restart():
    st = json.load(open(os.environ.get("STATE", "state.json")))
    mid = Client("mid")
    s, csv = mid.call("GET", "/api/complaints/changes.csv")
    row = [l for l in csv.split("\n") if l.startswith(st["rid"] + ",")]
    check("재시작 후 수정값·수정 시각 유지", row and row[0].split(",")[3] == st["value"] and row[0].split(",")[4] == st["updatedAt"], csv)


def perm(c, role, kind, target, granted, path="/api/admin/permissions"):
    return c.call("PUT", path, {"roleCode": role, "kind": kind, "target": target, "granted": granted})[0]


def stage4():
    st = json.load(open(os.environ.get("STATE", "state.json")))
    rid = st["rid"]
    su, mid, adm, usr = Client("super"), Client("mid"), Client("admin"), Client("user")
    now = datetime.now(KST).replace(microsecond=0)
    body = lambda m: {"observedAt": t(now - timedelta(minutes=m)), "title": "실습 민원", "content": "실습 내용"}

    # 관리자_기능 요구사항 4단계 검증 (최고관리자가 사용자 역할 권한 변경)
    s1, _ = usr.call("GET", "/api/complaints?size=1"); s2, _ = usr.call("PUT", f"/api/complaints/{rid}", body(1))
    check("1단계: 메뉴 접근 O·수정 차단 → 조회 200, 수정 403", s1 == 200 and s2 == 403, (s1, s2))
    check("2단계: 수정 실행권 부여 200", perm(su, "USER", "FUNCTION", "RECORD_UPDATE", True) == 200)
    s2, b = usr.call("PUT", f"/api/complaints/{rid}", body(2))
    check("2단계: 사용자 수정 200(다음 요청부터 반영)", s2 == 200, (s2, b))
    me = usr.call("GET", "/api/me")[1]
    check("2단계: /api/me에 수정 기능 표시", "RECORD_UPDATE" in me["menus"][0]["functions"], me)
    perm(su, "USER", "FUNCTION", "RECORD_UPDATE", False)
    s1, _ = usr.call("GET", "/api/complaints?size=1"); s2, _ = usr.call("PUT", f"/api/complaints/{rid}", body(3))
    check("3단계: 수정 실행권 해제 → 조회 200, 수정 403", s1 == 200 and s2 == 403, (s1, s2))
    perm(su, "USER", "FUNCTION", "RECORD_UPDATE", True); perm(su, "USER", "MENU", "RECORD", False)
    s1, _ = usr.call("GET", "/api/complaints?size=1"); s2, _ = usr.call("PUT", f"/api/complaints/{rid}", body(4))
    me = usr.call("GET", "/api/me")[1]
    check("4단계: 메뉴 접근 해제 → 조회·수정 모두 403, 메뉴 사라짐", s1 == 403 and s2 == 403 and me["menus"] == [], (s1, s2, me))
    perm(su, "USER", "MENU", "RECORD", True)
    s2, _ = usr.call("PUT", f"/api/complaints/{rid}", body(5))
    check("메뉴 접근 재부여 → 저장된 수정 실행권으로 다시 수정 가능", s2 == 200, s2)
    perm(su, "USER", "FUNCTION", "RECORD_UPDATE", False)

    # 위임 범위(G1)
    check("admin: 위임받은 수정 실행권을 사용자에게 부여 200", perm(adm, "USER", "FUNCTION", "RECORD_UPDATE", True) == 200)
    check("admin: 위임받지 않은 CSV 실행권 부여 403", perm(adm, "USER", "FUNCTION", "RECORD_CSV", True) == 403)
    check("admin: 동급(ADMIN) 변경 403", perm(adm, "ADMIN", "FUNCTION", "RECORD_UPDATE", False) == 403)
    check("admin: 상위(MID) 변경 403", perm(adm, "MID", "FUNCTION", "RECORD_UPDATE", False) == 403)
    check("mid: 위임받은 CSV 실행권을 일반 관리자에게 부여 200", perm(mid, "ADMIN", "FUNCTION", "RECORD_CSV", True) == 200)
    s, _ = adm.call("GET", "/api/complaints/changes.csv")
    check("→ 일반 관리자 CSV 다운로드 가능", s == 200, s)
    check("mid: 위임받지 않은 권한 관리 메뉴 부여 403", perm(mid, "USER", "MENU", "PERMISSION", True) == 403)
    check("mid: 위임 범위 설정 403(최고관리자만)", perm(mid, "ADMIN", "FUNCTION", "RECORD_CSV", True, "/api/admin/delegations") == 403)
    check("super: 일반 관리자에게 CSV 위임 200", perm(su, "ADMIN", "FUNCTION", "RECORD_CSV", True, "/api/admin/delegations") == 200)
    check("→ admin이 사용자에게 CSV 부여 200", perm(adm, "USER", "FUNCTION", "RECORD_CSV", True) == 200)
    check("super: 최고관리자 역할 변경 403", perm(su, "SUPER", "MENU", "RECORD", False) == 403)
    s, b = mid.call("GET", "/api/admin/permissions")
    check("mid 권한표: 하위 역할(ADMIN·USER)만", s == 200 and [r["code"] for r in b["roles"]] == ["ADMIN", "USER"] and not b["canDelegate"], b)

    # 메뉴 설정
    s, _ = su.call("PUT", "/api/admin/menus/COMPARE", {"name": "관리자 비교", "order": 5, "active": False})
    s2, _ = mid.call("GET", "/api/admin/compare")
    check("메뉴 비활성 → 해당 API 403", s == 200 and s2 == 403, (s, s2))
    su.call("PUT", "/api/admin/menus/COMPARE", {"name": "시설 유형 비교", "order": 5, "active": True})
    me = mid.call("GET", "/api/me")[1]
    check("재활성 + 이름 변경 반영", any(m["code"] == "COMPARE" and m["name"] == "시설 유형 비교" for m in me["menus"]), me)
    s, _ = su.call("PUT", "/api/admin/menus/PERMISSION", {"name": "권한 관리", "order": 2, "active": False})
    check("권한 관리 메뉴 비활성화 거부 400", s == 400)
    check("mid 메뉴 설정 403", mid.call("GET", "/api/admin/menus")[0] == 403)

    # 기준 시간 (F3: 기존 기록 판정도 새 기준)
    find = lambda: [r for r in su.call("GET", "/api/complaints?size=100")[1]["content"] if r["recordId"] == rid][0]
    v = int(float(find()["value"]))
    su.call("PUT", "/api/admin/facilities/T5-E01/threshold", {"threshold": v + 1}); a = find()
    su.call("PUT", "/api/admin/facilities/T5-E01/threshold", {"threshold": v - 1}); b2 = find()
    check("기준 시간 변경 시 기존 기록 초과 판정이 새 기준으로 바뀜", not a["exceeded"] and b2["exceeded"] and b2["threshold"] == v - 1, (v, a, b2))
    su.call("PUT", "/api/admin/facilities/T5-E01/threshold", {"threshold": 120})
    check("mid 기준 시간 변경 403", mid.call("PUT", "/api/admin/facilities/T5-E01/threshold", {"threshold": 100})[0] == 403)

    # 관리자 비교 (history.csv로 독립 계산해 대조)
    import csv as _csv
    hist = list(_csv.DictReader(open(os.environ["HIST"], encoding="utf-8")))
    lib = {f"T5-E0{i}" for i in range(1, 6)}
    s, stats = mid.call("GET", "/api/admin/compare")
    g = {x["groupName"]: x for x in stats}
    app = [r for r in su.call("GET", "/api/complaints?size=100")[1]["content"] if r["recordId"] == rid][0]
    vals = [float(r["value"]) for r in hist if r["entity_id"] in lib and r["record_id"] != "T5-R00001" and float(r["value"]) > 0]
    vals.append(float(app["value"]))
    exp_valid, exp_exc = len(vals), sum(v > 120 for v in vals)
    check("비교: 도서관 유효·초과 건수가 CSV 독립 계산과 일치", s == 200 and g["도서관"]["validCount"] == exp_valid and g["도서관"]["exceededCount"] == exp_exc,
          (g.get("도서관"), exp_valid, exp_exc))
    check("비교: 6개 그룹(검산 구간 포함)", len(stats) == 6, [x["groupName"] for x in stats])
    check("user 비교 403", usr.call("GET", "/api/admin/compare")[0] == 403)

    # 변경 이력
    s, h = su.call("GET", "/api/admin/history")
    check("이력: 기록 수정·권한 변경 모두 기록", s == 200 and len(h["revisions"]) >= 4 and any(a["actor"] == "admin" and a["action"] == "GRANT" for a in h["permissionChanges"])
          and any(a["action"] == "DELEGATE" for a in h["permissionChanges"]), (s, len(h.get("revisions", [])) if s == 200 else h))
    check("mid 이력 403", mid.call("GET", "/api/admin/history")[0] == 403)


if __name__ == "__main__":
    import urllib.parse
    globals()[sys.argv[1]]()
    print("FAILED:", fails if fails else "none")
    sys.exit(1 if fails else 0)
