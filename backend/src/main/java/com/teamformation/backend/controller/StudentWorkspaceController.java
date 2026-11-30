package com.teamformation.backend.controller;

import com.teamformation.backend.common.ApiResponse;
import com.teamformation.backend.entity.enums.UserRole;
import com.teamformation.backend.exception.BusinessException;
import com.teamformation.backend.security.authentication.CurrentUserService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;

@RestController
@RequestMapping("/api/v1/students/me")
public class StudentWorkspaceController {
    public record Opportunity(long id, String title, String description, String course, String mentor,
                              int minSize, int maxSize, boolean interested, boolean enrolled, String status) {}
    public record Attempt(long id, String project, String status, Instant createdAt, boolean published) {}
    public record Person(long id, String name, String department, List<String> skills) {}
    public record Team(long id, String name, String project, String mentor, Instant publishedAt, List<Person> members) {}
    public record Notice(long id, String title, String message, Instant createdAt, boolean unread) {}
    public record Interest(boolean interested) {}

    private final CurrentUserService users;
    private final JdbcTemplate sql;

    public StudentWorkspaceController(CurrentUserService users, JdbcTemplate sql) {
        this.users = users;
        this.sql = sql;
    }

    private long student(Authentication auth) {
        return users.requireCurrentUserWithRole(auth, UserRole.STUDENT).getId();
    }

    @GetMapping("/discover")
    public ApiResponse<List<Opportunity>> discover(Authentication auth) {
        long id = student(auth);
        var items = sql.query("""
                SELECT p.id, p.title, p.problem_statement, p.course_code, u.full_name, p.min_team_size, p.max_team_size,
                       i.student_id IS NOT NULL, r.student_id IS NOT NULL, p.status
                FROM projects p JOIN users u ON u.id=p.mentor_id
                LEFT JOIN student_project_interests i ON i.project_id=p.id AND i.student_id=?
                LEFT JOIN project_roster r ON r.project_id=p.id AND r.student_id=?
                WHERE p.status='PUBLISHED' OR (p.status<>'DRAFT' AND (r.student_id IS NOT NULL OR i.student_id IS NOT NULL))
                ORDER BY p.created_at DESC, p.id DESC
                """, (rs,n) -> new Opportunity(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getString(4),
                        rs.getString(5),rs.getInt(6),rs.getInt(7),rs.getBoolean(8),rs.getBoolean(9),rs.getString(10)), id,id);
        return ApiResponse.success(items, "Project catalogue");
    }

    @PutMapping("/discover/{projectId}/interest")
    @Transactional
    public ApiResponse<Interest> interest(Authentication auth, @PathVariable Long projectId, @RequestBody Interest interest) {
        long id = student(auth);
        if (interest.interested()) {
            var status = sql.queryForList("SELECT status FROM projects WHERE id=? FOR UPDATE", String.class, projectId);
            if (!status.equals(List.of("PUBLISHED"))) throw new BusinessException("Project is closed to new interest", HttpStatus.CONFLICT);
            sql.update("""
                    INSERT INTO student_project_interests(student_id,project_id) VALUES (?,?)
                    ON DUPLICATE KEY UPDATE project_id=VALUES(project_id)
                    """,id, projectId);
        } else {
            sql.update("DELETE FROM student_project_interests WHERE student_id=? AND project_id=?", id, projectId);
        }
        return ApiResponse.success(interest, "Interest updated");
    }

    @GetMapping("/history")
    public ApiResponse<List<Attempt>> history(Authentication auth) {
        var items = sql.query("""
                SELECT j.id, p.title, j.job_status, j.created_at,
                       EXISTS(SELECT 1 FROM finalized_teams f WHERE f.formation_job_id=j.id)
                FROM formation_jobs j JOIN projects p ON p.id=j.project_id
                JOIN formation_input_snapshots s ON s.formation_job_id=j.id
                JOIN formation_input_snapshot_students m ON m.snapshot_id=s.id AND m.student_id=?
                ORDER BY j.created_at DESC,j.id DESC
                """, (rs,n) -> new Attempt(rs.getLong(1),rs.getString(2),rs.getString(3),
                        rs.getTimestamp(4).toInstant(),rs.getBoolean(5)), student(auth));
        return ApiResponse.success(items, "Formation history");
    }

    @GetMapping("/teams")
    @Transactional(readOnly = true)
    public ApiResponse<List<Team>> teams(Authentication auth) {
        long id = student(auth);
        var teams = new LinkedHashMap<Long,Team>();
        var people = new LinkedHashMap<List<Long>,Person>();
        sql.query("""
                SELECT t.id,t.team_name,p.title,mentor.full_name,t.finalized_at,u.id,u.full_name,sp.department,sk.name
                FROM finalized_team_memberships mine JOIN finalized_teams t ON mine.finalized_team_id=t.id
                JOIN finalized_team_memberships m ON m.finalized_team_id=t.id
                JOIN users u ON u.id=m.student_id JOIN projects p ON t.project_id=p.id JOIN users mentor ON mentor.id=p.mentor_id
                LEFT JOIN student_profiles sp ON sp.user_id=u.id
                LEFT JOIN student_skills ss ON ss.student_id=u.id LEFT JOIN skills sk ON sk.id=ss.skill_id
                WHERE mine.student_id=? ORDER BY t.finalized_at DESC,t.id,u.full_name,u.id,sk.name
                """, rs -> {
                    long teamId = rs.getLong(1);
                    Team team = teams.get(teamId);
                    if (team == null) {
                        team = new Team(teamId,rs.getString(2),rs.getString(3),rs.getString(4),rs.getTimestamp(5).toInstant(),new ArrayList<>());
                        teams.put(teamId,team);
                    }
                    var key = List.of(teamId,rs.getLong(6));
                    Person person = people.get(key);
                    if (person == null) {
                        person = new Person(rs.getLong(6),rs.getString(7),rs.getString(8),new ArrayList<>());
                        people.put(key,person);
                        team.members().add(person);
                    }
                    if (rs.getString(9) != null) person.skills().add(rs.getString(9));
                }, id);
        return ApiResponse.success(List.copyOf(teams.values()), "Published teams");
    }

    @GetMapping("/notifications")
    public ApiResponse<List<Notice>> notifications(Authentication auth) {
        var items = sql.query("""
                SELECT id,title,message,created_at,read_at IS NULL FROM student_notifications
                WHERE student_id=? ORDER BY created_at DESC,id DESC
                """, (rs,n) -> new Notice(rs.getLong(1), rs.getString(2), rs.getString(3),
                        rs.getTimestamp(4).toInstant(),rs.getBoolean(5)),student(auth));
        return ApiResponse.success(items,"Notifications");
    }

    @PutMapping("/notifications/read")
    public ApiResponse<Integer> markRead(Authentication auth, @RequestParam(required=false) Long id) {
        long student = student(auth);
        int changed = sql.update("""
                UPDATE student_notifications SET read_at=CURRENT_TIMESTAMP
                WHERE student_id=? AND read_at IS NULL AND (? IS NULL OR id=?)
                """,student,id,id);
        return ApiResponse.success(changed,"Notifications marked as read");
    }
}
