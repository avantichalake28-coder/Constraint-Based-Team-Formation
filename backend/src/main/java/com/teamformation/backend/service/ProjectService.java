package com.teamformation.backend.service;

import com.teamformation.backend.dto.PageResponse;
import com.teamformation.backend.dto.ProjectLockResponse;
import com.teamformation.backend.dto.ProjectRequest;
import com.teamformation.backend.dto.ProjectResponse;
import com.teamformation.backend.entity.Project;
import com.teamformation.backend.entity.User;
import com.teamformation.backend.entity.enums.ProjectStatus;
import com.teamformation.backend.entity.enums.UserRole;
import com.teamformation.backend.exception.BusinessException;
import com.teamformation.backend.exception.ResourceNotFoundException;
import com.teamformation.backend.repository.ProjectRepository;
import com.teamformation.backend.security.authentication.CurrentUserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Objects;

/**
 * Mentor-owned project CRUD, publishing, and a single-source-of-truth
 * preferences-lock check used by every lock-sensitive operation.
 */
@Service
public class ProjectService {

    private static final Logger log = LoggerFactory.getLogger(ProjectService.class);

    private final ProjectRepository projectRepository;
    private final CurrentUserService currentUserService;

    private final org.springframework.jdbc.core.JdbcTemplate sql;
    public record Policy(int minTeamSize, int maxTeamSize, java.math.BigDecimal minimumCgpa, boolean genderDiversity) {}

    @Transactional(readOnly=true)
    public Policy policy(Authentication auth, Long id) {
        User mentor = currentUserService.requireCurrentUserWithRole(auth, UserRole.MENTOR);
        Project project = projectRepository.findByIdAndMentorId(id, mentor.getId()).orElseThrow(
                () -> new ResourceNotFoundException("Project","id",id));
        return new Policy(project.getMinTeamSize(), project.getMaxTeamSize(), project.getMinimumCgpa(), project.isGenderDiversity());
    }

    private Project editablePolicy(Authentication auth, Long id) {
        User mentor = currentUserService.requireCurrentUserWithRole(auth, UserRole.MENTOR);
        Project project = requireOwnedProjectForUpdate(id,mentor);
        if (arePreferencesLocked(project) || !(project.getStatus()==ProjectStatus.DRAFT || project.getStatus()==ProjectStatus.PUBLISHED))
            throw new BusinessException("Project inputs are locked", HttpStatus.CONFLICT);
        return project;
    }

    @Transactional
    public Policy updatePolicy(Authentication auth, Long id, Policy policy) {
        Project project = editablePolicy(auth,id);
        var minimum = policy.minimumCgpa();
        if (policy.minTeamSize()<2 || policy.maxTeamSize()<policy.minTeamSize() || policy.maxTeamSize()>20
                || minimum!=null && (minimum.signum()<0 || minimum.compareTo(java.math.BigDecimal.TEN)>0 || minimum.scale()>2))
            throw new BusinessException("Choose team sizes between 2 and 20 and a CGPA between 0 and 10");
        project.setMinTeamSize(policy.minTeamSize());
        project.setMaxTeamSize(policy.maxTeamSize());
        project.configureCohort(minimum, policy.genderDiversity());
        return policy;
    }

    @Transactional
    public boolean setEligibility(Authentication auth, Long id, long student, boolean eligible) {
        editablePolicy(auth,id);
        int changed = sql.update("UPDATE project_roster SET eligibility_status=? WHERE project_id=? AND student_id=?",
                eligible?"ELIGIBLE":"EXCLUDED",id,student);
        if (changed==0) throw new ResourceNotFoundException("Roster entry","studentId",student);
        return eligible;
    }

    public record InterestedStudent(long id, String name, String srn) {}

    public ProjectService(ProjectRepository projectRepository, CurrentUserService currentUserService,
                          org.springframework.jdbc.core.JdbcTemplate sql) {
        this.sql = sql;
        this.projectRepository = projectRepository;
        this.currentUserService = currentUserService;
    }

    /**
     * Single source of truth for whether preferences are locked.
     * A project is locked when {@code preferences_locked_at} is set or the
     * deadline has passed. Every roster, preference and project-settings rule
     * calls this method instead of duplicating the comparison.
     */
    public boolean arePreferencesLocked(Project project, Instant now) {
        return arePreferencesLocked(project.getPreferencesLockedAt(), project.getPreferenceDeadline(), now);
    }

