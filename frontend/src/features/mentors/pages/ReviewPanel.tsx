import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiClient } from "../../../services/api/client";
import type { ApiResponse } from "../../../types/auth";
import { getApiErrorMessage } from "../../../utils/apiError";

interface Member { studentId:number; name:string; skills:string[]; explanation:string }
interface Team { id:number; name:string; score:number; members:Member[] }
interface Review { jobId:number; valid:boolean; published:boolean; findings:string[]; teams:Team[] }
function download(teams:Team[]) {
  function field(text:string) {
    const safe = /^[=+@\-\s]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"','""') + '"';
  }
  const rows = [["Team","Student","Skills","Preference outcome"],...teams.flatMap(t=>t.members.map(m=>[t.name,m.name,m.skills.join(", "),m.explanation]))];
  const url = URL.createObjectURL(new Blob(["\uFEFF"+rows.map(r=>r.map(field).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url; link.download = "published-teams.csv"; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function ReviewPanel({projectId,jobId}:{projectId:number;jobId:number}) {
  const [moves,setMoves] = useState<Record<number,number>>({});
  const client = useQueryClient();
  const path = "/api/v1/projects/"+projectId+"/formation-jobs/"+jobId;
  const review = useQuery({
    queryKey:["mentor","review",projectId,jobId,moves],
    queryFn:async ()=>(await apiClient.post<ApiResponse<Review>>(path+"/review",{moves})).data.data,
  });
  const publish = useMutation({
    mutationFn:async ()=>(await apiClient.post<ApiResponse<Review>>(path+"/publish",{moves})).data.data,
    onSuccess:(data)=>{
      client.setQueryData(["mentor","review",projectId,jobId,moves],data);
      void client.invalidateQueries({queryKey:["mentor"]});
    },
  });
  const result = review.data;
  return <section className="student-card"><h2>Review team assignments</h2>
    {review.isPending && <p role="status">Checking assignments…</p>}
    {(review.error || publish.error) && <p role="alert">{getApiErrorMessage(review.error || publish.error)}</p>}
    {result && <><p className="student-note">{result.published?"Published to students.":result.valid?
      "All eligible students are assigned once. All hard team constraints pass.":"Resolve these findings before publishing."}</p>
      {result.findings.length>0 && <ul role="alert">{result.findings.map((f,i)=><li key={i}>{f}</li>)}</ul>}
      <div className="student-card-grid student-card-grid--two">{result.teams.map(t=><article className="student-card" key={t.id}>
        <h3>{t.name}</h3><p className="student-card__support">{t.members.length} members · Preference score {t.score}</p>
        {t.members.map(m=><div className="review-member" key={m.studentId}><strong>{m.name}</strong><p>{m.explanation}</p>
          {m.skills.length>0 && <small>{m.skills.join(" · ")}</small>}
          {!result.published && <label className="student-field">Assign {m.name} to
            <select disabled={publish.isPending} value={t.id} onChange={e=>setMoves({...moves,[m.studentId]:Number(e.target.value)})}>
              {result.teams.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}</select></label>}</div>)}
      </article>)}</div>
      {result.published ? <button className="student-button" onClick={()=>download(result.teams)}>Export final roster (CSV)</button> :
        <button className="student-button" disabled={!result.valid || publish.isPending || review.isFetching} onClick={()=>publish.mutate()}>
          {publish.isPending?"Publishing…":"Approve and publish teams"}</button>}
    </>}</section>;
}
