# Skill Match — Student Team Formation

SkillMatch lets students record their skills and rank classmates, and lets a course mentor generate, review and publish project teams. It uses React and TypeScript, a Java 21 Spring Boot API and MySQL 8.

## Run locally

1. Configure MySQL, SMTP and the API environment using the [backend setup guide](backend/README.md). Verification emails are delivered through the project Gmail sender.
2. From `backend`, run `.\mvnw.cmd spring-boot:run`. The API listens on port 8081 by default.
3. From `frontend`, run `npm ci` and `npm run dev`. Open the local URL printed by Vite. See the [frontend setup guide](frontend/README.md) for API and email-domain configuration.

## Form and publish a team

1. A mentor creates a project, sets team size, adds students by SRN and publishes the brief. Students can also express interest from Discover Projects. The mentor can add interested students to the roster.
2. Rostered students complete their profiles and skills, then rank up to two classmates. The mentor sets minimum and maximum team sizes, marks roster eligibility and can require a minimum individual CGPA or at least two distinct declared genders on each team. An active CGPA floor excludes missing grades. Undeclared gender does not count toward diversity.
3. Formation takes an immutable input snapshot. The engine generates teams subject to hard constraints and scores the directed teammate preferences. Repeated runs on identical inputs for the same project use the same seed.
4. The mentor reviews each candidate team, checks proposed moves, exports the review to CSV and approves a valid assignment. Approval, membership records and in-app notifications are saved in one transaction. Students can then see their teammates and formation history.
5. To change inputs after a completed formation, open a revised project. Its draft begins with the previous roster, rankings and hard constraints. Students can update their rankings when the mentor publishes the revised brief. The earlier assignment stays available in team history.

For a small demo, roster four eligible students with recorded CGPAs above 7.0. Use two students from each of two self-reported gender groups. Set minimum and maximum size to 2, minimum CGPA to 7.0, and enable gender diversity. Have a student rank a teammate from the other group before locking preferences. Each published team must contain two students with different declared genders.

## Review and student endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/v1/projects/{id}/formation-jobs/{jobId}/review` | Validate candidate assignments or proposed moves |
| POST | `/api/v1/projects/{id}/formation-jobs/{jobId}/publish` | Approve and publish a validated assignment |
| POST | `/api/v1/projects/{id}/revision` | Create or retrieve the next revision |
| GET | `/api/v1/projects/{id}/interests` | List interested students outside the current roster |
| GET | `/api/v1/students/me/discover` | Browse available, saved and rostered projects |
| PUT | `/api/v1/students/me/discover/{id}/interest` | Express or withdraw interest |
| GET | `/api/v1/students/me/teams` | See published teams that include the signed-in student |
| GET | `/api/v1/students/me/history` | List runs whose input snapshot included the student |
| GET / PUT | `/api/v1/students/me/notifications` / `notifications/read` | Read notifications and mark them as read |

Both review endpoints accept an optional JSON object such as `{"moves":{"42":7}}`, which proposes moving student 42 to candidate team 7. Each preview returns the findings and resulting assignments. Publishing rechecks them on the server.

## Formation policy

Mentors configure the six rules in Projects → Team constraints. Students enter their own CGPA and optional gender under My Profile and rank up to two classmates under My Preferences. Save changes before locking preferences.

The size planner chooses the fewest teams that fit the maximum and distributes the eligible students across them. Soft matching starts with deterministic reference teams. A student ranks teams by their members whom they requested, and each team ranks applicants by its members’ requests. Deferred acceptance produces a capacity-respecting proposal. If a hard diversity rule conflicts with that proposal, bounded backtracking seeks a valid arrangement. Final review checks moves against the original eligible cohort and declared diversity groups.

## Verify

From `backend/`:

```powershell
.\mvnw.cmd clean verify
```

The suite requires Docker and runs against a real MySQL 8.0 container. It contains no skipped tests.
