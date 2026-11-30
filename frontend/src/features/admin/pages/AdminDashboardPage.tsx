import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { adminService, type AdminOverview } from "../adminService";
import { useAuthStore } from "../../../stores/authStore";
import { getApiErrorMessage } from "../../../utils/apiError";

function isEmptyOverview(data: AdminOverview): boolean {
  const hasStudents = data.studentCount > 0;
  const hasMentors = data.mentorCount > 0;
  const hasProjects = Object.values(data.projectsByStatus ?? {}).some((count) => count > 0);
  const hasJobs = Object.values(data.formationJobsByStatus ?? {}).some((count) => count > 0);
  return !hasStudents && !hasMentors && !hasProjects && !hasJobs;
}

function MetricGroup({ title, counts }: { title: string; counts: Record<string, number> }) {
  return (
    <section className="admin-metric-group">
      <h3>{title}</h3>
      <dl>{Object.entries(counts).map(([status, count]) => (
        <div key={status}>
          <dt>{status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ").toLowerCase()}</dt>
          <dd>{count}</dd>
        </div>
      ))}</dl>
    </section>
  );
}

export function AdminDashboardPage() {
  const name = useAuthStore((state) => state.user?.name ?? "Administrator");
  const overview = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: adminService.getOverview,
  });

  useEffect(() => {
    document.title = "Admin Dashboard | SkillMatch";
  }, []);

  return (
    <>
      <header className="workspace-hero workspace-hero--admin">
        <h1>Welcome, {name}</h1>
        <p>Review accounts, projects and team formation across SkillMatch.</p>
      </header>

      <section className="student-card">
        <div className="student-card__heading">
          <div>
            <h2>Platform counts & metrics</h2>
          </div>
          <button
            className="student-button student-button--secondary"
            disabled={overview.isFetching}
            onClick={() => void overview.refetch()}
            type="button"
          >
            Refresh
          </button>
        </div>

        {overview.isPending ? (
          <div aria-live="polite" className="student-state">
            <LoaderCircle aria-hidden="true" className="spin" size={22} />
            <span>Loading system overview…</span>
          </div>
        ) : overview.isError ? (
          <div className="student-state student-state--error" role="alert">
            <strong>Could not load system overview.</strong>
            <p>{getApiErrorMessage(overview.error)}</p>
            <button
              className="student-button student-button--secondary"
              onClick={() => void overview.refetch()}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : isEmptyOverview(overview.data) ? (
          <p className="student-empty">No system activity recorded yet.</p>
        ) : (
          <div className="admin-metric-groups">
            <MetricGroup title="Accounts" counts={{ Students: overview.data.studentCount, Mentors: overview.data.mentorCount }} />
            <MetricGroup title="Projects" counts={overview.data.projectsByStatus} />
            <MetricGroup title="Formation runs" counts={overview.data.formationJobsByStatus} />
          </div>
        )}
      </section>

      <section className="student-card">
        <div className="student-card__heading">
          <div>
            <h2>Administrative tools</h2>
          </div>
        </div>
        <div className="student-project-list">
          <Link className="student-project-row" to="/admin/students">
            <div>
              <h3>Student management</h3>
              <p>Browse, search, and inspect enrolled student profiles and project counts.</p>
            </div>
            <span className="student-text-link">Open</span>
          </Link>
          <Link className="student-project-row" to="/admin/mentors">
            <div>
              <h3>Mentor management</h3>
              <p>Create new mentor accounts and browse active mentors with project counts.</p>
            </div>
            <span className="student-text-link">Open</span>
          </Link>
          <Link className="student-project-row" to="/admin/team-formation">
            <div>
              <h3>Team formation</h3>
              <p>Review projects, roster sizes, lock states, and formation job statuses.</p>
            </div>
            <span className="student-text-link">Open</span>
          </Link>
        </div>
      </section>
    </>
  );
}
