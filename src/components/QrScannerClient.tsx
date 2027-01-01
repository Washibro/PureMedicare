"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CameraOff, Search } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";

export function QrScannerClient() {
  const router = useRouter();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const busyRef = useRef(false);
  const [scanning, setScanning] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const lookupAndNavigate = async (rawValue: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setError(null);
    setStatus("Looking up patient record...");

    try {
      const res = await fetch(
        `/api/dashboard/patients/by-qr?q=${encodeURIComponent(rawValue.trim())}`,
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Patient not found.");
        setStatus(null);
        busyRef.current = false;
        return;
      }

      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop().catch(() => {});
      }
      router.push(`/dashboard/patients/${data.id}`);
    } catch {
      setError("Network error while looking up QR code.");
      setStatus(null);
      busyRef.current = false;
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current?.isScanning) {
      await scannerRef.current.stop().catch(() => {});
    }
    setScanning(false);
  };

  const startCamera = async () => {
    setError(null);
    setStatus(null);
    busyRef.current = false;

    try {
      const scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;
      setScanning(true);
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          void lookupAndNavigate(decodedText);
        },
        () => {},
      );
    } catch {
      setScanning(false);
      setError("Camera access was denied or unavailable. Use manual lookup below.");
    }
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        void scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    void lookupAndNavigate(manualInput);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-navy">Camera scanner</h2>
          {scanning ? (
            <button
              type="button"
              onClick={() => void stopCamera()}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] border border-dash-line px-3 text-xs font-medium text-navy hover:bg-dash-bg"
            >
              <CameraOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Stop camera
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-[var(--btn-radius)] bg-primary-strong px-3 text-xs font-medium text-on-primary hover:bg-primary-hover"
            >
              <Camera className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Start camera
            </button>
          )}
        </div>

        <div
          id="qr-reader"
          className="flex min-h-64 w-full items-center justify-center overflow-hidden rounded-[var(--card-radius)] border border-dashed border-dash-line bg-dash-bg text-xs text-ink-muted"
        >
          {!scanning ? "Tap Start camera to scan a patient QR card or prescription." : null}
        </div>

        {status ? <p className="text-xs font-medium text-navy">{status}</p> : null}
        {error ? (
          <p role="alert" className="rounded-[var(--btn-radius)] bg-danger-soft px-3 py-2 text-xs text-danger">
            {error}
          </p>
        ) : null}
      </div>

      <form
        onSubmit={handleManualSubmit}
        className="space-y-4 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5"
      >
        <h2 className="text-sm font-medium text-navy">Manual lookup</h2>
        <p className="text-xs leading-relaxed text-ink-secondary">
          Paste a patient ID code (for example `PM-1001`) or scanned QR link if your device does not have a camera.
        </p>

        <div className="space-y-1.5">
          <label htmlFor="manual-qr" className="sr-only">
            Patient code or QR token
          </label>
          <input
            id="manual-qr"
            type="text"
            placeholder="PM-1001 or QR link"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            className="touch-btn w-full rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm text-ink"
          />
        </div>

        <button
          type="submit"
          className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-[var(--btn-radius)] bg-navy px-4 text-sm font-medium text-on-navy hover:bg-navy-hover"
        >
          <Search className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Open patient record
        </button>
      </form>
    </div>
  );
}
