import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiClient } from "../../../services/api/client";
import type { ApiResponse } from "../../../types/auth";
import { mentorService, type RosterEntry } from "../../../services/mentor/mentorService";
import { getApiErrorMessage } from "../../../utils/apiError";

interface Policy {
  minTeamSize: number;
  maxTeamSize: number;
  minimumCgpa: number | null;
  genderDiversity: boolean;
}
interface Props { id: number; roster: RosterEntry[]; canLock: boolean; locked: boolean }

export function ConstraintPanel({ id, roster, canLock, locked }: Props) {
  const client = useQueryClient();
  const path = `/api/v1/projects/${id}`;
  const policy = useQuery({
    queryKey: ["mentor","policy",id],
    queryFn: async () => (await apiClient.get<ApiResponse<Policy>>(path+"/team-policy")).data.data,
  });
  const [draft, setDraft] = useState<Policy | null>(null);
  const refresh = () => client.invalidateQueries({queryKey:["mentor"]});
  const save = useMutation({
    mutationFn: (value:Policy) => apiClient.put(path+"/team-policy",value),
    onSuccess: async () => { await refresh(); setDraft(null); },
  });
  const eligibility = useMutation({
    mutationFn: (entry:RosterEntry) => apiClient.put(path+"/roster/"+entry.studentId+"/eligibility",null,
      {params:{eligible:entry.eligibilityStatus!=="ELIGIBLE"}}),
    onSuccess:refresh,
  });
  const lock = useMutation({mutationFn:()=>mentorService.lockPreferences(id),onSuccess:refresh});
  const value = draft ?? policy.data;
  const error = policy.error ?? save.error ?? eligibility.error ?? lock.error;
  return <section className="mentor-constraints"><h2>Team constraints</h2>
    {error && <p role="alert">{getApiErrorMessage(error)}</p>}
    {value && <form onSubmit={event=>{event.preventDefault();save.mutate(value);}}>
      <fieldset disabled={locked || save.isPending}>
        <div className="workspace-filters">
          <label className="student-field">Minimum team size<input type="number" required min={2} max={20}
            value={value.minTeamSize} onChange={e=>setDraft({...value,minTeamSize:Number(e.target.value)})}/></label>
          <label className="student-field">Maximum team size<input type="number" required min={value.minTeamSize} max={20}
            value={value.maxTeamSize} onChange={e=>setDraft({...value,maxTeamSize:Number(e.target.value)})}/></label>
          <label className="student-field">Minimum individual CGPA<input type="number" min={0} max={10} step="0.01"
            placeholder="No minimum" value={value.minimumCgpa ?? ""} onChange={e=>setDraft({...value,minimumCgpa:e.target.value===""?null:Number(e.target.value)})}/></label>
        </div>
        <label className="mentor-diversity"><input type="checkbox" checked={value.genderDiversity} onChange={e=>setDraft({...value,genderDiversity:e.target.checked})}/>
          Gender diversity — require at least two distinct declared genders per team</label>
        <p>When a minimum CGPA is set, students need a recorded CGPA at or above it.</p>
        <button className="student-button" disabled={!draft}>Save constraints</button>
      </fieldset>
    </form>}
    <h3>Student eligibility</h3>
    <p>Select students to consider for formation. The CGPA cutoff is applied to this selection.</p>
    <div className="mentor-eligibility">
    {roster.map(entry=><label className="student-project-row" key={entry.studentId}>
      <span>{entry.name} · {entry.srn}</span>
      <input type="checkbox" aria-label={`Eligible: ${entry.name}`} checked={entry.eligibilityStatus==="ELIGIBLE"}
        disabled={locked || eligibility.isPending} onChange={()=>eligibility.mutate(entry)}/>
    </label>)}
    </div>
    <details className="mentor-disclosure"><summary>Student preferences</summary><p>Students can rank up to two teammates before preferences are locked.</p>
    {canLock && <button className="student-button" disabled={Boolean(draft) || lock.isPending || eligibility.isPending}
      onClick={()=>lock.mutate()}>Lock teammate preferences</button>}
    </details>
  </section>;
}
