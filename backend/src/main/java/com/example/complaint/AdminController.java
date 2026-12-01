package com.example.complaint;

import static com.example.complaint.ComplaintController.iso;
import static com.example.complaint.ComplaintController.now;
import static com.example.complaint.ComplaintController.num;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import jakarta.persistence.EntityManager;

/** 권한 관리·위임·메뉴 설정·기준 시간·관리자 비교·변경 이력. 메뉴 접근권은 @Perm, 위임 범위는 메서드 안에서 판정. */
@RestController
public class AdminController {
    /** D4: 최고관리자가 항상 쓸 수 있어야 하는 메뉴는 비활성화 불가. */
    private static final Set<String> ALWAYS_ACTIVE = Set.of(Menu.PERMISSION, Menu.MENU);
    private final RoleRepository roles;
    private final MenuRepository menus;
    private final MenuFunctionRepository functions;
    private final RolePermissionRepository perms;
    private final DelegationRepository delegations;
    private final PermissionAuditRepository audits;
    private final ComplaintRevisionRepository revisions;
    private final FacilityRepository facilities;
    private final EntityManager em;

    public AdminController(RoleRepository roles, MenuRepository menus, MenuFunctionRepository functions,
            RolePermissionRepository perms, DelegationRepository delegations, PermissionAuditRepository audits,
            ComplaintRevisionRepository revisions, FacilityRepository facilities, EntityManager em) {
        this.roles = roles;
        this.menus = menus;
        this.functions = functions;
        this.perms = perms;
        this.delegations = delegations;
        this.audits = audits;
        this.revisions = revisions;
        this.facilities = facilities;
        this.em = em;
    }

    private static ResponseEntity<?> error(int status, String message) {
        return ResponseEntity.status(status).body(Map.of("message", message));
    }

    private boolean targetExists(String kind, String target) {
        return RolePermission.MENU.equals(kind) ? menus.existsById(target)
                : RolePermission.FUNCTION.equals(kind) && functions.existsById(target);
    }

    /** 내가 하위 역할에 부여·해제할 수 있는 항목인가(G1): 최고관리자는 전부, 나머지는 위임받은 것만. */
    private boolean manageable(Role me, String kind, String target) {
        return me.isSuper() || delegations.existsByRoleCodeAndKindAndTarget(me.getCode(), kind, target);
    }

    // ---------- 권한표 ----------

    public record Fn(String code, String name) {}
    public record MenuRow(String code, String name, int order, boolean active, List<Fn> functions) {}
    public record RoleRow(String code, String name, int level, List<String> granted, List<String> delegated) {}
    public record PermissionTable(List<MenuRow> menus, List<RoleRow> roles, List<String> manageable, boolean canDelegate) {}

    /** 권한표: 나보다 하위 역할만, 각 역할의 부여 상태(kind:target)와 위임 범위, 내가 관리할 수 있는 항목. */
    @GetMapping("/api/admin/permissions")
    @Perm(menu = Menu.PERMISSION)
    @Transactional(readOnly = true)
    public PermissionTable permissionTable(@RequestAttribute("user") AppUser user) {
        Role me = user.getRole();
        List<MenuFunction> fns = functions.findAllByOrderByDisplayOrder();
        List<MenuRow> menuRows = menus.findAllByOrderByDisplayOrder().stream().map(m -> new MenuRow(m.getCode(), m.getName(),
                m.getDisplayOrder(), m.isActive(), fns.stream().filter(f -> f.getMenu().getCode().equals(m.getCode()))
                        .map(f -> new Fn(f.getCode(), f.getName())).toList())).toList();
        List<RolePermission> allPerms = perms.findAll();
        List<Delegation> allDel = delegations.findAll();
        List<RoleRow> roleRows = roles.findAll().stream().filter(r -> r.getLevel() > me.getLevel())
                .sorted((a, b) -> a.getLevel() - b.getLevel())
                .map(r -> new RoleRow(r.getCode(), r.getName(), r.getLevel(),
                        allPerms.stream().filter(p -> p.getRoleCode().equals(r.getCode())).map(p -> p.getKind() + ":" + p.getTarget()).toList(),
                        allDel.stream().filter(d -> d.getRoleCode().equals(r.getCode())).map(d -> d.getKind() + ":" + d.getTarget()).toList()))
                .toList();
        List<String> mine = new ArrayList<>();
        for (MenuRow m : menuRows) {
            if (manageable(me, RolePermission.MENU, m.code())) mine.add(RolePermission.MENU + ":" + m.code());
            for (Fn f : m.functions()) if (manageable(me, RolePermission.FUNCTION, f.code())) mine.add(RolePermission.FUNCTION + ":" + f.code());
        }
        return new PermissionTable(menuRows, roleRows, mine, me.isSuper());
    }

