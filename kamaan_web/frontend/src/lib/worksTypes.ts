export const WORKS_TYPES = [
  { value: 'design', label: 'Design' },
  { value: 'development', label: 'Development' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'management', label: 'Management' },
] as const;

export type WorksTypeValue = (typeof WORKS_TYPES)[number]['value'];

export function normalizeWorksType(raw: string): string {
  const v = raw.trim().toLowerCase();
  return WORKS_TYPES.some((t) => t.value === v) ? v : '';
}
