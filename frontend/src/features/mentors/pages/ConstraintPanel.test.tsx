import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { apiClient } from "../../../services/api/client";
import { ConstraintPanel } from "./ConstraintPanel";

vi.mock("../../../services/api/client", () => ({apiClient:{get:vi.fn(),put:vi.fn()}}));

it("saves the selected rules and updates roster eligibility independently", async () => {
  const policy = {minTeamSize:2,maxTeamSize:4,minimumCgpa:null,genderDiversity:false};
  vi.mocked(apiClient.get).mockResolvedValue({data:{data:policy}});
  vi.mocked(apiClient.put).mockResolvedValue({data:{success:true}});
  const client = new QueryClient({defaultOptions:{queries:{retry:false}}});
  const user = userEvent.setup();
  render(<QueryClientProvider client={client}><ConstraintPanel id={8} locked={false} canLock roster={[
    {id:2,studentId:11,srn:"DEMO11",name:"Alex",email:"alex@example.edu",eligibilityStatus:"ELIGIBLE",enrolledAt:""}
  ]}/></QueryClientProvider>);
  await user.type(await screen.findByLabelText("Minimum individual CGPA"),"7.5");
  await user.click(screen.getByRole("checkbox",{name:/Gender diversity/}));
  expect(screen.getByRole("button",{name:"Lock teammate preferences"})).toBeDisabled();
  await user.click(screen.getByRole("button",{name:"Save constraints"}));
  await waitFor(()=>expect(apiClient.put).toHaveBeenCalledWith("/api/v1/projects/8/team-policy",
    {...policy,minimumCgpa:7.5,genderDiversity:true}));
  await user.click(screen.getByLabelText("Eligible: Alex"));
  expect(apiClient.put).toHaveBeenCalledWith("/api/v1/projects/8/roster/11/eligibility",null,{params:{eligible:false}});
});