    public record ChangeRequest(String roleCode, String kind, String target, boolean granted) {}

    /** 메뉴 접근권·기능 실행권 부여/해제. 하위 역할 + 위임 범위 안에서만, 아니면 403(관리자_기능 요구사항·G1). */
    @PutMapping("/api/admin/permissions")
    @Perm(menu = Menu.PERMISSION, function = MenuFunction.PERMISSION_GRANT)
    @Transactional
    public ResponseEntity<?> change(@RequestBody ChangeRequest body, @RequestAttribute("user") AppUser user) {
        Role me = user.getRole();
        Role target = body.roleCode() == null ? null : roles.findById(body.roleCode()).orElse(null);
        if (target == null || !targetExists(body.kind(), body.target())) return error(400, "대상 역할 또는 권한 항목이 올바르지 않습니다.");
        if (target.getLevel() <= me.getLevel()) return error(403, "자기 역할과 동급·상위 역할의 권한은 변경할 수 없습니다.");
        if (!manageable(me, body.kind(), body.target())) return error(403, "위임받지 않은 권한은 변경할 수 없습니다.");
        var existing = perms.findByRoleCodeAndKindAndTarget(target.getCode(), body.kind(), body.target());
        if (body.granted() && existing.isEmpty()) perms.save(new RolePermission(target.getCode(), body.kind(), body.target()));
        else if (!body.granted() && existing.isPresent()) perms.delete(existing.get());
        else return ResponseEntity.ok(Map.of("changed", false));
        audits.save(new PermissionAudit(user.getLoginId(), target.getCode(), body.kind(), body.target(),
                body.granted() ? PermissionAudit.GRANT : PermissionAudit.REVOKE, now()));
        return ResponseEntity.ok(Map.of("changed", true));
    }

    /** 위임 범위 설정: 최고관리자만(D2·F5①), 대상은 중간관리자·일반 관리자. */
    @PutMapping("/api/admin/delegations")
    @Perm(menu = Menu.PERMISSION, function = MenuFunction.PERMISSION_GRANT)
    @Transactional
    public ResponseEntity<?> delegate(@RequestBody ChangeRequest body, @RequestAttribute("user") AppUser user) {
        if (!user.getRole().isSuper()) return error(403, "위임 범위는 최고관리자만 설정할 수 있습니다.");
        if (!Role.MID.equals(body.roleCode()) && !Role.ADMIN.equals(body.roleCode())) return error(400, "위임 대상은 중간관리자·일반 관리자입니다.");
        if (!targetExists(body.kind(), body.target())) return error(400, "권한 항목이 올바르지 않습니다.");
        var existing = delegations.findByRoleCodeAndKindAndTarget(body.roleCode(), body.kind(), body.target());
        if (body.granted() && existing.isEmpty()) delegations.save(new Delegation(body.roleCode(), body.kind(), body.target()));
        else if (!body.granted() && existing.isPresent()) delegations.delete(existing.get());
        else return ResponseEntity.ok(Map.of("changed", false));
        audits.save(new PermissionAudit(user.getLoginId(), body.roleCode(), body.kind(), body.target(),
                body.granted() ? PermissionAudit.DELEGATE : PermissionAudit.UNDELEGATE, now()));
        return ResponseEntity.ok(Map.of("changed", true));
    }

    // ---------- 메뉴 설정 ----------

    @GetMapping("/api/admin/menus")
    @Perm(menu = Menu.MENU)
    public List<MenuRow> menuList() {
        return menus.findAllByOrderByDisplayOrder().stream().map(m -> new MenuRow(m.getCode(), m.getName(), m.getDisplayOrder(), m.isActive(), List.of())).toList();
    }

    public record MenuEdit(String name, Integer order, Boolean active) {}

