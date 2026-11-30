import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getApiErrorMessage } from "../../../utils/apiError";
import { adminService } from "../adminService";

function StatusBreakdown({ title, counts }: { title: string; counts: Record<string, number> }) {
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return (
    <section className="student-card analytics-breakdown">
      <div className="student-card__heading"><h2>{title}</h2><span className="student-count">{total} total</span></div>
      {total === 0 ? <p className="student-empty">No activity yet.</p> : (
        <dl>{Object.entries(counts).map(([status, count]) => (
          <div key={status}>
            <dt>{status.replaceAll("_", " ").toLowerCase()}</dt><dd>{count}</dd>
            <div aria-hidden="true" className="analytics-bar"><span style={{ width: (count / total * 100) + "%" }} /></div>
          </div>
        ))}</dl>
      )}
    </section>
  );
}

export function AdminAnalyticsPage() {
  const overview = useQuery({ queryKey: ["admin", "overview"], queryFn: adminService.getOverview });
  return (
    <>
      <header className="student-page-header">
        <h1>Analytics</h1>
        <p>See how many people use SkillMatch and where projects and formation runs stand.</p>
      </header>
      {overview.isPending ? <p role="status" className="student-state">Loading analytics…</p> : overview.isError ? (
        <div role="alert" className="student-state student-state--error">
          <p>{getApiErrorMessage(overview.error)}</p>
          <button className="student-button student-button--secondary" type="button" onClick={() => void overview.refetch()}>Try again</button>
        </div>
      ) : (
        <div className="student-card-grid student-card-grid--two">
          <section className="student-card"><h2>Students</h2><p className="student-metric">{overview.data.studentCount}</p></section>
          <section className="student-card"><h2>Mentors</h2><p className="student-metric">{overview.data.mentorCount}</p></section>
          <StatusBreakdown title="Projects by status" counts={overview.data.projectsByStatus} />
          <StatusBreakdown title="Formation runs by status" counts={overview.data.formationJobsByStatus} />
        </div>
      )}
      <Link className="student-text-link analytics-settings" to="/admin/settings">View application metadata in system settings</Link>
    </>
  );
}
