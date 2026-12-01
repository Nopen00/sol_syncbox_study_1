package com.example.complaint;

import org.springframework.stereotype.Service;

/** 판정 순서(D1·F5③): 메뉴 활성 → 메뉴 접근권 → 기능 실행권. 최고관리자는 활성 메뉴 전부 허용(D4). */
@Service
public class PermissionService {
    private final MenuRepository menus;
    private final RolePermissionRepository perms;

    public PermissionService(MenuRepository menus, RolePermissionRepository perms) {
        this.menus = menus;
        this.perms = perms;
    }

    public boolean canAccessMenu(Role role, String menuCode) {
        Menu m = menus.findById(menuCode).orElse(null);
        if (m == null || !m.isActive()) return false;
        return role.isSuper() || perms.existsByRoleCodeAndKindAndTarget(role.getCode(), RolePermission.MENU, menuCode);
    }

    public boolean can(Role role, String menuCode, String functionCode) {
        if (!canAccessMenu(role, menuCode)) return false;
        if (functionCode == null || functionCode.isEmpty() || role.isSuper()) return true;
        return perms.existsByRoleCodeAndKindAndTarget(role.getCode(), RolePermission.FUNCTION, functionCode);
    }
}
