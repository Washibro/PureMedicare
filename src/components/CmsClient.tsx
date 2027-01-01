"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";

interface CaseRow {
  id: string;
  treatmentType: string;
  graftCount: string | null;
  hairLossStage: string | null;
  timelineLabel: string;
  beforeImage: string | null;
  duringImage: string | null;
  afterImage: string | null;
  consentSigned: boolean;
  isPublished: boolean;
}

interface AwardRow {
  id: string;
  title: string;
  organization: string;
  year: string | null;
  imageUrl: string | null;
  isPublished: boolean;
}

interface BlogRow {
  id: string;
  title: string;
  titleBn: string | null;
  slug: string;
  excerpt: string;
  excerptBn: string | null;
  content: string;
  contentBn: string | null;
  coverImage: string | null;
  isPublished: boolean;
}

export function CmsClient() {
  const [tab, setTab] = useState<"cases" | "awards" | "blogs">("cases");
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [awards, setAwards] = useState<AwardRow[]>([]);
  const [blogs, setBlogs] = useState<BlogRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Case form
  const [treatmentType, setTreatmentType] = useState("Sapphire FUE Hair Transplant");
  const [graftCount, setGraftCount] = useState("");
  const [hairLossStage, setHairLossStage] = useState("");
  const [timelineLabel, setTimelineLabel] = useState("After 6 Months");
  const [beforeImage, setBeforeImage] = useState("");
  const [duringImage, setDuringImage] = useState("");
  const [afterImage, setAfterImage] = useState("");
  const [consentSigned, setConsentSigned] = useState(false);
  const [casePublished, setCasePublished] = useState(false);

  // Award form
  const [awardTitle, setAwardTitle] = useState("");
  const [awardOrg, setAwardOrg] = useState("");
  const [awardYear, setAwardYear] = useState("");
  const [awardImg, setAwardImg] = useState("");
  const [awardPub, setAwardPub] = useState(false);

  // Blog form
  const [blogTitle, setBlogTitle] = useState("");
  const [blogTitleBn, setBlogTitleBn] = useState("");
  const [blogSlug, setBlogSlug] = useState("");
  const [blogExcerpt, setBlogExcerpt] = useState("");
  const [blogContent, setBlogContent] = useState("");
  const [blogPub, setBlogPub] = useState(false);

  const loadAll = useCallback(async () => {
    const [cRes, aRes, bRes] = await Promise.all([
      fetch("/api/dashboard/cms/cases"),
      fetch("/api/dashboard/cms/awards"),
      fetch("/api/dashboard/cms/blogs"),
    ]);
    if (cRes.ok) setCases((await cRes.json()).items);
    if (aRes.ok) setAwards((await aRes.json()).items);
    if (bRes.ok) setBlogs((await bRes.json()).items);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const addCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const res = await fetch("/api/dashboard/cms/cases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        treatmentType,
        graftCount,
        hairLossStage,
        timelineLabel,
        beforeImage,
        duringImage,
        afterImage,
        consentSigned,
        isPublished: casePublished,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error ?? "Unable to save case.");
      return;
    }
    setGraftCount("");
    setBeforeImage("");
    setDuringImage("");
    setAfterImage("");
    setConsentSigned(false);
    setCasePublished(false);
    setMessage("Case saved.");
    void loadAll();
  };

  const addAward = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const res = await fetch("/api/dashboard/cms/awards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: awardTitle,
        organization: awardOrg,
        year: awardYear,
        imageUrl: awardImg,
        isPublished: awardPub,
      }),
    });
    if (!res.ok) {
      setError("Unable to save award.");
      return;
    }
    setAwardTitle("");
    setAwardOrg("");
    setAwardYear("");
    setAwardImg("");
    setAwardPub(false);
    setMessage("Award saved.");
    void loadAll();
  };

  const addBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const res = await fetch("/api/dashboard/cms/blogs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: blogTitle,
        titleBn: blogTitleBn,
        slug: blogSlug,
        excerpt: blogExcerpt,
        content: blogContent,
        isPublished: blogPub,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error ?? "Unable to save blog post.");
      return;
    }
    setBlogTitle("");
    setBlogTitleBn("");
    setBlogSlug("");
    setBlogExcerpt("");
    setBlogContent("");
    setBlogPub(false);
    setMessage("Blog post saved.");
    void loadAll();
  };

  const removeItem = async (kind: "cases" | "awards" | "blogs", id: string) => {
    if (!window.confirm("Delete this CMS item?")) return;
    await fetch(`/api/dashboard/cms/${kind}/${id}`, { method: "DELETE" });
    void loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy">Website CMS</h1>
        <p className="text-sm text-ink-secondary">
          Doctor-only control for public gallery cases, awards, and bilingual blog posts.
        </p>
      </div>

      <div className="flex gap-2">
        {(["cases", "awards", "blogs"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTab(t);
              setError(null);
              setMessage(null);
            }}
            className={`min-h-10 rounded-[var(--btn-radius)] border px-4 text-sm font-medium capitalize ${
              tab === t
                ? "border-navy bg-navy text-on-navy"
                : "border-dash-line bg-surface text-navy hover:bg-dash-bg"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {message ? <div className="rounded-[var(--btn-radius)] bg-success-soft px-4 py-3 text-sm text-success">{message}</div> : null}
      {error ? <div role="alert" className="rounded-[var(--btn-radius)] bg-danger-soft px-4 py-3 text-sm text-danger">{error}</div> : null}

      {tab === "cases" ? (
        <div className="space-y-5">
          <form onSubmit={addCase} className="grid gap-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 md:grid-cols-2">
            <input required placeholder="Treatment type" value={treatmentType} onChange={(e) => setTreatmentType(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
            <input placeholder="Graft count (e.g., 3,000 Grafts)" value={graftCount} onChange={(e) => setGraftCount(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
            <input placeholder="Stage (e.g., Norwood III)" value={hairLossStage} onChange={(e) => setHairLossStage(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
            <input required placeholder="Timeline (e.g., After 6 Months)" value={timelineLabel} onChange={(e) => setTimelineLabel(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
            <input placeholder="Before image HTTPS URL (optional)" value={beforeImage} onChange={(e) => setBeforeImage(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-xs md:col-span-2" />
            <input placeholder="During image HTTPS URL (optional)" value={duringImage} onChange={(e) => setDuringImage(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-xs md:col-span-2" />
            <input placeholder="After image HTTPS URL (optional)" value={afterImage} onChange={(e) => setAfterImage(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-xs md:col-span-2" />
            <label className="flex items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={consentSigned} onChange={(e) => setConsentSigned(e.target.checked)} />
              Signed patient consent verified
            </label>
            <label className="flex items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={casePublished} onChange={(e) => setCasePublished(e.target.checked)} />
              Publish on website
            </label>
            <button type="submit" className="touch-btn rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary md:col-span-2">Save case</button>
          </form>

          <ul className="divide-y divide-dash-line rounded-[var(--card-radius)] border border-dash-line bg-surface">
            {cases.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-medium text-navy">{item.treatmentType}</p>
                  <p className="text-xs text-ink-muted">
                    {item.timelineLabel} · {item.consentSigned ? "Consent signed" : "No consent"} · {item.isPublished ? "Published" : "Draft"}
                  </p>
                </div>
                <button type="button" onClick={() => void removeItem("cases", item.id)} aria-label="Delete case" className="h-9 w-9 inline-flex items-center justify-center rounded-[0.375rem] text-ink-muted hover:text-danger">
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === "awards" ? (
        <div className="space-y-5">
          <form onSubmit={addAward} className="grid gap-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 md:grid-cols-2">
            <input required placeholder="Award title" value={awardTitle} onChange={(e) => setAwardTitle(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
            <input required placeholder="Organization" value={awardOrg} onChange={(e) => setAwardOrg(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
            <input placeholder="Year" value={awardYear} onChange={(e) => setAwardYear(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm" />
            <input placeholder="HTTPS image URL (optional)" value={awardImg} onChange={(e) => setAwardImg(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-xs" />
            <label className="flex items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={awardPub} onChange={(e) => setAwardPub(e.target.checked)} />
              Publish on website
            </label>
            <button type="submit" className="touch-btn rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary">Save award</button>
          </form>

          <ul className="divide-y divide-dash-line rounded-[var(--card-radius)] border border-dash-line bg-surface">
            {awards.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-medium text-navy">{item.title}</p>
                  <p className="text-xs text-ink-muted">{item.organization} · {item.isPublished ? "Published" : "Draft"}</p>
                </div>
                <button type="button" onClick={() => void removeItem("awards", item.id)} aria-label="Delete award" className="h-9 w-9 inline-flex items-center justify-center rounded-[0.375rem] text-ink-muted hover:text-danger">
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === "blogs" ? (
        <div className="space-y-5">
          <form onSubmit={addBlog} className="grid gap-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 md:grid-cols-2">
            <input required placeholder="English title" value={blogTitle} onChange={(e) => setBlogTitle(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm" />
            <input placeholder="Bangla title (optional)" value={blogTitleBn} onChange={(e) => setBlogTitleBn(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-bn text-sm" />
            <input required placeholder="slug-with-hyphens" value={blogSlug} onChange={(e) => setBlogSlug(e.target.value.toLowerCase())} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm md:col-span-2" />
            <input required placeholder="Short excerpt" value={blogExcerpt} onChange={(e) => setBlogExcerpt(e.target.value)} className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm md:col-span-2" />
            <textarea required rows={4} placeholder="Article content" value={blogContent} onChange={(e) => setBlogContent(e.target.value)} className="rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg p-3 text-sm md:col-span-2" />
            <label className="flex items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={blogPub} onChange={(e) => setBlogPub(e.target.checked)} />
              Publish on website
            </label>
            <button type="submit" className="touch-btn rounded-[var(--btn-radius)] bg-primary-strong px-4 text-sm font-medium text-on-primary">Save post</button>
          </form>

          <ul className="divide-y divide-dash-line rounded-[var(--card-radius)] border border-dash-line bg-surface">
            {blogs.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-medium text-navy">{item.title}</p>
                  <p className="font-mono text-xs text-ink-muted">/{item.slug} · {item.isPublished ? "Published" : "Draft"}</p>
                </div>
                <button type="button" onClick={() => void removeItem("blogs", item.id)} aria-label="Delete post" className="h-9 w-9 inline-flex items-center justify-center rounded-[0.375rem] text-ink-muted hover:text-danger">
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
