import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { SerializedProject } from '../src/lib/types';

const saveMock = vi.fn();
const writeTextFileMock = vi.fn();
const writeFileMock = vi.fn();

vi.mock('@tauri-apps/plugin-dialog', () => ({
  save: (...args: unknown[]) => saveMock(...args),
  open: vi.fn(),
}));

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: (...args: unknown[]) => writeTextFileMock(...args),
  writeFile: (...args: unknown[]) => writeFileMock(...args),
  readTextFile: vi.fn(),
}));

import { saveProjectFile } from '../src/lib/projectIO';

const sampleProject: SerializedProject = {
  version: 1,
  title: 'Test',
  questions: [],
  blocks: {},
};

describe('projectIO - saveProjectFile (Tauri)', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.clearAllMocks();
    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      __TAURI_INTERNALS__: {},
    };
  });

  afterEach(() => {
    (globalThis as unknown as { window: typeof originalWindow }).window = originalWindow;
  });

  it('opens save dialog without defaultPath when saving a new project without suggestedName', async () => {
    saveMock.mockResolvedValue('/Users/test/nowy.qdesign');
    writeTextFileMock.mockResolvedValue(undefined);

    const result = await saveProjectFile(sampleProject);

    expect(saveMock).toHaveBeenCalledTimes(1);
    const passedOptions = saveMock.mock.calls[0][0] as Record<string, unknown>;
    expect('defaultPath' in passedOptions).toBe(false);
    expect(writeTextFileMock).toHaveBeenCalledWith(
      '/Users/test/nowy.qdesign',
      JSON.stringify(sampleProject, null, 2),
    );
    expect(result).toBe('/Users/test/nowy.qdesign');
  });

  it('opens save dialog with defaultPath when suggestedName is provided', async () => {
    saveMock.mockResolvedValue('/Users/test/Badanie_2026.qdesign');
    writeTextFileMock.mockResolvedValue(undefined);

    const result = await saveProjectFile(sampleProject, undefined, 'Badanie_2026');

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith({
      filters: [{ name: 'QDesign2', extensions: ['qdesign'] }],
      defaultPath: 'Badanie_2026.qdesign',
    });
    expect(result).toBe('/Users/test/Badanie_2026.qdesign');
  });

  it('returns null and does not write file when user cancels save dialog', async () => {
    saveMock.mockResolvedValue(null);

    const result = await saveProjectFile(sampleProject, undefined, 'Test');

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(writeTextFileMock).not.toHaveBeenCalled();
    expect(result).toBeNull();
  });

  it('writes directly in place without opening dialog when filePath is provided', async () => {
    writeTextFileMock.mockResolvedValue(undefined);

    const result = await saveProjectFile(sampleProject, '/Users/test/istniejacy.qdesign', 'Ignorowany');

    expect(saveMock).not.toHaveBeenCalled();
    expect(writeTextFileMock).toHaveBeenCalledWith(
      '/Users/test/istniejacy.qdesign',
      JSON.stringify(sampleProject, null, 2),
    );
    expect(result).toBe('/Users/test/istniejacy.qdesign');
  });
});
