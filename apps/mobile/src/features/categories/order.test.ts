import { moved } from './order';

const list = [
  { id: 'a', sortOrder: 0 },
  { id: 'b', sortOrder: 1 },
  { id: 'c', sortOrder: 5 },
];

describe('moved', () => {
  it('swaps two neighbours', () => {
    expect(moved(list, 'c', -1)).toEqual([
      { id: 'c', sortOrder: 1 },
      { id: 'b', sortOrder: 5 },
    ]);
    expect(moved(list, 'a', 1)).toEqual([
      { id: 'b', sortOrder: 0 },
      { id: 'a', sortOrder: 1 },
    ]);
  });

  it('does nothing at either end or for an unknown row', () => {
    expect(moved(list, 'a', -1)).toEqual([]);
    expect(moved(list, 'c', 1)).toEqual([]);
    expect(moved(list, 'z', 1)).toEqual([]);
  });

  it('still moves rows that share a number', () => {
    const tied = [
      { id: 'a', sortOrder: 3 },
      { id: 'b', sortOrder: 3 },
    ];
    // b keeps 3, so only a has to change.
    expect(moved(tied, 'b', -1)).toEqual([{ id: 'a', sortOrder: 4 }]);
  });
});
