import { Bell, BriefcaseBusiness, CircleUserRound, LayoutDashboard, Settings, UsersRound, Network } from "lucide-react";
import { WorkspaceLayout } from "../../components/WorkspaceLayout";

const navigation = [
  { label: "Dashboard", to: "/mentor", icon: LayoutDashboard, end: true },
  { label: "Profile", to: "/mentor/profile", icon: CircleUserRound },
  { label: "Projects", to: "/mentor/projects", icon: BriefcaseBusiness },
  { label: "Students", to: "/mentor/students", icon: UsersRound },
  { label: "Teams", to: "/mentor/teams", icon: Network },
  { label: "Notifications", to: "/mentor/notifications", icon: Bell },
  { label: "Settings", to: "/mentor/settings", icon: Settings },
] as const;

export function MentorAppLayout() {
  return <WorkspaceLayout role="Mentor" navigation={navigation} />;
}