    public boolean arePreferencesLocked(Instant preferencesLockedAt, Instant preferenceDeadline, Instant now) {
        if (preferencesLockedAt != null) {
            return true;
        }
        return preferenceDeadline != null && !preferenceDeadline.isAfter(now);
    }

    public boolean arePreferencesLocked(Project project) {
        return arePreferencesLocked(project, Instant.now());
    }

    @Transactional
    public ProjectResponse createProject(Authentication authentication, ProjectRequest request) {
        User mentor = currentUserService.requireCurrentUserWithRole(authentication, UserRole.MENTOR);
        Project project = new Project(
                mentor,
                request.title().trim(),
                request.problemStatement().trim(),
                request.courseCode().trim(),
                request.minTeamSize(),
                request.maxTeamSize(),
                request.teamSizeSlack(),
                request.preferenceDeadline());
        validateProjectSettings(project, request.preferenceDeadline(), null);
        project.configureCohort(null,false);
        project.setStatus(ProjectStatus.DRAFT);
        projectRepository.save(project);
        return toResponse(project);
    }

    @Transactional(readOnly = true)
    public java.util.List<InterestedStudent> interestedStudents(Authentication auth, Long projectId) {
        User mentor = currentUserService.requireCurrentUserWithRole(auth, UserRole.MENTOR);
        projectRepository.findByIdAndMentorId(projectId, mentor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Project", "id", projectId));
        return sql.query("""
                SELECT u.id, u.full_name, profile.srn FROM student_project_interests i
                JOIN users u ON u.id=i.student_id
                LEFT JOIN student_profiles profile ON profile.user_id=u.id
                LEFT JOIN project_roster r ON r.project_id=i.project_id AND r.student_id=i.student_id
                WHERE i.project_id=? AND r.id IS NULL ORDER BY i.created_at,u.id
                """, (row, n) -> new InterestedStudent(row.getLong(1), row.getString(2), row.getString(3)), projectId);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ProjectResponse revise(Authentication auth, Long projectId) {
        User mentor = currentUserService.requireCurrentUserWithRole(auth, UserRole.MENTOR);
        Project source = requireOwnedProjectForUpdate(projectId, mentor);
        if (!java.util.Set.of(ProjectStatus.FORMED, ProjectStatus.APPROVED, ProjectStatus.COMPLETED).contains(source.getStatus()))
            throw new BusinessException("A revised draft requires a completed formation run", HttpStatus.CONFLICT);
        var existing = sql.queryForList("SELECT id FROM projects WHERE previous_project_id=?", Long.class, projectId);
        if (!existing.isEmpty()) return toResponse(projectRepository.findById(existing.getFirst()).orElseThrow());
        String title = source.getTitle();
        String suffix = " (revision)";
        Project draft = new Project(mentor, title.substring(0, Math.min(title.length(), 200 - suffix.length())) + suffix,
                source.getProblemStatement(), source.getCourseCode(), source.getMinTeamSize(), source.getMaxTeamSize(),
                source.getTeamSizeSlack(), null);
        if (source.usesCohortRules()) draft.configureCohort(source.getMinimumCgpa(), source.isGenderDiversity());
        draft.setStatus(ProjectStatus.DRAFT);
        projectRepository.saveAndFlush(draft);
        long id = draft.getId();
        sql.update("UPDATE projects SET previous_project_id=? WHERE id=?", projectId, id);
        sql.update("""
                INSERT INTO project_roster(project_id,student_id,eligibility_status)
                SELECT ?,student_id,eligibility_status FROM project_roster WHERE project_id=?
                """, id, projectId);
        sql.update("""
                INSERT INTO teammate_preferences(project_id,student_id,preferred_student_id,priority_rank)
                SELECT ?,student_id,preferred_student_id,priority_rank FROM teammate_preferences WHERE project_id=?
                """, id, projectId);
        sql.update("""
                INSERT INTO project_constraint_versions(project_id,version,changed_by)
                SELECT ?,1,? WHERE EXISTS(SELECT 1 FROM project_constraint_versions WHERE project_id=?)
                """, id, mentor.getId(), projectId);
        sql.update("""
                INSERT INTO project_constraints(project_id,constraint_type,rule_type,rule_configuration,weight,version,is_active)
                SELECT ?,constraint_type,rule_type,rule_configuration,weight,1,TRUE FROM project_constraints
                WHERE project_id=? AND is_active=TRUE AND version=(
                    SELECT MAX(version) FROM project_constraint_versions WHERE project_id=?)
                """, id, projectId, projectId);
        return toResponse(draft);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ProjectResponse updateProject(Authentication authentication, Long projectId, ProjectRequest request) {
        User mentor = currentUserService.requireCurrentUserWithRole(authentication, UserRole.MENTOR);
        Project project = requireOwnedProjectForUpdate(projectId, mentor);

        if (arePreferencesLocked(project) && changesLockedSettings(project, request)) {
            throw new BusinessException(
                    "Team size and preference settings cannot be changed after preferences are locked",
                    HttpStatus.CONFLICT);
        }

        Instant previousDeadline = project.getPreferenceDeadline();
        project.setTitle(request.title().trim());
        project.setProblemStatement(request.problemStatement().trim());
        project.setCourseCode(request.courseCode().trim());
        project.setMinTeamSize(request.minTeamSize());
        project.setMaxTeamSize(request.maxTeamSize());
        project.setTeamSizeSlack(request.teamSizeSlack());
        project.setPreferenceDeadline(request.preferenceDeadline());
        project.setUpdatedAt(Instant.now());
        validateProjectSettings(project, request.preferenceDeadline(), previousDeadline);
        return toResponse(project);
    }

    /**
     * Role-dispatched listing: a mentor sees their own projects (optionally
     * filtered by status); a student sees only published projects they are on
     * the roster for.
     */
    @Transactional(readOnly = true)
    public PageResponse<ProjectResponse> listProjects(
            Authentication authentication, ProjectStatus status, Pageable pageable) {
        User user = currentUserService.requireCurrentUser(authentication);

        if (user.getRole() == UserRole.MENTOR) {
            if (status == null) {
                return PageResponse.from(
                        projectRepository.findByMentorId(user.getId(), pageable).map(this::toResponse));
            }
            return PageResponse.from(
                    projectRepository.findByMentorIdAndStatus(user.getId(), status, pageable).map(this::toResponse));
        }

        if (user.getRole() == UserRole.STUDENT) {
            // The optional mentor status filter has no meaning for a student.
            return PageResponse.from(
                    projectRepository.findVisibleRosteredForStudent(user.getId(), pageable).map(this::toResponse));
        }

        throw new BusinessException(
                "You do not have permission to access this resource", HttpStatus.FORBIDDEN);
    }

    /**
     * Role-dispatched single-project read. A mentor can read only their own
     * project; a student can read only a published project they are rostered
     * for. Both cases return 404 for anything else.
     */
    @Transactional(readOnly = true)
    public ProjectResponse getProject(Authentication authentication, Long projectId) {
        User user = currentUserService.requireCurrentUser(authentication);

        if (user.getRole() == UserRole.MENTOR) {
            Project project = projectRepository.findByIdAndMentorId(projectId, user.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Project", "id", projectId));
            return toResponse(project);
        }

        if (user.getRole() == UserRole.STUDENT) {
            Project project = projectRepository.findVisibleRosteredByIdForStudent(projectId, user.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Project", "id", projectId));
            return toResponse(project);
        }

        throw new BusinessException(
                "You do not have permission to access this resource", HttpStatus.FORBIDDEN);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ProjectResponse publishProject(Authentication authentication, Long projectId) {
        User mentor = currentUserService.requireCurrentUserWithRole(authentication, UserRole.MENTOR);
        Project project = requireOwnedProjectForUpdate(projectId, mentor);

        if (project.getStatus() == ProjectStatus.PUBLISHED) {
            return toResponse(project);
        }
        if (project.getStatus() != ProjectStatus.DRAFT) {
            throw new BusinessException(
                    "Only a draft project can be published", HttpStatus.CONFLICT);
        }
        project.setStatus(ProjectStatus.PUBLISHED);
        project.setUpdatedAt(Instant.now());
        return toResponse(project);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ProjectLockResponse lockPreferences(Authentication authentication, Long projectId) {
        User mentor = currentUserService.requireCurrentUserWithRole(authentication, UserRole.MENTOR);
        // Load with a pessimistic write lock so two concurrent requests are
        // serialised and observe one consistent locked state.
        Project project = projectRepository.findByIdForUpdate(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project", "id", projectId));
        if (!Objects.equals(project.getMentor().getId(), mentor.getId())) {
            throw new ResourceNotFoundException("Project", "id", projectId);
        }

        if (project.getPreferencesLockedAt() != null) {
            // Idempotent: a second lock request changes nothing and returns 200.
            return new ProjectLockResponse(
                    project.getId(), true, project.getPreferencesLockedAt(), project.getStatus());
        }

        Instant now = Instant.now();
        project.setPreferencesLockedAt(now);
        if (project.getStatus() == ProjectStatus.DRAFT || project.getStatus() == ProjectStatus.PUBLISHED) {
            project.setStatus(ProjectStatus.PREFERENCES_LOCKED);
        } else {
            log.info("ASSUMPTION: locking project {} without changing later status {}", projectId, project.getStatus());
        }
        project.setUpdatedAt(now);
        return new ProjectLockResponse(
                project.getId(), true, project.getPreferencesLockedAt(), project.getStatus());
    }

    private boolean changesLockedSettings(Project project, ProjectRequest request) {
        return !Objects.equals(project.getMinTeamSize(), request.minTeamSize())
                || !Objects.equals(project.getMaxTeamSize(), request.maxTeamSize())
                || !Objects.equals(project.getTeamSizeSlack(), request.teamSizeSlack())
                || !sameStoredInstant(project.getPreferenceDeadline(), request.preferenceDeadline());
    }

    /**
     * The schema stores deadlines and lock timestamps as second-precision
     * {@code TIMESTAMP} values. MySQL rounds a sub-second value on write, so a
     * request carrying nanoseconds from {@link Instant#now()} can differ from
     * the persisted value by one whole second without being a real change. A
     * one-second tolerance treats both truncation and rounding as unchanged.
     */
    private boolean sameStoredInstant(Instant left, Instant right) {
        if (left == null || right == null) {
            return left == right;
        }
        return Math.abs(left.getEpochSecond() - right.getEpochSecond()) <= 1;
    }

    private void validateProjectSettings(
            Project project, Instant deadline, Instant previousDeadline) {
        if (project.getMinTeamSize() < 2) {
            throw new BusinessException("Minimum team size must be at least 2");
        }
        if (project.getMaxTeamSize() < project.getMinTeamSize()) {
            throw new BusinessException("Minimum team size must be less than or equal to maximum team size");
        }
        if (project.getTeamSizeSlack() < 0) {
            throw new BusinessException("Team size slack must be at least 0");
        }
        // An unchanged deadline may already be in the past after an automatic
        // lock; only a newly supplied or changed deadline must be in the future.
        if (deadline != null && !sameStoredInstant(deadline, previousDeadline)
                && !deadline.isAfter(Instant.now())) {
            throw new BusinessException("Preference deadline must be in the future when set");
        }
    }

    /**
     * Locks the project row before a lifecycle mutation. Ownership is checked
     * after the lock so a cross-mentor request cannot observe or mutate another
     * mentor's project. All project-scoped mutators take this lock first; the
     * global lock order is Project, then FormationJob, then dependent rows.
     */
    private Project requireOwnedProjectForUpdate(Long projectId, User mentor) {
        Project project = projectRepository.findByIdForUpdate(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project", "id", projectId));
        if (!Objects.equals(project.getMentor().getId(), mentor.getId())) {
            throw new ResourceNotFoundException("Project", "id", projectId);
        }
        return project;
    }

    private ProjectResponse toResponse(Project project) {
        Instant now = Instant.now();
        boolean locked = arePreferencesLocked(project, now);
        String mentorName = project.getMentor() != null ? project.getMentor().getFullName() : null;
        Long mentorId = project.getMentor() != null ? project.getMentor().getId() : null;
        return new ProjectResponse(
                project.getId(),
                mentorId,
                mentorName,
                project.getTitle(),
                project.getProblemStatement(),
                project.getCourseCode(),
                project.getMinTeamSize(),
                project.getMaxTeamSize(),
                project.getTeamSizeSlack(),
                project.getPreferenceDeadline(),
                project.getPreferencesLockedAt(),
                locked,
                project.getStatus(),
                project.getCreatedAt(),
                project.getUpdatedAt());
    }
}
