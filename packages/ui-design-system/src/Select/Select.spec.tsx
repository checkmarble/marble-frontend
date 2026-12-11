import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { mockResizeObserver } from 'jsdom-testing-mocks';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { SelectV2 } from './Select';

mockResizeObserver();

const fruits = ['apple', 'banana', 'blueberry', 'grapes', 'pineapple'];

describe('Select', () => {
  it('shows overflowing selections in a popover without opening the options', async () => {
    render(
      <SelectV2
        multiple
        placeholder="Select tags"
        value={['apple', 'banana', 'blueberry']}
        onChange={vi.fn()}
        options={fruits.map((fruit) => ({ label: fruit, value: fruit }))}
      />,
    );

    const combobox = screen.getByRole('combobox', { name: 'apple, banana, blueberry' });
    await userEvent.click(within(combobox).getByText('+2'));

    const overflow = screen.getByRole('dialog');
    expect(within(overflow).getByText('banana')).toBeVisible();
    expect(within(overflow).getByText('blueberry')).toBeVisible();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('should render successfully', async () => {
    const mockedOnValueChanged = vi.fn();
    function TestSelect() {
      const [value, setValue] = useState('');

      return (
        <SelectV2
          placeholder="Select a value..."
          value={value}
          onChange={(nextValue) => {
            setValue(nextValue);
            mockedOnValueChanged(nextValue);
          }}
          options={fruits.map((fruit) => ({
            label: fruit,
            value: fruit,
          }))}
        />
      );
    }

    render(<TestSelect />);

    const combobox = screen.getByRole('combobox', { name: 'Select a value...' });

    expect(within(combobox).getByText('Select a value...')).toBeInTheDocument();

    await userEvent.click(combobox);

    fruits.forEach((fruit) => expect(screen.getByText(fruit)).toBeInTheDocument());
    await userEvent.click(screen.getByText('apple'));

    expect(screen.getByRole('combobox', { name: 'apple' })).toBeInTheDocument();
    expect(mockedOnValueChanged).toHaveBeenCalledWith('apple');
  });

  it('passes its ref to the trigger button', () => {
    const ref = createRef<HTMLButtonElement>();

    render(
      <SelectV2
        ref={ref}
        placeholder="Select a value..."
        value=""
        onChange={vi.fn()}
        options={fruits.map((fruit) => ({ label: fruit, value: fruit }))}
      />,
    );

    expect(ref.current).toBe(screen.getByRole('combobox', { name: 'Select a value...' }));
  });

  it('does not select disabled options', async () => {
    const onChange = vi.fn();

    render(
      <SelectV2
        placeholder="Select a value..."
        value=""
        onChange={onChange}
        options={[
          { label: 'Available', value: 'available' },
          { label: 'Unavailable', value: 'unavailable', disabled: true },
        ]}
      />,
    );

    await userEvent.click(screen.getByRole('combobox', { name: 'Select a value...' }));

    expect(screen.getByRole('option', { name: 'Unavailable' })).toHaveAttribute('data-disabled');
    await userEvent.click(screen.getByRole('option', { name: 'Unavailable' }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('supports searchable filtering, option separators, id, and error state', async () => {
    const onChange = vi.fn();

    render(
      <SelectV2
        id="country-select"
        hasError
        searchable
        searchPlaceholder="Search options"
        placeholder="Select a value..."
        value=""
        onChange={onChange}
        options={[
          { label: 'FR · France', value: 'FR', rowValue: 'FR · France' },
          { label: 'BE · Belgium', value: 'BE', rowValue: 'BE · Belgium' },
          { label: 'XX · Unknown', value: 'XX', rowValue: 'XX · Unknown', separated: true },
        ]}
      />,
    );

    const combobox = screen.getByRole('combobox', { name: 'Select a value...' });
    expect(combobox).toHaveAttribute('id', 'country-select');
    expect(combobox).toHaveAttribute('aria-invalid', 'true');

    await userEvent.click(combobox);
    expect(screen.getByRole('separator')).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText('Search options'), 'France');
    expect(screen.getByRole('option', { name: 'FR · France' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'BE · Belgium' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('option', { name: 'FR · France' }));
    expect(onChange).toHaveBeenCalledWith('FR');
  });
});
