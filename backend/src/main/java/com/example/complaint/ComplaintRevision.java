package com.example.complaint;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** 기록 수정 이력(B7): 수정할 때마다 수정 후 값·수정자·수정 시각을 한 행씩 남긴다. 이 테이블에 행이 있으면 "수정한 기록"(C1). */
@Entity
@Table(name = "complaint_revision", indexes = @Index(columnList = "record_id"))
public class ComplaintRevision {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "record_id", nullable = false)
    private Complaint complaint;
    @Column(name = "observed_at", nullable = false)
    private LocalDateTime observedAt;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal value;
    @Column(length = 100)
    private String title;
    @Column(length = 500)
    private String content;
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
    @Column(name = "updated_by", nullable = false, length = 50)
    private String updatedBy;

    protected ComplaintRevision() {}

    /** 수정 직후 기록의 최종 값을 그대로 남긴다. */
    public ComplaintRevision(Complaint c) {
        this.complaint = c;
        this.observedAt = c.getObservedAt();
        this.value = c.getValue();
        this.title = c.getTitle();
        this.content = c.getContent();
        this.updatedAt = c.getUpdatedAt();
        this.updatedBy = c.getUpdatedBy();
    }

    public Long getId() { return id; }
    public Complaint getComplaint() { return complaint; }
    public LocalDateTime getObservedAt() { return observedAt; }
    public BigDecimal getValue() { return value; }
    public String getTitle() { return title; }
    public String getContent() { return content; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public String getUpdatedBy() { return updatedBy; }
}
