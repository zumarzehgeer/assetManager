/** The asset screens against a stand-in database. */
import { addMonths, ASSET_PURCHASES_CATEGORY_ID, localDate, monthOf } from '@asset-manager/core';
import { fireEvent, screen } from '@testing-library/react-native';

import { BillingContext, OFF as NO_BILLING } from '@/features/billing';
import { renderWithTheme } from '@/test/render';
import { ThemeProvider } from '@/theme';
import { ToastProvider } from '@/ui';

import { AssetDetailScreen } from './AssetDetailScreen';
import { AssetFormScreen } from './AssetFormScreen';
import { AssetsScreen } from './AssetsScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const mockWrites = {
  create: jest.fn(async (..._args: unknown[]) => 'new-id'),
  update: jest.fn(async () => {}),
  remove: jest.fn(async () => {}),
};
let mockAssets: object[] = [];
let mockEntries: object[] = [];
let mockHasEntries = false;

jest.mock('@/db', () => ({
  getWrites: () => mockWrites,
  useAssets: () => mockAssets,
  useAssetEntries: (id: string) =>
    mockEntries.filter((e) => (e as { assetId: string }).assetId === id),
  useEntriesSince: (from: string) =>
    mockEntries.filter((e) => (e as { date: string }).date >= from),
  useAssetMonthlyNets: () => new Map(),
  useHasEntries: () => mockHasEntries,
}));

const today = localDate(new Date());
const lastMonth = `${addMonths(monthOf(today), -1)}-01`;

const asset = (id: string, name: string, over: object = {}) => ({
  id,
  name,
  type: 'property',
  currentValuePaise: null,
  purchaseCostPaise: null,
  acquiredOn: null,
  isActive: true,
  deletedAt: null,
  ...over,
});
const earned = (assetId: string, amountPaise: number) => ({
  id: assetId,
  kind: 'income',
  amountPaise,
  date: lastMonth,
  status: 'confirmed',
  categoryId: null,
  assetId,
  liabilityId: null,
  createdAt: `${lastMonth}T10:00:00.000Z`,
  deletedAt: null,
});

const show = (ui: React.ReactElement) => renderWithTheme(<ToastProvider>{ui}</ToastProvider>);
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
const fill = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  jest.clearAllMocks();
  mockAssets = [];
  mockEntries = [];
  mockHasEntries = false;
});

describe('Assets list', () => {
  it('puts the best earner first and the inactive ones apart', async () => {
    mockAssets = [
      asset('a', 'Small deposit'),
      asset('b', 'Room on rent'),
      asset('c', 'Old client', { isActive: false }),
    ];
    mockEntries = [earned('a', 100_000), earned('b', 900_000)];
    await show(<AssetsScreen onAdd={jest.fn()} onOpen={jest.fn()} onUpgrade={jest.fn()} />);
    const names = screen
      .getAllByText(/^(Small deposit|Room on rent|Old client)$/)
      .map((node) => node.props.children);
    expect(names).toEqual(['Room on rent', 'Small deposit', 'Old client']);
    expect(screen.getByText('Inactive')).toBeOnTheScreen();
  });
});