    @PutMapping("/api/admin/menus/{code}")
    @Perm(menu = Menu.MENU)
    @Transactional
    public ResponseEntity<?> editMenu(@PathVariable String code, @RequestBody MenuEdit body) {
        Menu m = menus.findById(code).orElse(null);
        if (m == null) return error(404, "메뉴를 찾을 수 없습니다.");
        if (body.name() == null || body.name().isBlank() || body.name().length() > 30) return error(400, "메뉴 이름은 1~30자로 입력하세요.");
        if (body.order() == null || body.order() < 1) return error(400, "표시 순서는 1 이상의 숫자로 입력하세요.");
        boolean active = body.active() == null || body.active();
        if (!active && ALWAYS_ACTIVE.contains(code)) return error(400, "권한 관리·메뉴 설정 메뉴는 비활성화할 수 없습니다.");
        m.edit(body.name().trim(), body.order(), active);
        return ResponseEntity.ok(Map.of("changed", true));
    }

    // ---------- 기준 시간 관리 ----------

    public record ThresholdEdit(Integer threshold) {}

    /** A7·F3: 시설별 기준 시간(분) 변경. 초과 판정은 조회 때 현재 기준으로 계산하므로 기존 기록에도 바로 반영된다. */
    @PutMapping("/api/admin/facilities/{id}/threshold")
    @Perm(menu = Menu.THRESHOLD)
    @Transactional
    public ResponseEntity<?> threshold(@PathVariable String id, @RequestBody ThresholdEdit body) {
        Facility f = facilities.findById(id).orElse(null);
        if (f == null) return error(404, "시설을 찾을 수 없습니다.");
        if (body.threshold() == null || body.threshold() < 1) return error(400, "기준 시간은 1분 이상의 정수로 입력하세요.");
        f.setThreshold(body.threshold());
        return ResponseEntity.ok(Map.of("changed", true));
    }

    // ---------- 관리자 비교 ----------

    public record GroupStat(String groupName, long validCount, long exceededCount, String exceedRate, String avgMinutes, long overDayCount) {}

    /** E4·F8·F9: 시설 유형별 유효·초과·초과율·평균 소요시간·하루(1,440분) 초과. 유효 = 삭제 안 됨 + 소요시간 > 0(A1). */
    @GetMapping("/api/admin/compare")
    @Perm(menu = Menu.COMPARE)
    @Transactional(readOnly = true)
    public List<GroupStat> compare() {
        List<Object[]> rows = em.createQuery("""
                select f.groupName, count(c),
                       sum(case when c.value > f.threshold then 1 else 0 end),
                       avg(c.value),
                       sum(case when c.value > 1440 then 1 else 0 end)
                from Complaint c join c.facility f
                where c.deleted = false and c.value > 0
                group by f.groupName order by f.groupName""", Object[].class).getResultList();
        return rows.stream().map(r -> {
            long valid = ((Number) r[0 + 1]).longValue(), exceeded = ((Number) r[2]).longValue();
            String rate = valid == 0 ? null : num(BigDecimal.valueOf(exceeded * 100).divide(BigDecimal.valueOf(valid), 2, RoundingMode.HALF_UP));
            String avg = r[3] == null ? null : num(new BigDecimal(r[3].toString()).setScale(2, RoundingMode.HALF_UP));
            return new GroupStat((String) r[0], valid, exceeded, rate, avg, ((Number) r[4]).longValue());
        }).toList();
    }

    // ---------- 변경 이력 ----------

    public record RevisionRow(Long id, String recordId, String observedAt, String value, String title, String updatedAt, String updatedBy) {}
    public record AuditRow(Long id, String actor, String targetRole, String kind, String target, String action, String changedAt) {}
    public record History(List<RevisionRow> revisions, List<AuditRow> permissionChanges) {}

    /** B7·D8·F10: 최근 200건씩. */
    @GetMapping("/api/admin/history")
    @Perm(menu = Menu.AUDIT)
    @Transactional(readOnly = true)
    public History history() {
        return new History(
                revisions.findTop200ByOrderByIdDesc().stream().map(r -> new RevisionRow(r.getId(), r.getComplaint().getRecordId(),
                        iso(r.getObservedAt()), num(r.getValue()), r.getTitle(), iso(r.getUpdatedAt()), r.getUpdatedBy())).toList(),
                audits.findTop200ByOrderByIdDesc().stream().map(a -> new AuditRow(a.getId(), a.getActorLoginId(), a.getTargetRoleCode(),
                        a.getKind(), a.getTarget(), a.getAction(), iso(a.getChangedAt()))).toList());
    }
}
