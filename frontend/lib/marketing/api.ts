import { api } from "@/lib/api";

export type AudienceCode = "subscribers" | "lapsed" | "free" | "everyone";
export type Audience = { code: AudienceCode; label: string; count: number };
export type Campaign = {
  id: string;
  subject: string;
  body: string;
  audience: AudienceCode;
  status: "queued" | "sending" | "done" | "failed";
  total: number;
  sent: number;
  failed: number;
  created_by_email: string;
  created_at: string;
  finished_at: string | null;
};

const base = "/api/v1/admin/marketing";

export const getAudiences = () => api<{ audiences: Audience[] }>(`${base}/audiences`);
export const listCampaigns = () => api<{ campaigns: Campaign[] }>(`${base}/campaigns`);
export const sendTest = (subject: string, body: string) =>
  api<void>(`${base}/test`, { method: "POST", body: { subject, body } });
export const sendCampaign = (audience: AudienceCode, subject: string, body: string) =>
  api<Campaign>(`${base}/campaigns`, { method: "POST", body: { audience, subject, body } });
export const retryCampaign = (id: string) => api<Campaign>(`${base}/campaigns/${id}/retry`, { method: "POST" });
export const unsubscribe = (token: string) =>
  api<{ ok: boolean }>(`/api/v1/marketing/unsubscribe?token=${encodeURIComponent(token)}`, { method: "POST" });

export const STATUS_LABEL: Record<Campaign["status"], string> = {
  queued: "Waiting to start",
  sending: "Sending",
  done: "Finished",
  failed: "Could not start",
};
