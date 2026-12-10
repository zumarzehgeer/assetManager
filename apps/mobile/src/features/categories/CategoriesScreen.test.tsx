import { ASSET_PURCHASES_CATEGORY_ID } from '@asset-manager/core';
import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';
import { ToastProvider } from '@/ui';

import { CategoriesScreen } from './CategoriesScreen';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const mockWrites = {
  create: jest.fn(async () => 'new-id'),
  update: jest.fn(async () => {}),
};

jest.mock('@/db', () => {
  const category = (id: string, name: string, sortOrder: number, over: object = {}) => ({
    id,
    name,
    sortOrder,
    kind: 'expense',
    icon: 'house',
    archived: false,
    ...over,
  });
  const list = [
    category('rent', 'Rent', 0),
    category('food', 'Groceries', 1),
    category('00000000-0000-4000-8000-000000000013', 'Asset purchases', 2),
    category('old', 'Old gym', 3, { archived: true }),
    category('salary', 'Salary', 4, { kind: 'income' }),
  ];
  return { getWrites: () => mockWrites, useCategories: () => list };
});

const show = () =>
  renderWithTheme(
    <ToastProvider>
      <CategoriesScreen />
    </ToastProvider>,
  );
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));

beforeEach(() => jest.clearAllMocks());

describe('Categories', () => {
  it('shows one kind at a time', async () => {
    await show();
    expect(screen.getByText('Rent')).toBeOnTheScreen();
    expect(screen.queryByText('Salary')).toBeNull();
    await press('Income');
    expect(screen.getByText('Salary')).toBeOnTheScreen();
  });

  it('reorders by swapping with the neighbour', async () => {
    await show();
    await press('Move Groceries up');
    expect(mockWrites.update.mock.calls).toEqual([
      ['categories', 'food', { sortOrder: 0 }],
      ['categories', 'rent', { sortOrder: 1 }],
    ]);
  });

  it('adds a category after all the others', async () => {
    await show();
    await fireEvent.press(screen.getByText('Add category'));
    await fireEvent.changeText(screen.getByLabelText('Name'), ' Pets ');
    await press('Icon: paw print');
    await fireEvent.press(screen.getByText('Save category'));
    expect(mockWrites.create).toHaveBeenCalledWith(
      'categories',
      expect.objectContaining({ name: 'Pets', icon: 'paw-print', kind: 'expense', sortOrder: 5 }),
    );
  });

  it('will not save a category without a name', async () => {
    await show();
    await fireEvent.press(screen.getByText('Add category'));
    await fireEvent.press(screen.getByText('Save category'));
    expect(screen.getByText('Give it a name.')).toBeOnTheScreen();
    expect(mockWrites.create).not.toHaveBeenCalled();
  });

  it('adds one category, however fast you tap', async () => {
    mockWrites.create.mockImplementationOnce(() => new Promise<never>(() => {}));
    await show();
    await fireEvent.press(screen.getByText('Add category'));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Pets');
    await fireEvent.press(screen.getByText('Save category'));
    await fireEvent.press(screen.getByText('Save category'));
    expect(mockWrites.create).toHaveBeenCalledTimes(1);
  });

  it('says when saving fails, and keeps what you typed', async () => {
    mockWrites.create.mockImplementationOnce(() => Promise.reject(new Error('disk full')));
    await show();
    await fireEvent.press(screen.getByText('Add category'));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Pets');
    await fireEvent.press(screen.getByText('Save category'));
    expect(screen.getByText("That didn't save. Try again.")).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Pets')).toBeOnTheScreen();
  });

  it('archives, and brings back', async () => {
    await show();
    await fireEvent.press(screen.getByText('Rent'));
    await fireEvent.press(screen.getByText('Archive'));
    expect(mockWrites.update).toHaveBeenLastCalledWith('categories', 'rent', { archived: true });
    await fireEvent.press(screen.getByText('Old gym'));
    await fireEvent.press(screen.getByText('Bring back'));
    expect(mockWrites.update).toHaveBeenLastCalledWith('categories', 'old', { archived: false });
  });

  it('keeps Asset purchases, which the app needs', async () => {
    expect(ASSET_PURCHASES_CATEGORY_ID).toBe('00000000-0000-4000-8000-000000000013');
    await show();
    await fireEvent.press(screen.getByText('Asset purchases'));
    expect(screen.getByText('Edit category')).toBeOnTheScreen();
    expect(screen.queryByText('Archive')).toBeNull();
  });
});
