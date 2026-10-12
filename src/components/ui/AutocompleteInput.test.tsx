import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import AutocompleteInput from './AutocompleteInput';

const OPTIONS = ['PT Raja Prima', 'PT Raja Sekunder', 'Electronics'];

function renderControlled(initial = '') {
  const onChange = vi.fn();
  function Harness() {
    const [value, setValue] = useState(initial);
    return (
      <AutocompleteInput
        name="subsidiary"
        value={value}
        onChange={e => {
          onChange(e.target.value);
          setValue(e.target.value);
        }}
        options={OPTIONS}
      />
    );
  }
  render(<Harness />);
  return { onChange };
}

const input = () => screen.getByRole('textbox', { name: '' }) as HTMLInputElement;
const textbox = () => document.querySelector('input[name="subsidiary"]') as HTMLInputElement;

beforeEach(() => vi.clearAllMocks());

describe('AutocompleteInput — Fase 4 keyboard + ARIA', () => {
  it('exposes listbox semantics without changing the textbox role or the onChange API', () => {
    renderControlled();
    fireEvent.focus(textbox());

    const box = screen.getByRole('listbox');
    expect(box).toHaveAttribute('aria-label', 'subsidiary suggestions');
    expect(screen.getAllByRole('option')).toHaveLength(OPTIONS.length);
    expect(textbox()).toHaveAttribute('aria-expanded', 'true');
    expect(textbox()).toHaveAttribute('aria-autocomplete', 'list');
    expect(textbox()).toHaveAttribute('aria-controls', box.id);
    expect(input).toBeDefined();
  });

  it('moves the active option with ArrowDown/ArrowUp and picks it with Enter', () => {
    const { onChange } = renderControlled();
    const box = textbox();
    fireEvent.focus(box);

    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(box.getAttribute('aria-activedescendant')).toContain('-option-0');

    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(box.getAttribute('aria-activedescendant')).toContain('-option-1');

    fireEvent.keyDown(box, { key: 'ArrowUp' });
    expect(box.getAttribute('aria-activedescendant')).toContain('-option-0');

    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith(OPTIONS[0]);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(box.value).toBe(OPTIONS[0]);
  });

  it('closes on Escape without bubbling it (so a modal would stay open)', () => {
    renderControlled();
    const box = textbox();
    fireEvent.focus(box);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    const onKeyDown = vi.fn();
    document.addEventListener('keydown', onKeyDown);
    fireEvent.keyDown(box, { key: 'Escape' });
    document.removeEventListener('keydown', onKeyDown);

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onKeyDown).not.toHaveBeenCalled();
  });

  it('filters while typing and selects the filtered option with the keyboard', () => {
    const { onChange } = renderControlled();
    const box = textbox();

    fireEvent.change(box, { target: { value: 'sekunder' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);

    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('PT Raja Sekunder');
  });

  it('selects with the mouse and keeps the single-tab-stop toggle', () => {
    const { onChange } = renderControlled();
    const box = textbox();
    fireEvent.focus(box);

    fireEvent.click(screen.getByText('Electronics'));
    expect(onChange).toHaveBeenCalledWith('Electronics');
    expect(screen.getByLabelText('Toggle subsidiary options')).toHaveAttribute('tabindex', '-1');
  });

  it('wraps around at both ends of the list', () => {
    renderControlled();
    const box = textbox();
    fireEvent.focus(box);

    fireEvent.keyDown(box, { key: 'ArrowUp' });
    expect(box.getAttribute('aria-activedescendant')).toContain('-option-2');

    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(box.getAttribute('aria-activedescendant')).toContain('-option-0');
  });

  it('jumps to the first and last option with Home and End', () => {
    renderControlled();
    const box = textbox();
    fireEvent.focus(box);

    fireEvent.keyDown(box, { key: 'End' });
    expect(box.getAttribute('aria-activedescendant')).toContain('-option-2');

    fireEvent.keyDown(box, { key: 'Home' });
    expect(box.getAttribute('aria-activedescendant')).toContain('-option-0');
  });

  it('closes the list on Tab so focus can move on', () => {
    renderControlled();
    const box = textbox();
    fireEvent.focus(box);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.keyDown(box, { key: 'Tab' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
