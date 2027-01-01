"use client";

import { useCallback, useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";

interface InventoryRow {
  id: string;
  name: string;
  sku: string | null;
  category: "CONSUMABLE" | "RETAIL";
  quantity: number;
  lowStockThreshold: number;
  unitCost: string | null;
}

export function InventoryClient({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState<"CONSUMABLE" | "RETAIL">("CONSUMABLE");
  const [quantity, setQuantity] = useState(0);
  const [threshold, setThreshold] = useState(10);
  const [unitCost, setUnitCost] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/inventory");
    if (res.ok) {
      const d = await res.json();
      setItems(d.items);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const adjust = async (id: string, delta: number) => {
    setError(null);
    const res = await fetch(`/api/dashboard/inventory/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantityDelta: delta }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(d.error ?? "Unable to adjust stock.");
      return;
    }
    void load();
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/dashboard/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        sku,
        category,
        quantity,
        lowStockThreshold: threshold,
        unitCost,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error ?? "Unable to add item.");
      return;
    }
    setName("");
    setSku("");
    setQuantity(0);
    setUnitCost(0);
    void load();
  };

  const lowCount = items.filter((i) => i.quantity <= i.lowStockThreshold).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-navy">Inventory</h1>
        <p className="text-sm text-ink-secondary">
          Track consumables and retail stock. Low-stock items: <span className="font-mono tabular-nums">{lowCount}</span>
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-[var(--btn-radius)] bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {canManage ? (
        <form
          onSubmit={handleAdd}
          className="grid gap-3 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5 md:grid-cols-6"
        >
          <input
            required
            placeholder="Item name (e.g., PRP Kit)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm md:col-span-2"
          />
          <input
            placeholder="SKU (optional)"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 font-mono text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as "CONSUMABLE" | "RETAIL")}
            className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-3 text-sm"
          >
            <option value="CONSUMABLE">Consumable</option>
            <option value="RETAIL">Retail</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              placeholder="Qty"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2 font-mono text-xs"
            />
            <input
              type="number"
              min={0}
              placeholder="Alert"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="touch-btn rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2 font-mono text-xs"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              step="0.01"
              placeholder="Cost"
              value={unitCost}
              onChange={(e) => setUnitCost(Number(e.target.value))}
              className="touch-btn min-w-0 flex-1 rounded-[var(--btn-radius)] border border-dash-line bg-dash-bg px-2 font-mono text-xs"
            />
            <button
              type="submit"
              className="touch-btn rounded-[var(--btn-radius)] bg-primary-strong px-4 text-xs font-medium text-on-primary"
            >
              Add
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-x-auto rounded-[var(--card-radius)] border border-dash-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-dash-line bg-dash-bg text-xs font-medium text-ink-secondary">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Category</th>
              {canManage ? <th className="px-4 py-3 text-right">Unit cost</th> : null}
              <th className="px-4 py-3 text-right">Stock</th>
              <th className="px-4 py-3 text-right">Adjust usage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dash-line">
            {items.length === 0 ? (
              <tr>
                <td colSpan={canManage ? 5 : 4} className="px-4 py-6 text-center text-xs text-ink-muted">
                  No inventory items added yet.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const isLow = item.quantity <= item.lowStockThreshold;
                return (
                  <tr key={item.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-navy">{item.name}</div>
                      {item.sku ? <div className="font-mono text-xs text-ink-muted">{item.sku}</div> : null}
                    </td>
                    <td className="px-4 py-3"><span className="clinical-tag text-[0.625rem]">{item.category}</span></td>
                    {canManage ? (
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        BDT {Number(item.unitCost ?? 0).toLocaleString("en-US")}
                      </td>
                    ) : null}
                    <td className={`px-4 py-3 text-right font-mono text-xs font-medium tabular-nums ${isLow ? "text-danger" : "text-navy"}`}>
                      {item.quantity} {isLow ? "(low)" : ""}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          aria-label={`Use 1 ${item.name}`}
                          onClick={() => void adjust(item.id, -1)}
                          className="flex h-9 w-9 items-center justify-center rounded-[0.375rem] border border-dash-line text-navy hover:bg-dash-bg"
                        >
                          <Minus className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Add 1 ${item.name}`}
                          onClick={() => void adjust(item.id, 1)}
                          className="flex h-9 w-9 items-center justify-center rounded-[0.375rem] border border-dash-line text-navy hover:bg-dash-bg"
                        >
                          <Plus className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
