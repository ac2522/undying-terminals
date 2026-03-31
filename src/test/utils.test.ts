import { generateId, buildClaudeResumeCommand, getDefaultShell, delay } from '../utils';

describe('utils', () => {
  describe('generateId', () => {
    it('should generate a 16-character hex string', () => {
      const id = generateId();
      expect(id).toHaveLength(16);
      expect(id).toMatch(/^[0-9a-f]{16}$/);
    });

    it('should generate unique IDs', () => {
      const ids = new Set(Array.from({ length: 100 }, () => generateId()));
      expect(ids.size).toBe(100);
    });
  });

  describe('buildClaudeResumeCommand', () => {
    it('should build --resume with session ID', () => {
      const cmd = buildClaudeResumeCommand('abc123');
      expect(cmd).toBe('claude --resume abc123');
    });

    it('should build --resume with session name when no ID', () => {
      const cmd = buildClaudeResumeCommand(undefined, 'my-feature');
      expect(cmd).toBe('claude --resume my-feature');
    });

    it('should prefer session ID over name', () => {
      const cmd = buildClaudeResumeCommand('abc123', 'my-feature');
      expect(cmd).toBe('claude --resume abc123');
    });

    it('should fall back to --continue when no ID or name', () => {
      const cmd = buildClaudeResumeCommand();
      expect(cmd).toBe('claude --continue');
    });

    it('should append additional flags', () => {
      const cmd = buildClaudeResumeCommand('abc123', undefined, ['--dangerously-skip-permissions']);
      expect(cmd).toBe('claude --resume abc123 --dangerously-skip-permissions');
    });

    it('should handle empty flags array', () => {
      const cmd = buildClaudeResumeCommand('abc123', undefined, []);
      expect(cmd).toBe('claude --resume abc123');
    });

    it('should handle model flag with value', () => {
      const cmd = buildClaudeResumeCommand('abc123', undefined, ['--model', 'claude-opus-4-6']);
      expect(cmd).toBe('claude --resume abc123 --model claude-opus-4-6');
    });
  });

  describe('getDefaultShell', () => {
    it('should return a string', () => {
      const shell = getDefaultShell();
      expect(typeof shell).toBe('string');
      expect(shell.length).toBeGreaterThan(0);
    });

    it('should return a valid shell path on linux/mac', () => {
      if (process.platform !== 'win32') {
        const shell = getDefaultShell();
        expect(shell).toMatch(/\/(bash|zsh|sh|fish)$/);
      }
    });
  });

  describe('delay', () => {
    it('should resolve after the given time', async () => {
      const start = Date.now();
      await delay(50);
      const elapsed = Date.now() - start;
      expect(elapsed).toBeGreaterThanOrEqual(40); // Allow some tolerance
    });
  });
});
