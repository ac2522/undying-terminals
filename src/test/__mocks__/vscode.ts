// Mock VS Code API for unit testing

export const window = {
  terminals: [] as any[],
  createTerminal: jest.fn().mockReturnValue({
    name: 'mock-terminal',
    processId: Promise.resolve(1234),
    sendText: jest.fn(),
    show: jest.fn(),
    hide: jest.fn(),
    dispose: jest.fn(),
  }),
  onDidOpenTerminal: jest.fn().mockReturnValue({ dispose: jest.fn() }),
  onDidCloseTerminal: jest.fn().mockReturnValue({ dispose: jest.fn() }),
  onDidChangeActiveTerminal: jest.fn().mockReturnValue({ dispose: jest.fn() }),
  showInformationMessage: jest.fn().mockResolvedValue(undefined),
  showWarningMessage: jest.fn().mockResolvedValue(undefined),
  showErrorMessage: jest.fn().mockResolvedValue(undefined),
  createStatusBarItem: jest.fn().mockReturnValue({
    text: '',
    tooltip: '',
    command: '',
    show: jest.fn(),
    hide: jest.fn(),
    dispose: jest.fn(),
  }),
};

export const workspace = {
  getConfiguration: jest.fn().mockReturnValue({
    get: jest.fn().mockReturnValue(undefined),
  }),
  workspaceFolders: [],
};

export const commands = {
  registerCommand: jest.fn().mockReturnValue({ dispose: jest.fn() }),
};

export enum StatusBarAlignment {
  Left = 1,
  Right = 2,
}

export class EventEmitter {
  event = jest.fn();
  fire = jest.fn();
  dispose = jest.fn();
}

export class Uri {
  static file(path: string) {
    return { fsPath: path, scheme: 'file', path };
  }
}
