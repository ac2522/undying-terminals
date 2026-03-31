import * as vscode from 'vscode';
import { SessionRestorer } from '../sessionRestorer';
import { SavedSession } from '../types';

// Access mocked functions
const mockCreateTerminal = vscode.window.createTerminal as jest.Mock;

describe('SessionRestorer', () => {
  let restorer: SessionRestorer;

  beforeEach(() => {
    jest.clearAllMocks();
    restorer = new SessionRestorer(0, true); // No delay for tests
  });

  function makeSession(overrides: Partial<SavedSession> = {}): SavedSession {
    return {
      id: 'test-session',
      name: 'Test Terminal',
      cwd: '/home/user/project',
      isClaudeSession: false,
      savedAt: Date.now(),
      ...overrides,
    };
  }

  describe('restoreOne', () => {
    it('should create a terminal with correct options', async () => {
      const session = makeSession({
        name: 'My Terminal',
        cwd: '/home/user/project',
        shellPath: '/bin/zsh',
      });

      await restorer.restoreOne(session);

      expect(mockCreateTerminal).toHaveBeenCalledWith(
        expect.objectContaining({
          cwd: '/home/user/project',
          shellPath: '/bin/zsh',
        })
      );
    });

    it('should send resume command for Claude sessions', async () => {
      const mockTerminal = {
        name: 'Claude: test',
        processId: Promise.resolve(1234),
        sendText: jest.fn(),
        show: jest.fn(),
        hide: jest.fn(),
        dispose: jest.fn(),
      };
      mockCreateTerminal.mockReturnValueOnce(mockTerminal);

      const session = makeSession({
        isClaudeSession: true,
        claudeSessionId: 'abc-123',
      });

      await restorer.restoreOne(session);

      expect(mockTerminal.sendText).toHaveBeenCalledWith('claude --resume abc-123');
    });

    it('should use session name for resume when no session ID', async () => {
      const mockTerminal = {
        name: 'Claude: test',
        processId: Promise.resolve(1234),
        sendText: jest.fn(),
        show: jest.fn(),
        hide: jest.fn(),
        dispose: jest.fn(),
      };
      mockCreateTerminal.mockReturnValueOnce(mockTerminal);

      const session = makeSession({
        isClaudeSession: true,
        claudeSessionName: 'auth-refactor',
      });

      await restorer.restoreOne(session);

      expect(mockTerminal.sendText).toHaveBeenCalledWith('claude --resume auth-refactor');
    });

    it('should use --continue when no session ID or name', async () => {
      const mockTerminal = {
        name: 'Claude: test',
        processId: Promise.resolve(1234),
        sendText: jest.fn(),
        show: jest.fn(),
        hide: jest.fn(),
        dispose: jest.fn(),
      };
      mockCreateTerminal.mockReturnValueOnce(mockTerminal);

      const session = makeSession({ isClaudeSession: true });
      await restorer.restoreOne(session);

      expect(mockTerminal.sendText).toHaveBeenCalledWith('claude --continue');
    });

    it('should include Claude flags in resume command', async () => {
      const mockTerminal = {
        name: 'Claude: test',
        processId: Promise.resolve(1234),
        sendText: jest.fn(),
        show: jest.fn(),
        hide: jest.fn(),
        dispose: jest.fn(),
      };
      mockCreateTerminal.mockReturnValueOnce(mockTerminal);

      const session = makeSession({
        isClaudeSession: true,
        claudeSessionId: 'abc-123',
        claudeFlags: ['--dangerously-skip-permissions'],
      });

      await restorer.restoreOne(session);

      expect(mockTerminal.sendText).toHaveBeenCalledWith(
        'claude --resume abc-123 --dangerously-skip-permissions'
      );
    });

    it('should not send command for non-Claude sessions', async () => {
      const mockTerminal = {
        name: 'Terminal',
        processId: Promise.resolve(1234),
        sendText: jest.fn(),
        show: jest.fn(),
        hide: jest.fn(),
        dispose: jest.fn(),
      };
      mockCreateTerminal.mockReturnValueOnce(mockTerminal);

      const session = makeSession({ isClaudeSession: false });
      await restorer.restoreOne(session);

      expect(mockTerminal.sendText).not.toHaveBeenCalled();
    });

    it('should not resume Claude when resumeClaude is false', async () => {
      const noResumeRestorer = new SessionRestorer(0, false);
      const mockTerminal = {
        name: 'Claude: test',
        processId: Promise.resolve(1234),
        sendText: jest.fn(),
        show: jest.fn(),
        hide: jest.fn(),
        dispose: jest.fn(),
      };
      mockCreateTerminal.mockReturnValueOnce(mockTerminal);

      const session = makeSession({
        isClaudeSession: true,
        claudeSessionId: 'abc-123',
      });

      await noResumeRestorer.restoreOne(session);
      expect(mockTerminal.sendText).not.toHaveBeenCalled();
    });

    it('should name Claude terminals with prefix', async () => {
      const session = makeSession({
        isClaudeSession: true,
        claudeSessionName: 'auth-work',
      });

      await restorer.restoreOne(session);

      expect(mockCreateTerminal).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Claude: auth-work',
        })
      );
    });
  });

  describe('restoreAll', () => {
    it('should restore multiple sessions', async () => {
      const sessions = [
        makeSession({ id: '1', name: 'Terminal 1' }),
        makeSession({ id: '2', name: 'Terminal 2' }),
        makeSession({ id: '3', name: 'Terminal 3', isClaudeSession: true, claudeSessionId: 'c1' }),
      ];

      const terminals = await restorer.restoreAll(sessions);
      expect(terminals).toHaveLength(3);
      expect(mockCreateTerminal).toHaveBeenCalledTimes(3);
    });

    it('should return empty array for empty sessions', async () => {
      const terminals = await restorer.restoreAll([]);
      expect(terminals).toHaveLength(0);
    });
  });
});
