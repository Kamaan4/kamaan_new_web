export function getUserDisplayId(userId: string): string {
  const cleaned = (userId || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const tail = cleaned.slice(-6).padStart(6, "0");
  return `USR-${tail}`;
}

