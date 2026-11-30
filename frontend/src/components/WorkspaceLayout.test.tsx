import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AdminLayout } from "../features/admin/AdminLayout";
import { MentorAppLayout } from "../features/mentors/MentorAppLayout";
import { StudentAppLayout } from "../features/students/StudentAppLayout";

afterEach(() => vi.restoreAllMocks());

it.each([
  { role: "Student", path: "/app", destination: "My Profile", slug: "profile", Layout: StudentAppLayout },
  { role: "Mentor", path: "/mentor", destination: "Projects", slug: "projects", Layout: MentorAppLayout },
  { role: "Admin", path: "/admin", destination: "Analytics", slug: "analytics", Layout: AdminLayout },
])("supports keyboard menu navigation in the $role workspace", async ({ role, path, destination, slug, Layout }) => {
  const user = userEvent.setup();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={<Layout />}>
          <Route index element={<h1>Dashboard</h1>} />
          <Route path={slug} element={<h1>{destination}</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  const toggle = screen.getByRole("button", { name: "Menu, current page Dashboard" });
  const nav = screen.getByRole("navigation", { name: role + " navigation" });
  const link = within(nav).getByRole("link", { name: destination });
  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  link.focus();
  await user.keyboard("{Escape}");
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(toggle).toHaveFocus();

  await user.click(toggle);
  await user.click(link);
  expect(screen.getByRole("heading", { name: destination })).toBeInTheDocument();
  expect(link).toHaveAttribute("aria-current", "page");
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("main")).toHaveFocus();
});
