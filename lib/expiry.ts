// FR-10: guest documents are kept for 3 days after upload, signed-in documents for 7.
export const DAYS = { guest: 3, account: 7 };
const DAY = 86_400_000;

export const expiry = (created: string, guest: boolean) => new Date(Date.parse(created) + (guest ? DAYS.guest : DAYS.account) * DAY).toISOString();

// ponytail: dates are shown in Indian time for everyone; use the visitor's zone if people outside India use this
const ZONE = "Asia/Kolkata";
export const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: ZONE });

// Calendar days from today until the date: 0 is today, 1 is tomorrow.
export function daysLeft(iso: string, now = Date.now()) {
  const day = (t: number) => Date.parse(new Date(t).toLocaleDateString("en-CA", { timeZone: ZONE }));
  return Math.round((day(Date.parse(iso)) - day(now)) / DAY);
}

// For the home page: "1 document deletes tomorrow".
export function reminder(iso: string, count: number, now = Date.now()) {
  const n = daysLeft(iso, now);
  return `${count} ${count === 1 ? "document deletes" : "documents delete"} ${n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`}`;
}

export function deletes(iso: string, guest: boolean, now = Date.now()) {
  const n = daysLeft(iso, now);
  const soon = n <= 0 ? "Deletes today" : n === 1 ? "Deletes tomorrow" : guest ? "Deletes" : `Deletes in ${n} days`;
  return `${soon}${guest && n > 1 ? "" : ","} on ${date(iso)}`;
}
