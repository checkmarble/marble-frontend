import { Callout } from '@app-builder/components/Callout';
import { Scenario } from '@app-builder/models/scenario';
import { type Rule } from '@app-builder/models/scenario/workflow';
import { type DraggableProvided, type DraggableStateSnapshot } from '@hello-pangea/dnd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { ActionSelector } from './ActionSelector';
import { ConditionSelector } from './ConditionSelector';
import { useRule } from './RuleProvider';
import { useWorkflow } from './WorkflowProvider';

interface RuleProps {
  scenario: Scenario;
  rule: Rule;
  provided: DraggableProvided;
  snapshot: DraggableStateSnapshot;
}

export function WorkflowRule({ scenario, rule, provided, snapshot }: RuleProps) {
  const { t } = useTranslation(['common', 'workflows']);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editingRuleName, setEditingRuleName] = useState<string>('');

  const {
    rule: currentRule,
    isModified,
    updateRuleName,
    addCondition,
    updateCondition,
    updateAction,
    deleteCondition,
    saveRule,
    cancelChanges,
    hasValidationErrors,
  } = useRule();

  const {
    deleteRule,
    dataModel,
    triggerObjectType,
    workflowPermissions: { canEditWorkflows: canEdit },
  } = useWorkflow();

  const isRuleModified = isModified;
  const hasValidationErrorsForRule = hasValidationErrors();

  // Use the current rule from context, fallback to prop if not available
  const displayRule = currentRule || rule;

  const handleRenameClick = (event: React.MouseEvent, ruleId: string, currentName: string) => {
    event.stopPropagation();
    setEditingRuleId(ruleId);
    setEditingRuleName(currentName);
  };

  const handleNameChange = (newName: string) => {
    if (newName.trim() !== displayRule.name) {
      updateRuleName(newName.trim());
    }
  };

  const handleCancelRenaming = () => {
    setEditingRuleId(null);
    setEditingRuleName('');
  };

  return (
    <div className="flex flex-col items-stretch gap-md w-full">
      {/* Rule Container */}
      <div
        className={`w-full max-w-7xl mx-auto relative transition-all duration-200 ${
          snapshot.isDragging ? 'rotate-1 scale-105 z-50' : ''
        } ${isRuleModified ? 'drop-shadow-2xl' : ''}`}
      >
        {/* Conditions and Actions Boxes */}
        <div className="flex items-stretch w-full">
          <div className="flex flex-col relative min-w-0 w-[min(800px,60vw)]">
            {/* Unified bordered wrapper for title + content */}
            <div
              className={`flex-1 rounded-lg overflow-hidden border-2 bg-surface-card transition-all duration-200 ${
                snapshot.isDragging
                  ? 'border-purple-hover shadow-xl'
                  : isRuleModified
                    ? 'border-purple-hover shadow-xl ring-2 ring-purple-border'
                    : 'border-grey-border'
              }`}
            >
              {/* Rule title bar */}
              <div className="text-grey-primary font-semibold px-sm py-xs w-auto bg-purple-background-light flex items-center justify-between">
                {editingRuleId === displayRule.id ? (
                  <input
                    type="text"
                    value={editingRuleName}
                    onChange={(e) => {
                      const newValue = e.target.value;
                      setEditingRuleName(newValue);
                      // Trigger modification state on first keystroke
                      if (newValue.trim() !== displayRule.name) {
                        handleNameChange(newValue.trim());
                      }
                    }}
                    autoFocus
                    className="bg-surface-card font-semibold text-base w-2/3 min-w-0 px-xs py-2xs rounded-sm border-2 border-purple-hover outline-hidden focus:ring-2 focus:ring-purple-border transition-all"
                  />
                ) : !canEdit ? (
                  <span className="px-2xs py-0.5">{displayRule.name}</span>
                ) : (
                  <div className="group inline-flex items-center gap-xs">
                    <span
                      className="cursor-text hover:bg-surface-card hover:bg-opacity-20 px-2xs py-0.5 rounded-sm transition-colors"
                      onClick={(event) => handleRenameClick(event, displayRule.id, displayRule.name)}
                    >
                      {displayRule.name}
                    </span>
                    <Button
                      variant="secondary"
                      appearance="link"
                      type="button"
                      onClick={(event) => handleRenameClick(event, displayRule.id, displayRule.name)}
                      disabled={editingRuleId === displayRule.id}
                      className="opacity-0 group-hover:opacity-100 transition-all duration-200"
                    >
                      <Icon icon="edit" className="size-5 shrink-0" />
                    </Button>
                  </div>
                )}
                {canEdit ? (
                  <div className="flex items-center gap-sm">
                    <Button
                      variant="secondary"
                      size="small"
                      onClick={() => deleteRule(displayRule.id, displayRule.name)}
                      className="flex items-center hover:bg-red-background-light dark:hover:bg-red-disabled/30 text-red-primary hover:text-red-hover transition-colors duration-200"
                    >
                      <Icon icon="delete" className="size-5" />
                      {t('common:delete')}
                    </Button>
                  </div>
                ) : null}
              </div>
              <div className="bg-surface-card p-md transition-all duration-200 relative">
                {/* Drag Handle */}
                <div
                  className={`absolute start-0 top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-12 rounded-full cursor-grab active:cursor-grabbing transition-all duration-200 flex items-center justify-center ${
                    snapshot.isDragging ? 'bg-purple-hover shadow-lg' : 'bg-grey-disabled hover:bg-grey-placeholder'
                  } ${canEdit ? '' : 'invisible'}`}
                  {...provided.dragHandleProps}
                >
                  <Icon icon="drag" className="size-3 text-white" />
                </div>
                {/* Disables every picker inside: the backend needs SCENARIO_PUBLISH for any workflow write */}
                <fieldset disabled={!canEdit} className="contents">
                  <div className="bg-grey-background-light rounded-md p-xs overflow-x-auto w-full">
                    {displayRule.conditions?.length > 0 ? (
                      <div className="flex flex-col gap-sm relative whitespace-nowrap">
                        {displayRule.conditions.map((condition, conditionIndex: number) => {
                          return (
                            <div
                              key={condition.id || conditionIndex}
                              className="group flex items-center relative transition-all duration-200"
                            >
                              {/* Vertical line connecting conditions */}
                              {conditionIndex > 0 && (
                                <div className="absolute start-xl top-0 w-0.5 h-8 bg-grey-border -translate-y-4"></div>
                              )}
                              <div className="flex items-center gap-sm flex-1">
                                <div>
                                  <ConditionSelector
                                    scenario={scenario}
                                    condition={condition}
                                    isFirst={conditionIndex === 0}
                                    triggerObjectType={triggerObjectType}
                                    dataModel={dataModel}
                                    onChange={(updatedCondition) => {
                                      updateCondition(condition.id, updatedCondition);
                                    }}
                                  />
                                </div>
                                {canEdit ? (
                                  <Button
                                    variant="secondary"
                                    appearance="link"
                                    type="button"
                                    onClick={() => deleteCondition(condition.id)}
                                    className="opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all duration-200 hover:bg-red-background-light dark:hover:bg-red-disabled/30 text-red-primary hover:text-red-hover"
                                  >
                                    <Icon icon="delete" className="size-5 shrink-0" />
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <Callout variant="outlined">{t('workflows:rule.no_conditions.description')}</Callout>
                    )}
                    {canEdit ? (
                      <div className="mt-md flex items-center justify-between">
                        <ConditionSelector
                          scenario={scenario}
                          triggerObjectType={triggerObjectType}
                          dataModel={dataModel}
                          onChange={(newCondition) => addCondition(newCondition)}
                        />
                      </div>
                    ) : null}
                  </div>
                </fieldset>
              </div>
            </div>
          </div>

          {/* "Then" arrow + Actions Box — grouped so the arrow aligns to the action box center */}
          <div className="flex items-center self-center">
            <div className="w-28 h-0.5 bg-grey-disabled relative">
              <div className="absolute -end-0 top-1/2 -translate-y-1/2 w-0 h-0 border-t-4 border-b-4 border-l-8 border-transparent border-l-grey-disabled"></div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-grey-border px-md py-2xs rounded-sm z-10">
                <span className="text-sm font-bold text-white uppercase tracking-wide">{t('common:then')}</span>
              </div>
            </div>
          </div>

          {/* Actions Box */}
          <div
            className={`flex-none rounded-lg border-2 border-grey-border bg-surface-card p-md transition-all duration-200 w-auto max-w-full ${
              snapshot.isDragging
                ? 'border-purple-hover shadow-xl'
                : isRuleModified
                  ? 'border-purple-hover shadow-xl ring-2 ring-purple-border'
                  : 'border-grey-border'
            }`}
          >
            <fieldset disabled={!canEdit} className="contents">
              <div className="bg-grey-background-light rounded-md">
                <ActionSelector
                  scenario={scenario}
                  action={displayRule.actions?.[0]}
                  onChange={(action) => updateAction(action)}
                />
              </div>
            </fieldset>
          </div>
        </div>
        {isRuleModified && (
          <div className="mt-lg w-full flex justify-center gap-xl">
            <Button
              variant="secondary"
              appearance="stroked"
              onClick={() => {
                cancelChanges();
                handleCancelRenaming();
              }}
              className="shadow-xl ring-2 ring-purple-border"
            >
              <Icon icon="arrow-left" className="size-4" />
              {t('common:cancel')}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                saveRule();
                handleCancelRenaming();
              }}
              disabled={hasValidationErrorsForRule}
              className="shadow-xl ring-2 ring-purple-border min-w-44"
            >
              <Icon icon="checked" className="size-5" />
              {t('common:save')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
