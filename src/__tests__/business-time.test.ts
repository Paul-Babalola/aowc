import { describe, it, expect } from "vitest";
import { businessHoursBetween, addBusinessHours, nextBusinessDay } from "@/lib/sla/business-time";

const UTC_CAL = {
  timezone: "UTC",
  workdayStart: "09:00",
  workdayEnd: "17:00",
  workDays: [1, 2, 3, 4, 5], // Mon–Fri
  holidays: [] as Date[],
};

describe("addBusinessHours", () => {
  it("adds hours within the same workday", () => {
    // Monday 2026-12-28 10:00 UTC + 2h = 12:00
    const start = new Date("2026-12-28T10:00:00Z");
    const result = addBusinessHours(start, 2, UTC_CAL);
    expect(result.toISOString()).toContain("12:00");
  });

  it("rolls over to next business day when crossing end of day", () => {
    // Monday 16:00 + 2h → Tuesday 10:00
    const start = new Date("2026-12-28T16:00:00Z");
    const result = addBusinessHours(start, 2, UTC_CAL);
    // Should land on Tuesday (day 2)
    const day = result.getUTCDay();
    expect(day).toBe(2);
  });

  it("skips weekends (Friday end-of-day → Monday)", () => {
    // Friday 2027-01-01 16:00 + 2h → Monday 10:00
    const start = new Date("2027-01-01T16:00:00Z");
    const result = addBusinessHours(start, 2, UTC_CAL);
    expect(result.getUTCDay()).toBe(1); // Monday
  });

  it("returns same date for 0 hours", () => {
    const start = new Date("2026-12-28T10:00:00Z");
    const result = addBusinessHours(start, 0, UTC_CAL);
    expect(result.getTime()).toBe(start.getTime());
  });

  it("skips public holidays", () => {
    // Tuesday 2026-12-29 is a holiday
    const holiday = new Date("2026-12-29T00:00:00Z");
    const cal = { ...UTC_CAL, holidays: [holiday] };
    // Monday 16:00 + 2h → skips Tuesday → Wednesday 10:00
    const start = new Date("2026-12-28T16:00:00Z");
    const result = addBusinessHours(start, 2, cal);
    expect(result.getUTCDay()).toBe(3); // Wednesday
  });
});

describe("businessHoursBetween", () => {
  it("calculates hours within same day", () => {
    const start = new Date("2026-12-28T09:00:00Z");
    const end = new Date("2026-12-28T11:00:00Z");
    expect(businessHoursBetween(start, end, UTC_CAL)).toBeCloseTo(2, 0);
  });

  it("returns 0 for identical timestamps", () => {
    const t = new Date("2026-12-28T10:00:00Z");
    expect(businessHoursBetween(t, t, UTC_CAL)).toBe(0);
  });

  it("counts only business hours across a weekend", () => {
    // Friday 15:00 to Monday 11:00 = 2h Friday + 2h Monday = 4h
    const start = new Date("2027-01-01T15:00:00Z"); // Friday
    const end = new Date("2027-01-04T11:00:00Z");   // Monday
    const hours = businessHoursBetween(start, end, UTC_CAL);
    expect(hours).toBeCloseTo(4, 0);
  });
});

describe("nextBusinessDay", () => {
  it("returns next day for a weekday", () => {
    const monday = new Date("2026-12-28T10:00:00Z");
    const next = nextBusinessDay(monday, UTC_CAL);
    expect(next.getUTCDay()).toBe(2); // Tuesday
  });

  it("skips from Friday to Monday", () => {
    const friday = new Date("2027-01-01T10:00:00Z");
    const next = nextBusinessDay(friday, UTC_CAL);
    expect(next.getUTCDay()).toBe(1); // Monday
  });
});
