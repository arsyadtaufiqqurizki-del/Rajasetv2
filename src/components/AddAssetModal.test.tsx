import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AddAssetModal from './AddAssetModal';

// Characterization tests — Step 0 of "refactoring v2.md". These pin the CURRENT
// behaviour of AddAssetModal before Step 2 (extract lib/assetRules + money.formatCostInput),
// Step 5 (ui/FormModal) and Step 6 (merge with EditAssetModal) start moving the code.
// Nothing here asserts what the behaviour *should* be — only what it is today.
//
// Fields are filled with fireEvent.change rather than userEvent.type for speed —
// this modal has 16 of them. The "typing" block at the bottom covers real keystrokes.

const mockAddAsset = vi.fn();
const mockSetIsAddModalOpen = vi.fn();

vi.mock('../contexts/AssetContext', () => ({
  useAsset: () => ({
    isAddModalOpen: true,
    setIsAddModalOpen: mockSetIsAddModalOpen,
    addAsset: mockAddAsset,
    subsidiaries: ['PT Raja Prima'],
    categories1: ['Electronics'],
    categories2: ['HQ'],
    itemStatuses: ['Asset'],
  }),
}));

/** Inputs have no htmlFor/id wiring, so name= is the only stable handle. */
function field(name: string): HTMLInputElement {
  const el = document.querySelector(`input[name="${name}"]`);
  if (!el) throw new Error(`no input named ${name}`);
  return el as HTMLInputElement;
}

function setField(name: string, value: string) {
  fireEvent.change(field(name), { target: { value } });
}

const PICKER_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Date fields render a popover picker; hidden inputs mirror the ISO value for reads. */
function setDate(name: string, iso: string) {
  const trigger = document.querySelector(`button[name="${name}"]`);
  if (!trigger) throw new Error(`no date picker named ${name}`);
  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Choose date' });
  const [y, m, d] = iso.split('-').map(Number);
  fireEvent.change(within(dialog).getByLabelText('Month'), { target: { value: String(m - 1) } });
  fireEvent.change(within(dialog).getByLabelText('Year'), { target: { value: String(y) } });
  fireEvent.click(within(dialog).getByRole('button', { name: `${d} ${PICKER_MONTHS[m - 1]} ${y}` }));
}

function radio(group: string, option: string): HTMLInputElement {
  return within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', {
    name: new RegExp(`^${option}`),
  }) as HTMLInputElement;
}

function fillRequiredFields() {
  setField('assetBook', 'Corporate');
  setField('subsidiary', 'PT Raja Prima');
  setField('assetNumber', 'AST-2026-001');
  setField('assetDescription', 'MacBook Pro M3');
  setField('assetCost', '2499.00');
  setDate('datePlaceInService', '2026-01-15');
}

function submit() {
  fireEvent.submit(document.querySelector('form') as HTMLFormElement);
}

beforeEach(() => {
  vi.clearAllMocks();
  // Only Date is faked — the components rely on real timers/microtasks.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-09-10T03:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AddAssetModal — save flow', () => {
  it('strips thousand separators and converts verification to a boolean before calling addAsset', async () => {
    mockAddAsset.mockResolvedValue(undefined);
    render(<AddAssetModal />);

    fillRequiredFields();
    submit();

    await waitFor(() => expect(mockAddAsset).toHaveBeenCalledTimes(1));
    expect(mockAddAsset).toHaveBeenCalledWith({
      assetBook: 'Corporate',
      subsidiary: 'PT Raja Prima',
      assetNumber: 'AST-2026-001',
      assetDescription: 'MacBook Pro M3',
      assetCost: '2499.00', // shown as "2,499.00", commas stripped on save
      datePlaceInService: '2026-01-15',
      assetUnits: '1',
      categorySegment1: '',
      categorySegment2: '',
      depreciationMethod: 'Straight Line',
      lifeInMonths: '60',
      // Listed defaults to Audited but verification defaults to the string 'No',
      // so an untouched form saves verification=false even though the UI claims
      // "Audited requires Yes". The Audited->Yes rule only fires on a Listed change.
      listed: 'Audited',
      status: 'Active',
      verification: false,
      verificationDate: '',
      itemStatus: '',
    });
    expect(mockSetIsAddModalOpen).toHaveBeenCalledWith(false);
  });

  it('keeps the modal open and shows a "Failed to save asset" banner when addAsset rejects', async () => {
    mockAddAsset.mockRejectedValue(new Error('duplicate key value'));
    render(<AddAssetModal />);

    fillRequiredFields();
    submit();

    expect(await screen.findByText('Failed to save asset: duplicate key value')).toBeInTheDocument();
    expect(mockSetIsAddModalOpen).not.toHaveBeenCalled();
    // Save button returns to its idle label, so the user can retry.
    expect(screen.getByRole('button', { name: 'Save Asset' })).toBeEnabled();
  });

  it('falls back to a generic message when the rejection is not an Error', async () => {
    mockAddAsset.mockRejectedValue('boom');
    render(<AddAssetModal />);

    fillRequiredFields();
    submit();

    expect(
      await screen.findByText('Failed to save asset: An unexpected error occurred.')
    ).toBeInTheDocument();
  });

  it('clears a previous error banner when the next save succeeds', async () => {
    mockAddAsset.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(undefined);
    render(<AddAssetModal />);

    fillRequiredFields();
    submit();
    await screen.findByText('Failed to save asset: network down');

    submit();
    await waitFor(() => expect(screen.queryByText(/Failed to save asset/)).not.toBeInTheDocument());
  });
});

