package com.example.complaint;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * 위임 범위(G1): 관리자 역할(MID·ADMIN)이 하위 역할에 부여·해제할 수 있는 메뉴 접근권(kind=MENU)·기능 실행권(kind=FUNCTION).
 * 최고관리자만 설정한다. 최고관리자 자신은 위임 없이 전부 관리.
 */
@Entity
@Table(name = "delegation", uniqueConstraints = @UniqueConstraint(columnNames = { "role_code", "kind", "target" }))
public class Delegation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "role_code", nullable = false, length = 10)
    private String roleCode;
    @Column(nullable = false, length = 10)
    private String kind;
    @Column(nullable = false, length = 30)
    private String target;

    protected Delegation() {}
    public Delegation(String roleCode, String kind, String target) { this.roleCode = roleCode; this.kind = kind; this.target = target; }

    public String getRoleCode() { return roleCode; }
    public String getKind() { return kind; }
    public String getTarget() { return target; }
}
