import React, { useState, useEffect, useCallback } from "react";
import Calendar, { Booking } from "../../components/Calendar";
import BookingForm from "../../components/BookingForm";
import { Nanny, Child } from "../../components/BookingForm";
import socket from "../../lib/socket";

function normalizeDates(bookings: any[]): Booking[] {
  return bookings.map((b) => ({
    ...b,
    start: new Date(b.start),
    end: new Date(b.end),
  }));
}

export default function ParentDashboard() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [nannies, setNannies] = useState<Nanny[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [bookingFormOpen, setBookingFormOpen] = useState(false);
  const [bookingFormStart, setBookingFormStart] = useState<Date | null>(null);
  const [bookingFormEnd, setBookingFormEnd] = useState<Date | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/bookings").then((r) => r.json()),
      fetch("/api/nannies").then((r) => r.json()),
      fetch("/api/children").then((r) => r.json()),
      fetch("/api/users/me").then((r) => r.json()),
    ]).then(([bookingData, nannyData, childData, userData]) => {
      setBookings(normalizeDates(bookingData.bookings || []));
      setNannies(nannyData.nannies || []);
      setChildren(childData.children || []);
      setUser(userData.user || null);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    function onBooking({ booking, action }: { booking: Booking; action: string }) {
      setBookings((prev) => {
        const normalized = {
          ...booking,
          start: new Date(booking.start),
          end: new Date(booking.end),
        };
        if (action === "create") {
          if (!prev.find((b) => b.id === normalized.id)) return [...prev, normalized];
          return prev;
        } else if (action === "update") {
          return prev.map((b) => (b.id === normalized.id ? normalized : b));
        } else if (action === "delete") {
          return prev.filter((b) => b.id !== normalized.id);
        } else {
          return prev;
        }
      });
    }
    socket.on("booking", onBooking);
    return () => {
      socket.off("booking", onBooking);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <h1 className="mb-6 text-2xl font-bold">Parent Calendar</h1>
      {loading ? (
        <div className="py-10 flex justify-center">Loading…</div>
      ) : (
        <>
          <Calendar
            bookings={bookings}
            onSlotClick={(start) => {
              setBookingFormStart(start);
              setBookingFormEnd(new Date(start.getTime() + 60 * 60 * 1000));
              setBookingFormOpen(true);
            }}
          />
          {bookings.length === 0 && (
            <div className="text-center text-gray-500 mt-10">No bookings yet.</div>
          )}
        </>
      )}
      <BookingForm
        open={bookingFormOpen}
        onClose={() => setBookingFormOpen(false)}
        initialStart={bookingFormStart || new Date()}
        initialEnd={bookingFormEnd || new Date()}
        nannies={nannies}
        children={children}
        parentId={user ? user.id : ""}
        onBooked={() => {}}
      />
    </div>
  );
}
