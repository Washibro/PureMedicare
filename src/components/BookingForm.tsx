"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, CheckCircle2, Clock } from "lucide-react";
import { TIME_SLOTS } from "@/lib/clinic";
import { bookingSchema, type BookingInput } from "@/lib/validation-public";
import { useLanguage } from "./LanguageProvider";

interface ServiceOption {
  slug: string;
  name: string;
  nameBn: string | null;
  priceRangeLabel: string | null;
}

interface BookingResult {
  reference: string;
  serviceName: string;
  date: string;
  timeSlot: string;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function BookingForm({
  services,
  defaultServiceSlug,
}: {
  services: ServiceOption[];
  defaultServiceSlug?: string;
}) {
  const { lang } = useLanguage();
  const initialSlug =
    services.find((s) => s.slug === defaultServiceSlug)?.slug ?? services[0]?.slug ?? "";

  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<BookingResult | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BookingInput>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      serviceSlug: initialSlug,
      appointmentDate: getTodayIso(),
      timeSlot: TIME_SLOTS[0],
      guestName: "",
      guestPhone: "",
      guestAddress: "",
      notes: "",
    },
  });

  const selectedDate = watch("appointmentDate");
  const selectedSlot = watch("timeSlot");

  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) return;
    let cancelled = false;
    setLoadingSlots(true);
    fetch(`/api/book?date=${encodeURIComponent(selectedDate)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { bookedSlots?: string[] } | null) => {
        if (cancelled || !data) return;
        const taken = data.bookedSlots ?? [];
        setBookedSlots(taken);
        if (taken.includes(selectedSlot)) {
          const nextFree = TIME_SLOTS.find((s) => !taken.includes(s));
          if (nextFree) setValue("timeSlot", nextFree);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, selectedSlot, setValue]);

  const onSubmit = async (values: BookingInput) => {
    setServerError(null);
    try {
      const res = await fetch("/api/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? "Unable to submit appointment request.");
        if (res.status === 409) {
          setBookedSlots((prev) => Array.from(new Set([...prev, values.timeSlot])));
        }
        return;
      }
      setConfirmation(data as BookingResult);
    } catch {
      setServerError("Network error. Please try again.");
    }
  };

  if (confirmation) {
    return (
      <div className="space-y-4 rounded-[var(--panel-radius)] border border-line bg-cream p-6">
        <div className="flex items-center gap-2.5 text-success">
          <CheckCircle2 className="h-6 w-6 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <h2 className="text-xl font-semibold text-navy">Appointment requested</h2>
        </div>
        <p className="text-sm text-ink-secondary">
          Our Mirpur 2 desk will confirm your visit shortly. Keep your reference number below.
        </p>
        <dl className="grid gap-3 rounded-[var(--card-radius)] border border-line bg-surface p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-ink-muted">Reference</dt>
            <dd className="mt-0.5 font-mono font-medium text-navy">{confirmation.reference}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Treatment</dt>
            <dd className="mt-0.5 font-medium text-navy">{confirmation.serviceName}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Date</dt>
            <dd className="mt-0.5 font-mono tabular-nums text-navy">{confirmation.date}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Time slot</dt>
            <dd className="mt-0.5 font-mono tabular-nums text-navy">{confirmation.timeSlot}</dd>
          </div>
        </dl>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-6 rounded-[var(--panel-radius)] border border-line bg-cream p-5 md:p-8"
      noValidate
    >
      {serverError ? (
        <div
          role="alert"
          className="rounded-[var(--btn-radius)] border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          {serverError}
        </div>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="serviceSlug" className="block text-sm font-medium text-navy">
            Treatment
          </label>
          <select
            id="serviceSlug"
            {...register("serviceSlug")}
            className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 text-sm text-ink"
          >
            {services.map((s) => (
              <option key={s.slug} value={s.slug}>
                {lang === "bn" && s.nameBn ? s.nameBn : s.name}
              </option>
            ))}
          </select>
          {errors.serviceSlug ? (
            <p className="text-xs text-danger">{errors.serviceSlug.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="appointmentDate" className="flex items-center gap-1.5 text-sm font-medium text-navy">
            <Calendar className="h-4 w-4 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
            Preferred date
          </label>
          <input
            id="appointmentDate"
            type="date"
            min={getTodayIso()}
            {...register("appointmentDate")}
            className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 font-mono text-sm tabular-nums text-ink"
          />
          {errors.appointmentDate ? (
            <p className="text-xs text-danger">{errors.appointmentDate.message}</p>
          ) : null}
        </div>
      </div>

      <fieldset className="space-y-2.5">
        <legend className="flex items-center gap-1.5 text-sm font-medium text-navy">
          <Clock className="h-4 w-4 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
          Time slot {loadingSlots ? <span className="text-xs font-normal text-ink-muted">(checking)</span> : null}
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TIME_SLOTS.map((slot) => {
            const isTaken = bookedSlots.includes(slot);
            const isSelected = selectedSlot === slot && !isTaken;
            return (
              <button
                key={slot}
                type="button"
                disabled={isTaken}
                onClick={() => setValue("timeSlot", slot, { shouldValidate: true })}
                className={`touch-btn rounded-[var(--btn-radius)] border px-2 font-mono text-xs tabular-nums transition-colors ${
                  isTaken
                    ? "cursor-not-allowed border-line bg-skeleton text-ink-muted line-through"
                    : isSelected
                      ? "border-navy bg-navy text-on-navy"
                      : "border-line-strong bg-surface text-navy hover:bg-cream-subtle"
                }`}
              >
                {slot}
              </button>
            );
          })}
        </div>
        {errors.timeSlot ? (
          <p className="text-xs text-danger">{errors.timeSlot.message}</p>
        ) : null}
      </fieldset>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="guestName" className="block text-sm font-medium text-navy">
            Full name
          </label>
          <input
            id="guestName"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            {...register("guestName")}
            className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 text-sm text-ink"
          />
          {errors.guestName ? (
            <p className="text-xs text-danger">{errors.guestName.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="guestPhone" className="block text-sm font-medium text-navy">
            Phone number
          </label>
          <input
            id="guestPhone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="+8801XXXXXXXXX"
            {...register("guestPhone")}
            className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 font-mono text-sm tabular-nums text-ink"
          />
          {errors.guestPhone ? (
            <p className="text-xs text-danger">{errors.guestPhone.message}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="guestAddress" className="block text-sm font-medium text-navy">
          Area or address <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <input
          id="guestAddress"
          type="text"
          placeholder="Mirpur, Dhaka"
          {...register("guestAddress")}
          className="touch-btn w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface px-3 text-sm text-ink"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="notes" className="block text-sm font-medium text-navy">
          Notes <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <textarea
          id="notes"
          rows={3}
          placeholder="Questions or preferred callback time"
          {...register("notes")}
          className="w-full rounded-[var(--btn-radius)] border border-line-strong bg-surface p-3 text-sm text-ink"
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="touch-btn w-full rounded-[var(--btn-radius)] bg-primary-strong px-6 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
      >
        {isSubmitting ? "Submitting..." : "Confirm appointment request"}
      </button>
    </form>
  );
}