describe('AddAssetModal — Listed <-> Verification cross-field rule', () => {
  it('opens with Listed=Audited and Verification pinned to a disabled "No"', () => {
    render(<AddAssetModal />);

    expect(radio('Listed', 'Audited').checked).toBe(true);
    expect(radio('Verification', 'No').checked).toBe(true);
    expect(radio('Verification', 'No')).toBeDisabled();
    expect(screen.getByText('(Audited requires Yes)')).toBeInTheDocument();
  });

  it('forces Verification to Yes and stamps today when Listed is set to Audited', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    await user.click(radio('Listed', 'Non-Listed'));
    expect(radio('Verification', 'No')).toBeEnabled();

    await user.click(radio('Listed', 'Audited'));

    expect(radio('Verification', 'Yes').checked).toBe(true);
    expect(field('verificationDate').value).toBe('2026-09-10');
    expect(field('verificationDate')).toBeEnabled();
  });

  it('leaves Verification untouched when Listed goes to Non-Listed', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    await user.click(radio('Listed', 'Non-Listed'));
    await user.click(radio('Verification', 'Yes'));
    await user.click(radio('Listed', 'Non-Listed'));

    expect(radio('Verification', 'Yes').checked).toBe(true);
    expect(field('verificationDate').value).toBe('2026-09-10');
  });

  it('stamps today when Verification is switched to Yes, and clears the date on No', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    await user.click(radio('Listed', 'Non-Listed'));
    await user.click(radio('Verification', 'Yes'));
    expect(field('verificationDate').value).toBe('2026-09-10');

    await user.click(radio('Verification', 'No'));
    expect(field('verificationDate').value).toBe('');
    expect(field('verificationDate')).toBeDisabled();
  });

  it('keeps a Verification Date the user already picked instead of overwriting it with today', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    await user.click(radio('Listed', 'Non-Listed'));
    await user.click(radio('Verification', 'Yes'));
    setDate('verificationDate', '2026-03-01');

    await user.click(radio('Listed', 'Audited'));

    expect(field('verificationDate').value).toBe('2026-03-01');
  });
});

describe('AddAssetModal — Asset Cost thousand-separator formatting', () => {
  it.each([
    ['2499', '2,499'],
    ['1234567', '1,234,567'],
    ['1234567.89', '1,234,567.89'],
    ['1a2b3c', '123'],
    ['1.2.3', '1.23'],
    ['.5', '.5'],
    ['0012', '12'],
  ])('formats %s as %s', (typed, expected) => {
    render(<AddAssetModal />);

    setField('assetCost', typed);

    expect(field('assetCost').value).toBe(expected);
  });

  it('re-formats an already-separated value when more digits arrive', () => {
    render(<AddAssetModal />);

    setField('assetCost', '2499');
    expect(field('assetCost').value).toBe('2,499');

    setField('assetCost', '2,4990'); // as if a 0 were appended to the formatted value
    expect(field('assetCost').value).toBe('24,990');
  });

  it('clears the field when every character is deleted', () => {
    render(<AddAssetModal />);

    setField('assetCost', '500');
    setField('assetCost', '');

    expect(field('assetCost').value).toBe('');
  });
});

