import { QrScannerClient } from "@/components/QrScannerClient";

export const metadata = {
  title: "Scan Patient QR",
};

export default function ScanQrPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy">Scan patient QR</h1>
        <p className="text-sm text-ink-secondary">
          Scan any patient ID card, prescription, or invoice QR code to open their EMR immediately.
        </p>
      </div>
      <QrScannerClient />
    </div>
  );
}
