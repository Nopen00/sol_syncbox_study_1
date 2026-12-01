package com.example.complaint;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * B1: complaint 테이블이 비어 있을 때만 history.csv 50,000행을 한 트랜잭션으로 적재한다.
 * 이미 데이터가 있으면 건너뛰므로 재시작해도 중복·덮어쓰기가 없다(앱에서 수정한 값 유지).
 */
@Component
@Order(2) // FacilityLoader(1) 다음: entity_id FK
public class HistoryLoader implements ApplicationRunner {
    static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final int CHUNK = 1000;
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(HistoryLoader.class);
    private final JdbcTemplate jdbc;
    private final ComplaintRepository repo;

    public HistoryLoader(JdbcTemplate jdbc, ComplaintRepository repo) {
        this.jdbc = jdbc;
        this.repo = repo;
    }

    static LocalDateTime kst(String iso) {
        return OffsetDateTime.parse(iso).atZoneSameInstant(KST).toLocalDateTime();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        long existing = repo.count();
        if (existing > 0) { log.info("complaint rows: {} (history load skipped)", existing); return; }
        long t0 = System.currentTimeMillis();
        List<Object[]> rows = new ArrayList<>();
        try (var in = new BufferedReader(new InputStreamReader(
                new ClassPathResource("history.csv").getInputStream(), StandardCharsets.UTF_8))) {
            in.readLine(); // header: record_id,entity_id,observed_at,value,updated_at
            for (String l; (l = in.readLine()) != null; ) {
                if (l.isBlank()) continue;
                String[] c = l.split(",", -1);
                rows.add(new Object[] { c[0], c[1], kst(c[2]), new BigDecimal(c[3]),
                        c[4].isBlank() ? null : kst(c[4]) });
            }
        }
        // 다중 VALUES INSERT로 묶어서 적재 (행마다 INSERT하면 수십 초 걸림)
        for (int i = 0; i < rows.size(); i += CHUNK) {
            List<Object[]> part = rows.subList(i, Math.min(i + CHUNK, rows.size()));
            String values = String.join(",", Collections.nCopies(part.size(), "(?,?,?,?,?,false,'HISTORY')"));
            Object[] params = part.stream().flatMap(java.util.Arrays::stream).toArray();
            jdbc.update("INSERT INTO complaint (record_id, entity_id, observed_at, value, updated_at, deleted, origin) VALUES "
                    + values, params);
        }
        log.info("history.csv loaded: {} rows in {} ms", rows.size(), System.currentTimeMillis() - t0);
    }
}
