import { type DataModel, type DataType, type IdLessAstNode, type TableModel } from '@app-builder/models';
import { type ConstantAstNode, isConstant } from '@app-builder/models/astNode/constant';
import { isDataAccessorAstNode } from '@app-builder/models/astNode/data-accessor';
import { isIpHasFlag } from '@app-builder/models/astNode/ip';
import { isIsMultipleOf } from '@app-builder/models/astNode/multiple-of';
import {
  isFuzzyMatchComparator,
  isStringConcatAstNode,
  isStringTemplateAstNode,
} from '@app-builder/models/astNode/strings';
import { isTimeAdd, isTimeNow, isTimestampExtract } from '@app-builder/models/astNode/time';
import { isValueSwitchAstNode } from '@app-builder/models/astNode/value-switch';
import { dateTimeDataTypeSchema } from '@app-builder/utils/schema/dataTypeSchema';
import * as R from 'remeda';
import { getDataAccessorAstNodeField } from './getDataAccessorAstNodeField';

export function getAstNodeDataType(
  astNode: IdLessAstNode,
  context: {
    triggerObjectTable: TableModel;
    dataModel: DataModel;
  },
): DataType {
  if (isConstant(astNode)) {
    return getConstantAstNodeDataType(astNode);
  }

  if (isDataAccessorAstNode(astNode)) {
    const field = getDataAccessorAstNodeField(astNode, context);
    return field.dataType;
  }

  if (isStringTemplateAstNode(astNode) || isStringConcatAstNode(astNode)) {
    return 'String';
  }

  if (isFuzzyMatchComparator(astNode) || isIsMultipleOf(astNode)) {
    return 'Bool';
  }

  if (isTimestampExtract(astNode)) {
    return 'Int';
  }

  if (isTimeNow(astNode) || isTimeAdd(astNode)) {
    return 'Timestamp';
  }

  if (isIpHasFlag(astNode)) {
    return 'Bool';
  }

  if (isValueSwitchAstNode(astNode)) {
    const values = [
      astNode.namedChildren.fallback.constant,
      ...astNode.children.map((child) => child.children[1]?.constant),
    ];
    return values.every((value) => typeof value === 'number' && Number.isInteger(value)) ? 'Int' : 'Float';
  }

  return 'unknown';
}

export function getConstantAstNodeDataType(astNode: IdLessAstNode<ConstantAstNode>) {
  const { constant } = astNode;
  if (R.isString(constant)) {
    const parsedConstant = dateTimeDataTypeSchema.safeParse(constant);
    if (parsedConstant.success) {
      return 'Timestamp';
    }
    return 'String';
  }

  if (R.isNumber(constant)) {
    return Number.isInteger(constant) ? 'Int' : 'Float';
  }

  if (R.isBoolean(constant)) {
    return 'Bool';
  }

  if (R.isArray(constant)) {
    if (constant.every(R.isString)) return 'String[]';
    if (constant.every(R.isNumber)) {
      return constant.every(Number.isInteger) ? 'Int[]' : 'Float[]';
    }
    if (constant.every(R.isBoolean)) return 'Bool[]';
  }

  return 'unknown';
}
