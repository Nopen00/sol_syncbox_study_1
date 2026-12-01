package com.example.complaint;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** 컨트롤러 메서드에 필요한 메뉴 접근권과(선택) 기능 실행권. 판정은 AuthInterceptor가 매 요청마다 DB로 한다. */
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface Perm {
    String menu();
    String function() default "";
}