describe('AddAssetModal — Unlimited life checkbox', () => {
  it('locks Life in Months to the literal "Unlimited" and restores 60 when unchecked', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    const unlimited = screen.getByRole('checkbox', { name: 'Unlimited' });
    expect(field('lifeInMonths').value).toBe('60');

    await user.click(unlimited);
    expect(field('lifeInMonths').value).toBe('Unlimited');
    expect(field('lifeInMonths')).toBeDisabled();
    expect(field('lifeInMonths').type).toBe('text'); // a number input can't hold "Unlimited"

    await user.click(unlimited);
    expect(field('lifeInMonths').value).toBe('60');
    expect(field('lifeInMonths')).toBeEnabled();
    expect(field('lifeInMonths').type).toBe('number');
  });

  it('sends "Unlimited" through to addAsset', async () => {
    const user = userEvent.setup();
    mockAddAsset.mockResolvedValue(undefined);
    render(<AddAssetModal />);

    await user.click(screen.getByRole('checkbox', { name: 'Unlimited' }));
    fillRequiredFields();
    submit();

    await waitFor(() => expect(mockAddAsset).toHaveBeenCalledTimes(1));
    expect(mockAddAsset.mock.calls[0][0]).toMatchObject({ lifeInMonths: 'Unlimited' });
  });
});

