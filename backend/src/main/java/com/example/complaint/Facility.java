package com.example.complaint;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** master.csv 한 행: 시설과 처리 기준 시간(분). */
@Entity
@Table(name = "facility")
public class Facility {
    @Id
    @Column(name = "entity_id", length = 20)
    private String entityId;
    @Column(name = "entity_name", nullable = false, length = 50)
    private String entityName;
    @Column(name = "group_name", nullable = false, length = 30)
    private String groupName;
    @Column(nullable = false)
    private int threshold;
    @Column(nullable = false, length = 10)
    private String unit;

    protected Facility() {}

    public Facility(String entityId, String entityName, String groupName, int threshold, String unit) {
        this.entityId = entityId;
        this.entityName = entityName;
        this.groupName = groupName;
        this.threshold = threshold;
        this.unit = unit;
    }

    public String getEntityId() { return entityId; }
    public String getEntityName() { return entityName; }
    public String getGroupName() { return groupName; }
    public int getThreshold() { return threshold; }
    public String getUnit() { return unit; }
    public void setThreshold(int threshold) { this.threshold = threshold; } // A7·F3
}
