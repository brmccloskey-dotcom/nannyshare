import React, { useMemo, useCallback } from "react";

// Types
export type Booking = {
  id: string;
  start: Date;
  end: Date;
  nannyId: string;
  family: {
    name: string;
    color: string;
  };
  child: string;
};

export type CalendarProps = {
  bookings: Booking[];
  onSlotClick?: (date: Date) => void;
  onBookingClick?: (booking: Booking) => void;
};

// Constants
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const START_HOUR = 6;
const END_HOUR = 22;
const HOURS = END_HOUR - START_HOUR;
const GRID_HEIGHT = HOURS * 60; // 16 hours * 60 = 960px
const SLOT_MINUTES = 30;
const SLOT_COUNT = (END_HOUR - START_HOUR) * (60 / SLOT_MINUTES);

// Helper: Returns [Date, ...] for this week (starting Monday)
function getWeekDays(baseDate = new Date()) {
  const monday = new Date(baseDate);
  const day = monday.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // Set to Monday
  monday.setDate(monday.getDate() + diff);
  monday.setHours(0, 0, 0, 0);
  return Array(7)
    .fill(null)
    .map((_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d;
    });
}

// Helper: Converts time in Date to minutes since START_HOUR
function timeToMinutes(date: Date) {
  return (date.getHours() - START_HOUR) * 60 + date.getMinutes();
}

// Required Helper 1: groupBookingsByDay
export function groupBookingsByDay(bookings: Booking[], weekDates: Date[]) {
  return weekDates.map((day) => {
    // Day = 00:00 of each day
    return bookings.filter((b) => {
      // booking must overlap with this day
      const bookingDay = new Date(b.start.getFullYear(), b.start.getMonth(), b.start.getDate());
      return (
        bookingDay.getTime() === day.getTime()
      );
    });
  });
}

// Required Helper 2: calculatePosition
export function calculatePosition(start: Date, end: Date) {
  const top = timeToMinutes(start);
  const endMinutes = timeToMinutes(end);
  return {
    top: top,
    height: Math.max(endMinutes - top, 15), // minimum height for display
  };
}

// Required Helper 3: resolveOverlaps
export function resolveOverlaps(dayBookings: Booking[]) {
  // Returns: Array<{ booking, width, left, overlapIdx }>
  // Sort by start
  const sorted = [...dayBookings].sort((a, b) => a.start.getTime() - b.start.getTime());
  const results: Array<any> = [];
  const overlaps: Array<Booking[]> = [];

  for (let i = 0; i < sorted.length; i++) {
    const b = sorted[i];
    let placed = false;
    // Try to place in existing overlap group
    for (let j = 0; j < overlaps.length; j++) {
      if (!isOverlap(b, overlaps[j][overlaps[j].length - 1])) {
        overlaps[j].push(b);
        results.push({ booking: b, overlapIdx: j, overlapCount: null });
        placed = true;
        break;
      }
    }
    if (!placed) {
      overlaps.push([b]);
      results.push({ booking: b, overlapIdx: overlaps.length - 1, overlapCount: null });
    }
  }
  // Now, for each booking, assign total overlap count for its slot
  for (let k = 0; k < results.length; k++) {
    const { booking } = results[k];
    let overlapCount = 1;
    for (let o = 0; o < overlaps.length; o++) {
      if (overlaps[o].some((b2) => isOverlap(booking, b2))) {
        overlapCount++;
      }
    }
    results[k].overlapCount = overlaps.length;
  }
  return results;
}

// Helper: check overlap
function isOverlap(a: Booking, b: Booking) {
  return a !== b && a.start < b.end && a.end > b.start;
}

// Booking Block Component
const BookingBlock: React.FC<{
  booking: Booking;
  top: number;
  height: number;
  width: string;
  left: string;
  onClick: (booking: Booking) => void;
}> = ({ booking, top, height, width, left, onClick }) => {
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClick(booking);
      }}
      className="absolute cursor-pointer rounded-md shadow-sm transition-transform duration-100 hover:scale-105 hover:shadow-lg"
      style={{
        background: booking.family.color,
        opacity: 0.9,
        top: `${top}px`,
        height: `${height}px`,
        width,
        left,
        zIndex: 10,
        minHeight: 15,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0.25rem 0.5rem",
      }}
    >
      <div className="text-xs font-bold text-white truncate">{booking.child}</div>
      <div className="text-[10px] text-white/80">{formatTimeRange(booking.start, booking.end)}</div>
      <div className="text-[10px] text-white/80 truncate">{booking.family.name}</div>
    </div>
  );
};

