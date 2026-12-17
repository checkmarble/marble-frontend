import {
  type ScenarioIterationDto,
  type ScenarioIterationWithBodyDto,
  type UpdateScenarioIterationBody as UpdateScenarioIterationBodyDto,
} from 'marble-api';

import { type AstNode, adaptAstNode, adaptNodeDto } from '../astNode/ast-node';
import { adaptScreeningConfig, type ScreeningConfig } from '../screening-config';
import { adaptUserRef, type UserRef } from '../user';
import { adaptScenarioIterationRule, type ScenarioIterationRule } from './iteration-rule';

interface ScenarioIterationSummary {
  id: string;
  scenarioId: string;
  version: number | null;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  /** Null on drafts and on versions committed without a note. */
  versionNote: string | null;
  /** Null on drafts and on versions committed before commit dates were recorded. */
  committedAt: string | null;
  /** Null on drafts, on old versions and on commits made with an API key. */
  committedBy: UserRef | null;
}

export interface ScenarioIterationWithoutRules extends ScenarioIterationSummary {
  scoreReviewThreshold?: number;
  scoreBlockAndReviewThreshold?: number;
  scoreDeclineThreshold?: number;
  schedule?: string;
  trigger: AstNode | null;
  screeningConfigs: ScreeningConfig[];
}

export type ScenarioIteration = ScenarioIterationWithoutRules & {
  rules: ScenarioIterationRule[];
};

export interface ScenarioIterationWithType extends ScenarioIteration {
  type: 'draft' | 'version' | 'live version';
}

export interface ScenarioIterationSummaryWithType extends ScenarioIterationSummary {
  type: 'draft' | 'version' | 'live version';
}

export function adaptScenarioIterationSummaryWithType(
  scenarioIteration: ScenarioIterationSummary,
  liveVersionId?: string,
): ScenarioIterationSummaryWithType {
  return {
    ...scenarioIteration,
    type: scenarioIteration.id === liveVersionId ? 'live version' : scenarioIteration.version ? 'version' : 'draft',
  };
}

export interface UpdateScenarioIterationBody {
  triggerConditionAstExpression?: AstNode | null;
  scoreReviewThreshold?: number;
  scoreBlockAndReviewThreshold?: number;
  scoreDeclineThreshold?: number;
  schedule?: string;
}

export function adaptUpdateScenarioIterationBody(input: UpdateScenarioIterationBody): UpdateScenarioIterationBodyDto {
  return {
    body: {
      trigger_condition_ast_expression: input.triggerConditionAstExpression
        ? adaptNodeDto(input.triggerConditionAstExpression)
        : null,
      score_review_threshold: input.scoreReviewThreshold,
      score_block_and_review_threshold: input.scoreBlockAndReviewThreshold,
      score_decline_threshold: input.scoreDeclineThreshold,
      schedule: input.schedule,
    },
  };
}

export function adaptScenarioIteration(scenarioIterationWithBody: ScenarioIterationWithBodyDto): ScenarioIteration {
  const triggerDto = scenarioIterationWithBody.body.trigger_condition_ast_expression;
  const configsDto = scenarioIterationWithBody.body.screening_configs;

  return {
    id: scenarioIterationWithBody.id,
    scenarioId: scenarioIterationWithBody.scenario_id,
    version: scenarioIterationWithBody.version,
    createdAt: scenarioIterationWithBody.created_at,
    updatedAt: scenarioIterationWithBody.updated_at,
    archived: scenarioIterationWithBody.archived,
    versionNote: scenarioIterationWithBody.version_note,
    committedAt: scenarioIterationWithBody.committed_at,
    committedBy: adaptUserRef(scenarioIterationWithBody.committed_by),
    scoreReviewThreshold: scenarioIterationWithBody.body.score_review_threshold,
    scoreBlockAndReviewThreshold: scenarioIterationWithBody.body.score_block_and_review_threshold,
    scoreDeclineThreshold: scenarioIterationWithBody.body.score_decline_threshold,
    rules: scenarioIterationWithBody.body.rules.map(adaptScenarioIterationRule),
    schedule: scenarioIterationWithBody.body.schedule,
    trigger: triggerDto ? adaptAstNode(triggerDto) : null,
    screeningConfigs: configsDto?.map(adaptScreeningConfig) ?? [],
  };
}

export function adaptScenarioIterationWithoutRules(
  scenarioIterationWithBody: ScenarioIterationWithBodyDto,
): ScenarioIterationWithoutRules {
  const triggerDto = scenarioIterationWithBody.body.trigger_condition_ast_expression;
  const configsDto = scenarioIterationWithBody.body.screening_configs;
  return {
    id: scenarioIterationWithBody.id,
    scenarioId: scenarioIterationWithBody.scenario_id,
    version: scenarioIterationWithBody.version,
    createdAt: scenarioIterationWithBody.created_at,
    updatedAt: scenarioIterationWithBody.updated_at,
    archived: scenarioIterationWithBody.archived,
    versionNote: scenarioIterationWithBody.version_note,
    committedAt: scenarioIterationWithBody.committed_at,
    committedBy: adaptUserRef(scenarioIterationWithBody.committed_by),
    scoreReviewThreshold: scenarioIterationWithBody.body.score_review_threshold,
    scoreBlockAndReviewThreshold: scenarioIterationWithBody.body.score_block_and_review_threshold,
    scoreDeclineThreshold: scenarioIterationWithBody.body.score_decline_threshold,
    schedule: scenarioIterationWithBody.body.schedule,
    trigger: triggerDto ? adaptAstNode(triggerDto) : null,
    screeningConfigs: configsDto?.map(adaptScreeningConfig) ?? [],
  };
}

export function adaptScenarioIterationSummary(dto: ScenarioIterationDto): ScenarioIterationSummary {
  return {
    id: dto.id,
    scenarioId: dto.scenario_id,
    version: dto.version,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
    archived: dto.archived,
    versionNote: dto.version_note,
    committedAt: dto.committed_at,
    committedBy: adaptUserRef(dto.committed_by),
  };
}
