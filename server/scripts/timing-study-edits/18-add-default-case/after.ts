export function dayType(day: string): string {
  switch (day) {
    case "sat":
    case "sun":
      return "weekend";
    case "mon":
    case "tue":
      return "weekday";
    default:
      return "unknown";
  }
}
