package com.example.complaint;

import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * 모든 /api 요청: 로그인 확인(401) → @Perm이 있으면 권한 판정(403).
 * 사용자·역할·권한을 매 요청 DB에서 다시 읽으므로 권한 변경이 다음 요청부터 반영된다.
 */
@Component
public class AuthInterceptor implements HandlerInterceptor, WebMvcConfigurer {
    static final String SESSION_USER = "loginId";
    private final AppUserRepository users;
    private final PermissionService permissions;

    public AuthInterceptor(AppUserRepository users, PermissionService permissions) {
        this.users = users;
        this.permissions = permissions;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/**").excludePathPatterns("/api/login", "/api/logout");
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) throws Exception {
        var session = req.getSession(false);
        Object id = session == null ? null : session.getAttribute(SESSION_USER);
        AppUser user = id == null ? null : users.findById((String) id).orElse(null);
        if (user == null) return deny(res, 401, "로그인이 필요합니다.");
        req.setAttribute("user", user);
        Perm p = handler instanceof HandlerMethod hm ? hm.getMethodAnnotation(Perm.class) : null;
        if (p != null && !permissions.can(user.getRole(), p.menu(), p.function()))
            return deny(res, 403, "권한이 없습니다.");
        return true;
    }

    private static boolean deny(HttpServletResponse res, int status, String message) throws Exception {
        res.setStatus(status);
        res.setContentType("application/json;charset=UTF-8");
        res.getWriter().write("{\"message\":\"" + message + "\"}");
        return false;
    }
}
