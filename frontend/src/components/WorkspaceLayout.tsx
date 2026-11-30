import { ChevronDown, LogOut, Sparkles, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/authStore";
import { ThemeControls } from "./ThemeControls";

interface Destination {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

interface WorkspaceProps {
  role: "Student" | "Mentor" | "Admin";
  navigation: readonly Destination[];
  avatar?: ReactNode;
}

export function WorkspaceLayout({ role, navigation, avatar }: WorkspaceProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const name = useAuthStore(state => state.user?.name || role);
  const signOut = useAuthStore(state => state.signOut);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  const active = navigation.find(item => pathname === item.to || (!item.end && pathname.startsWith(item.to + "/")));

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    setOpen(false);
    content.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="workspace-shell">
      <a href="#workspace-content" className="workspace-skip">Skip to content</a>
      <header className="workspace-header">
        <div className="workspace-masthead">
          <Link to={navigation[0].to} className="workspace-brand" aria-label="SkillMatch dashboard">
            <span className="workspace-mark"><Sparkles size={21} aria-hidden="true" /></span>
            <span>SkillMatch</span>
            <span className="workspace-role">{role}</span>
          </Link>
          <div className="workspace-tools">
            <ThemeControls />
            <span className="workspace-person" title={name}>
              {avatar ?? <span className="student-app__account-mark" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>}
              <span className="workspace-name">{name}</span>
            </span>
            <button className="workspace-logout" type="button" aria-label="Logout" title="Logout" onClick={() => { signOut(); void navigate("/login", { replace: true }); }}>
              <LogOut size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="workspace-nav-wrap" onKeyDown={event => {
          if (event.key === "Escape" && open) { setOpen(false); toggle.current?.focus(); }
        }}>
          <button ref={toggle} type="button" className="workspace-menu-toggle" aria-label={`Menu, current page ${active?.label || "Dashboard"}`} aria-controls="workspace-nav" aria-expanded={open} onClick={() => setOpen(value => !value)}>
            <span>Menu</span><strong>{active?.label || "Dashboard"}</strong><ChevronDown size={16} aria-hidden="true" />
          </button>
          <nav id="workspace-nav" className="workspace-nav" data-open={open} aria-label={role + " navigation"}>
            {navigation.map(({ label, to, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} onClick={() => { if (open) { setOpen(false); toggle.current?.focus(); } }}>
                <Icon size={16} aria-hidden="true" /><span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main ref={content} tabIndex={-1} id="workspace-content" className="student-app__content workspace-content">
        <div key={pathname} className="workspace-page"><Outlet /></div>
      </main>
    </div>
  );
}
