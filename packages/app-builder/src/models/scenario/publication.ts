import {
  type CreateScenarioPublicationBody as CreateScenarioPublicationBodyDto,
  type PublicationAction,
  type ScenarioPublication as ScenarioPublicationDto,
  type ScenarioPublicationStatusDto,
} from 'marble-api';

import { adaptUserRef, type UserRef } from '../user';

export interface ScenarioPublication {
  id: string;
  createdAt: string;
  scenarioIterationId: string;
  publicationAction: PublicationAction;
  /** Null on publications made with an API key or before publication authors were recorded. */
  publishedBy: UserRef | null;
}

/**
 * Adapts a publication, or returns `null` for a `prepare` action: the backend lists the
 * preparation of a version along with its publications, but preparing makes nothing live.
 */
export function adaptScenarioPublication(dto: ScenarioPublicationDto): ScenarioPublication | null {
  if (dto.publication_action === 'prepare') return null;
  return {
    id: dto.id,
    createdAt: dto.created_at,
    scenarioIterationId: dto.scenario_iteration_id,
    publicationAction: dto.publication_action,
    publishedBy: adaptUserRef(dto.published_by),
  };
}

export interface ScenarioPublicationStatus {
  status: 'required' | 'ready_to_activate';
  serviceStatus: 'available' | 'occupied';
}

export function adaptScenarioPublicationStatus(dto: ScenarioPublicationStatusDto): ScenarioPublicationStatus {
  return {
    status: dto.preparation_status,
    serviceStatus: dto.preparation_service_status,
  };
}

export interface CreateScenarioPublicationBody {
  publicationAction: 'publish' | 'unpublish';
  scenarioIterationId: string;
}

export function adaptCreateScenarioPublicationBodyDto(
  body: CreateScenarioPublicationBody,
): CreateScenarioPublicationBodyDto {
  return {
    publication_action: body.publicationAction,
    scenario_iteration_id: body.scenarioIterationId,
  };
}

/**
 * The error thrown when a scenario iteration validation fails.
 */
export class ValidationError extends Error {}
/**
 * The error thrown when a scenario iteration to be activated requires preparation.
 */
export class PreparationIsRequiredError extends Error {}
/**
 * The error thrown when a scenario iteration to be activated is a draft.
 */
export class IsDraftError extends Error {}
/**
 * The error thrown when the preparation service is occupied.
 */
export class PreparationServiceOccupied extends Error {}
