export interface CalendarConfig {
  timezone: string;
  workdayStart: string; // "HH:MM"
  workdayEnd: string;   // "HH:MM"
  workDays: number[];   // 0=Sun … 6=Sat
  holidays: Date[];
}

function parseHHMM(hhmm: string): { h: number; m: number } {
  const [h, m] = hhmm.split(":").map(Number);
  return { h, m };
}

function toLocalMidnight(date: Date, tz: string): Date {
  const str = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return new Date(`${str}T00:00:00`);
}

function localDayOfWeek(date: Date, tz: string): number {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(date) === "Sun"
      ? 0
      : new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(date) === "Mon"
      ? 1
      : new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(date) === "Tue"
      ? 2
      : new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(date) === "Wed"
      ? 3
      : new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(date) === "Thu"
      ? 4
      : new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(date) === "Fri"
      ? 5
      : 6,
  );
}

function isHoliday(date: Date, holidays: Date[], tz: string): boolean {
  const ds = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  return holidays.some(
    (h) =>
      new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(h) === ds,
  );
}

function isWorkday(date: Date, cal: CalendarConfig): boolean {
  return cal.workDays.includes(localDayOfWeek(date, cal.timezone)) && !isHoliday(date, cal.holidays, cal.timezone);
}

function boundaryMs(date: Date, hhmm: string, tz: string): number {
  const { h, m } = parseHHMM(hhmm);
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
  const hh = String(h).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  // Treat the target local time as if it were UTC, then correct for the actual offset
  const nominalUtc = new Date(`${dateStr}T${hh}:${mm}:00Z`);
  const inTz = new Intl.DateTimeFormat("sv-SE", {
    timeZone: tz,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hour12: false,
  }).format(nominalUtc);
  const inTzMs = new Date(inTz.replace(" ", "T") + "Z").getTime();
  const offset = inTzMs - nominalUtc.getTime();
  return nominalUtc.getTime() - offset;
}

function workdayStartMs(date: Date, cal: CalendarConfig): number {
  return boundaryMs(date, cal.workdayStart, cal.timezone);
}

function workdayEndMs(date: Date, cal: CalendarConfig): number {
  return boundaryMs(date, cal.workdayEnd, cal.timezone);
}

export function businessHoursBetween(start: Date, end: Date, cal: CalendarConfig): number {
  if (end <= start) return 0;
  let total = 0;
  const cursor = new Date(start);
  while (cursor < end) {
    if (isWorkday(cursor, cal)) {
      const dayStart = Math.max(cursor.getTime(), workdayStartMs(cursor, cal));
      const dayEnd = Math.min(end.getTime(), workdayEndMs(cursor, cal));
      if (dayEnd > dayStart) total += (dayEnd - dayStart) / 3_600_000;
    }
    // advance to next calendar day
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    cursor.setUTCHours(0, 0, 0, 0);
  }
  return total;
}

export function nextBusinessDay(from: Date, cal: CalendarConfig): Date {
  const d = new Date(from);
  d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(0, 0, 0, 0);
  for (let i = 0; i < 365; i++) {
    if (isWorkday(d, cal)) {
      return new Date(workdayStartMs(d, cal));
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d;
}

export function addBusinessHours(start: Date, hours: number, cal: CalendarConfig): Date {
  let remaining = hours;
  const cursor = new Date(start);
  while (remaining > 0) {
    if (isWorkday(cursor, cal)) {
      const dayStart = Math.max(cursor.getTime(), workdayStartMs(cursor, cal));
      const dayEnd = workdayEndMs(cursor, cal);
      const available = Math.max(0, (dayEnd - dayStart) / 3_600_000);
      if (remaining <= available) {
        return new Date(dayStart + remaining * 3_600_000);
      }
      remaining -= available;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    cursor.setUTCHours(0, 0, 0, 0);
  }
  return cursor;
}
