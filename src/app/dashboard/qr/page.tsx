import { QrHubClient } from "@/components/QrHubClient";

export const metadata = {
  title: "QR Hub",
};

export default function QrHubPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy">QR hub</h1>
        <p className="text-sm text-ink-secondary">
          Generate reception desk posters and printable patient QR ID cards.
        </p>
      </div>
      <QrHubClient />
    </div>
  );
}
