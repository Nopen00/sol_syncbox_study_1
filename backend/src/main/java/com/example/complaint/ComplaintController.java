package com.example.complaint;

import static com.example.complaint.MenuFunction.*;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 기록 관리 API. 권한은 @Perm으로 AuthInterceptor가 판정한다. */
@RestController
public class ComplaintController {
    /** CSV·응답 시각 형식: 2026-11-01T13:00:00.000+09:00 */
    static final DateTimeFormatter ISO_KST = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSSXXX");
    private final ComplaintRepository complaints;
    private final ComplaintRevisionRepository revisions;
    private final FacilityRepository facilities;

    public ComplaintController(ComplaintRepository complaints, ComplaintRevisionRepository revisions, FacilityRepository facilities) {
        this.complaints = complaints;
        this.revisions = revisions;
        this.facilities = facilities;
    }

    static String iso(LocalDateTime t) { return t == null ? null : t.atZone(HistoryLoader.KST).format(ISO_KST); }
    /** 밀리초까지만 저장해 DB 값과 화면·CSV(.SSS) 값이 같게 한다. */
    static LocalDateTime now() { return LocalDateTime.now(HistoryLoader.KST).truncatedTo(java.time.temporal.ChronoUnit.MILLIS); }
    static String num(BigDecimal v) { return v.stripTrailingZeros().toPlainString(); }

    /** 시각 입력: 오프셋 있는 ISO(…+09:00) 또는 화면의 datetime-local(오프셋 없음 = 한국시간). */
    static LocalDateTime parseTime(String s) {
        try {
            return OffsetDateTime.parse(s).atZoneSameInstant(HistoryLoader.KST).toLocalDateTime();
        } catch (DateTimeParseException e) {
            return LocalDateTime.parse(s);
        }
    }

    public record Row(String recordId, String entityId, String entityName, String groupName, int threshold,
            String receivedAt, String observedAt, String value, boolean valid, boolean exceeded,
            String title, String content, String updatedAt, String updatedBy, String origin) {
        static Row of(Complaint c) {
            Facility f = c.getFacility();
            boolean valid = c.getValue().signum() > 0; // A1·F2: 0 이하는 저장·표시하지만 집계 제외
            boolean exceeded = valid && c.getValue().compareTo(BigDecimal.valueOf(f.getThreshold())) > 0; // F3: 현재 기준으로 계산
            return new Row(c.getRecordId(), f.getEntityId(), f.getEntityName(), f.getGroupName(), f.getThreshold(),
                    iso(c.getReceivedAt()), iso(c.getObservedAt()), num(c.getValue()), valid, exceeded,
                    c.getTitle(), c.getContent(), iso(c.getUpdatedAt()), c.getUpdatedBy(), c.getOrigin());
        }
    }

    public record PageResult(List<Row> content, int page, int size, long totalElements, int totalPages) {}

