import { Award, FileText, Image as ImageIcon, PlayCircle, Stethoscope, User } from "lucide-react";

type SkeletonIcon = "photo" | "portrait" | "video" | "award" | "article" | "medical";

const ICONS = {
  photo: ImageIcon,
  portrait: User,
  video: PlayCircle,
  award: Award,
  article: FileText,
  medical: Stethoscope,
} as const;

interface PhotoSkeletonProps {
  label: string;
  aspect?: string;
  icon?: SkeletonIcon;
  className?: string;
  sublabel?: string;
}

// Calm aspect-ratio placeholder slot for future real clinic photography (no shimmer/pulse motion).
export function PhotoSkeleton({
  label,
  aspect = "aspect-[4/3]",
  icon = "photo",
  className = "",
  sublabel,
}: PhotoSkeletonProps) {
  const Icon = ICONS[icon];
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative flex w-full flex-col items-center justify-center gap-2 rounded-[var(--card-radius)] border border-dashed border-skeleton-line bg-skeleton px-4 py-6 text-center text-ink-muted ${aspect} ${className}`}
    >
      <Icon className="h-5 w-5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
      <span className="text-xs font-medium text-ink-secondary">{label}</span>
      {sublabel ? (
        <span className="max-w-[22ch] text-[0.6875rem] leading-snug text-ink-muted">
          {sublabel}
        </span>
      ) : null}
    </div>
  );
}
