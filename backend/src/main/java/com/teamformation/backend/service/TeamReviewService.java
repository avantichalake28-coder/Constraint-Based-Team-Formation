package com.teamformation.backend.service;

import com.teamformation.backend.engine.formation.*;
import com.teamformation.backend.engine.formation.persistence.FormationInputSnapshotStore;
import com.teamformation.backend.entity.*;
import com.teamformation.backend.entity.enums.*;
import com.teamformation.backend.exception.BusinessException;
import com.teamformation.backend.repository.*;
import com.teamformation.backend.security.authentication.CurrentUserService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class TeamReviewService {
    public record ReviewRequest(Map<Long, Long> moves) {}
    public record Member(long studentId, String name, List<String> skills, String explanation) {}
    public record Team(long id, String name, double score, List<Member> members) {}
    public record Review(long jobId, boolean valid, boolean published, List<String> findings, List<Team> teams) {}

    private final CurrentUserService users;
    private final ProjectRepository projects;
    private final FormationJobRepository jobs;
    private final CandidateTeamRepository candidates;
    private final CandidateTeamMemberRepository members;
    private final FormationInputSnapshotStore snapshots;
    private final TeamValidationReportRepository reports;
    private final FinalizedTeamRepository finals;
    private final FinalizedTeamMembershipRepository memberships;
    private final MentorApprovalRepository approvals;
    private final JdbcTemplate sql;

    public TeamReviewService(CurrentUserService users, ProjectRepository projects, FormationJobRepository jobs,
            CandidateTeamRepository candidates, CandidateTeamMemberRepository members, FormationInputSnapshotStore snapshots,
            TeamValidationReportRepository reports, FinalizedTeamRepository finals, FinalizedTeamMembershipRepository memberships,
            MentorApprovalRepository approvals, JdbcTemplate sql) {
        this.users = users;
        this.projects = projects;
        this.jobs = jobs;
        this.candidates = candidates;
        this.members = members;
        this.snapshots = snapshots;
        this.reports = reports;
        this.finals = finals;
        this.memberships = memberships;
        this.approvals = approvals;
        this.sql = sql;
    }

    @Transactional
    public Review review(Authentication auth, Long projectId, Long jobId, ReviewRequest request, boolean publish) {
        User mentor = users.requireCurrentUserWithRole(auth, UserRole.MENTOR);
        Project project = projects.findByIdForUpdate(projectId).filter(p -> p.getMentor().getId().equals(mentor.getId()))
                .orElseThrow(() -> new BusinessException("Project not found", HttpStatus.NOT_FOUND));
        FormationJob job = jobs.findByIdAndProjectId(jobId, projectId)
                .orElseThrow(() -> new BusinessException("Formation run not found", HttpStatus.NOT_FOUND));
        if (job.getJobStatus() != JobStatus.COMPLETED)
            throw new BusinessException("Only completed runs can be reviewed", HttpStatus.CONFLICT);

        FormationInput input = snapshots.loadForJob(job);
        List<CandidateTeam> teams = candidates.findByFormationJobIdOrderByTeamNameAsc(jobId);
        List<CandidateTeamMember> rows = members.findByFormationJobIdOrderByCandidateTeamIdAscStudentIdAsc(jobId);
        Map<Long, CandidateTeamMember> byStudent = rows.stream().collect(Collectors.toMap(m -> m.getStudent().getId(), m -> m));
        Map<Long, Long> moves = request == null || request.moves() == null ? Map.of() : request.moves();
        boolean published = finals.existsByProjectId(projectId);
        if (published) {
            var saved = memberships.findByProjectIdOrderByStudentIdAsc(projectId, org.springframework.data.domain.Pageable.unpaged()).getContent();
            if (saved.isEmpty() || saved.stream().anyMatch(member -> {
                var team = member.getFinalizedTeam();
                return team.getFormationJob() == null || team.getCandidateTeam() == null
                        || !Objects.equals(team.getFormationJob().getId(), jobId);
            }))
                throw new BusinessException("A different assignment is already published", HttpStatus.CONFLICT);
            Map<Long, Long> savedTeams = saved.stream().collect(Collectors.toMap(m -> m.getStudent().getId(),
                    m -> m.getFinalizedTeam().getCandidateTeam().getId()));
            if (publish && !rows.stream().allMatch(m -> Objects.equals(savedTeams.get(m.getStudent().getId()),
                    request == null || request.moves() == null ? m.getCandidateTeam().getId() :
                    request.moves().getOrDefault(m.getStudent().getId(), m.getCandidateTeam().getId()))))
                throw new BusinessException("A different assignment is already published", HttpStatus.CONFLICT);
            moves = savedTeams;
        }
        Set<Long> teamIds = teams.stream().map(CandidateTeam::getId).collect(Collectors.toSet());
        if (!byStudent.keySet().containsAll(moves.keySet()) || !teamIds.containsAll(moves.values()))
            throw new BusinessException("Choose only students and teams from this formation run");
        Map<Long, List<Long>> groups = new HashMap<>();
        for (CandidateTeamMember row : rows) {
            Long student = row.getStudent().getId();
            Long destination = moves.getOrDefault(student, row.getCandidateTeam().getId());
            groups.computeIfAbsent(destination, ignored -> new ArrayList<>()).add(student);
        }
        Review result = evaluate(jobId, input, teams, byStudent, groups, published);
        if (!publish || published) return result;
        if (!result.valid()) throw new BusinessException(String.join("; ", result.findings()), HttpStatus.CONFLICT);
        if (jobs.existsByProjectIdAndJobStatusIn(projectId, List.of(JobStatus.READY, JobStatus.RUNNING))
                || jobs.findFirstByProjectIdAndJobStatusOrderByCompletedAtDescIdDesc(projectId, JobStatus.COMPLETED)
                .filter(latest -> latest.getId().equals(jobId)).isEmpty())
            throw new BusinessException("Review the most recent completed run before publishing", HttpStatus.CONFLICT);
        persist(project, job, mentor, teams, byStudent, result);
        return new Review(jobId, true, true, result.findings(), result.teams());
    }

    private Review evaluate(long jobId, FormationInput input, List<CandidateTeam> teams,
            Map<Long, CandidateTeamMember> members, Map<Long, List<Long>> groups, boolean published) {
        var students = input.students().stream().collect(Collectors.toMap(FormationStudent::studentId, s -> s));
        var preferences = CompatibilityScorer.indexByStudent(input.preferences());
        List<String> issues = new ArrayList<>();
        if (!members.keySet().equals(students.keySet())) issues.add("The assignments must cover every eligible student exactly once.");
        if (teams.size() != input.teamSizes().size()) issues.add("Team count differs from the approved size plan.");
        List<Team> reviewed = new ArrayList<>();
        for (int index = 0; index < teams.size(); index++) {
            CandidateTeam team = teams.get(index);
            String title = team.getTeamName();
            List<Long> ids = groups.getOrDefault(team.getId(), List.of()).stream().sorted().toList();
            if (!input.students().isEmpty() && input.students().getFirst().diversityGroup()!=null && !FormationStudent.diverse(ids,students))
                issues.add(title + " needs at least two distinct declared genders.");
            if (index < input.teamSizes().size() && ids.size() != input.teamSizes().get(index))
                issues.add(title + " requires " + input.teamSizes().get(index) + " students.");
            for (var pair : input.prohibitedPairs())
                if (ids.contains(pair.studentId1()) && ids.contains(pair.studentId2()))
                    issues.add(title + " contains a prohibited pair: " + members.get(pair.studentId1()).getStudent().getFullName()
                            + " and " + members.get(pair.studentId2()).getStudent().getFullName() + ".");
            for (var skill : input.mandatorySkills())
                if (ids.stream().map(students::get).filter(Objects::nonNull).noneMatch(s -> s.meets(skill.skillId(), skill.minimumProficiency())))
                    issues.add(title + " needs " + input.skillNames().get(skill.skillId()) + " at level " + skill.minimumProficiency() + ".");
            List<Member> people = new ArrayList<>();
            for (long id : ids) {
                List<String> outcomes = new ArrayList<>();
                for (var pref : preferences.getOrDefault(id, List.of())) {
                    var preferred = members.get(pref.preferredStudentId());
                    String name = preferred == null ? "an unavailable student" : preferred.getStudent().getFullName();
                    outcomes.add("Choice " + pref.rank() + " (" + name + ") " +
                            (ids.contains(pref.preferredStudentId()) ? "is on this team." : "was assigned elsewhere."));
                }
                var student = students.get(id);
                var skills = student == null ? List.<String>of() : student.proficiencyBySkillId().keySet().stream()
                        .map(skill -> input.skillNames().getOrDefault(skill, "Skill " + skill)).sorted().toList();
                people.add(new Member(id, members.get(id).getStudent().getFullName(), skills,
                        outcomes.isEmpty() ? "No teammate preference submitted." : String.join(" ", outcomes)));
            }
            reviewed.add(new Team(team.getId(), title, CompatibilityScorer.scoreTeam(ids, preferences), people));
        }
        return new Review(jobId, issues.isEmpty(), published, issues, reviewed);
    }

    private void persist(Project project, FormationJob job, User mentor, List<CandidateTeam> candidates,
            Map<Long, CandidateTeamMember> byStudent, Review review) {
        var report = reports.save(new TeamValidationReport(project, job, ValidationStatus.PASSED,
                "Verified unique assignments, eligibility, team sizes and the hard constraints recorded for this run."));
        approvals.save(new MentorApproval(project, mentor, report, ApprovalStatus.APPROVED, "Approved and published"));
        for (int i = 0; i < candidates.size(); i++) {
            var candidate = candidates.get(i);
            var team = review.teams().get(i);
            var saved = finals.save(new FinalizedTeam(project, job, candidate, team.name(), mentor,
                    job.getConstraintVersion(), job.getSeed(), job.getAlgorithmVersion(), team.score()));
            candidate.setStatus(TeamStatus.PUBLISHED);
            for (Member member : team.members()) {
                var source = byStudent.get(member.studentId());
                boolean moved = !source.getCandidateTeam().getId().equals(team.id());
                memberships.save(new FinalizedTeamMembership(saved, project, source.getStudent(), source,
                        moved ? MembershipSource.MANUAL_OVERRIDE : MembershipSource.ALGORITHM));
                sql.update("INSERT INTO student_notifications(student_id,project_id,title,message) VALUES (?,?,?,?)",
                        member.studentId(), project.getId(), "Team successfully formed",
                        "You joined " + team.name() + " for " + project.getTitle() + ".");
            }
        }
        project.setStatus(ProjectStatus.APPROVED);
    }
}
