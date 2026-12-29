import { type Sar, type SarQuestion } from '@app-builder/models/sar';
import { sarFieldAtPath, sarPathLabel } from '@app-builder/models/sar-draft';
import { sarQuestionPlainText } from '@app-builder/models/sar-question-text';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { type SarFieldWrite } from '@app-builder/server/sar';

type SarUndoPathCheck = {
  path: string;
  value: string;
  cleared: boolean;
};

export type SarLastAnswerUndo = {
  sarId: string;
  questionId?: string;
  path?: string | null;
  afterVersion: number;
  kind: 'saved' | 'applied' | 'cleared' | 'removed';
  label: string;
  value: string;
  previousWrites: SarFieldWrite[];
  checks: SarUndoPathCheck[];
};

type SarQuestionOptionDestructiveness = 'none' | 'clear' | 'remove';

export function questionOptionDestructiveness(
  option: SarQuestion['options'][number],
): SarQuestionOptionDestructiveness {
  if (option.removeItem) return 'remove';
  if ((option.clear?.length ?? 0) > 0) return 'clear';
  return 'none';
}

function sameSarItems(before: Sar['items'], after: Sar['items']): boolean {
  const beforeKeys = Object.keys(before);
  const afterKeys = Object.keys(after);
  if (beforeKeys.length !== afterKeys.length) return false;
  for (const key of beforeKeys) {
    const a = before[key];
    const b = after[key];
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) return false;
    }
  }
  return true;
}

function isUndoableScalarPath(schema: SarSchema | undefined, path: string): boolean {
  if (!schema) return false;
  const field = sarFieldAtPath(schema, path);
  return field !== null && field.editable && !field.repeatable;
}

function pathChanged(before: Sar, after: Sar, path: string): boolean {
  const prev = before.values[path];
  const next = after.values[path];
  return (prev?.value ?? '') !== (next?.value ?? '') || Boolean(prev?.cleared) !== Boolean(next?.cleared);
}

/**
 * Builds a scoped, version-guarded Undo record for choosing a Question option.
 * Destructive options (`removeItem`, `clear`) and structural `items` changes are never offered for field-level Undo,
 * and Undo writes are strictly limited to changed editable scalar paths belonging to this Question/option.
 */
export function buildQuestionOptionUndo({
  sarBefore,
  sarAfter,
  schema,
  question,
  optionIndex,
}: {
  sarBefore: Sar;
  sarAfter: Sar;
  schema: SarSchema | undefined;
  question: SarQuestion;
  optionIndex: number;
}): SarLastAnswerUndo {
  const option = question.options[optionIndex];
  const optionLabel = sarQuestionPlainText(schema, sarBefore, option?.label ?? '');
  const base = {
    sarId: sarAfter.id,
    questionId: question.id,
    afterVersion: sarAfter.version,
    value: optionLabel,
  };

  if (option?.removeItem) {
    const label = schema ? sarPathLabel(schema, sarBefore, option.removeItem) : option.removeItem;
    return { ...base, kind: 'removed', label, previousWrites: [], checks: [] };
  }

  if ((option?.clear?.length ?? 0) > 0) {
    const firstClear = option?.clear?.[0];
    const label = firstClear && schema ? sarPathLabel(schema, sarBefore, firstClear) : (firstClear ?? optionLabel);
    return { ...base, kind: 'cleared', label, previousWrites: [], checks: [] };
  }

  if (!sameSarItems(sarBefore.items, sarAfter.items)) {
    const firstPath = question.paths[0];
    const label = firstPath && schema ? sarPathLabel(schema, sarBefore, firstPath) : (firstPath ?? optionLabel);
    return { ...base, kind: 'applied', label, previousWrites: [], checks: [] };
  }

  const declaredFillPaths = (option?.fills ?? []).map((fill) => fill.path);
  const scopedPaths = [...new Set(declaredFillPaths.length > 0 ? declaredFillPaths : question.paths)];

  // If the option declares any non-scalar/non-editable fill, avoid partial Undo.
  const allDeclaredUndoable =
    declaredFillPaths.length === 0 || declaredFillPaths.every((path) => isUndoableScalarPath(schema, path));

  const changedPaths = allDeclaredUndoable
    ? scopedPaths.filter((path) => pathChanged(sarBefore, sarAfter, path) && isUndoableScalarPath(schema, path))
    : [];

  const previousWrites: SarFieldWrite[] = changedPaths.map((path) => ({
    path,
    value: sarBefore.values[path]?.value ?? '',
  }));
  const checks: SarUndoPathCheck[] = changedPaths.map((path) => ({
    path,
    value: sarAfter.values[path]?.value ?? '',
    cleared: Boolean(sarAfter.values[path]?.cleared),
  }));

  const firstPath = changedPaths[0] ?? question.paths[0];
  const label = firstPath && schema ? sarPathLabel(schema, sarBefore, firstPath) : (firstPath ?? question.text);

  return {
    ...base,
    path: firstPath ?? null,
    kind: previousWrites.length > 0 ? 'saved' : 'applied',
    label,
    previousWrites,
    checks,
  };
}

/** Builds a scoped, version-guarded Undo record for a free-text Question answer on a single path. */
export function buildQuestionAnswerUndo({
  sarBefore,
  sarAfter,
  schema,
  questionId,
  targetPath,
  answer,
}: {
  questionId?: string;
  sarBefore: Sar;
  sarAfter: Sar;
  schema: SarSchema | undefined;
  targetPath: string;
  answer: string;
}): SarLastAnswerUndo {
  const label = schema ? sarPathLabel(schema, sarBefore, targetPath) : targetPath;
  const undoable =
    sameSarItems(sarBefore.items, sarAfter.items) && (!schema || isUndoableScalarPath(schema, targetPath));

  const previousWrites: SarFieldWrite[] = undoable
    ? [{ path: targetPath, value: sarBefore.values[targetPath]?.value ?? '' }]
    : [];
  const checks: SarUndoPathCheck[] = undoable
    ? [
        {
          path: targetPath,
          value: sarAfter.values[targetPath]?.value ?? '',
          cleared: Boolean(sarAfter.values[targetPath]?.cleared),
        },
      ]
    : [];

  return {
    sarId: sarAfter.id,
    questionId,
    path: targetPath,
    afterVersion: sarAfter.version,
    kind: previousWrites.length > 0 ? 'saved' : 'applied',
    label,
    value: answer,
    previousWrites,
    checks,
  };
}

/** True once the SAR has moved past the answered version or any tracked path drifted from its post-answer value. */
export function isUndoStale(sar: Sar, undo: SarLastAnswerUndo): boolean {
  if (sar.id !== undo.sarId) return true;
  if (sar.version > undo.afterVersion) return true;
  if (sar.version === undo.afterVersion && undo.checks.length > 0) {
    return undo.checks.some((check) => {
      const current = sar.values[check.path];
      return (current?.value ?? '') !== check.value || Boolean(current?.cleared) !== check.cleared;
    });
  }
  return false;
}

/** True only when Undo can safely run against the exact post-answer SAR version and path values. */
export function canExecuteUndo(sar: Sar, undo: SarLastAnswerUndo): boolean {
  return (
    undo.previousWrites.length > 0 &&
    sar.id === undo.sarId &&
    sar.version === undo.afterVersion &&
    !isUndoStale(sar, undo)
  );
}
