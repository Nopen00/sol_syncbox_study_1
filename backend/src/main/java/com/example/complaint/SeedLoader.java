package com.example.complaint;

import static com.example.complaint.MenuFunction.*;
import static com.example.complaint.RolePermission.FUNCTION;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 역할·메뉴·기능·기본 권한을 테이블이 비어 있을 때만 넣는다(이후 관리자가 바꾼 값 유지, D3: 예시 표는 초기값).
 * 실습 계정 4개(super/mid/admin/user)는 환경변수 SEED_PASSWORD가 있을 때만 만들거나 비밀번호를 바꾼다(비밀번호를 파일에 두지 않음).
 */
@Component
@Order(3)
public class SeedLoader implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(SeedLoader.class);
    private final RoleRepository roles;
    private final MenuRepository menus;
    private final MenuFunctionRepository functions;
    private final RolePermissionRepository perms;
    private final AppUserRepository users;
    private final DelegationRepository delegations;
    private final String seedPassword;

    public SeedLoader(RoleRepository roles, MenuRepository menus, MenuFunctionRepository functions,
            RolePermissionRepository perms, AppUserRepository users, DelegationRepository delegations,
            @Value("${SEED_PASSWORD:}") String seedPassword) {
        this.delegations = delegations;
        this.roles = roles;
        this.menus = menus;
        this.functions = functions;
        this.perms = perms;
        this.users = users;
        this.seedPassword = seedPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (roles.count() == 0) seedPermissions();
        if (delegations.count() == 0) seedDelegations();
        if (seedPassword.isBlank()) {
            if (users.count() == 0) log.warn("실습 계정이 없습니다. 환경변수 SEED_PASSWORD를 지정해 실행하면 super/mid/admin/user 계정을 만듭니다.");
            return;
        }
        String hash = AuthController.BCRYPT.encode(seedPassword);
        Map.of("super", Role.SUPER, "mid", Role.MID, "admin", Role.ADMIN, "user", Role.USER).forEach((id, role) ->
                users.findById(id).ifPresentOrElse(u -> u.setPasswordHash(hash),
                        () -> users.save(new AppUser(id, hash, roles.getReferenceById(role)))));
        log.info("실습 계정 4개의 비밀번호를 SEED_PASSWORD로 설정했습니다.");
    }

    private void seedPermissions() {
        roles.saveAll(List.of(new Role(Role.SUPER, "최고관리자", 1), new Role(Role.MID, "중간관리자", 2),
                new Role(Role.ADMIN, "일반 관리자", 3), new Role(Role.USER, "사용자", 4)));

        Menu record = new Menu(Menu.RECORD, "기록 관리", 1);
        Menu permission = new Menu(Menu.PERMISSION, "권한 관리", 2);
        menus.saveAll(List.of(record, permission, new Menu(Menu.MENU, "메뉴 설정", 3),
                new Menu(Menu.THRESHOLD, "기준 시간 관리", 4), new Menu(Menu.COMPARE, "관리자 비교", 5),
                new Menu(Menu.AUDIT, "변경 이력", 6)));

        functions.saveAll(List.of(new MenuFunction(RECORD_VIEW, record, "조회", 1),
                new MenuFunction(RECORD_CREATE, record, "등록", 2), new MenuFunction(RECORD_UPDATE, record, "수정", 3),
                new MenuFunction(RECORD_DELETE, record, "삭제", 4), new MenuFunction(RECORD_CSV, record, "변경 CSV 다운로드", 5),
                new MenuFunction(PERMISSION_GRANT, permission, "메뉴·기능 권한 부여/해제", 1)));

        // 관리자_기능_요구사항 예시 표 + F4(삭제: 중간관리자까지) + F6·F9(새 메뉴는 최고관리자만, 관리자 비교는 관리자 3등급)
        // 최고관리자는 role_permission 없이 전부 허용(D4).
        grant(Role.MID, List.of(Menu.RECORD, Menu.PERMISSION, Menu.COMPARE),
                List.of(RECORD_VIEW, RECORD_CREATE, RECORD_UPDATE, RECORD_DELETE, RECORD_CSV, PERMISSION_GRANT));
        grant(Role.ADMIN, List.of(Menu.RECORD, Menu.PERMISSION, Menu.COMPARE),
                List.of(RECORD_VIEW, RECORD_CREATE, RECORD_UPDATE, PERMISSION_GRANT));
        grant(Role.USER, List.of(Menu.RECORD), List.of(RECORD_VIEW, RECORD_CREATE));
    }

    /** G1 초기 위임 범위: 중간관리자는 기록 관리 메뉴와 모든 기능, 일반 관리자는 요구사항 예시대로 기록 관리 메뉴 접근권과 수정 실행권. */
    private void seedDelegations() {
        String m = RolePermission.MENU;
        List.of(new Delegation(Role.MID, m, Menu.RECORD), new Delegation(Role.MID, FUNCTION, RECORD_VIEW),
                new Delegation(Role.MID, FUNCTION, RECORD_CREATE), new Delegation(Role.MID, FUNCTION, RECORD_UPDATE),
                new Delegation(Role.MID, FUNCTION, RECORD_DELETE), new Delegation(Role.MID, FUNCTION, RECORD_CSV),
                new Delegation(Role.ADMIN, m, Menu.RECORD), new Delegation(Role.ADMIN, FUNCTION, RECORD_UPDATE))
                .forEach(delegations::save);
    }

    private void grant(String role, List<String> menuCodes, List<String> functionCodes) {
        menuCodes.forEach(m -> perms.save(new RolePermission(role, RolePermission.MENU, m)));
        functionCodes.forEach(f -> perms.save(new RolePermission(role, FUNCTION, f)));
    }
}
