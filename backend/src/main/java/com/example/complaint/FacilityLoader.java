package com.example.complaint;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/** 시작할 때 master.csv를 facility 테이블에 적재한다. entity_id가 키라 여러 번 실행해도 26행 그대로(upsert). */
@Component
@org.springframework.core.annotation.Order(1)
public class FacilityLoader implements ApplicationRunner {
    private final FacilityRepository repo;

    public FacilityLoader(FacilityRepository repo) { this.repo = repo; }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        try (var in = new BufferedReader(new InputStreamReader(
                new ClassPathResource("master.csv").getInputStream(), StandardCharsets.UTF_8))) {
            List<Facility> rows = in.lines().skip(1).filter(l -> !l.isBlank()).map(l -> {
                String[] c = l.split(",", -1);
                return new Facility(c[0], c[1], c[2], Integer.parseInt(c[3]), c[4]);
            }).toList();
            repo.saveAll(rows);
        }
    }
}
