package com.example.complaint;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface ComplaintRepository extends JpaRepository<Complaint, String> {

    /** B5: 시설 유형·기간 필터만. 삭제 제외(F4). */
    @Query(value = """
            select c from Complaint c join fetch c.facility f
            where c.deleted = false
              and (:groupName is null or f.groupName = :groupName)
              and (:from is null or c.observedAt >= :from)
              and (:to is null or c.observedAt < :to)""",
            countQuery = """
            select count(c) from Complaint c join c.facility f
            where c.deleted = false
              and (:groupName is null or f.groupName = :groupName)
              and (:from is null or c.observedAt >= :from)
              and (:to is null or c.observedAt < :to)""")
    Page<Complaint> search(String groupName, LocalDateTime from, LocalDateTime to, Pageable pageable);

    /** C1·F7: 앱에서 수정한 기록(수정 이력이 있는 기록)만, 삭제 제외. 기록 행에 최종 값이 있으므로 기록당 1행. */
    @Query("""
            select c from Complaint c join fetch c.facility
            where c.deleted = false
              and exists (select 1 from ComplaintRevision r where r.complaint = c)
            order by c.updatedAt, c.recordId""")
    List<Complaint> findChanged();

    @Query("select max(c.recordId) from Complaint c where c.origin = 'APP'")
    String maxAppRecordId();

    /** F12: 완료 시각이 기준일보다 오래된 기록은 소프트 삭제. */
    @Modifying
    @Query("update Complaint c set c.deleted = true where c.deleted = false and c.observedAt < :before")
    int softDeleteOlderThan(LocalDateTime before);
}