describe('Adding an asset', () => {
  const addRoom = async () => {
    await fill('Name', 'Room');
    await fill('Bought for, in rupees (optional)', '50000');
  };

  it('does not record the purchase unless you ask', async () => {
    const onDone = jest.fn();
    await show(<AssetFormScreen onDone={onDone} onUpgrade={jest.fn()} />);
    await addRoom();
    await press('Save asset');
    expect(mockWrites.create).toHaveBeenCalledTimes(1);
    expect(mockWrites.create).toHaveBeenCalledWith(
      'assets',
      expect.objectContaining({ name: 'Room', purchaseCostPaise: 5_000_000, isActive: true }),
    );
    expect(onDone).toHaveBeenCalled();
  });

  it('records it under Asset purchases when you do', async () => {
    await show(<AssetFormScreen onDone={jest.fn()} onUpgrade={jest.fn()} />);
    await addRoom();
    await press('Also record the ₹50,000 purchase as spending');
    await press('Save asset');
    expect(mockWrites.create).toHaveBeenLastCalledWith(
      'entries',
      expect.objectContaining({
        categoryId: ASSET_PURCHASES_CATEGORY_ID,
        amountPaise: 5_000_000,
        date: today,
      }),
    );
  });

  it('does not add the asset twice when the purchase fails and you try again', async () => {
    mockWrites.create.mockResolvedValueOnce('a1').mockRejectedValueOnce(new Error('disk full'));
    await show(<AssetFormScreen onDone={jest.fn()} onUpgrade={jest.fn()} />);
    await addRoom();
    await press('Also record the ₹50,000 purchase as spending');
    await press('Save asset');
    expect(screen.getByRole('alert')).toBeOnTheScreen();
    await press('Save asset');
    expect(mockWrites.create.mock.calls.filter(([table]) => table === 'assets')).toHaveLength(1);
    expect(mockWrites.update).toHaveBeenCalledWith('assets', 'a1', expect.anything());
  });

  it('needs a name', async () => {
    await show(<AssetFormScreen onDone={jest.fn()} onUpgrade={jest.fn()} />);
    await press('Save asset');
    expect(screen.getByText('Give it a name.')).toBeOnTheScreen();
    expect(mockWrites.create).not.toHaveBeenCalled();
  });
});

