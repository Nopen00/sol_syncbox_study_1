package com.example.complaint;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class FacilityController {
    private final FacilityRepository repo;

    public FacilityController(FacilityRepository repo) { this.repo = repo; }

    // ponytail: 검산 구간(CHECK01) 노출 여부는 질문 A2 답변 후 결정, 지금은 전체 반환
    @GetMapping("/api/facilities")
    public List<Facility> list() { return repo.findAll(); }
}
