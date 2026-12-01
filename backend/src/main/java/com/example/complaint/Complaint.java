package com.example.complaint;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** 처리 완료된 민원 1건. 시각은 한국시간(Asia/Seoul) 기준 LocalDateTime으로 저장. */
@Entity
@Table(name = "complaint")
public class Complaint {
    public static final String ORIGIN_HISTORY = "HISTORY";
    public static final String ORIGIN_APP = "APP";

    @Id
    @Column(name = "record_id", length = 30)
    private String recordId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "entity_id", nullable = false, updatable = false) // B3: 시설 불변
    private Facility facility;
    @Column(name = "observed_at", nullable = false)
    private LocalDateTime observedAt;          // 처리 완료 시각
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal value;                  // 소요시간(분), 소수 허용(A4)
    @Column(length = 100)
    private String title;                      // B6, history 행은 NULL
    @Column(length = 500)
    private String content;
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;           // C3: 앱 등록 후 미수정이면 NULL
    @Column(name = "updated_by", length = 50)
    private String updatedBy;
    @Column(nullable = false)
    private boolean deleted;                   // B4: 소프트 삭제
    @Column(nullable = false, length = 10)
    private String origin;                     // HISTORY / APP

    protected Complaint() {}

    public String getRecordId() { return recordId; }
    public Facility getFacility() { return facility; }
    public LocalDateTime getObservedAt() { return observedAt; }
    public BigDecimal getValue() { return value; }
    public String getTitle() { return title; }
    public String getContent() { return content; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public String getUpdatedBy() { return updatedBy; }
    public boolean isDeleted() { return deleted; }
    public String getOrigin() { return origin; }

    /** 앱에서 신규 등록. updated_at은 수정 전이라 NULL(C3). */
    public Complaint(String recordId, Facility facility, LocalDateTime observedAt, BigDecimal value, String title, String content) {
        this.recordId = recordId;
        this.facility = facility;
        this.observedAt = observedAt;
        this.value = value;
        this.title = title;
        this.content = content;
        this.origin = ORIGIN_APP;
    }

    /** 접수 시각 = 완료 시각 − 소요시간(F1). 등록 때 값으로 계산되므로 수정 전후 고정. */
    public LocalDateTime getReceivedAt() {
        return observedAt.minusSeconds(value.multiply(BigDecimal.valueOf(60)).longValue());
    }

    /** F1: 완료 시각을 바꾸면 소요시간 = 새 완료 시각 − 접수 시각(분, 소수 2자리). */
    public void update(LocalDateTime newObservedAt, String title, String content, LocalDateTime now, String by) {
        LocalDateTime receivedAt = getReceivedAt();
        this.value = BigDecimal.valueOf(java.time.Duration.between(receivedAt, newObservedAt).toSeconds())
                .divide(BigDecimal.valueOf(60), 2, java.math.RoundingMode.HALF_UP);
        this.observedAt = newObservedAt;
        this.title = title;
        this.content = content;
        this.updatedAt = now;
        this.updatedBy = by;
    }

    public void delete() { this.deleted = true; }
}
