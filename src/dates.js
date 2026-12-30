// SPDX-License-Identifier: Apache-2.0
"use strict";

// Date parsing for feed timestamps. Regulators' feeds use RFC 822 dates with
// and without the weekday, named US zones, numeric offsets, and ISO 8601.
// Everything is returned as an ISO 8601 UTC string, or null when unparseable.

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const ZONES = { ut: 0, utc: 0, gmt: 0, z: 0, est: -300, edt: -240, cst: -360, cdt: -300, mst: -420, mdt: -360, pst: -480, pdt: -420 };

function offsetMinutes(zone) {
  if (!zone) return 0;
  const z = zone.toLowerCase();
  if (ZONES[z] !== undefined) return ZONES[z];
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(zone);
  if (!m) return null;
  const v = Number(m[2]) * 60 + Number(m[3]);
  return m[1] === "-" ? -v : v;
}

function build(y, mo, d, h, mi, s, offset) {
  if (offset === null) return null;
  if (mo < 0 || mo > 11 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 60) return null;
  const t = Date.UTC(y, mo, d, h, mi, Math.min(s, 59)) - offset * 60000;
  const check = new Date(Date.UTC(y, mo, d));
  if (check.getUTCDate() !== d) return null; // e.g. 31 Feb
  return new Date(t).toISOString();
}

function parseDate(input) {
  if (typeof input !== "string") return null;
  const s = input.trim();
  if (!s) return null;

  // RFC 822 / 1123, weekday optional, seconds optional, zone optional.
  let m = /^(?:[A-Za-z]{3,9},?\s+)?(\d{1,2})\s+([A-Za-z]{3,4})\.?\s+(\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?(?:\s*([A-Za-z]{1,4}|[+-]\d{2}:?\d{2}))?$/.exec(s);
  if (m) {
    const mo = MONTHS[m[2].toLowerCase()];
    if (mo === undefined) return null;
    let y = Number(m[3]);
    if (y < 100) y += y < 50 ? 2000 : 1900;
    return build(y, mo, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0), offsetMinutes(m[7]));
  }

  // ISO 8601 date or date-time.
  m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i.exec(s);
  if (m) {
    return build(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0), offsetMinutes(m[7]));
  }

  // "December 22, 2026" (seen in some page metadata).
  m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),\s+(\d{4})$/.exec(s);
  if (m) {
    const mo = MONTHS[m[1].slice(0, 3).toLowerCase()];
    if (mo === undefined) return null;
    return build(Number(m[3]), mo, Number(m[2]), 0, 0, 0, 0);
  }
  return null;
}

// ISO week (Monday start, UTC). "2026-W51" -> { start, end } with end exclusive.
function isoWeekRange(label) {
  const m = /^(\d{4})-W(\d{2})$/.exec(String(label));
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  if (week < 1 || week > 53) return null;
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dow = (jan4.getUTCDay() + 6) % 7; // Monday = 0
  const week1Monday = Date.UTC(year, 0, 4 - dow);
  const start = week1Monday + (week - 1) * 7 * 86400000;
  const range = { start: new Date(start).toISOString(), end: new Date(start + 7 * 86400000).toISOString() };
  if (isoWeekLabel(range.start) !== label) return null; // week 53 in a 52-week year
  return range;
}

function isoWeekLabel(iso) {
  const d = new Date(iso);
  const day = (d.getUTCDay() + 6) % 7;
  const thursday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day + 3));
  const year = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((thursday - jan4) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

function dayOnly(iso) { return iso ? iso.slice(0, 10) : null; }

function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86400000);
}

module.exports = { parseDate, isoWeekRange, isoWeekLabel, dayOnly, daysBetween };
