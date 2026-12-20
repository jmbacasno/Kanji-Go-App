function formatDateParts(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toLocalDateKey(input: Date | string = new Date()): string {
  if (typeof input === 'string') {
    const bareDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (bareDateMatch) {
      const y = Number(bareDateMatch[1]);
      const m = Number(bareDateMatch[2]);
      const d = Number(bareDateMatch[3]);
      return formatDateParts(new Date(y, m - 1, d));
    }
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) {
      return formatDateParts(parsed);
    }
  }
  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return formatDateParts(input);
  }
  return formatDateParts(new Date());
}
