import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import DatePicker from './DatePicker';

function openPicker(name = 'datePlaceInService') {
  const trigger = document.querySelector(`button[name="${name}"]`);
  if (!trigger) throw new Error(`no date picker named ${name}`);
  fireEvent.click(trigger);
  return screen.getByRole('dialog', { name: 'Choose date' });
}

describe('DatePicker', () => {
  it('shows the placeholder when empty and the display date plus ISO value when set', () => {
    const { rerender } = render(<DatePicker name="datePlaceInService" value="" onChange={() => {}} />);

    expect(screen.getByRole('button', { name: /Pick a date/ })).toBeInTheDocument();

    rerender(<DatePicker name="datePlaceInService" value="2026-01-15" onChange={() => {}} />);
    expect(screen.getByRole('button', { name: /15 Jan 2026/ })).toBeInTheDocument();
    expect(screen.getByText('2026-01-15')).toBeInTheDocument();
  });

  it('emits YYYY-MM-DD after navigating with the month/year dropdowns', () => {
    const onChange = vi.fn();
    render(<DatePicker name="datePlaceInService" value="" onChange={onChange} />);

    const dialog = openPicker();
    fireEvent.change(within(dialog).getByLabelText('Month'), { target: { value: '0' } });
    fireEvent.change(within(dialog).getByLabelText('Year'), { target: { value: '2026' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '15 January 2026' }));

    expect(onChange).toHaveBeenCalledWith('2026-01-15');
    expect(screen.queryByRole('dialog', { name: 'Choose date' })).not.toBeInTheDocument();
  });

  it('clears the value from the panel Clear button', () => {
    const onChange = vi.fn();
    render(<DatePicker name="datePlaceInService" value="2026-01-15" onChange={onChange} />);

    const dialog = openPicker();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear' }));

    expect(onChange).toHaveBeenCalledWith('');
  });

  it('stays closed and disabled when the disabled prop is set', () => {
    const onChange = vi.fn();
    render(<DatePicker name="verificationDate" value="" onChange={onChange} disabled />);

    const trigger = document.querySelector('button[name="verificationDate"]');
    expect(trigger).toBeDisabled();
    fireEvent.click(trigger as HTMLButtonElement);

    expect(screen.queryByRole('dialog', { name: 'Choose date' })).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('marks the trigger invalid for form validation styling', () => {
    render(
      <DatePicker
        name="datePlaceInService"
        value=""
        onChange={() => {}}
        invalid
        describedBy="asset-datePlaceInService-error"
      />
    );

    const trigger = document.querySelector('button[name="datePlaceInService"]');
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveAttribute('aria-describedby', 'asset-datePlaceInService-error');
  });
});
