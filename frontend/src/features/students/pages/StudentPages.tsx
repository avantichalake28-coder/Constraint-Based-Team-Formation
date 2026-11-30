import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CircleAlert,
  Circle,
  FolderOpen,
  Sparkles,
  UserRoundCheck,
  CircleCheck,
  ExternalLink,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Notification } from "../../../components/Notification";
import { ThemePresetSelector } from "../settings/ThemePresetSelector";
import { useAuthStore } from "../../../stores/authStore";
import { useThemeStore } from "../../../stores/themeStore";
import { getApiErrorMessage } from "../../../utils/apiError";
import { projectService } from "../../../services/students/projectService";
import {
  studentService,
  type ProficiencyLevel,
  type StudentSkill,
} from "../../../services/students/studentService";
import '../../../styles/student-overview.css';
import { PageHeader } from "../StudentAppLayout";

type Feedback = { kind: "success" | "error"; message: string };

function deriveYearFromSemester(semester: number | null): number | null {
  if (semester === null) return null;
  return Math.min(4, Math.max(1, Math.ceil(semester / 2)));
}

function formatYear(year: number | null): string {
  if (year === null) return "";
  return ["1st year", "2nd year", "3rd year", "4th year"][year - 1] ?? `${year} year`;
}

function PageState({
  loading,
  error,
  onRetry,
  children,
}: {
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div aria-live="polite" className="student-state">
        <LoaderCircle aria-hidden="true" className="spin" size={22} />
        <span>Loading your information…</span>
      </div>
    );
  }
  if (error) {
    return (
      <div className="student-state student-state--error" role="alert">
        <CircleAlert aria-hidden="true" size={21} />
        <div>
          <strong>We couldn’t load this information.</strong>
          <p>{error}</p>
          {onRetry && <button className="student-button student-button--secondary" onClick={onRetry} type="button">Try again</button>}
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

function FeedbackMessage({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null;
  return <Notification kind={feedback.kind}>{feedback.message}</Notification>;
}

function PageTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return <PageHeader eyebrow={eyebrow} title={title} description={description} />;
}

export function DashboardPage() {
  const profile = useQuery({ queryKey: ["student", "profile"], queryFn: studentService.getProfile });
  const skills = useQuery({ queryKey: ["student", "skills"], queryFn: studentService.getSkills });
  const projects = useQuery({ queryKey: ["student", "projects"], queryFn: projectService.getMyProjects });
  const account = useAuthStore((state) => state.user);
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = (profile.data?.fullName || account?.name || "there").trim().split(/\s+/)[0];
  const student = profile.data;
  const profileChecks = [
    { label: "Full name", complete: Boolean(student?.fullName || student?.name) },
    { label: "Department", complete: Boolean(student?.department?.trim()) },
    { label: "Academic year", complete: (student?.year ?? student?.semester) != null },
    { label: "CGPA", complete: student?.cgpa != null },
    { label: "Interests", complete: Boolean(student?.interests?.trim()) },
  ];
  const filledFields = profileChecks.filter(({ complete }) => complete).length;
  const completion = Math.round(100 * filledFields / profileChecks.length);
  const recentProjects = [...(projects.data?.content ?? [])]
    .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))
    .slice(0, 2);
  const recentChoices = useQuery({
    queryKey: ["student", "dashboard-preferences", recentProjects.map(({ id }) => id)],
    queryFn: () => Promise.all(recentProjects.map((project) => projectService.getMyPreferences(project.id))),
    enabled: recentProjects.length > 0,
  });
  const stats = [
    { label: "Profile complete", value: student && `${completion}%`, icon: UserRoundCheck, to: "/app/profile" },
    { label: "Skills added", value: skills.data?.length, icon: Sparkles, to: "/app/skills" },
    { label: "Rostered projects", value: projects.data?.totalElements, icon: FolderOpen, to: "/app/projects" },
  ];

  useEffect(() => {
    document.title = "Student Dashboard | SkillMatch";
  }, []);

  return (
    <div className="student-overview">
      <section className="overview-hero">
        <div className="overview-hero__content">
          <time dateTime={now.toLocaleDateString("en-CA")}>{now.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</time>
          <h1>{greeting}, {firstName}!</h1>
          <p>Find your next project and the people to build it with.</p>
          <Link className="overview-hero__action" to="/app/projects">Discover projects</Link>
        </div>
      </section>

      <div className="overview-columns">
        <div className="overview-stack">
          <section aria-labelledby="overview-stats">
            <h2 id="overview-stats">Overview</h2>
            <div className="overview-stats">
              {stats.map(({ label, value, icon: Icon, to }) => (
                <Link aria-label={`${label}, ${value ?? "unavailable"}`} className="student-card overview-stat" key={label} to={to}>
                  <Icon aria-hidden="true" size={23} />
                  <strong>{value ?? "—"}</strong>
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          </section>
          <section aria-labelledby="overview-projects">
            <div className="overview-heading">
              <h2 id="overview-projects">Your projects</h2>
              <Link to="/app/projects">Discover projects</Link>
            </div>
            <PageState loading={projects.isPending} error={projects.isError ? getApiErrorMessage(projects.error) : undefined} onRetry={() => void projects.refetch()}>
              {recentProjects.length ? (
                <div className="overview-projects">
                  {recentProjects.map((project, index) => (
                    <article className="student-card overview-project" key={project.id}>
                      <div aria-hidden="true" className={`overview-project__art overview-art--${index === 0 ? "campus" : "studio"}`} />
                      <div className="overview-project__body">
                        <span className="student-status">{project.courseCode}</span>
                        <h3>{project.title}</h3>
                        <p>{project.problemStatement}</p>
                        <small>Mentor · {project.mentorName}</small>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="student-card overview-empty">
                  <div className="overview-art--campus" aria-hidden="true" />
                  <div><h3>No rostered projects yet</h3><p>Your projects appear here when a mentor adds you to a roster.</p></div>
                </div>
              )}
            </PageState>
          </section>
          {recentProjects.length > 0 && (
            <section className="student-card">
              <div className="overview-heading"><h2>Teammate preferences</h2><Link to="/app/preferences">Manage</Link></div>
              <PageState loading={recentChoices.isPending} error={recentChoices.isError ? getApiErrorMessage(recentChoices.error) : undefined} onRetry={() => void recentChoices.refetch()}>
                {recentProjects.map((project, index) => (
                  <div className="overview-choices" key={project.id}>
                    <strong>{project.title}</strong>
                    <p>{recentChoices.data?.[index]?.map((choice) => choice.preferredStudentName).join(", ") || "No preferences saved"}</p>
                  </div>
                ))}
              </PageState>
            </section>
          )}
        </div>
        <aside className="overview-stack" aria-label="Student profile summary">
          <section className="student-card">
            <div className="overview-heading"><h2>Your profile</h2><Link to="/app/profile">Edit profile</Link></div>
            <PageState loading={profile.isPending} error={profile.isError ? getApiErrorMessage(profile.error) : undefined} onRetry={() => void profile.refetch()}>
              <div className="overview-completion">
                <div className="overview-completion__ring" aria-hidden="true" style={{ background: `conic-gradient(var(--color-brand) ${completion}%, var(--color-brand-tint) 0)` }}><b>{completion}%</b></div>
                <p><strong>Profile completion</strong><br />{filledFields} of {profileChecks.length} details added</p>
              </div>
              <ul className="overview-checks">{profileChecks.map(({ label, complete }) => (
                <li key={label}>
                  {complete ? <CircleCheck aria-label="Complete" size={17} /> : <Circle aria-label="Missing" size={17} />}
                  {label}
                </li>
              ))}</ul>
            </PageState>
          </section>
          <section className="student-card">
            <div className="overview-heading"><h2>Your skills</h2><Link to="/app/skills">Manage</Link></div>
            <PageState loading={skills.isPending} error={skills.isError ? getApiErrorMessage(skills.error) : undefined} onRetry={() => void skills.refetch()}>
              {skills.data?.length ? (
                <div className="student-chip-list">{skills.data.map((skill) => <span className="student-chip" key={skill.skillId}>{skill.skillName}</span>)}</div>
              ) : <p className="student-empty">Add the skills you can bring to a team.</p>}
            </PageState>
          </section>
        </aside>
      </div>
    </div>
  );
}

type ProfileFieldErrors = Partial<Record<"fullName" | "department" | "year" | "cgpa" | "interests", string>>;

const DEPARTMENT_SUGGESTIONS = [
  "Computer Science and Engineering",
  "Information Science and Engineering",
  "Electronics and Communication Engineering",
  "Electrical and Electronics Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Artificial Intelligence and Machine Learning",
  "Data Science",
];

export function ProfilePage() {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ["student", "profile"], queryFn: studentService.getProfile });
  const setUser = useAuthStore((state) => state.setUser);
  const [values, setValues] = useState({ fullName: "", department: "", year: "", gender: "", cgpa: "", interests: "" });
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!profile.data) return;
    const data = profile.data;
    const year = data.year ?? deriveYearFromSemester(data.semester);
    setValues({
      fullName: data.fullName || data.name,
      department: data.department ?? "",
      year: year?.toString() ?? "",
      gender: data.gender ?? "",
      cgpa: data.cgpa == null ? "" : data.cgpa.toFixed(2),
      interests: data.interests ?? "",
    });
  }, [profile.data]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const save = useMutation({
    mutationFn: studentService.updateProfile,
    onSuccess: (saved) => {
      queryClient.setQueryData(["student", "profile"], saved);
      const savedYear = saved.year ?? deriveYearFromSemester(saved.semester);
      setValues({
        fullName: saved.fullName || saved.name,
        department: saved.department ?? "",
        year: savedYear?.toString() ?? "",
        gender: saved.gender ?? "",
        cgpa: saved.cgpa == null ? "" : saved.cgpa.toFixed(2),
        interests: saved.interests ?? "",
      });
      const currentUser = useAuthStore.getState().user;
      if (currentUser) {
        const updatedUser = { ...currentUser, name: saved.fullName || saved.name };
        setUser(updatedUser);
        queryClient.setQueryData(["auth", "me"], updatedUser);
      }
      setErrors({});
      setFeedback(null);
      setToast("Profile saved successfully.");
    },
    onError: (error) => {
      setToast(null);
      setFeedback({ kind: "error", message: getApiErrorMessage(error, "Unable to save your profile.") });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setToast(null);

    const nextErrors: ProfileFieldErrors = {};
    const fullName = values.fullName.trim();
    const department = values.department.trim();
    const interests = values.interests.trim();

    if (!fullName) {
      nextErrors.fullName = "Full name is required.";
    } else if (fullName.length > 150) {
      nextErrors.fullName = "Full name must be at most 150 characters.";
    }
    if (department.length > 100) {
      nextErrors.department = "Department must be at most 100 characters.";
    }
    if (interests.length > 1000) {
      nextErrors.interests = "Interests must be at most 1000 characters.";
    }

    let year: number | null = null;
    if (values.year !== "") {
      year = Number(values.year);
      if (!Number.isInteger(year) || year < 1 || year > 4) {
        nextErrors.year = "Choose a year from 1st to 4th.";
      }
    }

    let cgpa: number | null = null;
    const cgpaText = values.cgpa.trim();
    if (cgpaText !== "") {
      cgpa = Number(cgpaText);
      if (!Number.isFinite(cgpa) || cgpa < 0 || cgpa > 10) {
        nextErrors.cgpa = "CGPA must be between 0.00 and 10.00.";
      } else if (!/^\d+(\.\d{1,2})?$/.test(cgpaText)) {
        nextErrors.cgpa = "CGPA can have at most two decimal places.";
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    save.mutate({
      fullName,
      department: department === "" ? null : department,
      year,
      gender: values.gender || null,
      cgpa,
      interests: interests === "" ? null : interests,
    });
  }

  return (
    <>
      <PageTitle eyebrow="YOUR INFORMATION" title="My Profile" description="Keep your personal and academic details up to date." />
      {toast && (
        <div aria-live="polite" className="student-toast" role="status">
          <CircleCheck aria-hidden="true" size={18} />
          <span>{toast}</span>
        </div>
      )}
      <section className="student-card student-form-card">
        <PageState loading={profile.isPending} error={profile.isError ? getApiErrorMessage(profile.error) : undefined} onRetry={() => void profile.refetch()}>
          {profile.data && (
            <form className="student-form" noValidate onSubmit={submit}>
              <FeedbackMessage feedback={feedback} />
              <div className="student-form__grid">
                <label className="student-field">
                  <span>Full name</span>
                  <input
                    aria-describedby={errors.fullName ? "profile-full-name-error" : undefined}
                    aria-invalid={Boolean(errors.fullName)}
                    autoComplete="name"
                    maxLength={150}
                    onChange={(event) => setValues({ ...values, fullName: event.target.value })}
                    required
                    value={values.fullName}
                  />
                  {errors.fullName && <span className="student-field__error" id="profile-full-name-error">{errors.fullName}</span>}
                </label>
                <label className="student-field">
                  <span>College email</span>
                  <input readOnly value={profile.data.email} />
                  <span className="student-field__hint">Email is a read-only account identity field.</span>
                </label>
                <label className="student-field">
                  <span>SRN</span>
                  <input readOnly value={profile.data.srn} />
                  <span className="student-field__hint">SRN is a read-only account identity field.</span>
                </label>
                <label className="student-field">
                  <span>Department</span>
                  <input
                    aria-describedby={errors.department ? "profile-department-error" : undefined}
                    aria-invalid={Boolean(errors.department)}
                    list="profile-department-options"
                    maxLength={100}
                    onChange={(event) => setValues({ ...values, department: event.target.value })}
                    placeholder="e.g. Computer Science and Engineering"
                    value={values.department}
                  />
                  <datalist id="profile-department-options">
                    {DEPARTMENT_SUGGESTIONS.map((option) => <option key={option} value={option} />)}
                  </datalist>
                  {errors.department && <span className="student-field__error" id="profile-department-error">{errors.department}</span>}
                </label>
                <label className="student-field">
                  <span>Year</span>
                  <select
                    aria-describedby={errors.year ? "profile-year-error" : undefined}
                    aria-invalid={Boolean(errors.year)}
                    onChange={(event) => setValues({ ...values, year: event.target.value })}
                    value={values.year}
                  >
                    <option value="">Not set</option>
                    {[1, 2, 3, 4].map((year) => <option key={year} value={year}>{formatYear(year)}</option>)}
                  </select>
                  {errors.year && <span className="student-field__error" id="profile-year-error">{errors.year}</span>}
                </label>
                <label className="student-field">
                  <span>Gender (optional)</span>
                  <select value={values.gender} onChange={event=>setValues({...values,gender:event.target.value})}>
                    <option value="">Prefer not to say</option>
                    {["Woman","Man","Nonbinary"].map(option=><option key={option}>{option}</option>)}
                  </select>
                </label>
                <label className="student-field"><span>CGPA</span>
                  <input
                    aria-describedby={errors.cgpa ? "profile-cgpa-error" : undefined}
                    aria-invalid={Boolean(errors.cgpa)}
                    inputMode="decimal"
                    max={10}
                    min={0}
                    onChange={(event) => setValues({ ...values, cgpa: event.target.value })}
                    placeholder="e.g. 8.75"
                    step={0.01}
                    type="number"
                    value={values.cgpa}
                  />
                  {errors.cgpa
                    ? <span className="student-field__error" id="profile-cgpa-error">{errors.cgpa}</span>
                    : <span className="student-field__hint">Enter a value from 0.00 to 10.00. Leave blank to clear it.</span>}
                </label>
                <label className="student-field student-field--wide">
                  <span>Interests</span>
                  <textarea
                    aria-describedby={errors.interests ? "profile-interests-error" : undefined}
                    aria-invalid={Boolean(errors.interests)}
                    maxLength={1000}
                    onChange={(event) => setValues({ ...values, interests: event.target.value })}
                    placeholder="For example: accessibility, data science, frontend design…"
                    rows={4}
                    value={values.interests}
                  />
                  {errors.interests
                    ? <span className="student-field__error" id="profile-interests-error">{errors.interests}</span>
                    : <span className="student-field__hint">Describe areas you’re interested in (up to 1000 characters).</span>}
                </label>
              </div>
              <button className="student-button" disabled={save.isPending} type="submit">
                {save.isPending ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />}
                Save profile
              </button>
            </form>
          )}
        </PageState>
      </section>
    </>
  );
}

export function SkillsPage() {
  const queryClient = useQueryClient();
  const skills = useQuery({ queryKey: ["student", "skills"], queryFn: studentService.getSkills });
  const catalog = useQuery({ queryKey: ["student", "skill-catalog"], queryFn: studentService.getSkillCatalog });
  const profile = useQuery({ queryKey: ["student", "profile"], queryFn: studentService.getProfile });
  const [selectedSkills, setSelectedSkills] = useState<StudentSkill[]>([]);
  const [newSkillId, setNewSkillId] = useState("");
  const [interests, setInterests] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const catalogEntries = catalog.data ?? [];
  const selectedIds = useMemo(() => new Set(selectedSkills.map(({ skillId }) => skillId)), [selectedSkills]);

  useEffect(() => {
    if (skills.data) setSelectedSkills(skills.data);
  }, [skills.data]);
  useEffect(() => {
    if (profile.data) setInterests(profile.data.interests ?? "");
  }, [profile.data]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const saveSkills = useMutation({
    mutationFn: (payload: Array<{ skillId: number; proficiency: ProficiencyLevel }>) =>
      studentService.replaceSkills(payload),
    onSuccess: (saved) => {
      queryClient.setQueryData(["student", "skills"], saved);
      queryClient.invalidateQueries({ queryKey: ["student", "skills"] });
      setToast("Skills saved successfully.");
      setFeedback(null);
    },
    onError: (error) => {
      setToast(null);
      setFeedback({ kind: "error", message: getApiErrorMessage(error, "Unable to save your skills.") });
    },
  });
  const saveInterests = useMutation({
    mutationFn: (text: string) => studentService.updateProfile({ interests: text }),
    onSuccess: (saved) => {
      queryClient.setQueryData(["student", "profile"], saved);
      setToast("Interests saved successfully.");
      setFeedback(null);
    },
    onError: (error) => {
      setToast(null);
      setFeedback({ kind: "error", message: getApiErrorMessage(error, "Unable to save your interests.") });
    },
  });

  function addSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entry = catalogEntries.find((item) => item.id === Number(newSkillId));
    if (!entry || selectedIds.has(entry.id)) return;
    setSelectedSkills([...selectedSkills, {
      skillId: entry.id,
      skillName: entry.name,
      category: entry.category,
      proficiency: "BEGINNER",
    }]);
    setNewSkillId("");
    setFeedback(null);
  }

  return (
    <>
      <PageTitle eyebrow="YOUR TOOLKIT" title="Skills & Interests" description="Choose skills from the shared catalogue, set your proficiency, and record what you’d like to work on." />
      {toast && (
        <div aria-live="polite" className="student-toast" role="status">
          <CircleCheck aria-hidden="true" size={18} />
          <span>{toast}</span>
        </div>
      )}
      <FeedbackMessage feedback={feedback} />
      <div className="student-card-grid student-card-grid--two">
        <section className="student-card">
          <div className="student-card__heading"><div><p className="student-card__eyebrow">SKILL CATALOGUE</p><h2>My skills</h2></div><span className="student-count">{selectedSkills.length} selected</span></div>
          <PageState loading={skills.isPending || catalog.isPending} error={skills.isError ? getApiErrorMessage(skills.error) : catalog.isError ? getApiErrorMessage(catalog.error) : undefined} onRetry={() => { void skills.refetch(); void catalog.refetch(); }}>
            <form className="student-inline-form" onSubmit={addSkill}>
              <label className="student-field">Add a skill
                <select onChange={(event) => setNewSkillId(event.target.value)} value={newSkillId}>
                  <option value="">Choose from the catalogue</option>
                  {catalogEntries.filter((entry) => !selectedIds.has(entry.id)).map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.name}{entry.category ? ` · ${entry.category}` : ""}</option>
                  ))}
                </select>
              </label>
              <button className="student-button student-button--secondary" disabled={!newSkillId} type="submit"><Plus size={17} />Add</button>
            </form>
            {catalogEntries.length === 0 && <p className="student-empty">The shared skill catalogue has no entries yet. A mentor or admin manages this catalogue.</p>}
            {selectedSkills.length === 0 ? (
              <p className="student-empty">No skills selected. Add a skill from the catalogue to get started.</p>
            ) : (
              <div className="student-skill-list">
                {selectedSkills.map((skill) => (
                  <div className="student-skill-row" key={skill.skillId}>
                    <div className="student-skill-row__name"><strong>{skill.skillName}</strong>{skill.category && <span>{skill.category}</span>}</div>
                    <label className="student-skill-row__proficiency">Proficiency
                      <select
                        aria-label={`${skill.skillName} proficiency`}
                        onChange={(event) => setSelectedSkills(selectedSkills.map((item) => item.skillId === skill.skillId ? { ...item, proficiency: event.target.value as ProficiencyLevel } : item))}
                        value={skill.proficiency}
                      >
                        <option value="BEGINNER">Beginner</option>
                        <option value="INTERMEDIATE">Intermediate</option>
                        <option value="ADVANCED">Advanced</option>
                      </select>
                    </label>
                    <button aria-label={`Remove ${skill.skillName}`} className="student-icon-button student-icon-button--danger" onClick={() => setSelectedSkills(selectedSkills.filter((item) => item.skillId !== skill.skillId))} type="button"><Trash2 size={17} /></button>
                  </div>
                ))}
              </div>
            )}
            <button className="student-button" disabled={skills.isPending || saveSkills.isPending} onClick={() => { setFeedback(null); setToast(null); saveSkills.mutate(selectedSkills.map(({ skillId, proficiency }) => ({ skillId, proficiency }))); }} type="button">
              {saveSkills.isPending ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />}Save skills
            </button>
          </PageState>
        </section>

        <section className="student-card">
          <div className="student-card__heading"><div><p className="student-card__eyebrow">AREAS OF INTEREST</p><h2>What I’m interested in</h2></div></div>
          <PageState loading={profile.isPending} error={profile.isError ? getApiErrorMessage(profile.error) : undefined} onRetry={() => void profile.refetch()}>
            <label className="student-field">Interests
              <textarea maxLength={1000} onChange={(event) => setInterests(event.target.value)} placeholder="For example: accessibility, data science, frontend design…" rows={7} value={interests} />
              <span className="student-field__hint">Saved to your student profile (up to 1000 characters).</span>
            </label>
            <button className="student-button student-button--spaced" disabled={saveInterests.isPending} onClick={() => { setFeedback(null); setToast(null); saveInterests.mutate(interests); }} type="button">
              {saveInterests.isPending ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />}Save interests
            </button>
            <p className="student-note">The backend stores interests as profile text. It does not currently have a separate “skills to learn” field.</p>
          </PageState>
        </section>
      </div>
    </>
  );
}

export function ProjectPreferencesPage() {
  const queryClient = useQueryClient();
  const projects = useQuery({ queryKey: ["student", "projects"], queryFn: projectService.getMyProjects });
  const projectItems = projects.data?.content ?? [];
  const [selectedProjectId, setSelectedProjectId] = useState<number | "">("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const activeProjectId = selectedProjectId || projectItems[0]?.id || 0;
  const activeProject = projectItems.find((project) => project.id === activeProjectId);
  const classmates = useQuery({
    queryKey: ["project", activeProjectId, "classmates"],
    queryFn: () => projectService.getClassmates(activeProjectId),
    enabled: activeProjectId > 0,
  });
  const preferences = useQuery({
    queryKey: ["project", activeProjectId, "my-preferences"],
    queryFn: () => projectService.getMyPreferences(activeProjectId),
    enabled: activeProjectId > 0,
  });
  const userId = useAuthStore((state) => state.user?.id);

  useEffect(() => {
    if (preferences.data) {
      setSelectedStudentIds(preferences.data.map(({ preferredStudentId }) => preferredStudentId));
    }
  }, [preferences.data]);

  const save = useMutation({
    mutationFn: (studentIds: number[]) => projectService.replaceMyPreferences(activeProjectId, studentIds),
    onSuccess: (saved) => {
      queryClient.setQueryData(["project", activeProjectId, "my-preferences"], saved);
      setFeedback({ kind: "success", message: "Your ranked teammate preferences have been saved." });
    },
    onError: (error) => setFeedback({ kind: "error", message: getApiErrorMessage(error, "Unable to save project preferences.") }),
  });

  function toggleStudent(studentId: number) {
    setFeedback(null);
    setSelectedStudentIds((current) => current.includes(studentId)
      ? current.filter((id) => id !== studentId)
      : current.length < 2 ? [...current, studentId] : current);
  }

  return (
    <>
      <PageTitle eyebrow="PROJECT PARTICIPATION" title="Project Preferences" description="For projects you’re rostered on, rank up to two preferred teammates." />
      <FeedbackMessage feedback={feedback} />
      <section className="student-card student-form-card">
        <PageState loading={projects.isPending} error={projects.isError ? getApiErrorMessage(projects.error) : undefined} onRetry={() => void projects.refetch()}>
          {projectItems.length === 0 ? (
            <p className="student-empty">There are no published projects attached to your account yet. Project preferences are available only after a mentor adds you to a project roster.</p>
          ) : (
            <>
              <label className="student-field student-project-select">Project
                <select onChange={(event) => { setSelectedProjectId(Number(event.target.value)); setFeedback(null); }} value={activeProjectId}>
                  {projectItems.map((project) => <option key={project.id} value={project.id}>{project.title} · {project.courseCode}</option>)}
                </select>
              </label>
              {activeProject && (
                <>
                  <div className="student-project-summary">
                    <div><strong>{activeProject.title}</strong><p>{activeProject.problemStatement}</p></div>
                    <span className={`student-status${activeProject.preferencesLocked ? " student-status--locked" : ""}`}>{activeProject.preferencesLocked ? "Locked" : "Open"}</span>
                  </div>
                  {activeProject.preferencesLocked ? (
                    <p className="student-note">This project’s preferences are locked. Your saved choices are shown below and can no longer be changed.</p>
                  ) : (
                    <p className="student-card__support">Select up to two rostered classmates. Selection order determines preference rank.</p>
                  )}
                  <PageState
                    loading={classmates.isPending || preferences.isPending}
                    error={classmates.isError ? getApiErrorMessage(classmates.error) : preferences.isError ? getApiErrorMessage(preferences.error) : undefined}
                    onRetry={() => { void classmates.refetch(); void preferences.refetch(); }}
                  >
                    {classmates.data?.content.filter((classmate) => classmate.studentId !== userId).length ? (
                      <div className="student-classmate-list">
                        {classmates.data.content.filter((classmate) => classmate.studentId !== userId).map((classmate) => {
                          const rank = selectedStudentIds.indexOf(classmate.studentId);
                          return (
                            <label className={`student-classmate${rank >= 0 ? " student-classmate--selected" : ""}`} key={classmate.studentId}>
                              <input checked={rank >= 0} disabled={activeProject.preferencesLocked || (rank < 0 && selectedStudentIds.length >= 2)} onChange={() => toggleStudent(classmate.studentId)} type="checkbox" />
                              <span className="student-classmate__rank">{rank >= 0 ? rank + 1 : ""}</span>
                              <span><strong>{classmate.fullName}</strong><small>{classmate.srn}</small></span>
                            </label>
                          );
                        })}
                      </div>
                    ) : <p className="student-empty">No other rostered classmates are available for this project.</p>}
                    {!activeProject.preferencesLocked && (
                      <button className="student-button student-button--spaced" disabled={save.isPending} onClick={() => { setFeedback(null); save.mutate(selectedStudentIds); }} type="button">
                        {save.isPending ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />}Save preferences
                      </button>
                    )}
                  </PageState>
                </>
              )}
            </>
          )}
        </PageState>
      </section>

    </>
  );
}

export function SettingsPage() {
  const navigate = useNavigate();
  const signOut = useAuthStore((state) => state.signOut);
  const user = useAuthStore((state) => state.user);
  const mode = useThemeStore((state) => state.mode);

  function logout() {
    signOut();
    void navigate("/login", { replace: true });
  }

  return (
    <>
      <PageTitle eyebrow="ACCOUNT" title="Settings" description="Manage your account session and the appearance of SkillMatch." />
      <div className="student-card-grid student-card-grid--two">
        <section className="student-card">
          <div className="student-card__heading"><div><p className="student-card__eyebrow">ACCOUNT INFORMATION</p><h2>Student account</h2></div></div>
          <dl className="student-account-details">
            <div><dt>Name</dt><dd>{user?.name || "Loading…"}</dd></div>
            <div><dt>Email</dt><dd>{user?.email || "—"}</dd></div>
            <div><dt>SRN</dt><dd>{user?.srn || "—"}</dd></div>
            <div><dt>Role</dt><dd>{user?.role || "—"}</dd></div>
          </dl>
          <Link className="student-text-link" to="/app/profile">Edit profile <ExternalLink size={15} /></Link>
        </section>
        <section className="student-card">
          <div className="student-card__heading"><div><p className="student-card__eyebrow">APPEARANCE</p><h2>Theme</h2></div></div>
          <p className="student-card__support">Current appearance: {mode === "dark" ? "Dark" : "Light"} mode. Theme preferences are saved in this browser.</p>
          <div className="student-theme-control"><ThemePresetSelector /></div>
          <Link className="student-text-link" to="/app/settings/avatar">Choose your avatar</Link>
        </section>
      </div>
      <section className="student-card student-settings-logout">
        <div><h2>Sign out</h2><p>End this session and return to the sign-in page.</p></div>
        <button className="student-button student-button--secondary" onClick={logout} type="button">Logout</button>
      </section>
    </>
  );
}
