import { Bell, BriefcaseBusiness, CircleUserRound, LayoutDashboard, Network, Settings, SlidersHorizontal, Sparkles, UsersRound } from "lucide-react";
import { WorkspaceLayout } from "../../components/WorkspaceLayout";
import { StudentAvatar } from "./avatar/StudentAvatar";
import { useStudentAvatarStore } from "./avatar/avatarStore";

const navigation = [
  { label: "Dashboard", to: "/app", icon: LayoutDashboard, end: true },
  { label: "My Profile", to: "/app/profile", icon: CircleUserRound },
  { label: "My Skills", to: "/app/skills", icon: Sparkles },
  { label: "Discover Projects", to: "/app/projects", icon: BriefcaseBusiness },
  { label: "My Preferences", to: "/app/preferences", icon: SlidersHorizontal },
  { label: "Formation History", to: "/app/formation", icon: Network },
  { label: "My Team", to: "/app/team", icon: UsersRound },
  { label: "Notifications", to: "/app/notifications", icon: Bell },
  { label: "Settings", to: "/app/settings", icon: Settings },
] as const;

export function StudentAppLayout() {
  const avatar = useStudentAvatarStore(state => state.selectedCharacterId);
  return <WorkspaceLayout role="Student" navigation={navigation} avatar={<StudentAvatar characterId={avatar} size="small" />} />;
}

export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="student-page-header">
      <p className="student-page-header__eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}
