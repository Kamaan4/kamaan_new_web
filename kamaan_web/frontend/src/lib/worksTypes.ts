export const WORKS_TYPES = [
  { value: 'design', label: 'Design' },
  { value: 'development', label: 'Development' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'management', label: 'Management' },
] as const;

export type WorksTypeValue = (typeof WORKS_TYPES)[number]['value'];

export function normalizeWorksType(raw: string): WorksTypeValue | '' {
  const v = raw.trim().toLowerCase();
  return WORKS_TYPES.some((t) => t.value === v) ? (v as WorksTypeValue) : '';
}

export function parseWorksTypes(raw: string): WorksTypeValue[] {
  const seen = new Set<WorksTypeValue>();
  const out: WorksTypeValue[] = [];
  for (const part of raw.split(',')) {
    const v = normalizeWorksType(part);
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

export function worksTypesToCsv(types: WorksTypeValue[]): string {
  return types.join(',');
}

export function worksTypeLabel(value: string): string {
  const match = WORKS_TYPES.find((t) => t.value === value.trim().toLowerCase());
  return match ? match.label : value.trim();
}

export function primaryWorksType(raw: string): WorksTypeValue {
  return parseWorksTypes(raw)[0] || 'design';
}

export function projectMatchesTypeFilter(
  industry: string,
  selected: WorksTypeValue[],
): boolean {
  if (!selected.length) return true;
  const projectTypes = parseWorksTypes(industry);
  return selected.some((type) => projectTypes.includes(type));
}

export function emptyWorksTypeRecord(): Record<WorksTypeValue, boolean> {
  return Object.fromEntries(WORKS_TYPES.map((t) => [t.value, false])) as Record<
    WorksTypeValue,
    boolean
  >;
}

export function recordFromWorksTypes(types: WorksTypeValue[]): Record<WorksTypeValue, boolean> {
  const set = new Set(types);
  return Object.fromEntries(WORKS_TYPES.map((t) => [t.value, set.has(t.value)])) as Record<
    WorksTypeValue,
    boolean
  >;
}

export function worksTypesFromRecord(record: Record<WorksTypeValue, boolean>): WorksTypeValue[] {
  return WORKS_TYPES.filter((t) => record[t.value]).map((t) => t.value);
}
