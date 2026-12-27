import { removeOldExports } from './shareExport';

const mockDeleted: string[] = [];
let mockList: () => unknown[] = () => [];
jest.mock('expo-file-system', () => {
  class File {
    name: string;
    constructor(...args: [string]) {
      this.name = args[0];
    }
    delete() {
      mockDeleted.push(this.name);
    }
  }
  return { File, Paths: { cache: { list: () => mockList() } } };
});
jest.mock('expo-sharing', () => ({}));
jest.mock('@/db', () => ({}));

const { File } = jest.requireMock<{ File: new (name: string) => unknown }>('expo-file-system');

it('removes earlier exports and nothing else', () => {
  mockList = () => [new File('asset-manager-export-2026-12-01.zip'), new File('image.png'), {}];
  removeOldExports();
  expect(mockDeleted).toEqual(['asset-manager-export-2026-12-01.zip']);
});

it('never stops the app when the cache cannot be read', () => {
  mockList = () => {
    throw new Error('no such folder');
  };
  expect(removeOldExports).not.toThrow();
});
