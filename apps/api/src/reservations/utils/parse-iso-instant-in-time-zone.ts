
import { parseIsoInstant } from "./parse-iso-instant.js";

export function parseIsoInstantInTimeZone(
  value: string,
  timeZone: string,
): Date {
  const instant = parseIsoInstant(value);

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(instant);

  const getPart = (type: string): string => {
    return parts.find((part) => part.type === type)?.value ?? "";
  };

  const localDateTime = [
    getPart("year"),
    getPart("month"),
    getPart("day"),
    getPart("hour"),
    getPart("minute"),
    getPart("second"),
  ].join("-");

  const expectedDateTime = [
    value.slice(0, 4),
    value.slice(5, 7),
    value.slice(8, 10),
    value.slice(11, 13),
    value.slice(14, 16),
    value.slice(17, 19),
  ].join("-");

  if (localDateTime !== expectedDateTime) {
    throw new Error(
      "Date or UTC offset does not match the time zone.",
    );
  }

  return instant;
}
