-- 공공시설 민원 처리 · DML (MariaDB 10.11 기준, MySQL 8에서도 실행 확인)
-- schema.sql 실행 후 사용. 앱도 처음 시작할 때 같은 초기 데이터를 넣는다(이미 있으면 건너뜀).
-- 실습 계정(super/mid/admin/user)은 비밀번호 해시가 필요해 앱이 .env의 SEED_PASSWORD로 만든다. 이 파일에는 넣지 않는다.
USE facility_complaint;

-- ============================================================
-- 1. 초기 데이터
-- ============================================================

-- 1-1. 시설 기준 (master.csv 26행)
INSERT INTO facility (entity_id, entity_name, group_name, threshold, unit) VALUES
  ('CHECK01', '시설 검산용', '검산 구간', 120, '분'),
  ('T5-E01', '시설 01', '도서관', 120, '분'),
  ('T5-E02', '시설 02', '도서관', 120, '분'),
  ('T5-E03', '시설 03', '도서관', 120, '분'),
  ('T5-E04', '시설 04', '도서관', 120, '분'),
  ('T5-E05', '시설 05', '도서관', 120, '분'),
  ('T5-E06', '시설 06', '체육관', 120, '분'),
  ('T5-E07', '시설 07', '체육관', 120, '분'),
  ('T5-E08', '시설 08', '체육관', 120, '분'),
  ('T5-E09', '시설 09', '체육관', 120, '분'),
  ('T5-E10', '시설 10', '체육관', 120, '분'),
  ('T5-E11', '시설 11', '공원', 120, '분'),
  ('T5-E12', '시설 12', '공원', 120, '분'),
  ('T5-E13', '시설 13', '공원', 120, '분'),
  ('T5-E14', '시설 14', '공원', 120, '분'),
  ('T5-E15', '시설 15', '공원', 120, '분'),
  ('T5-E16', '시설 16', '문화센터', 120, '분'),
  ('T5-E17', '시설 17', '문화센터', 120, '분'),
  ('T5-E18', '시설 18', '문화센터', 120, '분'),
  ('T5-E19', '시설 19', '문화센터', 120, '분'),
  ('T5-E20', '시설 20', '문화센터', 120, '분'),
  ('T5-E21', '시설 21', '주민센터', 120, '분'),
  ('T5-E22', '시설 22', '주민센터', 120, '분'),
  ('T5-E23', '시설 23', '주민센터', 120, '분'),
  ('T5-E24', '시설 24', '주민센터', 120, '분'),
  ('T5-E25', '시설 25', '주민센터', 120, '분');

-- 1-2. 처리 기록 (history.csv 50,000행). 서버에 파일을 올린 뒤 경로를 바꿔 실행 (클라이언트 --local-infile=1 필요)
--      ISO 시각 '2026-11-01T00:00:00.000+09:00'에서 앞 23자리(KST)를 저장한다.
LOAD DATA LOCAL INFILE 'history.csv' INTO TABLE complaint
  CHARACTER SET utf8mb4 FIELDS TERMINATED BY ',' LINES TERMINATED BY '\n' IGNORE 1 LINES
  (record_id, entity_id, @observed_at, value, @updated_at)
  SET observed_at = STR_TO_DATE(LEFT(@observed_at, 23), '%Y-%m-%dT%H:%i:%s.%f'),
      updated_at  = STR_TO_DATE(LEFT(@updated_at, 23), '%Y-%m-%dT%H:%i:%s.%f'),
      deleted = 0, origin = 'HISTORY';

-- 1-3. 역할 4등급
INSERT INTO role (code, name, level) VALUES
  ('SUPER', '최고관리자', 1), ('MID', '중간관리자', 2), ('ADMIN', '일반 관리자', 3), ('USER', '사용자', 4);

-- 1-4. 메뉴와 기능
INSERT INTO menu (code, name, display_order, active) VALUES
  ('RECORD', '기록 관리', 1, 1), ('PERMISSION', '권한 관리', 2, 1), ('MENU', '메뉴 설정', 3, 1),
  ('THRESHOLD', '기준 시간 관리', 4, 1), ('COMPARE', '관리자 비교', 5, 1), ('AUDIT', '변경 이력', 6, 1);

INSERT INTO menu_function (code, menu_code, name, display_order) VALUES
  ('RECORD_VIEW', 'RECORD', '조회', 1), ('RECORD_CREATE', 'RECORD', '등록', 2),
  ('RECORD_UPDATE', 'RECORD', '수정', 3), ('RECORD_DELETE', 'RECORD', '삭제', 4),
  ('RECORD_CSV', 'RECORD', '변경 CSV 다운로드', 5),
  ('PERMISSION_GRANT', 'PERMISSION', '메뉴·기능 권한 부여/해제', 1);

