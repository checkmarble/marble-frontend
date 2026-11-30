import { getAstNodeDataType } from '@app-builder/services/ast-node/getAstNodeDataType';
import { getAstNodeOperandType } from '@app-builder/services/ast-node/getAstNodeOperandType';
import { describe, expect, it } from 'vitest';
import { type TableModel } from '../data-model';
import { NewUndefinedAstNode } from './ast-node';
import { getStringConcatSeparator, NewStringConcatAstNode, setStringConcatSeparator } from './strings';

describe('StringConcat separator', () => {
  it('reads an absent separator as the space the backend falls back to', () => {
    expect(getStringConcatSeparator(NewStringConcatAstNode([], { withSeparator: true }))).toBe(' ');
    expect(getStringConcatSeparator(NewStringConcatAstNode([]))).toBe('');
  });

  it('disables with_separator for an empty separator', () => {
    const node = NewStringConcatAstNode([], { withSeparator: true });
    setStringConcatSeparator(node, '');
    expect(node.namedChildren.with_separator?.constant).toBe(false);
    expect(node.namedChildren.separator?.constant).toBe('');
    expect(getStringConcatSeparator(node)).toBe('');

    setStringConcatSeparator(node, '-');
    expect(node.namedChildren.with_separator?.constant).toBe(true);
    expect(getStringConcatSeparator(node)).toBe('-');
  });
});

// FuzzyMatch picks FuzzyMatch over FuzzyMatchAnyOf from the 'String' data type, and the operand menu
// only excludes String functions (no concat inside a concat) when the node is a 'Function'.
it('types a StringConcat as a String function', () => {
  const node = NewStringConcatAstNode([NewUndefinedAstNode(), NewUndefinedAstNode()]);
  expect(getAstNodeDataType(node, { triggerObjectTable: {} as TableModel, dataModel: [] })).toBe('String');
  expect(getAstNodeOperandType(node, {})).toBe('Function');
});
