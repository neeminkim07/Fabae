import api from "@/lib/axios";

export type ReportReason = "spam" | "harassment" | "inappropriate" | "impersonation" | "other";
export type ReportTargetType = "message" | "user";
export type ReportStatus = "open" | "resolved" | "dismissed" | "all";

export interface AdminAuditLog {
  _id: string;
  action: "report_resolved" | "report_dismissed" | "message_hidden" | "account_locked" | "account_unlocked" | "account_created" | "account_updated" | "account_deleted";
  reason: string;
  createdAt: string;
  moderatorUsername: string;
  targetUsername: string | null;
  reportId: string | null;
}

export interface AdminOverview {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  openReports: number;
  flaggedMessages: number;
  reportedUsers: number;
  activeStories: number;
}

export interface AdminUserSummary {
  _id: string;
  username: string;
  email: string;
  displayName: string;
  role: string;
  isSuspended: boolean;
  createdAt: string;
  updatedAt?: string;
  termsAccepted?: boolean;
}

export interface AdminAccountForm {
  username: string;
  email: string;
  displayName: string;
  password?: string;
  acceptedTerms?: boolean;
}

export interface AdminImportPreview {
  total: number;
  validCount: number;
  invalidCount: number;
  rows: { row: number; username: string; errors: string[] }[];
}

export interface AdminUserFilters {
  q: string;
  userId: string;
  username: string;
  usernameOp: "contains" | "equals" | "startsWith" | "endsWith";
  email: string;
  emailOp: "contains" | "equals" | "startsWith" | "endsWith";
  displayName: string;
  displayNameOp: "contains" | "equals" | "startsWith" | "endsWith";
  role: "" | "user" | "admin";
  status: "" | "active" | "suspended";
  createdOp: "" | "on" | "before" | "after";
  createdDate: string;
  page: number;
  pageSize: number;
}

export interface ModerationReport {
  _id: string;
  targetType: ReportTargetType;
  targetMessageId: string | null;
  targetUserId: string | null;
  reason: ReportReason;
  details: string;
  status: Exclude<ReportStatus, "all">;
  createdAt: string;
  updatedAt: string;
  reporterUsername: string;
  targetUsername: string | null;
  targetDisplayName: string | null;
  targetIsSuspended: boolean;
  targetMessageContent: string | null;
  targetHasImage: boolean;
  messageSenderUsername: string | null;
}

export const reportService = {
  async getAdminOverview(): Promise<AdminOverview> {
    const response = await api.get("/admin/overview");
    return response.data.overview;
  },

  async searchAdminUsers(filters: AdminUserFilters): Promise<{ users: AdminUserSummary[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } }> {
    const response = await api.get("/admin/users", { params: filters });
    return response.data;
  },

  async createReport(input: {
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details: string;
  }) {
    const response = await api.post("/reports", input);
    return response.data.report;
  },

  async listAdminReports(status: ReportStatus): Promise<ModerationReport[]> {
    const response = await api.get("/admin/reports", { params: { status } });
    return response.data.reports;
  },

  async listAuditLogs(): Promise<AdminAuditLog[]> {
    const response = await api.get("/admin/audit-logs");
    return response.data.logs;
  },

  async setUserSuspension(userId: string, suspended: boolean, reason: string) {
    return api.patch(`/admin/users/${userId}/status`, { suspended, reason });
  },

  async getAdminUser(userId: string): Promise<AdminUserSummary> {
    const response = await api.get(`/admin/users/${userId}`);
    return response.data.account;
  },

  async createAdminUser(input: AdminAccountForm) {
    return api.post("/admin/users", input);
  },

  async updateAdminUser(userId: string, input: AdminAccountForm) {
    return api.patch(`/admin/users/${userId}`, input);
  },

  async setAdminUserRole(userId: string, role: "user" | "admin") {
    return api.patch(`/admin/users/${userId}/role`, { role });
  },

  async deleteAdminUsers(userIds: string[]) {
    if (userIds.length === 1) return api.delete(`/admin/users/${userIds[0]}`);
    return api.post("/admin/users/bulk-delete", { userIds });
  },

  async exportAdminUsers(filters: AdminUserFilters, format: "xlsx" | "json" | "xml"): Promise<Blob> {
    const response = await api.get("/admin/users/export", { params: { ...filters, format }, responseType: "blob" });
    return response.data;
  },

  async previewAdminUserImport(file: File): Promise<AdminImportPreview> {
    const formData = new FormData();
    formData.append("file", file);
    const response = await api.post("/admin/users/import/preview", formData);
    return response.data;
  },

  async importAdminUsers(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    return api.post("/admin/users/import", formData);
  },

  async downloadAdminUserImportTemplate(): Promise<Blob> {
    const response = await api.get("/admin/users/import/template", { responseType: "blob" });
    return response.data;
  },

  async reviewAdminReport(
    reportId: string,
    status: "resolved" | "dismissed",
    reason: string,
    action: "resolve" | "dismiss" | "hide_message" = status === "dismissed" ? "dismiss" : "resolve",
  ) {
    return api.patch(`/admin/reports/${reportId}`, { status, reason, action });
  },
};
