import {
  isSarValueReviewable,
  type SarDraftRow,
  sarItemLabel,
  sarRefSelectOptions,
} from '@app-builder/models/sar-draft';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { sarDraftInputDomId, sarDraftPrecisionDomId, useSarDraft } from './SarDraftContext';
import { SarFieldInput } from './SarFieldInput';
import { useSarEditGuard } from './useSarEditGuard';

export function RowEditor({ row, editable }: { row: SarDraftRow; editable: boolean }) {
  const { t } = useTranslation(['sar']);
  const { schema, sar, write, jumpTo, preview, resetCounts, dropFailedWrites } = useSarDraft();
  const { field, precision } = row;
  const current = row.value?.value ?? '';
  // A refusal reloads the SAR before the write resolves: roll back to that, not to this render.
  const currentRef = useRef(current);
  currentRef.current = current;
  const ownPaths = precision ? [row.path, precision.path] : [row.path];
  const resetCount = resetCounts.get(row.path) ?? 0;

  const [prevCurrent, setPrevCurrent] = useState(current);
  const [prevResetCount, setPrevResetCount] = useState(resetCount);
  const [text, setText] = useState(current);
  const [code, setCode] = useState(current);

  if (resetCount !== prevResetCount) {
    setPrevResetCount(resetCount);
    setPrevCurrent(current);
    setText(current);
    setCode(current);
  } else if (current !== prevCurrent) {
    setPrevCurrent(current);
    if (text === prevCurrent) setText(current);
    if (code === prevCurrent) setCode(current);
  }

  const otherCodes = field.codeList?.otherCodes ?? [];
  const needsPrecision = precision !== null && otherCodes.includes(code);
  const refItemLabel = field.refTargets.length > 0 && current ? sarItemLabel(schema, sar, current) : null;
  const badDate = field.type === 'date' && text !== '' && !SAR_DATE_PATTERN.test(text);
  const choosesOnChange = field.codeList !== null || field.type === 'boolean' || field.type === 'ref';

  const hasPendingText = !choosesOnChange && text !== current;
  const hasPendingOtherCode = needsPrecision && code !== current;
  useSarEditGuard(hasPendingText || hasPendingOtherCode);

  const commitChoice = (next: string) => {
    setCode(next);
    if (precision && otherCodes.includes(next)) return; // waits for its precision
    const writes = [{ path: row.path, value: next }];
    // A repeatable field shares its precision with its other values, which may still need it.
    if (precision && !field.repeatable && (precision.value?.value ?? '') !== '') {
      writes.push({ path: precision.path, value: '' });
    }
    if (next === current && writes.length === 1) {
      dropFailedWrites(ownPaths);
      return;
    }
    void write(writes).then((ok) => {
      if (!ok) setCode((shown) => (shown === next ? currentRef.current : shown));
    });
  };

  return (
    <div className="flex flex-col gap-xs">
      <div className="flex items-center gap-xs">
        <div className="min-w-0 flex-1">
          <SarFieldInput
            id={sarDraftInputDomId(row.path)}
            size="medium"
            field={field}
            value={choosesOnChange ? code : text}
            invalid={badDate || row.issues.some((i) => i.severity === 'blocking')}
            disabled={!editable}
            placeholder={field.required ? t('sar:field.missing_placeholder') : undefined}
            refOptions={field.type === 'ref' ? sarRefSelectOptions(schema, sar, field.refTargets) : undefined}
            onChange={choosesOnChange ? commitChoice : setText}
            onCommit={() => {
              if (text === current) dropFailedWrites([row.path]);
              else if (!badDate) void write([{ path: row.path, value: text }]);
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
            write([
              { path: row.path, value: code },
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
  const { resetCounts } = useSarDraft();
  const serverText = precision.value?.value ?? '';
  const resetCount = resetCounts.get(precision.path) ?? 0;

  const [prevServerText, setPrevServerText] = useState(serverText);
  const [prevResetCount, setPrevResetCount] = useState(resetCount);
  const [text, setText] = useState(serverText);
  const [saving, setSaving] = useState(false);

  if (resetCount !== prevResetCount) {
    setPrevResetCount(resetCount);
    setPrevServerText(serverText);
    setText(serverText);
  } else if (serverText !== prevServerText) {
    setPrevServerText(serverText);
    if (text === prevServerText) setText(serverText);
  }

  const empty = text.trim() === '';
  const dirty = text !== serverText || hasPendingCode;
  useSarEditGuard(dirty, { flush: () => (empty ? Promise.resolve('incomplete') : onSave(text)) });

  const handleSave = () => {
    if (!editable || empty || saving) return;
    setSaving(true);
    void onSave(text).finally(() => setSaving(false));
  };
  const reviewable = isSarValueReviewable(precision.value);

  return (
    <div className="flex flex-col gap-xs">
      <div className="flex flex-wrap items-end gap-sm">
        <label className="flex min-w-0 flex-1 flex-col gap-xs text-xs">
          <span>{t('sar:draft.precision.label', { label: precision.field.label })}</span>
          <Input
            id={sarDraftPrecisionDomId(precision.path)}
            size="medium"
            aria-required
            aria-invalid={empty}
            borderColor={empty ? 'redfigma-47' : 'greyfigma-90'}
            value={text}
            disabled={!editable || saving}
            maxLength={precision.field.maxLength ?? undefined}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
            }}
          />
        </label>
        {editable && reviewable && !dirty ? (
          <AcceptRejectButtons paths={[precision.path]} label={precision.field.label} />
        ) : (
          <Button variant="primary" size="small" disabled={!editable || empty || saving} onClick={handleSave}>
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
      <Button variant="primary" size="small" onClick={() => void draft.accept(paths)}>
        <Icon icon="tick" className="size-4" />
        {t('sar:draft.value.accept')}
      </Button>
      <Button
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
