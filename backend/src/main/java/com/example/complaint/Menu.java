package com.example.complaint;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 메뉴(F6). 이름·순서·활성은 최고관리자가 메뉴 설정에서 편집. */
@Entity
@Table(name = "menu")
public class Menu {
    public static final String RECORD = "RECORD", PERMISSION = "PERMISSION", MENU = "MENU",
            THRESHOLD = "THRESHOLD", COMPARE = "COMPARE", AUDIT = "AUDIT";

    @Id
    @Column(length = 20)
    private String code;
    @Column(nullable = false, length = 30)
    private String name;
    @Column(name = "display_order", nullable = false)
    private int displayOrder;
    @Column(nullable = false)
    private boolean active;

    protected Menu() {}
    public Menu(String code, String name, int displayOrder) { this.code = code; this.name = name; this.displayOrder = displayOrder; this.active = true; }

    public String getCode() { return code; }
    public String getName() { return name; }
    public int getDisplayOrder() { return displayOrder; }
    public boolean isActive() { return active; }

    public void edit(String name, int displayOrder, boolean active) {
        this.name = name;
        this.displayOrder = displayOrder;
        this.active = active;
    }
}