describe('AddAssetModal — chrome', () => {
  it('is titled "Add new asset" with a "Save Asset" submit button', () => {
    render(<AddAssetModal />);

    expect(screen.getByRole('heading', { name: 'Add new asset' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Asset' })).toBeInTheDocument();
  });

  it('closes without saving on Cancel', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(mockSetIsAddModalOpen).toHaveBeenCalledWith(false);
    expect(mockAddAsset).not.toHaveBeenCalled();
  });

  it('marks Units of Production as unavailable in the Depreciation Method group', () => {
    render(<AddAssetModal />);

    const group = screen.getByRole('radiogroup', { name: 'Depreciation Method' });
    expect(within(group).getByRole('radio', { name: /Straight Line/ })).toBeChecked();
    expect(within(group).getByRole('radio', { name: /Units of Production/ })).toBeDisabled();
  });
});

describe('AddAssetModal — required-fields counter', () => {
  it('shows the purpose subtitle, the footer note and "0 of 6 required ready" on open', () => {
    render(<AddAssetModal />);

    expect(
      screen.getByText('Record an asset from purchase or physical inventory.')
    ).toBeInTheDocument();
    expect(screen.getByText('Required fields marked *.')).toBeInTheDocument();
    expect(screen.getByText('0 of 6 required ready')).toBeInTheDocument();
  });

  it('counts filled required fields as they are entered', () => {
    render(<AddAssetModal />);

    setField('assetBook', 'Corporate');
    expect(screen.getByText('1 of 6 required ready')).toBeInTheDocument();

    fillRequiredFields();
    expect(screen.getByText('6 of 6 required ready')).toBeInTheDocument();
  });
});

describe('AddAssetModal — managed validation', () => {
  it('blocks save on an empty form, shows inline errors, an alert summary and focuses the first error', () => {
    render(<AddAssetModal />);

    submit();

    expect(mockAddAsset).not.toHaveBeenCalled();
    expect(screen.getByText('Asset Book is required.')).toBeInTheDocument();
    expect(screen.getByText('Asset Number is required.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Complete 6 required fields to save.');
    expect(document.activeElement).toBe(field('assetBook'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('flags a touched-but-empty required field on blur and clears the error once valid', () => {
    render(<AddAssetModal />);

    fireEvent.blur(field('assetBook'));
    expect(screen.getByText('Asset Book is required.')).toBeInTheDocument();

    setField('assetBook', 'Corporate');
    expect(screen.queryByText('Asset Book is required.')).not.toBeInTheDocument();
  });

  it('rejects non-positive units and an unparseable cost', () => {
    mockAddAsset.mockResolvedValue(undefined);
    render(<AddAssetModal />);

    fillRequiredFields();
    setField('assetUnits', '0');
    setField('assetCost', '.');
    submit();

    expect(mockAddAsset).not.toHaveBeenCalled();
    expect(screen.getByText('Asset units must be greater than 0.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid cost greater than 0.')).toBeInTheDocument();
  });

  it('shows a toast naming the asset number after a successful save', async () => {
    mockAddAsset.mockResolvedValue(undefined);
    render(<AddAssetModal />);

    fillRequiredFields();
    submit();

    expect(await screen.findByText('Asset AST-2026-001 saved.')).toBeInTheDocument();
  });
});
describe('AddAssetModal — typing (B6 regression)', () => {
  it('keeps focus in the field across keystrokes', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    await user.click(field('assetNumber'));
    await user.keyboard('AST');

    expect(field('assetNumber').value).toBe('AST');
    expect(document.activeElement).toBe(field('assetNumber'));
  });

  it('accepts a space in Asset Description instead of closing the modal', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    await user.click(field('assetDescription'));
    await user.keyboard('MacBook Pro M3');

    expect(field('assetDescription').value).toBe('MacBook Pro M3');
    expect(mockSetIsAddModalOpen).not.toHaveBeenCalled();
  });

  it('still formats Asset Cost while typing digit by digit', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    await user.click(field('assetCost'));
    await user.keyboard('2499');

    expect(field('assetCost').value).toBe('2,499');
    expect(document.activeElement).toBe(field('assetCost'));
  });
});

describe('AddAssetModal — Fase 6 sections and inline guidance', () => {
  it('renders the three Fase 2 sections plus the Verification details group', () => {
    render(<AddAssetModal />);

    expect(screen.getByRole('heading', { name: 'Identity' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Classification & value' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Status & verification' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Verification details' })).toBeInTheDocument();
    expect(screen.getByLabelText('Form sections')).toBeInTheDocument();
  });

  it('explains Audited auto-verification inline while Audited is selected', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    expect(
      screen.getByText('Audited assets are verified automatically.')
    ).toBeInTheDocument();

    await user.click(radio('Listed', 'Non-Listed'));

    expect(
      screen.queryByText('Audited assets are verified automatically.')
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('Choose Yes to set a verification date.')
    ).toBeInTheDocument();
  });

  it('tells the user a new master-data value will be accepted', () => {
    render(<AddAssetModal />);

    expect(
      screen.getAllByText('Select an existing value or type a new one.')
    ).toHaveLength(3);
  });

  it('explains Unlimited as having no depreciation end date', async () => {
    const user = userEvent.setup();
    render(<AddAssetModal />);

    await user.click(screen.getByRole('checkbox', { name: 'Unlimited' }));

    expect(screen.getByText('No depreciation end date.')).toBeInTheDocument();
  });

  it('rejects a non-positive useful life without saving', () => {
    render(<AddAssetModal />);

    fillRequiredFields();
    setField('lifeInMonths', '0');
    submit();

    expect(mockAddAsset).not.toHaveBeenCalled();
    expect(screen.getByText('Useful life must be greater than 0.')).toBeInTheDocument();
  });
});

describe('AddAssetModal — Fase 6 save failure keeps user input', () => {
  it('leaves every typed value in place so the user can retry', async () => {
    mockAddAsset.mockRejectedValue(new Error('network down'));
    render(<AddAssetModal />);

    fillRequiredFields();
    setField('assetDescription', 'MacBook Pro M3');
    submit();

    await screen.findByText('Failed to save asset: network down');
    expect(field('assetNumber').value).toBe('AST-2026-001');
    expect(field('assetDescription').value).toBe('MacBook Pro M3');
    expect(field('assetCost').value).toBe('2,499.00');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('AddAssetModal — Fase 6 autocomplete keyboard integration', () => {
  it('picks a subsidiary with ArrowDown + Enter and bumps the required counter', () => {
    render(<AddAssetModal />);

    const subsidiary = field('subsidiary');
    fireEvent.focus(subsidiary);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.keyDown(subsidiary, { key: 'ArrowDown' });
    fireEvent.keyDown(subsidiary, { key: 'Enter' });

    expect(subsidiary.value).toBe('PT Raja Prima');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByText('1 of 6 required ready')).toBeInTheDocument();
  });

  it('filters while typing, then picks the filtered subsidiary with the keyboard', () => {
    render(<AddAssetModal />);

    const subsidiary = field('subsidiary');
    setField('subsidiary', 'prima');
    expect(screen.getAllByRole('option')).toHaveLength(1);

    fireEvent.keyDown(subsidiary, { key: 'Enter' });
    expect(subsidiary.value).toBe('PT Raja Prima');
  });

  it('closes the suggestion list on Escape without closing the modal', () => {
    render(<AddAssetModal />);

    const subsidiary = field('subsidiary');
    fireEvent.focus(subsidiary);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    fireEvent.keyDown(subsidiary, { key: 'Escape' });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(mockSetIsAddModalOpen).not.toHaveBeenCalled();
  });
});
