import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  WORKS_TYPES,
  worksTypeLabel,
  worksTypesFromRecord,
  type WorksTypeValue,
} from '@/lib/worksTypes';
import { useLocale } from '@/lib/locale';

type WorksTypeFilterDropdownProps = {
  value: Record<WorksTypeValue, boolean>;
  onChange: (next: Record<WorksTypeValue, boolean>) => void;
};

export function WorksTypeFilterDropdown({ value, onChange }: WorksTypeFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const labelId = useId();

  const de = useLocale() === 'de';
  const selected = useMemo(() => worksTypesFromRecord(value), [value]);
  const triggerLabel =
    selected.length === 0 ? (de ? 'Alle' : 'All') : selected.map((type) => worksTypeLabel(type)).join(', ');

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="works-filter-wrap works-filter-dropdown" ref={rootRef}>
      <span className="works-filter-label" id={labelId}>
        {de ? 'Kategorie' : 'Type'}
      </span>
      <div className="works-filter-dropdown__control">
        <button
          type="button"
          id="works-type"
          className="works-filter works-filter-dropdown__trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={labelId}
          onClick={() => setOpen((isOpen) => !isOpen)}
        >
          {triggerLabel}
        </button>
        {open ? (
          <div
            className="works-filter-dropdown__menu"
            role="listbox"
            aria-multiselectable="true"
            aria-labelledby={labelId}
          >
            {WORKS_TYPES.map((type) => (
              <label
                key={type.value}
                className="works-filter-dropdown__option"
                role="option"
                aria-selected={value[type.value]}
              >
                <input
                  type="checkbox"
                  checked={value[type.value]}
                  onChange={(event) =>
                    onChange({ ...value, [type.value]: event.target.checked })
                  }
                />
                <span>{type.label}</span>
              </label>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
