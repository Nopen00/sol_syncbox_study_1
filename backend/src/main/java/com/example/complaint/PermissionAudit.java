package com.example.complaint;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 권한 변경 이력(D8): 누가 언제 어느 역할의 어떤 권한을 부여·해제(또는 위임·위임 해제)했는지. */
@Entity
@Table(name = "permission_audit")
public class PermissionAudit {
    public static final String GRANT = "GRANT", REVOKE = "REVOKE", DELEGATE = "DELEGATE", UNDELEGATE = "UNDELEGATE";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "actor_login_id", nullable = false, length = 30)
    private String actorLoginId;
    @Column(name = "target_role_code", nullable = false, length = 10)
    private String targetRoleCode;
    @Column(nullable = false, length = 10)
    private String kind;
    @Column(nullable = false, length = 30)
    private String target;
    @Column(nullable = false, length = 10)
    private String action;
    @Column(name = "changed_at", nullable = false)
    private LocalDateTime changedAt;

    protected PermissionAudit() {}
    public PermissionAudit(String actorLoginId, String targetRoleCode, String kind, String target, String action, LocalDateTime changedAt) {
        this.actorLoginId = actorLoginId;
        this.targetRoleCode = targetRoleCode;
        this.kind = kind;
        this.target = target;
        this.action = action;
        this.changedAt = changedAt;
    }

    public Long getId() { return id; }
    public String getActorLoginId() { return actorLoginId; }
    public String getTargetRoleCode() { return targetRoleCode; }
    public String getKind() { return kind; }
    public String getTarget() { return target; }
    public String getAction() { return action; }
    public LocalDateTime getChangedAt() { return changedAt; }
}
