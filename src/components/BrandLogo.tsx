interface BrandLogoProps {
  variant?: "full" | "mark";
  onDark?: boolean;
  className?: string;
}

export function BrandLogo({
  variant = "full",
  onDark = false,
  className = "",
}: BrandLogoProps) {
  if (variant === "mark") {
    return (
      <img
        src="/images/pure-medicare-mark.png"
        alt="Pure Medicare Hair Clinic"
        width={40}
        height={40}
        className={`shrink-0 object-contain ${onDark ? "rounded-[0.375rem] bg-surface p-0.5" : ""} ${className}`}
      />
    );
  }

  const img = (
    <img
      src="/images/pure-medicare-logo.png"
      alt="Pure Medicare Hair Clinic — Healthy Hair. Confident You."
      width={200}
      height={74}
      className={`block w-auto shrink-0 object-contain ${className}`}
    />
  );

  if (onDark) {
    return (
      <span className="inline-flex items-center rounded-[0.5rem] bg-surface px-3 py-1.5">
        {img}
      </span>
    );
  }

  return img;
}
