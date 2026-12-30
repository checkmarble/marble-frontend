import {
  isSarValueUnreviewed,
  type SarDraftRow,
  sarItemLabel,
  sarRefSelectOptions,
} from '@app-builder/models/sar-draft';
import { useSarFieldWritePending } from '@app-builder/queries/sar/save-state';
import { type SarFieldWrite } from '@app-builder/server/sar';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { sarDraftInputDomId, sarDraftPrecisionDomId, useSarDraft } from './SarDraftContext';
import { SarFieldInput } from './SarFieldInput';
import { useSarEditGuard } from './useSarEditGuard';

export function RowEditor({ row, editable }: { row: SarDraftRow; editable: boolean }) {
  const { t } = useTranslation(['sar']);
  const { schema, sar, write, isSaved, jumpTo, preview, resetCounts, dropFailedWrites } = useSarDraft();
  const { field, precision } = row;
  const current = row.value?.value ?? '';
  // A repeatable field shares its precision with its other values, which may still need it.
  const ownPrecision = field.repeatable ? null : precision;
  const ownPaths = ownPrecision ? [row.path, ownPrecision.path] : [row.path];
  const resetCount = resetCounts.get(row.path) ?? 0;

  const [prevResetCount, setPrevResetCount] = useState(resetCount);
  const [edit, setEdit] = useState<string | null>(null);
  const writePending = useSarFieldWritePending(sar.id, row.path);

  if (resetCount !== prevResetCount) {
    setPrevResetCount(resetCount);
    setEdit(null);
  } else if (edit !== null && edit === current && !writePending && isSaved(row.path, edit)) {
    setEdit(null);
  }
  const shown = edit ?? current;
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const saveCount = useRef(0);

  const otherCodes = field.codeList?.otherCodes ?? [];
  const needsPrecision = precision !== null && otherCodes.includes(shown);
  const refItemLabel = field.refTargets.length > 0 && current ? sarItemLabel(schema, sar, current) : null;
  const badDate = field.type === 'date' && shown !== '' && !SAR_DATE_PATTERN.test(shown);
  const choosesOnChange = field.codeList !== null || field.type === 'boolean' || field.type === 'ref';

  const hasPendingText = !choosesOnChange && edit !== null;
  const hasPendingOtherCode = needsPrecision && edit !== null;
  useSarEditGuard(hasPendingText || hasPendingOtherCode, {
    onDiscard: (discarded) => {
      if (discarded.has(row.path)) setEdit(null);
    },
  });

  const save = async (value: string, writes: SarFieldWrite[]): Promise<boolean> => {
    saveCount.current += 1;
    const attempt = saveCount.current;
    if (await write(writes)) return true;
    // The analyst changed the field again meanwhile: Retry must not bring the older value back.
    if (attempt !== saveCount.current || shownRef.current !== value) dropFailedWrites(ownPaths);
    else if (choosesOnChange && !(precision && otherCodes.includes(value))) setEdit(null);
    return false;
  };

  const commitChoice = (next: string) => {
    dropFailedWrites(ownPaths);
    setEdit(isSaved(row.path, next) ? null : next);
    if (precision && otherCodes.includes(next)) return; // waits for its precision
    const writes = [{ path: row.path, value: next }];
    if (ownPrecision && !isSaved(ownPrecision.path, '')) writes.push({ path: ownPrecision.path, value: '' });
    if (writes.length === 1 && isSaved(row.path, next)) return;
    void save(next, writes);
  };

  return (
    <div className="flex flex-col gap-xs">
      <div className="flex items-center gap-xs">
        <div className="min-w-0 flex-1">
          <SarFieldInput
            id={sarDraftInputDomId(row.path)}
            size="medium"
            field={field}
            value={shown}
            invalid={badDate || row.issues.some((i) => i.severity === 'blocking')}
            disabled={!editable}
            placeholder={field.required ? t('sar:field.missing_placeholder') : undefined}
            refOptions={field.type === 'ref' ? sarRefSelectOptions(schema, sar, field.refTargets) : undefined}
            onChange={choosesOnChange ? commitChoice : (next) => setEdit(isSaved(row.path, next) ? null : next)}
            onCommit={() => {
              if (edit === null) dropFailedWrites([row.path]);
              else if (!badDate) void save(edit, [{ path: row.path, value: edit }]);
            }}
          />
        </div>
        {badDate ? (
          <Tag color="red" size="small">
            {t('sar:draft.value.date_format')}
          </Tag>
        ) : null}
        {refItemLabel ? (
          <>
            <Button
              variant="secondary"
              mode="icon"
              size="small"
              aria-label={t('sar:draft.reference.go_to', { label: refItemLabel })}
              onClick={() => jumpTo(current)}
            >
              <Icon icon="arrow-right" className="size-4" />
            </Button>
            {(sar.itemSources[current] ?? []).slice(0, 1).map((source) => (
              <Button
                key={`${source.table}/${source.objectId}`}
                variant="secondary"
                mode="icon"
                size="small"
                aria-label={t('sar:draft.reference.preview', { label: refItemLabel })}
                onClick={() => preview(source)}
              >
                <Icon icon="eye" className="size-4" />
              </Button>
            ))}
          </>
        ) : null}
      </div>
      {needsPrecision && precision ? (
        <PrecisionInput
          precision={precision}
          editable={editable}
          hasPendingCode={hasPendingOtherCode}
          onSave={(precisionText) =>
            save(shown, [
              { path: row.path, value: shown },
              { path: precision.path, value: precisionText },
            ])
          }
        />
      ) : null}
    </div>
  );
}

const SAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function PrecisionInput({
  precision,
  editable,
  hasPendingCode = false,
  onSave,
}: {
  precision: NonNullable<SarDraftRow['precision']>;
  editable: boolean;
  hasPendingCode?: boolean;
  onSave: (text: string) => Promise<boolean>;
}) {
  const { t } = useTranslation(['sar']);
  const { sar, isSaved, resetCounts, dropFailedWrites } = useSarDraft();
  const serverText = precision.value?.value ?? '';
  const resetCount = resetCounts.get(precision.path) ?? 0;

  const [prevResetCount, setPrevResetCount] = useState(resetCount);
  const [edit, setEdit] = useState<string | null>(null);
  const writePending = useSarFieldWritePending(sar.id, precision.path);
  const [saving, setSaving] = useState(false);

  if (resetCount !== prevResetCount) {
    setPrevResetCount(resetCount);
    setEdit(null);
  } else if (hasPendingCode) {
    // Saved with its code: until then, the save of another code must not clear it.
    if (edit === null && serverText !== '') setEdit(serverText);
  } else if (edit !== null && edit === serverText && !writePending && isSaved(precision.path, edit)) {
    setEdit(null);
  }

  const text = edit ?? serverText;
  const textRef = useRef(text);
  textRef.current = text;
  const empty = text.trim() === '';
  const dirty = edit !== null || hasPendingCode;
  const save = async () => {
    const ok = await onSave(text);
    if (!ok && textRef.current !== text) dropFailedWrites([precision.path]);
    return ok;
  };
  useSarEditGuard(dirty, {
    flush: () => (empty ? Promise.resolve('incomplete') : save()),
    onDiscard: (discarded) => {
      if (discarded.has(precision.path)) setEdit(null);
    },
  });

  const handleSave = () => {
    if (!editable || empty || saving) return;
    setSaving(true);
    void save().finally(() => setSaving(false));
  };
  const reviewable = isSarValueUnreviewed(precision.value);

  return (
    <div className="flex flex-col gap-xs">
      <div className="flex flex-wrap items-end gap-sm">
        <label className="flex min-w-0 flex-1 flex-col gap-xs text-xs">
          <span>{t('sar:draft.precision.label', { label: precision.field.label })}</span>
          <Input
            id={sarDraftPrecisionDomId(precision.path)}
            data-test="sar-precision-input"
            size="medium"
            aria-required
            aria-invalid={empty}
            borderColor={empty ? 'redfigma-47' : 'greyfigma-90'}
            value={text}
            disabled={!editable || saving}
            maxLength={precision.field.maxLength ?? undefined}
            onChange={(e) => {
              const next = e.target.value;
              if (!hasPendingCode && isSaved(precision.path, next)) dropFailedWrites([precision.path]);
              setEdit(next);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
            }}
          />
        </label>
        {editable && reviewable && !dirty ? (
          <AcceptRejectButtons paths={[precision.path]} label={precision.field.label} />
        ) : (
          <Button
            data-test="sar-precision-save"
            variant="primary"
            size="small"
            disabled={!editable || empty || saving}
            onClick={handleSave}
          >
            {t('sar:draft.precision.save')}
          </Button>
        )}
      </div>
      {empty ? <span className="text-xs text-red-primary">{t('sar:draft.precision.required')}</span> : null}
    </div>
  );
}

/** Accept, or reject: clearing a value, or removing the values of a multi-select. */
export function AcceptRejectButtons({
  paths,
  label,
  rejectsByRemoving = false,
}: {
  paths: string[];
  label: string;
  rejectsByRemoving?: boolean;
}) {
  const { t } = useTranslation(['sar']);
  const draft = useSarDraft();
  return (
    <>
      <Button data-test="sar-value-accept" variant="primary" size="small" onClick={() => void draft.accept(paths)}>
        <Icon icon="tick" className="size-4" />
        {t('sar:draft.value.accept')}
      </Button>
      <Button
        data-test="sar-value-reject"
        variant="secondary"
        mode="icon"
        size="small"
        aria-label={t('sar:draft.value.reject', { label })}
        onClick={() => {
          void (rejectsByRemoving ? draft.removeValues(paths) : draft.reject(paths));
        }}
      >
        <Icon icon="cross" className="size-4" />
      </Button>
    </>
  );
}
