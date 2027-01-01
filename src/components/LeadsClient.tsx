"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Globe, UserPlus } from "lucide-react";

interface LeadRow {
  id: string;
  fullName: string;
  phone: string;
  isNrb: boolean;
  gender: "MALE" | "FEMALE" | "OTHER";
  selectedStage: string;
  estimatedGrafts: string | null;
  photoKeys: unknown;
  status: "NEW" | "CONTACTED" | "CONVERTED" | "ARCHIVED";
  notes: string | null;
  createdAt: string;
}

export function LeadsClient() {
  const router = useRouter();
  const [items, setItems] = useState<LeadRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [photoModal, setPhotoModal] = useState<{
    leadName: string;
    urls: string[];
    storageConfigured: boolean;
  } | null>(null);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (statusFilter) params.set("status", statusFilter);
    try {
      const res = await fetch(`/api/dashboard/leads?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to load leads.");
        return;
      }
      setItems(data.items);
      setTotalPages(data.totalPages);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  const updateLead = async (id: string, status: LeadRow["status"]) => {
    const res = await fetch(`/api/dashboard/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) void loadLeads();
  };

  const viewPhotos = async (lead: LeadRow) => {
    const res = await fetch(`/api/dashboard/leads/${lead.id}/photos`);
    if (!res.ok) return;
    const data = (await res.json()) as { urls: string[]; storageConfigured: boolean };
    setPhotoModal({ leadName: lead.fullName, ...data });
  };

  const convertLead = async (id: string) => {
    setError(null);
    const res = await fetch(`/api/dashboard/leads/${id}/convert`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not convert lead.");
      return;
    }
    router.push(`/dashboard/patients/${data.patientId}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Scalp assessment leads</h1>
          <p className="text-sm text-ink-secondary">
            Review online inquiries, view private scalp photos with 15-minute signed links, and convert leads to patients.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-surface px-3 text-sm"
        >
          <option value="">All statuses</option>
          <option value="NEW">NEW</option>
          <option value="CONTACTED">CONTACTED</option>
          <option value="CONVERTED">CONVERTED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
      </div>

      {error ? (
        <div role="alert" className="rounded-[var(--btn-radius)] bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      <div className="space-y-3">
        {loading ? (
          <p className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-6 text-center text-xs text-ink-muted">
            Loading leads...
          </p>
        ) : items.length === 0 ? (
          <p className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-6 text-center text-xs text-ink-muted">
            No scalp assessment leads found.
          </p>
        ) : (
          items.map((lead) => {
            const photoCount = Array.isArray(lead.photoKeys) ? lead.photoKeys.length : 0;
            return (
              <article
                key={lead.id}
                className="flex flex-col justify-between gap-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 md:flex-row md:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-medium text-navy">{lead.fullName}</h2>
                    {lead.isNrb ? (
                      <span className="clinical-tag">
                        <Globe className="h-3 w-3 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
                        NRB
                      </span>
                    ) : null}
                    <span className="clinical-tag">{lead.selectedStage}</span>
                  </div>
                  <p className="font-mono text-xs tabular-nums text-ink-secondary">
                    {lead.phone} · {lead.createdAt.slice(0, 10)}
                  </p>
                  {lead.estimatedGrafts ? (
                    <p className="text-xs text-ink-muted">{lead.estimatedGrafts}</p>
                  ) : null}
                  {lead.notes ? (
                    <p className="max-w-[60ch] text-xs text-ink-secondary">{lead.notes}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {photoCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => void viewPhotos(lead)}
                      className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-xs font-medium text-navy hover:bg-cream"
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      Photos ({photoCount})
                    </button>
                  ) : null}

                  <select
                    aria-label={`Lead status for ${lead.fullName}`}
                    value={lead.status}
                    onChange={(e) => void updateLead(lead.id, e.target.value as LeadRow["status"])}
                    className="min-h-10 rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2.5 font-mono text-xs text-navy"
                  >
                    <option value="NEW">NEW</option>
                    <option value="CONTACTED">CONTACTED</option>
                    <option value="CONVERTED">CONVERTED</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>

                  {lead.status !== "CONVERTED" ? (
                    <button
                      type="button"
                      onClick={() => void convertLead(lead.id)}
                      className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] bg-primary-strong px-3 text-xs font-medium text-on-primary hover:bg-primary-hover"
                    >
                      <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      Convert
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="min-h-9 rounded-[var(--btn-radius)] border border-dash-line bg-surface px-3 font-medium text-navy disabled:opacity-50"
          >
            Previous
          </button>
          <span className="font-mono tabular-nums">Page {page} of {totalPages}</span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="min-h-9 rounded-[var(--btn-radius)] border border-dash-line bg-surface px-3 font-medium text-navy disabled:opacity-50"
          >
            Next
          </button>
        </div>
      ) : null}

      {photoModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4">
          <div className="w-full max-w-2xl space-y-4 rounded-[var(--panel-radius)] border border-dash-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-navy">
                Private scalp photos — {photoModal.leadName}
              </h3>
              <button
                type="button"
                onClick={() => setPhotoModal(null)}
                className="min-h-9 rounded-[var(--btn-radius)] border border-dash-line px-3 text-xs font-medium text-navy"
              >
                Close
              </button>
            </div>
            {!photoModal.storageConfigured ? (
              <p className="text-xs text-warning">
                Cloudflare R2 is not configured yet. Configure R2 credentials to view signed private images.
              </p>
            ) : photoModal.urls.length === 0 ? (
              <p className="text-xs text-ink-muted">No photos available.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {photoModal.urls.map((url, idx) => (
                  <img
                    key={url}
                    src={url}
                    alt={`Assessment photo ${idx + 1}`}
                    className="aspect-square w-full rounded-[0.5rem] border border-dash-line object-cover"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
