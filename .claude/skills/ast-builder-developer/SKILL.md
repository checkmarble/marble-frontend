---
name: ast-builder-developer
description: Use when working with AstBuilder components, AST nodes or operands, AST edit modals, the AST node store (sharpstate), validation flows, or any rule-builder UI (edit or view mode).
---

# AstBuilder

`packages/app-builder/src/components/AstBuilder` (`@ast-builder/*`). `Root.tsx` routes by shape (And trigger, OrWithAnd rule, else Any), then by `mode` to `edition/` or `viewing/`; view mode exists only for And and OrWithAnd.

## Store

- **Edit roots are uncontrolled**: the store is created once, so a new `node` prop is ignored. Read changes through `onUpdate`; to replace the formula, remount with `key` (`formulaKey` in `Scenario/Rules/RuleEditPanel.tsx`).
- Create the node store with `useRoot()`. Its node is a deep signal: mutate `nodeSharp.value.node` in place, never a copy.
- Replace at a path: `actions.setNodeAtPath(path, node)` (calls `onUpdate`). In-place edits (children, `namedChildren`, `name`): mutate, then `triggerUpdate()`; `nodeSharp.update(() => …)` batches renders but skips `onUpdate`. Reference: `setOperator` in `edition/EditionNode.tsx`. Then `validate()`; ValueSwitch drafts (`onReplaceNode`) skip it on purpose.
- Paths start at `root` (`root.children.0.namedChildren.value`); inside an edit modal `root` is the edited node.
- **ValueSwitch lock**: while a ValueSwitch is open every other control is disabled; new interactive controls read `AstBuilderDataSharpFactory.select((s) => s.isValueSwitchOpen)` and disable themselves.

## Nodes

- `Undefined` without children is an empty slot; with children, an operator not chosen yet.
- Menu options and copied nodes are `IdLessAstNode`: insert them through `injectIdToNode`.
- Enum fields: `isEnumField(field)` / `resolveEnumValues(field)`; `field.isEnum` misses semantic-type enums.
- A new editable node goes in both the `EditableAstNode` union and `isEditableAstNode` (they have drifted), plus `edition/base-options.ts`, `services/ast-node/getAstNodeDisplayName.ts`, `getAstNodeDataType.ts`, `getAstNodeOperandType.ts` and `OperandInfos.tsx`, which TypeScript does not check: grep `IpHasFlag` for every touch point.

## Adding an operator

1. Add it to `binaryMainAstOperatorFunctions` or `unaryMainAstOperatorFunctions` in `models/astNode/builder-ast-node-node-operator.ts`.
2. Add its key to `allMainAstOperatorFunctionsOptions` in `edition/EditionNode.tsx`; key order is dropdown order.
3. Add a case to `models/get-operator-name.ts`.
4. Add its `operator.<key>` label to `locales/{en,fr,ar}/scenarios.json`.

## Edit modals

- `OperandEditModal` holds a nested store (`useRoot({ node, validation }, false)`) with a clone; inside it `useSharp()` returns that store, which has no `onUpdate`: mutate, then `validate()`. Template: `modals/IpHasFlag/IpHasFlag.tsx`; nested structures convert to an edit model and back (`modals/Aggregation/edit-model.ts`). Test harness: `modals/Aggregation/EditFilters.spec.tsx`.

## Validation

- Flat: one row per node with `nodeId` and `relatedIds` (node + ancestors up to the nearest operand); leaf operands with child errors get a synthetic `FUNCTION_ERROR`. `direct` matching (`getErrorsForNode(…, true)`, `<EditionEvaluationErrors direct>`) reads `nodeId` only.
- `useRoot` aborts the previous validation, but the signal never reaches `validateAstFn` (`queries/scenarios/validate-ast.ts`): a stale response can still land last.
