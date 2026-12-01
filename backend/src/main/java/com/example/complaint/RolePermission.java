package com.example.complaint;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * 역할에 부여된 권한 한 건. kind=MENU면 메뉴 접근권(target=메뉴 코드), FUNCTION이면 기능 실행권(target=기능 코드).
 * 행이 없으면 차단(기본 차단). 최고관리자는 행과 무관하게 전부 허용(D4).
 */
@Entity
@Table(name = "role_permission", uniqueConstraints = @UniqueConstraint(columnNames = { "role_code", "kind", "target" }))
public class RolePermission {
    public static final String MENU = "MENU", FUNCTION = "FUNCTION";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "role_code", nullable = false, length = 10)
    private String roleCode;
    @Column(nullable = false, length = 10)
    private String kind;
    @Column(nullable = false, length = 30)
    private String target;

    protected RolePermission() {}
    public RolePermission(String roleCode, String kind, String target) { this.roleCode = roleCode; this.kind = kind; this.target = target; }

    public String getRoleCode() { return roleCode; }
    public String getKind() { return kind; }
    public String getTarget() { return target; }
}