-- 1-5. 초기 권한 (최고관리자는 행 없이 활성 메뉴 전부 허용)
INSERT INTO role_permission (role_code, kind, target) VALUES
  ('MID', 'MENU', 'RECORD'), ('MID', 'MENU', 'PERMISSION'), ('MID', 'MENU', 'COMPARE'),
  ('MID', 'FUNCTION', 'RECORD_VIEW'), ('MID', 'FUNCTION', 'RECORD_CREATE'), ('MID', 'FUNCTION', 'RECORD_UPDATE'),
  ('MID', 'FUNCTION', 'RECORD_DELETE'), ('MID', 'FUNCTION', 'RECORD_CSV'), ('MID', 'FUNCTION', 'PERMISSION_GRANT'),
  ('ADMIN', 'MENU', 'RECORD'), ('ADMIN', 'MENU', 'PERMISSION'), ('ADMIN', 'MENU', 'COMPARE'),
  ('ADMIN', 'FUNCTION', 'RECORD_VIEW'), ('ADMIN', 'FUNCTION', 'RECORD_CREATE'), ('ADMIN', 'FUNCTION', 'RECORD_UPDATE'),
  ('ADMIN', 'FUNCTION', 'PERMISSION_GRANT'),
  ('USER', 'MENU', 'RECORD'), ('USER', 'FUNCTION', 'RECORD_VIEW'), ('USER', 'FUNCTION', 'RECORD_CREATE');

-- 1-6. 초기 위임 범위
INSERT INTO delegation (role_code, kind, target) VALUES
  ('MID', 'MENU', 'RECORD'), ('MID', 'FUNCTION', 'RECORD_VIEW'), ('MID', 'FUNCTION', 'RECORD_CREATE'),
  ('MID', 'FUNCTION', 'RECORD_UPDATE'), ('MID', 'FUNCTION', 'RECORD_DELETE'), ('MID', 'FUNCTION', 'RECORD_CSV'),
  ('ADMIN', 'MENU', 'RECORD'), ('ADMIN', 'FUNCTION', 'RECORD_UPDATE');

-- ============================================================
-- 2. 앱이 실행하는 주요 DML (예시 값)
-- ============================================================

-- 2-1. 기록 등록 (ID는 서버가 APP-000001부터 채번)
INSERT INTO complaint (record_id, entity_id, observed_at, value, title, content, deleted, origin)
VALUES ('APP-000001', 'T5-E01', '2026-11-30 14:00:00.000', 135.50, '열람실 냉방 고장', '2층 열람실 에어컨이 작동하지 않음', 0, 'APP');

-- 2-2. 기록 수정: 접수 시각(완료 시각 - 소요시간)은 고정하고, 새 완료 시각으로 소요시간을 다시 계산 + 이력 저장
UPDATE complaint
   SET value = ROUND(TIMESTAMPDIFF(SECOND, observed_at - INTERVAL ROUND(value * 60) SECOND, '2026-11-30 14:30:00.000') / 60, 2),
       observed_at = '2026-11-30 14:30:00.000', title = '열람실 냉방 고장(수리 완료)',
       updated_at = '2026-12-01 09:00:00.000', updated_by = 'mid'
 WHERE record_id = 'APP-000001' AND deleted = 0;
INSERT INTO complaint_revision (record_id, observed_at, value, title, content, updated_at, updated_by)
SELECT record_id, observed_at, value, title, content, updated_at, updated_by FROM complaint WHERE record_id = 'APP-000001';

-- 2-3. 소프트 삭제 / 5년보다 오래된 기록 정리 (시작 시·매일 03:00)
-- UPDATE complaint SET deleted = 1 WHERE record_id = 'APP-000001';
UPDATE complaint SET deleted = 1 WHERE deleted = 0 AND observed_at < NOW() - INTERVAL 5 YEAR;

-- 2-4. 기준 시간 변경 (초과 판정은 조회 때 계산하므로 기존 기록에 바로 반영)
-- UPDATE facility SET threshold = 90 WHERE entity_id = 'T5-E01';

-- 2-5. 권한 부여·해제 + 변경 이력
-- INSERT INTO role_permission (role_code, kind, target) VALUES ('USER', 'FUNCTION', 'RECORD_UPDATE');
-- DELETE FROM role_permission WHERE role_code = 'USER' AND kind = 'FUNCTION' AND target = 'RECORD_UPDATE';
-- INSERT INTO permission_audit (actor_login_id, target_role_code, kind, target, action, changed_at)
--   VALUES ('super', 'USER', 'FUNCTION', 'RECORD_UPDATE', 'GRANT', NOW(3));

-- ============================================================
-- 3. 확인 쿼리
-- ============================================================

-- 3-1. 적재 건수: 시설 26, 기록 50,000 (+ 앱 등록분)
SELECT (SELECT COUNT(*) FROM facility) AS facility_rows, (SELECT COUNT(*) FROM complaint WHERE origin = 'HISTORY') AS history_rows;

-- 3-2. 관리자 비교: 시설 유형별 유효·초과 건수와 초과율 (유효 = 삭제 안 됨 + 소요시간 > 0, 초과 = 소요시간 > 기준)
SELECT f.group_name,
       COUNT(*) AS valid_count,
       SUM(c.value > f.threshold) AS exceeded_count,
       ROUND(SUM(c.value > f.threshold) * 100 / COUNT(*), 2) AS exceed_rate,
       ROUND(AVG(c.value), 2) AS avg_minutes,
       SUM(c.value > 1440) AS over_day_count
  FROM complaint c JOIN facility f ON f.entity_id = c.entity_id
 WHERE c.deleted = 0 AND c.value > 0
 GROUP BY f.group_name
 ORDER BY exceed_rate DESC;

-- 3-3. changes.csv 대상: 수정 이력이 있는 삭제 안 된 기록의 최종 값
SELECT c.record_id, c.entity_id, c.observed_at, c.value, c.updated_at
  FROM complaint c
 WHERE c.deleted = 0 AND EXISTS (SELECT 1 FROM complaint_revision r WHERE r.record_id = c.record_id)
 ORDER BY c.updated_at, c.record_id;