describe('Asset detail', () => {
  const detail = () => (
    <AssetDetailScreen
      id="a"
      onEdit={jest.fn()}
      onGone={jest.fn()}
      onOpenEntry={onOpenEntry}
      onUpgrade={jest.fn()}
    />
  );
  const onOpenEntry = jest.fn();

  it('lists the asset’s entries, so one can be opened', async () => {
    mockAssets = [asset('a', 'Room')];
    mockEntries = Array.from({ length: 12 }, (_, i) => ({
      ...earned('a', 100_000),
      id: `e${i}`,
      note: `Rent ${i}`,
    }));
    await show(detail());
    await fireEvent.press(screen.getByText('Income: Rent 0'));
    expect(onOpenEntry).toHaveBeenCalledWith('e0');
    expect(screen.queryByText('Income: Rent 11')).toBeNull();
    await press('Show all 12 entries');
    expect(screen.getByText('Income: Rent 11')).toBeOnTheScreen();
  });

  it('logs income against the asset', async () => {
    mockAssets = [asset('a', 'Room')];
    await show(detail());
    await press('Add income');
    await press('5');
    await press('Save income');
    expect(mockWrites.create).toHaveBeenCalledWith(
      'entries',
      expect.objectContaining({ kind: 'income', assetId: 'a', categoryId: null, amountPaise: 500 }),
    );
  });

  it('counts the same 12 months as the list', async () => {
    mockAssets = [asset('a', 'Room')];
    const date = `${addMonths(monthOf(today), -12)}-05`;
    mockEntries = [{ ...earned('a', 1_000_000), date }];
    await show(detail());
    // The 12-month total, and the entry that makes it up.
    expect(screen.getAllByLabelText('10000 rupees')).toHaveLength(2);
  });

  it('takes no new entries while inactive', async () => {
    mockAssets = [asset('a', 'Room', { isActive: false })];
    await show(detail());
    expect(screen.queryByLabelText('Add income')).toBeNull();
    expect(screen.queryByLabelText('Add a cost')).toBeNull();
  });

  it('keeps edit and inactive in a menu, out of the way of logging', async () => {
    mockAssets = [asset('a', 'Room')];
    await show(detail());
    expect(screen.queryByLabelText('Edit asset')).toBeNull();
    await press('Asset options');
    await press('Mark inactive');
    expect(mockWrites.update).toHaveBeenCalledWith('assets', 'a', { isActive: false });
    expect(screen.queryByLabelText('Edit asset')).toBeNull();
  });

  it('says it was deleted', async () => {
    mockAssets = [asset('a', 'Room')];
    await show(detail());
    await press('Asset options');
    await press('Delete asset');
    await press('Delete');
    expect(screen.getByText('Asset deleted')).toBeOnTheScreen();
  });

  it('can only be deleted while nothing points at it', async () => {
    mockAssets = [asset('a', 'Room')];
    mockHasEntries = true;
    await show(detail());
    await press('Asset options');
    expect(screen.getByLabelText('Edit asset')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Delete asset')).toBeNull();
  });
});

describe('Free accounts', () => {
  const free = (ui: React.ReactElement) =>
    show(
      <BillingContext.Provider value={{ ...NO_BILLING, available: true, pro: false }}>
        {ui}
      </BillingContext.Provider>,
    );

  it('list assets by name, without a ranking or yield, and say what Pro adds', async () => {
    mockAssets = [asset('a', 'Small deposit'), asset('b', 'Room on rent')];
    mockEntries = [earned('a', 100_000), earned('b', 900_000)];
    const onUpgrade = jest.fn();
    await free(<AssetsScreen onAdd={jest.fn()} onOpen={jest.fn()} onUpgrade={onUpgrade} />);
    const names = screen
      .getAllByText(/^(Small deposit|Room on rent)$/)
      .map((node) => node.props.children);
    expect(names).toEqual(['Room on rent', 'Small deposit']);
    expect(screen.queryByText(/Not enough data|a year/)).toBeNull();
    await press('See Pro');
    expect(onUpgrade).toHaveBeenCalled();
  });

  it('can add up to the limit, and then are shown Pro instead', async () => {
    mockAssets = [asset('a', 'One')];
    await free(<AssetsScreen onAdd={jest.fn()} onOpen={jest.fn()} onUpgrade={jest.fn()} />);
    expect(screen.getByLabelText('Add asset')).toBeTruthy();
    await screen.unmount();
    mockAssets = [asset('a', 'One'), asset('b', 'Two', { isActive: false })];
    await free(<AssetsScreen onAdd={jest.fn()} onOpen={jest.fn()} onUpgrade={jest.fn()} />);
    expect(screen.queryByLabelText('Add asset')).toBeNull();
  });

  it('cannot open the form for a third asset, but can still edit one', async () => {
    mockAssets = [asset('a', 'One'), asset('b', 'Two')];
    const onUpgrade = jest.fn();
    await free(<AssetFormScreen onDone={jest.fn()} onUpgrade={onUpgrade} />);
    expect(screen.queryByLabelText('Name')).toBeNull();
    await press('See Pro');
    expect(onUpgrade).toHaveBeenCalled();
    await screen.unmount();
    await free(<AssetFormScreen id="a" onDone={jest.fn()} onUpgrade={jest.fn()} />);
    expect(screen.getByLabelText('Name')).toBeTruthy();
  });

  it('are not interrupted when saving the last free asset fills the limit', async () => {
    mockAssets = [asset('a', 'One')];
    const ui = (
      <BillingContext.Provider value={{ ...NO_BILLING, available: true, pro: false }}>
        <ToastProvider>
          <AssetFormScreen onDone={jest.fn()} onUpgrade={jest.fn()} />
        </ToastProvider>
      </BillingContext.Provider>
    );
    await renderWithTheme(ui);
    expect(screen.getByLabelText('Name')).toBeTruthy();
    // The save has made it two; the form stays, in case a second step of the save needs a retry.
    mockAssets = [asset('a', 'One'), asset('b', 'Two')];
    await screen.rerender(<ThemeProvider initialPreference="light">{ui}</ThemeProvider>);
    expect(screen.getByLabelText('Name')).toBeTruthy();
  });

  it('see this asset without its yield and payback', async () => {
    mockAssets = [asset('a', 'Room', { currentValuePaise: 100_000_00 })];
    await free(
      <AssetDetailScreen
        id="a"
        onEdit={jest.fn()}
        onGone={jest.fn()}
        onOpenEntry={jest.fn()}
        onUpgrade={jest.fn()}
      />,
    );
    expect(screen.getByText('Yield and payback are in Pro')).toBeTruthy();
    expect(screen.queryByText('Yield')).toBeNull();
    expect(screen.queryByText('Paying for itself')).toBeNull();
  });
});

it('says so when what you were changing has gone', async () => {
  const onDone = jest.fn();
  await show(<AssetFormScreen id="gone" onDone={onDone} onUpgrade={jest.fn()} />);
  expect(screen.getByText('This asset was deleted')).toBeOnTheScreen();
  await press('Go back');
  expect(onDone).toHaveBeenCalled();
});
