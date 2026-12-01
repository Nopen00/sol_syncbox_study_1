package com.example.complaint;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 4등급 역할. level이 작을수록 상위(1=최고관리자 … 4=사용자). */
@Entity
@Table(name = "role")
public class Role {
    public static final String SUPER = "SUPER", MID = "MID", ADMIN = "ADMIN", USER = "USER";

    @Id
    @Column(length = 10)
    private String code;
    @Column(nullable = false, length = 20)
    private String name;
    @Column(nullable = false)
    private int level;

    protected Role() {}
    public Role(String code, String name, int level) { this.code = code; this.name = name; this.level = level; }

    public String getCode() { return code; }
    public String getName() { return name; }
    public int getLevel() { return level; }
    public boolean isSuper() { return SUPER.equals(code); }
}