    @GetMapping("/api/complaints")
    @Perm(menu = Menu.RECORD, function = RECORD_VIEW)
    @Transactional(readOnly = true)
    public PageResult list(@RequestParam(required = false) String groupName,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        Page<Complaint> p = complaints.search(groupName == null || groupName.isBlank() ? null : groupName,
                from == null ? null : from.atStartOfDay(), to == null ? null : to.plusDays(1).atStartOfDay(),
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                        Sort.by(Sort.Order.desc("observedAt"), Sort.Order.desc("recordId"))));
        return new PageResult(p.map(Row::of).getContent(), p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages());
    }

    public record CreateRequest(String entityId, String observedAt, String value, String title, String content) {}
    public record UpdateRequest(String observedAt, String title, String content) {}

    /** A5·F12: 미래 불가, 현재 기준 5년 전까지. 실패 사유는 errors에 담는다. */
    private static LocalDateTime checkTime(String s, Map<String, String> errors) {
        if (s == null || s.isBlank()) { errors.put("observedAt", "처리 완료 시각을 입력하세요."); return null; }
        LocalDateTime t;
        try { t = parseTime(s); } catch (DateTimeParseException e) { errors.put("observedAt", "처리 완료 시각 형식이 올바르지 않습니다."); return null; }
        LocalDateTime now = now();
        if (t.isAfter(now)) errors.put("observedAt", "처리 완료 시각은 미래일 수 없습니다.");
        else if (t.isBefore(now.minusYears(5))) errors.put("observedAt", "처리 완료 시각은 최근 5년 이내만 입력할 수 있습니다.");
        return t;
    }

    private static void checkText(String field, String label, String v, int max, boolean required, Map<String, String> errors) {
        if (v == null || v.isBlank()) { if (required) errors.put(field, label + "을(를) 입력하세요."); }
        else if (v.length() > max) errors.put(field, label + "은(는) " + max + "자 이하로 입력하세요.");
    }

    private static ResponseEntity<?> badRequest(Map<String, String> errors) {
        return ResponseEntity.badRequest().body(Map.of("message", "입력값을 확인하세요.", "errors", errors));
    }

    @PostMapping("/api/complaints")
    @Perm(menu = Menu.RECORD, function = RECORD_CREATE)
    @Transactional
    public synchronized ResponseEntity<?> create(@RequestBody CreateRequest body) { // ponytail: synchronized로 ID 채번, 서버 여러 대면 DB 시퀀스로
        Map<String, String> errors = new LinkedHashMap<>();
        Facility f = body.entityId() == null ? null : facilities.findById(body.entityId()).orElse(null);
        if (f == null) errors.put("entityId", "시설을 선택하세요.");
        LocalDateTime t = checkTime(body.observedAt(), errors);
        BigDecimal value = null;
        if (body.value() == null || body.value().isBlank()) errors.put("value", "처리 소요시간(분)을 입력하세요.");
        else try { value = new BigDecimal(body.value().trim()); } catch (NumberFormatException e) { errors.put("value", "처리 소요시간은 숫자로 입력하세요."); }
        if (value != null && (value.scale() > 2 || value.precision() - value.scale() > 10)) errors.put("value", "처리 소요시간은 소수 둘째 자리까지 입력하세요.");
        checkText("title", "민원 제목", body.title(), 100, true, errors);
        checkText("content", "민원 내용", body.content(), 500, true, errors);
        if (!errors.isEmpty()) return badRequest(errors);

        String max = complaints.maxAppRecordId();
        String id = "APP-" + String.format("%06d", max == null ? 1 : Integer.parseInt(max.substring(4)) + 1); // B2: 시스템 생성, T5-R…와 겹치지 않음
        Complaint c = complaints.save(new Complaint(id, f, t, value, body.title().trim(), body.content().trim()));
        return ResponseEntity.ok(Row.of(c));
    }

    @PutMapping("/api/complaints/{id}")
    @Perm(menu = Menu.RECORD, function = RECORD_UPDATE)
    @Transactional
    public ResponseEntity<?> update(@PathVariable String id, @RequestBody UpdateRequest body, @RequestAttribute("user") AppUser user) {
        Complaint c = complaints.findById(id).filter(x -> !x.isDeleted()).orElse(null);
        if (c == null) return ResponseEntity.status(404).body(Map.of("message", "기록을 찾을 수 없습니다."));
        Map<String, String> errors = new LinkedHashMap<>();
        LocalDateTime t = checkTime(body.observedAt(), errors);
        boolean appRecord = Complaint.ORIGIN_APP.equals(c.getOrigin()); // history 행은 제목·내용이 원래 없음
        checkText("title", "민원 제목", body.title(), 100, appRecord, errors);
        checkText("content", "민원 내용", body.content(), 500, appRecord, errors);
        if (!errors.isEmpty()) return badRequest(errors);
        c.update(t, blankToNull(body.title()), blankToNull(body.content()), now(), user.getLoginId()); // F13: 시설은 수정 불가
        revisions.save(new ComplaintRevision(c)); // B7: 수정 이력
        return ResponseEntity.ok(Row.of(c));
    }

    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }

    @DeleteMapping("/api/complaints/{id}")
    @Perm(menu = Menu.RECORD, function = RECORD_DELETE)
    @Transactional
    public ResponseEntity<?> delete(@PathVariable String id) {
        Complaint c = complaints.findById(id).filter(x -> !x.isDeleted()).orElse(null);
        if (c == null) return ResponseEntity.status(404).body(Map.of("message", "기록을 찾을 수 없습니다."));
        c.delete(); // B4·F4: 소프트 삭제, 복구 없음
        return ResponseEntity.noContent().build();
    }

    /** C1·C2·F7: 수정한 기록의 최신 1행을 누적 전체로. 0건이면 204(화면에서 "데이터가 없습니다." 알림, C4). */
    @GetMapping("/api/complaints/changes.csv")
    @Perm(menu = Menu.RECORD, function = RECORD_CSV)
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> changes() {
        List<Complaint> rows = complaints.findChanged();
        if (rows.isEmpty()) return ResponseEntity.noContent().build();
        StringBuilder sb = new StringBuilder("record_id,entity_id,observed_at,value,updated_at\n");
        for (Complaint c : rows)
            sb.append(c.getRecordId()).append(',').append(c.getFacility().getEntityId()).append(',')
              .append(iso(c.getObservedAt())).append(',').append(num(c.getValue())).append(',')
              .append(iso(c.getUpdatedAt())).append('\n');
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"changes.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    /** F12: 5년보다 오래된 기록 소프트 삭제. 시작 직후와 매일 새벽 3시. */
    @Scheduled(initialDelay = 0, fixedDelay = Long.MAX_VALUE)
    @Scheduled(cron = "0 0 3 * * *", zone = "Asia/Seoul")
    @Transactional
    public void purgeOld() {
        complaints.softDeleteOlderThan(now().minusYears(5));
    }
}
