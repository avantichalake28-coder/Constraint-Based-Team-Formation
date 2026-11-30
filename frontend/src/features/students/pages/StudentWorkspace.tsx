import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Bookmark, CalendarDays, CheckCheck, FolderOpen, UsersRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "../../../services/api/client";
import type { ApiResponse } from "../../../types/auth";
import { getApiErrorMessage } from "../../../utils/apiError";
import { PageHeader } from "../StudentAppLayout";

interface Project {
  id: number; title: string; description: string; course: string; mentor: string;
  minSize: number; maxSize: number; interested: boolean; enrolled: boolean; status: string;
}
interface Member { id: number; name: string; department: string | null; skills: string[] }
interface Team { id: number; name: string; project: string; mentor: string; publishedAt: string; members: Member[] }
interface Attempt { id: number; project: string; status: string; createdAt: string; published: boolean }
interface Notice { id: number; title: string; message: string; createdAt: string; unread: boolean }
const base = "/api/v1/students/me/";
function useWorkspace<T>(path: string) {
  return useQuery({
    queryKey: ["student", path],
    queryFn: async () => (await apiClient.get<ApiResponse<T[]>>(base + path)).data.data,
  });
}
function Status({ loading, error, children }: {loading: boolean; error: unknown; children: ReactNode}) {
  if (loading) return <p role="status" className="student-state">Loading…</p>;
  if (error) return <p role="alert" className="student-note">{getApiErrorMessage(error)}</p>;
  return <>{children}</>;
}
function Stats({items}: {items: [string, string | number][]}) {
  return <div className="workspace-stats">{items.map(([label,value]) =>
    <div className="student-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>;
}
function date(value: string) { return new Date(value).toLocaleDateString(undefined, { day:"numeric", month:"short", year:"numeric" }); }
function Search({label,value,onChange}: {label:string;value:string;onChange:(term:string)=>void}) {
  return <label className="student-field">{label}<input type="search" value={value} onChange={e=>onChange(e.target.value)} /></label>;
}

export function DiscoverProjectsPage() {
  const query = useWorkspace<Project>("discover");
  const client = useQueryClient();
  const [term,setTerm] = useState("");
  const [saved,setSaved] = useState(false);
  const [course,setCourse] = useState("");
  const interest = useMutation({
    mutationFn: (p: Project) => apiClient.put(base+"discover/"+p.id+"/interest", { interested: !p.interested }),
    onSuccess: () => client.invalidateQueries({queryKey:["student","discover"]}),
  });
  const all = query.data ?? [];
  const shown = all.filter(p => (!saved || p.interested) && (!course || p.course===course) &&
    [p.title,p.description,p.mentor,p.course].join(" ").toLowerCase().includes(term.toLowerCase()));
  return <>
    <PageHeader eyebrow="PROJECTS" title="Discover Projects" description="Explore project briefs and save the ones you’d like to join." />
    <Status loading={query.isPending} error={query.error}>
      <Stats items={[["Available projects",all.filter(p=>p.status==="PUBLISHED").length],["Interested",all.filter(p=>p.interested).length],["On your roster",all.filter(p=>p.enrolled).length]]}/>
      <section className="student-card workspace-filters">
        <Search label="Search projects" value={term} onChange={setTerm}/>
        <label className="student-field">Course<select value={course} onChange={e=>setCourse(e.target.value)}><option value="">All courses</option>
          {Array.from(new Set(all.map(p=>p.course))).sort().map(c=><option key={c}>{c}</option>)}</select></label>
        <button type="button" aria-pressed={saved} className="student-button student-button--secondary" onClick={()=>setSaved(!saved)}><Bookmark size={16}/> My interested projects</button>
      </section>
      {interest.error && <p role="alert">{getApiErrorMessage(interest.error)}</p>}
      <div className="student-project-list">{shown.map(p=><article className="student-card" key={p.id}>
        <div className="student-card__heading"><div><p className="student-card__eyebrow">{p.course}</p><h2>{p.title}</h2></div><FolderOpen/></div>
        <p>{p.description}</p><p className="student-card__support">{p.mentor} · {p.minSize===p.maxSize?p.minSize:p.minSize+"–"+p.maxSize} members per team</p>
        <div className="student-inline-actions"><button className="student-button" disabled={interest.isPending || (!p.interested && p.status!=="PUBLISHED")} onClick={()=>interest.mutate(p)}>{p.interested?"Withdraw interest":p.status==="PUBLISHED"?"Express interest":"Interest closed"}</button>
        {p.enrolled && <Link to="/app/preferences">Rank teammates</Link>}</div>
      </article>)}</div>
      {!shown.length && <p className="student-empty">No projects match this view.</p>}
    </Status></>;
}

export function MyTeamPage() {
  const query = useWorkspace<Team>("teams");
  return <><PageHeader eyebrow="TEAM RESULTS" title="My Team" description="Meet the students assigned to your published project team."/>
    <Status loading={query.isPending} error={query.error}>{query.data?.length ? query.data.map(t=><section key={t.id}>
      <div className="student-card team-banner"><UsersRound size={38}/><div><p className="student-card__eyebrow">{t.project}</p><h2>{t.name}</h2>
        <p>{t.members.length} members · Approved by {t.mentor} · {date(t.publishedAt)}</p></div></div>
      <div className="student-card-grid student-card-grid--two">{t.members.map(m=><article key={m.id} className="student-card"><div className="student-card__heading">
        <div><h3>{m.name}</h3><p>{m.department}</p></div></div>
        <div className="student-chip-list">{m.skills.map(s=><span key={s} className="student-chip">{s}</span>)}</div></article>)}</div>
    </section>):<section className="student-card"><h2>Awaiting team formation</h2><p>Your assignment will appear here once your mentor approves it.</p><Link to="/app/formation">View formation history</Link></section>}</Status></>;
}

export function FormationHistoryPage() {
  const query = useWorkspace<Attempt>("history");
  const [term,setTerm] = useState("");
  const [status,setStatus] = useState("");
  const items = query.data ?? [];
  const shown = items.filter(a=>a.project.toLowerCase().includes(term.toLowerCase()) && (!status || a.status===status));
  return <><PageHeader eyebrow="FORMATION" title="Formation History" description="Follow formation attempts for projects that included you."/>
    <Status loading={query.isPending} error={query.error}><Stats items={[["Total attempts",items.length],["Completed",items.filter(a=>a.status==="COMPLETED").length],["Published",items.filter(a=>a.published).length]]}/>
      <section className="student-card"><div className="workspace-filters"><Search label="Search history" value={term} onChange={setTerm}/>
        <label className="student-field">Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>
        {Array.from(new Set(items.map(a=>a.status))).map(s=><option key={s}>{s}</option>)}</select></label></div>
        {shown.map(a=><article className="student-project-row" key={a.id}><CalendarDays/><div><h3>{a.project}</h3><p>Run #{a.id} · {date(a.createdAt)}</p></div>
          {a.published?<Link to="/app/team">View published team</Link>:<span className="student-status">{a.status==="COMPLETED"?"Awaiting approval":a.status}</span>}</article>)}
        {!shown.length && <p className="student-empty">No formation attempts match this view.</p>}</section></Status></>;
}

export function NotificationsPage() {
  const query = useWorkspace<Notice>("notifications");
  const client = useQueryClient();
  const [unread,setUnread] = useState(false);
  const [term,setTerm] = useState("");
  const mark = useMutation({
    mutationFn: (id?:number) => apiClient.put(base+"notifications/read",null,{params:{id}}),
    onSuccess: () => client.invalidateQueries({ queryKey:["student","notifications"] }),
  });
  const items = query.data ?? [];
  const shown = items.filter(n=>(!unread || n.unread) && (n.title+" "+n.message).toLowerCase().includes(term.toLowerCase()));
  return <><PageHeader eyebrow="UPDATES" title="Notifications" description="Read updates about your team assignments."/>
    <Status loading={query.isPending} error={query.error}><Stats items={[["All notifications",items.length],["Unread",items.filter(n=>n.unread).length]]}/>
      <section className="student-card"><div className="workspace-filters"><Search label="Search notifications" value={term} onChange={setTerm}/>
      <button className="student-button student-button--secondary" aria-pressed={unread} onClick={()=>setUnread(!unread)}>{unread?"Show all":"Unread only"}</button>
      <button className="student-button" disabled={mark.isPending || !items.some(n=>n.unread)} onClick={()=>mark.mutate(undefined)}><CheckCheck size={17}/> Mark all as read</button></div>
      {mark.error && <p role="alert">{getApiErrorMessage(mark.error)}</p>}
      {shown.map(n=><article className="student-project-row" key={n.id}><Bell/><div><h3>{n.title}</h3><p>{n.message}</p><small>{date(n.createdAt)}</small></div>
        <Link to="/app/team" onClick={()=>{if(n.unread)mark.mutate(n.id)}}>View team</Link>
        {n.unread && <button className="student-button student-button--secondary" onClick={()=>mark.mutate(n.id)}>Mark read</button>}</article>)}
      {!shown.length && <p className="student-empty">You’re all caught up.</p>}</section></Status></>;
}
