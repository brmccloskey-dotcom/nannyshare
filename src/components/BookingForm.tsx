import React, { useState, useEffect } from "react";

export type Nanny = {
  id: string;
  name: string;
};
export type Child = {
  id: string;
  name: string;
  familyId: string;
  familyName: string;
};

export type BookingFormProps = {
  open: boolean;
  onClose: () => void;
  initialStart: Date;
  initialEnd: Date;
  nannies: Nanny[];
  children: Child[];
  parentId: string;
  onBooked: () => void;
};

const pad = (n: number) => n.toString().padStart(2, "0");
const toInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const BookingForm: React.FC<BookingFormProps> = ({ open, onClose, initialStart, initialEnd, nannies, children, parentId, onBooked }) => {
  const [start, setStart] = useState(toInput(initialStart));
  const [end, setEnd] = useState(toInput(initialEnd));
  const [nannyId, setNannyId] = useState("");
  const [childId, setChildId] = useState("");
  const [familyId, setFamilyId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setStart(toInput(initialStart));
    setEnd(toInput(initialEnd));
  }, [initialStart, initialEnd]);

  useEffect(() => {
    if (!childId) return setFamilyId("");
    const c = children.find((ch) => ch.id === childId);
    setFamilyId(c ? c.familyId : "");
  }, [childId, children]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          familyId,
          nannyId,
          parentId,
          childId,
          start,
          end,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to book");
      }
      onBooked();
      onClose();
      setNannyId("");
      setChildId("");
      setFamilyId("");
    } catch (err:any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center">
      <form
        className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md space-y-4 relative"
        onSubmit={handleSubmit}
      >
        <button type="button" className="absolute right-4 top-4 text-xl" onClick={onClose}>&times;</button>
        <h2 className="text-lg font-bold mb-2">New Booking</h2>
        <div>
          <label className="text-sm font-medium">Start</label>
          <input type="datetime-local" className="mt-1 block w-full border px-2 py-1 rounded" value={start} onChange={e=>setStart(e.target.value)} required />
        </div>
        <div>
          <label className="text-sm font-medium">End</label>
          <input type="datetime-local" className="mt-1 block w-full border px-2 py-1 rounded" value={end} onChange={e=>setEnd(e.target.value)} required />
        </div>
        <div>
          <label className="text-sm font-medium">Nanny</label>
          <select className="mt-1 block w-full border px-2 py-1 rounded" value={nannyId} onChange={e=>setNannyId(e.target.value)} required>
            <option value="">Select...</option>
            {nannies.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-sm font-medium">Child</label>
          <select className="mt-1 block w-full border px-2 py-1 rounded" value={childId} onChange={e=>setChildId(e.target.value)} required>
            <option value="">Select...</option>
            {children.map(c=><option key={c.id} value={c.id}>{c.name} ({c.familyName})</option>)}
          </select>
        </div>
        {error && <div className="text-red-500 text-sm">{error}</div>}
        <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-60" disabled={submitting || !nannyId || !childId || !familyId}>
          {submitting ? "Booking..." : "Book"}
        </button>
      </form>
    </div>
  );
};

export default BookingForm;
