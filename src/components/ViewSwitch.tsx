import { Eye, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";

/**
 * Switch between the employee dashboard and the admin console. Shown to anyone who may open the
 * admin console (admins, and view-only reviewers). They are two pages, so these are links.
 */
export function ViewSwitch({ current, readOnly }: { current: "employee" | "admin"; readOnly: boolean }) {
  return (
    <nav aria-label="Switch view" className="segmented shrink-0">
      <Link href="/" aria-current={current === "employee" ? "page" : undefined} title="Your inbox dashboard">
        <UserRound size={14} aria-hidden />
        Employee
      </Link>
      <Link
        href="/admin"
        aria-current={current === "admin" ? "page" : undefined}
        title={readOnly ? "The admin console, view only" : "The admin console"}
      >
        {readOnly ? <Eye size={14} aria-hidden /> : <ShieldCheck size={14} aria-hidden />}
        Admin
        {readOnly && <span className="sr-only"> (view only)</span>}
      </Link>
    </nav>
  );
}
