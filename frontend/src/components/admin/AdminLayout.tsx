import type { ReactNode } from "react";
import { AdminWorkspace, type WorkspaceSection } from "./AdminWorkspace";

export default function AdminLayout({ active, title, subtitle, headerRight, children }: {
  active: WorkspaceSection; title: string; subtitle: string; headerRight?: ReactNode; maxWidthClass?: string; children: ReactNode;
}) {
  return <AdminWorkspace active={active} title={title} subtitle={subtitle} headerRight={headerRight}>{children}</AdminWorkspace>;
}
