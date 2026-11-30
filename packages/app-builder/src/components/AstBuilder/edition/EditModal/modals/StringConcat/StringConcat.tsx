import { Callout } from '@app-builder/components/Callout';
import { NewUndefinedAstNode } from '@app-builder/models';
import { isKnownOperandAstNode } from '@app-builder/models/astNode/builder-ast-node';
import {
  getStringConcatSeparator,
  type StringConcatAstNode,
  setStringConcatSeparator,
} from '@app-builder/models/astNode/strings';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { EditionAstBuilderOperand } from '../../../EditionOperand';
import { EditionEvaluationErrors } from '../../../EvaluationErrors';
import { getValidationStatus } from '../../../helpers';
import { AstBuilderNodeSharpFactory } from '../../../node-store';
import { OperandEditModalContainer } from '../../Container';
import { type OperandEditModalProps } from '../../EditModal';

export function EditStringConcat(props: Omit<OperandEditModalProps, 'node'>) {
  const { t } = useTranslation(['scenarios']);
  const nodeSharp = AstBuilderNodeSharpFactory.useSharp();
  const node = nodeSharp.select((s) => s.node as StringConcatAstNode);
  const evaluation = nodeSharp.select((s) => s.validation);

  return (
    <OperandEditModalContainer {...props} title={t('scenarios:edit_string_concat.title')} size="medium">
      <Callout variant="outlined">
        <Modal.Description className="whitespace-pre-wrap">
          {t('scenarios:edit_string_concat.description')}
        </Modal.Description>
      </Callout>
      <div className="flex flex-col gap-sm">
        {node.children.map((child, index) => (
          <div key={child.id} className="flex items-center gap-2xs">
            <Button
              mode="icon"
              variant="secondary"
              appearance="link"
              aria-label={t('scenarios:edit_sanction.remove_operand')}
              disabled={node.children.length <= 2}
              onClick={() => {
                node.children.splice(index, 1);
                nodeSharp.actions.validate();
              }}
            >
              <Icon icon="cross" className="size-4" />
            </Button>
            <EditionAstBuilderOperand
              node={child}
              optionsDataType={['String']}
              coerceDataType={['String']}
              excludeFunctionsType={['String']}
              validationStatus={getValidationStatus(evaluation, child.id)}
              onChange={(newNode) => {
                if (isKnownOperandAstNode(newNode)) {
                  node.children[index] = newNode;
                  nodeSharp.actions.validate();
                }
              }}
            />
          </div>
        ))}
        <Button
          variant="secondary"
          className="self-start"
          onClick={() => {
            node.children.push(NewUndefinedAstNode());
            nodeSharp.actions.validate();
          }}
        >
          <Icon icon="plus" className="size-4" />
          {t('scenarios:edit_string_concat.add_operand')}
        </Button>
        <label className="flex items-center gap-sm">
          {t('scenarios:edit_string_concat.separator')}
          <Input
            className="w-24"
            inputClassName="font-mono"
            value={getStringConcatSeparator(node)}
            onChange={(e) => setStringConcatSeparator(node, e.target.value)}
          />
        </label>
        <EditionEvaluationErrors id={node.id} filterOut={['FUNCTION_ERROR']} />
      </div>
    </OperandEditModalContainer>
  );
}
