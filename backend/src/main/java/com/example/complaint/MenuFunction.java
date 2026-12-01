package com.example.complaint;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** 메뉴 안의 기능(조회·등록·수정·삭제·CSV 다운로드 등). 실행권은 role_permission(kind=FUNCTION). */
@Entity
@Table(name = "menu_function")
public class MenuFunction {
    public static final String RECORD_VIEW = "RECORD_VIEW", RECORD_CREATE = "RECORD_CREATE", RECORD_UPDATE = "RECORD_UPDATE",
            RECORD_DELETE = "RECORD_DELETE", RECORD_CSV = "RECORD_CSV", PERMISSION_GRANT = "PERMISSION_GRANT";

    @Id
    @Column(length = 30)
    private String code;
    @ManyToOne(optional = false)
    @JoinColumn(name = "menu_code", nullable = false)
    private Menu menu;
    @Column(nullable = false, length = 30)
    private String name;
    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    protected MenuFunction() {}
    public MenuFunction(String code, Menu menu, String name, int displayOrder) { this.code = code; this.menu = menu; this.name = name; this.displayOrder = displayOrder; }

    public String getCode() { return code; }
    public Menu getMenu() { return menu; }
    public String getName() { return name; }
    public int getDisplayOrder() { return displayOrder; }
}