// Helper: Format time range
function formatTimeRange(start: Date, end: Date) {
  const s = start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const e = end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${s} – ${e}`;
}

// Calendar Component
const Calendar: React.FC<CalendarProps> = ({ bookings, onSlotClick, onBookingClick }) => {
  // For demo: Use current week
  const weekDates = useMemo(() => getWeekDays(), []);

  // Step 2: Normalize dates
  const normalizedBookings = useMemo(
    () =>
      bookings.map((b) => ({
        ...b,
        start: new Date(b.start),
        end: new Date(b.end),
      })),
    [bookings]
  );

  // Memoize grouped bookings
  const bookingsByDay = useMemo(() => groupBookingsByDay(normalizedBookings, weekDates), [normalizedBookings, weekDates]);

  // Memoize overlap & position calculations
  const overlayGrid = useMemo(() => {
    return bookingsByDay.map((dayBookings) => resolveOverlaps(dayBookings));
  }, [bookingsByDay]);

  // Step 3: Fix click precision
  const handleSlotClick = useCallback(
    (dayIdx: number, minutes: number) => {
      if (!onSlotClick) return;
      const d = new Date(weekDates[dayIdx]);
      d.setHours(Math.floor(minutes / 60) + START_HOUR, minutes % 60, 0, 0);
      onSlotClick(d);
    },
    [onSlotClick, weekDates]
  );

  // Grid for hours
  const timeLabels = Array.from({ length: HOURS }, (_, i) => `${(i + START_HOUR).toString().padStart(2, "0")}:00`);

  return (
    <div className="w-full overflow-x-auto bg-gray-50 rounded-xl shadow-md select-none">
      {/* Column Labels */}
      <div className="flex border-b border-gray-200 bg-white sticky top-0 z-20">
        <div className="w-14" />
        {WEEK_DAYS.map((day, i) => (
          <div key={day} className="flex-1 font-semibold text-center py-3 border-r border-gray-100 last:border-r-0">
            {day}
          </div>
        ))}
      </div>
      <div className="relative flex">
        {/* Time Labels */}
        <div className="w-14 flex flex-col items-end text-xs pr-1 relative">
          {timeLabels.map((time, i) => (
            <div
              key={time}
              className="h-[60px] border-b border-dashed border-gray-100 text-gray-400 flex items-start"
              style={{ minHeight: "60px" }}
            >
              {time}
            </div>
          ))}
        </div>
        {/* Calendar Grid */}
        <div className="flex-1 grid grid-cols-7 relative" style={{ minHeight: `${GRID_HEIGHT}px` }}>
          {Array.from({ length: 7 }).map((_, dayIdx) => (
            <div
              key={dayIdx}
              className="relative border-r border-gray-100 last:border-r-0 h-full"
              style={{ minHeight: `${GRID_HEIGHT}px` }}
              onClick={(e) => {
                // Click empty slot
                if (onSlotClick) {
                  const rect = (e.target as HTMLElement).getBoundingClientRect();
                  const y = (e as React.MouseEvent).clientY - rect.top;
                  const minutes = Math.floor(y / 30) * 30;
                  if (minutes >= 0 && minutes < HOURS * 60) {
                    handleSlotClick(dayIdx, minutes);
                  }
                }
              }}
            >
              {/* Bookings for this day */}
              {overlayGrid[dayIdx].map(({ booking, overlapIdx, overlapCount }, i) => {
                const { top, height } = calculatePosition(booking.start, booking.end);
                const width = `calc(${100 / overlapCount}% - 4px)`;
                const left = `calc(${(100 / overlapCount) * overlapIdx}% + ${2 * overlapIdx}px)`;
                return (
                  <BookingBlock
                    key={booking.id}
                    booking={booking}
                    top={top}
                    height={height}
                    width={width}
                    left={left}
                    onClick={(b) => onBookingClick && onBookingClick(b)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default React.memo(Calendar);
