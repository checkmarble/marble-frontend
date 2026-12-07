import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Input, NumberInput } from './Input';

describe('Input', () => {
  it('should be editable', async () => {
    render(<Input aria-label="input" placeholder="placeholder" />);

    const input = screen.getByPlaceholderText('placeholder');
    expect(input).toBeInTheDocument();

    await userEvent.type(input, 'input text');
    expect(input).toHaveValue('input text');
  });

  it('passes its ref to the input element', () => {
    const ref = createRef<HTMLInputElement>();

    render(<Input ref={ref} aria-label="input" />);

    expect(ref.current).toBe(screen.getByLabelText('input'));
  });
});

describe('NumberInput', () => {
  it('formats negative values with formatNumber instead of a manual minus prefix', () => {
    const onChange = vi.fn();
    render(<NumberInput aria-label="number input" value={-12} onChange={onChange} />);

    expect(screen.getByLabelText('number input')).toHaveValue('-12');
  });

  it('forces LTR so the minus sign stays on the left in RTL layouts', () => {
    const onChange = vi.fn();
    render(<NumberInput aria-label="number input" value={-12} onChange={onChange} />);

    expect(screen.getByLabelText('number input')).toHaveAttribute('dir', 'ltr');
  });

  it('shows a plus or minus icon for the value sign when requested', () => {
    const onChange = vi.fn();
    const { rerender } = render(<NumberInput aria-label="number input" value={12} onChange={onChange} forceSign />);

    expect(screen.getByLabelText('number input')).toHaveValue('12');
    expect(screen.getByRole('img', { name: '+' })).toBeInTheDocument();

    rerender(<NumberInput aria-label="number input" value={-12} onChange={onChange} forceSign />);
    expect(screen.getByLabelText('number input')).toHaveValue('12');
    expect(screen.getByRole('img', { name: '-' })).toBeInTheDocument();

    rerender(<NumberInput aria-label="number input" value={0} onChange={onChange} forceSign />);
    expect(screen.getByLabelText('number input')).toHaveValue('0');
    expect(screen.queryByRole('img', { name: '+' })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: '-' })).not.toBeInTheDocument();
  });

  it('updates the sign icon when + or - is typed', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    function ControlledNumberInput() {
      const [value, setValue] = useState(12);
      return (
        <NumberInput
          aria-label="number input"
          value={value}
          onChange={(nextValue) => {
            onChange(nextValue);
            setValue(nextValue);
          }}
          forceSign
        />
      );
    }
    render(<ControlledNumberInput />);
    const input = screen.getByLabelText('number input');

    await user.type(input, '-');

    expect(onChange).toHaveBeenCalledWith(-12);
    expect(input).toHaveValue('12');
    expect(screen.getByRole('img', { name: '-' })).toBeInTheDocument();

    await user.type(input, '+');

    expect(onChange).toHaveBeenCalledWith(12);
    expect(input).toHaveValue('12');
    expect(screen.getByRole('img', { name: '+' })).toBeInTheDocument();
  });

  it('shows an empty sign placeholder for 0 until a non-zero value is entered', async () => {
    const user = userEvent.setup();
    function ControlledNumberInput() {
      const [value, setValue] = useState(0);
      return <NumberInput aria-label="number input" value={value} onChange={setValue} forceSign />;
    }
    render(<ControlledNumberInput />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('number input'), '-');

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByLabelText('number input')).toHaveValue('0');

    await user.type(screen.getByLabelText('number input'), '{backspace}5');

    expect(screen.getByRole('img', { name: '-' })).toBeInTheDocument();
    expect(screen.getByLabelText('number input')).toHaveValue('5');
  });

  it('applies a pasted sign to the icon and value', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<NumberInput aria-label="number input" value={12} onChange={onChange} forceSign />);
    const input = screen.getByLabelText('number input');

    await user.clear(input);
    await user.paste('-8');

    expect(onChange).toHaveBeenCalledWith(-8);
    expect(input).toHaveValue('8');
    expect(screen.getByRole('img', { name: '-' })).toBeInTheDocument();
  });

  it('keeps as many fractional digits as decimalPrecision allows', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<NumberInput aria-label="number input" value={1.5} onChange={onChange} />);

    expect(screen.getByLabelText('number input')).toHaveValue('2');

    rerender(<NumberInput aria-label="number input" value={1.256} onChange={onChange} decimalPrecision={2} />);
    expect(screen.getByLabelText('number input')).toHaveValue('1.26');

    rerender(<NumberInput aria-label="number input" value={1.5} onChange={onChange} decimalPrecision={12} />);
    expect(screen.getByLabelText('number input')).toHaveValue('1.5');

    function ControlledNumberInput() {
      const [value, setValue] = useState(0);
      return (
        <NumberInput
          aria-label="decimal input"
          value={value}
          decimalPrecision={2}
          onChange={(nextValue) => {
            onChange(nextValue);
            setValue(nextValue);
          }}
        />
      );
    }
    render(<ControlledNumberInput />);
    const input = screen.getByLabelText('decimal input');
    await user.clear(input);
    await user.type(input, '1.25');

    expect(onChange).toHaveBeenLastCalledWith(1.25);
    expect(input).toHaveValue('1.25');

    await user.type(input, '6');

    expect(onChange).toHaveBeenLastCalledWith(1.26);
    expect(input).toHaveValue('1.26');
  });

  it('uses the first matching threshold color and falls back to the default color', () => {
    const onChange = vi.fn();
    const colorByValue = {
      thresholds: [
        { comparison: '>' as const, threshold: 0, color: 'green' as const },
        { comparison: '<' as const, threshold: 0, color: 'red' as const },
      ],
      defaultColor: 'primary' as const,
    };
    const { rerender } = render(
      <NumberInput aria-label="number input" value={12} onChange={onChange} colorByValue={colorByValue} />,
    );

    expect(screen.getByLabelText('number input')).toHaveClass('text-green-primary');

    rerender(<NumberInput aria-label="number input" value={-12} onChange={onChange} colorByValue={colorByValue} />);
    expect(screen.getByLabelText('number input')).toHaveClass('text-red-primary');

    rerender(<NumberInput aria-label="number input" value={0} onChange={onChange} colorByValue={colorByValue} />);
    expect(screen.getByLabelText('number input')).toHaveClass('text-grey-primary');
  });

  it('renders null as empty and reports a cleared field as null only when nullable', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<NumberInput aria-label="number input" value={12} onChange={onChange} nullable />);
    const input = screen.getByLabelText('number input');

    rerender(<NumberInput aria-label="number input" value={null} onChange={onChange} nullable />);
    expect(input).toHaveValue('');

    rerender(<NumberInput aria-label="number input" value={12} onChange={onChange} nullable />);
    await user.clear(input);
    expect(onChange).toHaveBeenLastCalledWith(null);

    onChange.mockClear();
    rerender(<NumberInput aria-label="number input" value={7} onChange={onChange} />);
    expect(input).toHaveValue('7');
    await user.clear(input);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('ignores text that is not a number when nullable', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<NumberInput aria-label="number input" value={null} onChange={onChange} nullable />);
    const input = screen.getByLabelText('number input');

    await user.type(input, 'abc');

    expect(input).toHaveValue('');
    expect(onChange).not.toHaveBeenCalled();
  });
});
