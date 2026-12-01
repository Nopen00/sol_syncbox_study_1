package com.example.complaint;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** 실습 계정. 역할별 1개, 비밀번호는 BCrypt 해시만 저장(D5). */
@Entity
@Table(name = "app_user")
public class AppUser {
    @Id
    @Column(name = "login_id", length = 30)
    private String loginId;
    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;
    @ManyToOne(optional = false)
    @JoinColumn(name = "role_code", nullable = false)
    private Role role;

    protected AppUser() {}
    public AppUser(String loginId, String passwordHash, Role role) { this.loginId = loginId; this.passwordHash = passwordHash; this.role = role; }

    public String getLoginId() { return loginId; }
    public String getPasswordHash() { return passwordHash; }
    public Role getRole() { return role; }
    public void setPasswordHash(String h) { this.passwordHash = h; }
}
