"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, QrCode, Search } from "lucide-react";

interface PatientResult {
  id: string;
  patientCode: string;
  fullName: string;
  phone: string;
}

const POSTERS = [
  { target: "book", title: "Book appointment", desc: "Opens /book for walk-in and desk visitors" },
  { target: "assessment", title: "Scalp assessment", desc: "Opens the 3-step hair loss estimator" },
  { target: "map", title: "Mirpur 2 location", desc: "Opens Google Maps directions" },
] as const;

export function QrHubClient() {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<PatientResult[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(
        `/api/dashboard/patients?page=1&limit=10&search=${encodeURIComponent(search)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as { items: PatientResult[] };
        setResults(data.items);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-navy">Clinic reception posters</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {POSTERS.map((poster) => (
            <div
              key={poster.target}
              className="flex flex-col justify-between gap-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-navy">
                  <QrCode className="h-4 w-4 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
                  <h3 className="text-sm font-medium">{poster.title}</h3>
                </div>
                <p className="text-xs text-ink-secondary">{poster.desc}</p>
              </div>
              <a
                href={`/api/dashboard/qr/clinic?target=${poster.target}`}
                className="touch-btn inline-flex items-center justify-center gap-2 rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-xs font-medium text-navy hover:bg-cream"
              >
                <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Download PNG
              </a>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-navy">Patient QR ID cards</h2>
          <p className="text-xs text-ink-secondary">
            Search any patient to download their PNG QR code or printable English ID card PDF.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="search"
            placeholder="Search by name, phone, or PM-1001"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="touch-btn flex-1 rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm text-ink"
          />
          <button
            type="submit"
            disabled={loading}
            className="touch-btn inline-flex items-center gap-2 rounded-[var(--btn-radius)] bg-navy px-4 text-sm font-medium text-on-navy hover:bg-navy-hover"
          >
            <Search className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Search
          </button>
        </form>

        {results.length > 0 ? (
          <ul className="divide-y divide-dash-line">
            {results.map((patient) => (
              <li
                key={patient.id}
                className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium text-navy">{patient.fullName}</p>
                  <p className="font-mono text-xs tabular-nums text-ink-muted">
                    {patient.patientCode} · {patient.phone}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/dashboard/patients/${patient.id}/qr-png`}
                    className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] border border-dash-line px-3 text-xs font-medium text-navy hover:bg-dash-bg"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    PNG
                  </a>
                  <a
                    href={`/api/dashboard/patients/${patient.id}/qr-card/pdf`}
                    className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] border border-dash-line px-3 text-xs font-medium text-navy hover:bg-dash-bg"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    ID card PDF
                  </a>
                  <Link
                    href={`/dashboard/patients/${patient.id}`}
                    className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] bg-primary-strong px-3 text-xs font-medium text-on-primary hover:bg-primary-hover"
                  >
                    Open
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
