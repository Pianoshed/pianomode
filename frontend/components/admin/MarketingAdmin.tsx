"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAction } from "@/components/auth/useAction";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { buttonStyles } from "@/components/ui/button";
import {
  getAudiences, listCampaigns, retryCampaign, sendCampaign, sendTest, STATUS_LABEL,
  type Audience, type AudienceCode, type Campaign,
} from "@/lib/marketing/api";

const INPUT = "mt-1 block min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg";

export function MarketingAdmin() {
  const [audiences, setAudiences] = useState<Audience[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [audience, setAudience] = useState<AudienceCode>("subscribers");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const load = useAction();
  const test = useAction();
  const send = useAction();
  const retry = useAction();

  const refresh = useCallback(async () => {
    const [a, c] = await Promise.all([getAudiences(), listCampaigns()]);
    if (a.ok) setAudiences(a.data.audiences);
    if (c.ok) setCampaigns(c.data.campaigns);
    return c.ok ? c.data.campaigns : [];
  }, []);

  useEffect(() => { void load.run(async () => { await refresh(); return { ok: true, data: null } as const; }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [refresh]);

  // While something is still going out, look again every few seconds.
  const running = campaigns.some((c) => c.status === "queued" || c.status === "sending");
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => void refresh(), 4000);
    return () => clearInterval(t);
  }, [running, refresh]);

  const chosen = audiences.find((a) => a.code === audience);
  const ready = subject.trim() !== "" && body.trim() !== "";

  async function onTest() {
    setNote(null);
    const r = await test.run(() => sendTest(subject, body));
    if (r.ok) setNote("A test was sent to your own email address.");
  }

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!chosen) return;
    if (!window.confirm(`Send "${subject.trim()}" to ${chosen.count} ${chosen.count === 1 ? "person" : "people"}? This cannot be undone.`)) return;
    setNote(null);
    const r = await send.run(() => sendCampaign(audience, subject, body));
    if (r.ok) {
      setNote(`Sending to ${r.data.total} ${r.data.total === 1 ? "person" : "people"}. You can leave this page.`);
      setSubject("");
      setBody("");
      await refresh();
    }
  }

  async function onRetry(id: string) {
    const r = await retry.run(() => retryCampaign(id));
    if (r.ok) await refresh();
  }

  return (
    <div className="grid min-w-0 max-w-3xl grid-cols-1 gap-4">
      <Card title="Write an email">
        <form onSubmit={onSend} className="space-y-4">
          <label className="block text-sm font-medium">
            Send to
            <select value={audience} onChange={(e) => setAudience(e.target.value as AudienceCode)} className={INPUT}>
              {audiences.map((a) => (
                <option key={a.code} value={a.code}>{a.label} ({a.count})</option>
              ))}
            </select>
          </label>
          <p className="text-sm text-muted">
            Only people who ticked the news-and-offers box, have a confirmed email and an open account are counted.
          </p>
          <label className="block text-sm font-medium">
            Subject
            <input value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} className={INPUT} />
          </label>
          <label className="block text-sm font-medium">
            Message
            <textarea value={body} maxLength={20000} rows={10} onChange={(e) => setBody(e.target.value)} className={`${INPUT} py-2`} />
            <span className="mt-1 block font-normal text-muted">
              Plain text. Leave a blank line between paragraphs. Web addresses become links. Use {"{name}"} for the person&apos;s first name.
              An unsubscribe link is added for you.
            </span>
          </label>
          {test.error || send.error ? <Notice tone="error">{test.error ?? send.error}</Notice> : null}
          {note ? <Notice tone="success">{note}</Notice> : null}
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={!ready || test.pending} onClick={() => void onTest()} className={buttonStyles({ variant: "secondary" })}>
              {test.pending ? "Sending test…" : "Send me a test"}
            </button>
            <button type="submit" disabled={!ready || send.pending || !chosen || chosen.count === 0} className={buttonStyles()}>
              {send.pending ? "Starting…" : `Send to ${chosen?.count ?? 0}`}
            </button>
          </div>
        </form>
      </Card>

      <Card title="Sent emails">
        {load.error ? <Notice tone="error">{load.error}</Notice> : null}
        {retry.error ? <Notice tone="error">{retry.error}</Notice> : null}
        {campaigns.length === 0 ? <p className="text-sm text-muted">Nothing sent yet.</p> : (
          <ul className="divide-y divide-line text-sm">
            {campaigns.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{c.subject}</p>
                  <p className="text-xs text-muted">
                    {new Date(c.created_at).toLocaleString()} · {c.created_by_email} · {audiences.find((a) => a.code === c.audience)?.label.split(":")[0] ?? c.audience}
                  </p>
                  <p className="text-xs text-muted">
                    {STATUS_LABEL[c.status]} · {c.sent} of {c.total} sent{c.status === "done" && c.sent < c.total ? ` · ${c.total - c.sent} did not go out` : ""}
                  </p>
                </div>
                {(c.status === "failed" || (c.status === "done" && c.sent < c.total)) ? (
                  <button type="button" disabled={retry.pending} onClick={() => void onRetry(c.id)} className={buttonStyles({ variant: "secondary" })}>
                    Try again
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
