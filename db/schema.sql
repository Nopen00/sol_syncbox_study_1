-- 공공시설 민원 처리 · DDL (MariaDB 10.11 기준, MySQL 8에서도 실행 확인)
-- 앱은 시작할 때 JPA(ddl-auto=update)로 같은 구조를 만든다. 이 스크립트는 DB를 직접 만들 때 쓴다.
-- 시각 컬럼은 한국시간(KST) 값을 그대로 저장한다. 화면·CSV에는 +09:00을 붙여 내보낸다.

CREATE DATABASE IF NOT EXISTS facility_complaint DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE facility_complaint;

-- 1. 시설 기준 (master.csv)
CREATE TABLE facility (
  entity_id   VARCHAR(20) NOT NULL COMMENT '시설 ID (예: T5-E01, CHECK01)',
  entity_name VARCHAR(50) NOT NULL COMMENT '시설 이름',
  group_name  VARCHAR(30) NOT NULL COMMENT '시설 유형 (도서관·체육관·공원·문화센터·주민센터·검산 구간)',
  threshold   INT         NOT NULL COMMENT '처리 기준 시간(분), 1 이상',
  unit        VARCHAR(10) NOT NULL COMMENT '단위 (분)',
  PRIMARY KEY (entity_id)
) ENGINE=InnoDB COMMENT='시설별 처리 기준';

-- 2. 민원 처리 기록 (history.csv + 앱 등록)
CREATE TABLE complaint (
  record_id   VARCHAR(30)   NOT NULL COMMENT '기록 ID. history는 CSV 값, 앱 등록은 APP-000001 형식. 수정해도 불변',
  entity_id   VARCHAR(20)   NOT NULL COMMENT '시설 ID. 등록 후 변경 불가',
  observed_at DATETIME(6)   NOT NULL COMMENT '처리 완료 시각 (KST)',
  value       DECIMAL(12,2) NOT NULL COMMENT '처리 소요시간(분). 접수 시각 = observed_at - value',
  title       VARCHAR(100)  NULL     COMMENT '민원 제목 (앱 등록 시 필수, history는 없음)',
  content     VARCHAR(500)  NULL     COMMENT '민원 내용 (앱 등록 시 필수, history는 없음)',
  updated_at  DATETIME(6)   NULL     COMMENT '최근 수정 시각 (KST)',
  updated_by  VARCHAR(50)   NULL     COMMENT '최근 수정자 로그인 ID',
  deleted     BIT(1)        NOT NULL COMMENT '소프트 삭제 여부',
  origin      VARCHAR(10)   NOT NULL COMMENT 'HISTORY(CSV 적재) / APP(앱 등록)',
  PRIMARY KEY (record_id),
  KEY fk_complaint_facility (entity_id),
  CONSTRAINT fk_complaint_facility FOREIGN KEY (entity_id) REFERENCES facility (entity_id)
) ENGINE=InnoDB COMMENT='민원 처리 완료 기록';

-- 3. 기록 수정 이력 (수정할 때마다 수정 후 값 1행)
CREATE TABLE complaint_revision (
  id          BIGINT        NOT NULL AUTO_INCREMENT,
  record_id   VARCHAR(30)   NOT NULL COMMENT '수정한 기록',
  observed_at DATETIME(6)   NOT NULL COMMENT '수정 후 처리 완료 시각',
  value       DECIMAL(12,2) NOT NULL COMMENT '수정 후 소요시간(분)',
  title       VARCHAR(100)  NULL,
  content     VARCHAR(500)  NULL,
  updated_at  DATETIME(6)   NOT NULL COMMENT '수정 시각',
  updated_by  VARCHAR(50)   NOT NULL COMMENT '수정자',
  PRIMARY KEY (id),
  KEY idx_revision_record (record_id),
  CONSTRAINT fk_revision_complaint FOREIGN KEY (record_id) REFERENCES complaint (record_id)
) ENGINE=InnoDB COMMENT='기록 수정 이력. 존재하면 changes.csv 대상';

