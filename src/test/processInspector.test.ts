import { ProcessInspector } from '../processInspector';
import { ProcessInfo } from '../types';

describe('ProcessInspector', () => {
  let inspector: ProcessInspector;

  beforeEach(() => {
    inspector = new ProcessInspector(process.platform as NodeJS.Platform);
  });

  describe('isClaudeProcess', () => {
    it('should detect claude command', () => {
      const proc: ProcessInfo = {
        pid: 1234,
        command: '/usr/local/bin/claude',
        args: ['--resume', 'abc123'],
      };
      expect(inspector.isClaudeProcess(proc)).toBe(true);
    });

    it('should detect claude-code command', () => {
      const proc: ProcessInfo = {
        pid: 1234,
        command: '/usr/bin/claude-code',
        args: [],
      };
      expect(inspector.isClaudeProcess(proc)).toBe(true);
    });

    it('should detect claude in args', () => {
      const proc: ProcessInfo = {
        pid: 1234,
        command: 'node',
        args: ['/path/to/claude', '--verbose'],
      };
      expect(inspector.isClaudeProcess(proc)).toBe(true);
    });

    it('should not detect non-claude process', () => {
      const proc: ProcessInfo = {
        pid: 1234,
        command: '/bin/bash',
        args: ['-l'],
      };
      expect(inspector.isClaudeProcess(proc)).toBe(false);
    });

    it('should not detect process with claude-unrelated name', () => {
      const proc: ProcessInfo = {
        pid: 1234,
        command: '/usr/bin/node',
        args: ['server.js'],
      };
      expect(inspector.isClaudeProcess(proc)).toBe(false);
    });
  });

  describe('extractClaudeSessionId', () => {
    it('should extract --session-id flag', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--session-id', 'my-session-123'],
      };
      expect(inspector.extractClaudeSessionId(proc)).toBe('my-session-123');
    });

    it('should extract --resume flag', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--resume', 'sess-456'],
      };
      expect(inspector.extractClaudeSessionId(proc)).toBe('sess-456');
    });

    it('should extract -r flag', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['-r', 'short-id'],
      };
      expect(inspector.extractClaudeSessionId(proc)).toBe('short-id');
    });

    it('should extract --session-id= format', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--session-id=inline-id'],
      };
      expect(inspector.extractClaudeSessionId(proc)).toBe('inline-id');
    });

    it('should extract --resume= format', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--resume=inline-resume'],
      };
      expect(inspector.extractClaudeSessionId(proc)).toBe('inline-resume');
    });

    it('should return undefined when no session flag', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--verbose'],
      };
      expect(inspector.extractClaudeSessionId(proc)).toBeUndefined();
    });
  });

  describe('extractClaudeSessionName', () => {
    it('should extract --name flag', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--name', 'my-feature'],
      };
      expect(inspector.extractClaudeSessionName(proc)).toBe('my-feature');
    });

    it('should extract -n flag', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['-n', 'auth-refactor'],
      };
      expect(inspector.extractClaudeSessionName(proc)).toBe('auth-refactor');
    });

    it('should extract --name= format', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--name=inline-name'],
      };
      expect(inspector.extractClaudeSessionName(proc)).toBe('inline-name');
    });

    it('should return undefined when no name flag', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--resume', 'sess'],
      };
      expect(inspector.extractClaudeSessionName(proc)).toBeUndefined();
    });
  });

  describe('extractClaudeFlags', () => {
    it('should extract --dangerously-skip-permissions', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--dangerously-skip-permissions', '--resume', 'sess'],
      };
      expect(inspector.extractClaudeFlags(proc)).toContain('--dangerously-skip-permissions');
    });

    it('should extract --model with value', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--model', 'claude-opus-4-6', '--resume', 'sess'],
      };
      const flags = inspector.extractClaudeFlags(proc);
      expect(flags).toContain('--model');
      expect(flags).toContain('claude-opus-4-6');
    });

    it('should return empty array when no special flags', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--resume', 'sess'],
      };
      expect(inspector.extractClaudeFlags(proc)).toEqual([]);
    });

    it('should extract --verbose', () => {
      const proc: ProcessInfo = {
        pid: 1,
        command: 'claude',
        args: ['--verbose'],
      };
      expect(inspector.extractClaudeFlags(proc)).toContain('--verbose');
    });
  });

  describe('getCwd', () => {
    it('should return cwd for current process', () => {
      // Test with our own PID - this should work on Linux
      const cwd = inspector.getCwd(process.pid);
      if (process.platform === 'linux' || process.platform === 'darwin') {
        expect(cwd).toBeTruthy();
      }
    });

    it('should return undefined for non-existent PID', () => {
      const cwd = inspector.getCwd(999999999);
      expect(cwd).toBeUndefined();
    });
  });

  describe('getChildProcesses', () => {
    it('should return array for current process', () => {
      const children = inspector.getChildProcesses(process.pid);
      expect(Array.isArray(children)).toBe(true);
    });

    it('should return empty array for non-existent PID', () => {
      const children = inspector.getChildProcesses(999999999);
      expect(children).toEqual([]);
    });
  });
});
