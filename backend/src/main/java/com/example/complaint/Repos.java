package com.example.complaint;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

interface RoleRepository extends JpaRepository<Role, String> {}

interface ComplaintRevisionRepository extends JpaRepository<ComplaintRevision, Long> {
    List<ComplaintRevision> findTop200ByOrderByIdDesc();
}

interface AppUserRepository extends JpaRepository<AppUser, String> {}

interface MenuRepository extends JpaRepository<Menu, String> {
    List<Menu> findAllByOrderByDisplayOrder();
}

interface MenuFunctionRepository extends JpaRepository<MenuFunction, String> {
    List<MenuFunction> findAllByOrderByDisplayOrder();
}

interface RolePermissionRepository extends JpaRepository<RolePermission, Long> {
    boolean existsByRoleCodeAndKindAndTarget(String roleCode, String kind, String target);
    java.util.Optional<RolePermission> findByRoleCodeAndKindAndTarget(String roleCode, String kind, String target);
}

interface DelegationRepository extends JpaRepository<Delegation, Long> {
    boolean existsByRoleCodeAndKindAndTarget(String roleCode, String kind, String target);
    java.util.Optional<Delegation> findByRoleCodeAndKindAndTarget(String roleCode, String kind, String target);
}

interface PermissionAuditRepository extends JpaRepository<PermissionAudit, Long> {
    List<PermissionAudit> findTop200ByOrderByIdDesc();
}