-- 4. 역할 (4등급)
CREATE TABLE role (
  code  VARCHAR(10) NOT NULL COMMENT 'SUPER / MID / ADMIN / USER',
  name  VARCHAR(20) NOT NULL,
  level INT         NOT NULL COMMENT '1=최고관리자 … 4=사용자. 숫자가 클수록 하위',
  PRIMARY KEY (code)
) ENGINE=InnoDB COMMENT='역할';

-- 5. 계정
CREATE TABLE app_user (
  login_id      VARCHAR(30)  NOT NULL,
  password_hash VARCHAR(100) NOT NULL COMMENT 'BCrypt 해시 (평문 저장 안 함)',
  role_code     VARCHAR(10)  NOT NULL,
  PRIMARY KEY (login_id),
  KEY fk_user_role (role_code),
  CONSTRAINT fk_user_role FOREIGN KEY (role_code) REFERENCES role (code)
) ENGINE=InnoDB COMMENT='로그인 계정';

-- 6. 메뉴
CREATE TABLE menu (
  code          VARCHAR(20) NOT NULL COMMENT 'RECORD / PERMISSION / MENU / THRESHOLD / COMPARE / AUDIT',
  name          VARCHAR(30) NOT NULL COMMENT '표시 이름 (메뉴 설정에서 변경)',
  display_order INT         NOT NULL COMMENT '표시 순서',
  active        BIT(1)      NOT NULL COMMENT '비활성이면 최고관리자도 접근 불가',
  PRIMARY KEY (code)
) ENGINE=InnoDB COMMENT='메뉴';

-- 7. 메뉴별 기능
CREATE TABLE menu_function (
  code          VARCHAR(30) NOT NULL COMMENT '예: RECORD_UPDATE',
  menu_code     VARCHAR(20) NOT NULL,
  name          VARCHAR(30) NOT NULL,
  display_order INT         NOT NULL,
  PRIMARY KEY (code),
  KEY fk_function_menu (menu_code),
  CONSTRAINT fk_function_menu FOREIGN KEY (menu_code) REFERENCES menu (code)
) ENGINE=InnoDB COMMENT='메뉴 안의 기능';

-- 8. 역할별 권한 (메뉴 접근권 / 기능 실행권). 행이 없으면 차단
CREATE TABLE role_permission (
  id        BIGINT      NOT NULL AUTO_INCREMENT,
  role_code VARCHAR(10) NOT NULL,
  kind      VARCHAR(10) NOT NULL COMMENT 'MENU(메뉴 접근권) / FUNCTION(기능 실행권)',
  target    VARCHAR(30) NOT NULL COMMENT 'kind=MENU면 menu.code, FUNCTION이면 menu_function.code',
  PRIMARY KEY (id),
  UNIQUE KEY uk_role_permission (role_code, kind, target),
  CONSTRAINT fk_permission_role FOREIGN KEY (role_code) REFERENCES role (code)
) ENGINE=InnoDB COMMENT='역할별 권한';

-- 9. 위임 범위 (중간·일반 관리자가 하위 역할에 부여·해제할 수 있는 항목, 최고관리자가 설정)
CREATE TABLE delegation (
  id        BIGINT      NOT NULL AUTO_INCREMENT,
  role_code VARCHAR(10) NOT NULL COMMENT 'MID / ADMIN',
  kind      VARCHAR(10) NOT NULL,
  target    VARCHAR(30) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_delegation (role_code, kind, target),
  CONSTRAINT fk_delegation_role FOREIGN KEY (role_code) REFERENCES role (code)
) ENGINE=InnoDB COMMENT='권한 위임 범위';

-- 10. 권한 변경 이력 (기록 보존을 위해 FK 없음)
CREATE TABLE permission_audit (
  id               BIGINT      NOT NULL AUTO_INCREMENT,
  actor_login_id   VARCHAR(30) NOT NULL COMMENT '변경한 관리자',
  target_role_code VARCHAR(10) NOT NULL COMMENT '대상 역할',
  kind             VARCHAR(10) NOT NULL,
  target           VARCHAR(30) NOT NULL,
  action           VARCHAR(10) NOT NULL COMMENT 'GRANT / REVOKE / DELEGATE / UNDELEGATE',
  changed_at       DATETIME(6) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB COMMENT='권한·위임 변경 이력';
