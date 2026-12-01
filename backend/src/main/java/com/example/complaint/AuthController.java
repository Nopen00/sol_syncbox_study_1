package com.example.complaint;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;

@RestController
public class AuthController {
    static final BCryptPasswordEncoder BCRYPT = new BCryptPasswordEncoder();
    private final AppUserRepository users;
    private final MenuRepository menus;
    private final MenuFunctionRepository functions;
    private final PermissionService permissions;

    public AuthController(AppUserRepository users, MenuRepository menus, MenuFunctionRepository functions, PermissionService permissions) {
        this.users = users;
        this.menus = menus;
        this.functions = functions;
        this.permissions = permissions;
    }

    public record LoginRequest(String loginId, String password) {}

    @PostMapping("/api/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest body, HttpServletRequest req) {
        AppUser u = body.loginId() == null ? null : users.findById(body.loginId()).orElse(null);
        if (u == null || body.password() == null || !BCRYPT.matches(body.password(), u.getPasswordHash()))
            return ResponseEntity.status(401).body(Map.of("message", "아이디 또는 비밀번호가 올바르지 않습니다."));
        req.getSession(); // 세션이 없으면 만들고
        req.changeSessionId(); // 세션 고정 공격 방지
        req.getSession().setAttribute(AuthInterceptor.SESSION_USER, u.getLoginId());
        return ResponseEntity.ok(Map.of("loginId", u.getLoginId()));
    }

    @PostMapping("/api/logout")
    public void logout(HttpServletRequest req) {
        var s = req.getSession(false);
        if (s != null) s.invalidate();
    }

    public record MenuView(String code, String name, int order, List<String> functions) {}
    public record Me(String loginId, String roleCode, String roleName, List<MenuView> menus) {}

    /** 내가 쓸 수 있는 메뉴·기능. 화면은 이걸로 메뉴·버튼을 숨기고, 30초마다 다시 불러 권한 변경을 반영한다(F11). */
    @GetMapping("/api/me")
    public Me me(@RequestAttribute("user") AppUser user) {
        Role r = user.getRole();
        List<MenuFunction> fns = functions.findAllByOrderByDisplayOrder();
        List<MenuView> out = new ArrayList<>();
        for (Menu m : menus.findAllByOrderByDisplayOrder()) {
            if (!permissions.canAccessMenu(r, m.getCode())) continue;
            List<String> allowed = fns.stream()
                    .filter(f -> f.getMenu().getCode().equals(m.getCode()) && permissions.can(r, m.getCode(), f.getCode()))
                    .map(MenuFunction::getCode).toList();
            out.add(new MenuView(m.getCode(), m.getName(), m.getDisplayOrder(), allowed));
        }
        return new Me(user.getLoginId(), r.getCode(), r.getName(), out);
    }
}
