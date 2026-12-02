import api from "@/lib/axios";

export type ReportReason = "spam" | "harassment" | "inappropriate" | "impersonation" | "other";
export type ReportTargetType = "message" | "user";
export type ReportStatus = "open" | "resolved" | "dismissed" | "all";

export interface AdminAuditLog {
  _id: string;
  action: "report_resolved" | "report_dismissed" | "message_hidden" | "account_locked" | "account_unlocked";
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
  displayName: string;
  role: string;
  isSuspended: boolean;
  createdAt: string;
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

  async searchAdminUsers(query = ""): Promise<AdminUserSummary[]> {
    const response = await api.get("/admin/users", { params: { q: query } });
    return response.data.users;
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

  async reviewAdminReport(
    reportId: string,
    status: "resolved" | "dismissed",
    reason: string,
    action: "resolve" | "dismiss" | "hide_message" = status === "dismissed" ? "dismiss" : "resolve",
  ) {
    return api.patch(`/admin/reports/${reportId}`, { status, reason, action });
  },
};
