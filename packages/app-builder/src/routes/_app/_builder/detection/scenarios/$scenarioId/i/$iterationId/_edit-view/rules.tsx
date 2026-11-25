import { RulesPage } from '@app-builder/components/Scenario/Rules/RulesPage';
import {
  useDerivedIterationRuleGroupsData,
  useDetectionScenarioData,
  useDetectionScenarioIterationData,
} from '@app-builder/hooks/routes-layout-data';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { hasAiRuleBuildingEntitlement, hasNameRecognitionEntitlement } from '@app-builder/services/entitlements';
import { useParam } from '@app-builder/utils/short-uuid';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const rulesLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function rulesLoader({ context }) {
    const { entitlements } = context;

    return {
      sanctionsEntitlement: entitlements.sanctions,
      hasAiRuleBuildingEntitlement: hasAiRuleBuildingEntitlement(entitlements),
      hasNameRecognitionEntitlement: hasNameRecognitionEntitlement(entitlements),
    };
  });

export const Route = createFileRoute('/_app/_builder/detection/scenarios/$scenarioId/i/$iterationId/_edit-view/rules')({
  loader: () => rulesLoader(),
  component: PageComponent,
});

function PageComponent() {
  const router = useRouter();
  const iterationId = useParam('iterationId');
  const { editorMode, rulesList, screeningsConfigs, scenarioValidation } = useDetectionScenarioIterationData();
  const { currentScenario } = useDetectionScenarioData();
  const { hasAiRuleBuildingEntitlement, sanctionsEntitlement, hasNameRecognitionEntitlement } = Route.useLoaderData();
  const ruleGroups = useDerivedIterationRuleGroupsData();

  const handleRuleEditSuccess = async () => {
    await router.invalidate();
  };

  return (
    <RulesPage
      scenario={currentScenario}
      iterationId={iterationId}
      screeningConfigs={screeningsConfigs}
      scenarioValidation={scenarioValidation}
      editorMode={editorMode}
      list={rulesList}
      ruleGroups={ruleGroups}
      sanctionsEntitlement={sanctionsEntitlement}
      isAiRuleDescriptionEnabled={hasAiRuleBuildingEntitlement}
      hasNameRecognitionEntitlement={hasNameRecognitionEntitlement}
      onRuleEditSuccess={handleRuleEditSuccess}
    />
  );
}
