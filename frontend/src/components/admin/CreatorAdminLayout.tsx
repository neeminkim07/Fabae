import type { ReactNode } from "react";
import { AdminWorkspace } from "./AdminWorkspace";

export default function CreatorAdminLayout({ title, subtitle, children, onSearch }: {
  title: string; subtitle: string; children: ReactNode; onSearch: (value: string) => void;
}) {
  return <AdminWorkspace active="creator-products" title={title} subtitle={subtitle} onSearch={onSearch}>{children}</AdminWorkspace>;
}
