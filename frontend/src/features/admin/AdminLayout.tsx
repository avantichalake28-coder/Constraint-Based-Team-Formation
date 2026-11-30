import { BarChart3, GraduationCap, LayoutDashboard, Network, Settings, ShieldCheck, UsersRound } from "lucide-react";
import { WorkspaceLayout } from "../../components/WorkspaceLayout";

const navigation = [
  { label: "Dashboard", to: "/admin", icon: LayoutDashboard, end: true },
  { label: "Student management", to: "/admin/students", icon: UsersRound },
  { label: "Mentor management", to: "/admin/mentors", icon: GraduationCap },
  { label: "Team formation", to: "/admin/team-formation", icon: Network },
  { label: "Analytics", to: "/admin/analytics", icon: BarChart3 },
  { label: "System settings", to: "/admin/settings", icon: Settings },
  { label: "Roles & permissions", to: "/admin/user-role-management", icon: ShieldCheck },
] as const;

export function AdminLayout() {
  return <WorkspaceLayout role="Admin" navigation={navigation} />;
}
