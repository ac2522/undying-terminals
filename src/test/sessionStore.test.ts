import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { SessionStore } from '../sessionStore';
import { SavedSession } from '../types';

describe('SessionStore', () => {
  let tmpDir: string;
  let store: SessionStore;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'undying-test-'));
    store = new SessionStore(tmpDir);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function makeSessions(count: number = 2): SavedSession[] {
    const sessions: SavedSession[] = [];
    for (let i = 0; i < count; i++) {
      sessions.push({
        id: `session-${i}`,
        name: `Terminal ${i}`,
        cwd: `/home/user/project-${i}`,
        isClaudeSession: i === 0,
        claudeSessionId: i === 0 ? 'claude-sess-001' : undefined,
        savedAt: Date.now(),
      });
    }
    return sessions;
  }

  describe('save and load', () => {
    it('should save and load sessions to workspace .vscode/', () => {
      const sessions = makeSessions();
      store.save(sessions);

      const loaded = store.load();
      expect(loaded).toHaveLength(2);
      expect(loaded[0].id).toBe('session-0');
      expect(loaded[0].isClaudeSession).toBe(true);
      expect(loaded[0].claudeSessionId).toBe('claude-sess-001');
      expect(loaded[1].id).toBe('session-1');
      expect(loaded[1].isClaudeSession).toBe(false);
    });

    it('should create .vscode directory if it does not exist', () => {
      const sessions = makeSessions(1);
      store.save(sessions);

      const vscodePath = path.join(tmpDir, '.vscode');
      expect(fs.existsSync(vscodePath)).toBe(true);
      expect(fs.existsSync(path.join(vscodePath, 'undying-terminals.json'))).toBe(true);
    });

    it('should also save to global store', () => {
      const sessions = makeSessions(1);
      store.save(sessions);

      const homeDir = process.env.HOME || process.env.USERPROFILE || '/tmp';
      const globalDir = path.join(homeDir, '.undying-terminals');
      expect(fs.existsSync(globalDir)).toBe(true);
    });

    it('should preserve all session fields', () => {
      const sessions: SavedSession[] = [{
        id: 'full-session',
        name: 'Claude: auth-refactor',
        cwd: '/home/user/project',
        shellPath: '/bin/zsh',
        shellArgs: ['-l'],
        isClaudeSession: true,
        claudeSessionId: 'abc-123',
        claudeSessionName: 'auth-refactor',
        claudeFlags: ['--dangerously-skip-permissions', '--model', 'claude-opus-4-6'],
        env: { NODE_ENV: 'development' },
        savedAt: Date.now(),
        workspaceFolder: '/home/user/project',
        pid: 12345,
      }];

      store.save(sessions);
      const loaded = store.load();

      expect(loaded).toHaveLength(1);
      const s = loaded[0];
      expect(s.shellPath).toBe('/bin/zsh');
      expect(s.shellArgs).toEqual(['-l']);
      expect(s.claudeSessionId).toBe('abc-123');
      expect(s.claudeSessionName).toBe('auth-refactor');
      expect(s.claudeFlags).toEqual(['--dangerously-skip-permissions', '--model', 'claude-opus-4-6']);
      expect(s.env).toEqual({ NODE_ENV: 'development' });
    });
  });

  describe('clear', () => {
    it('should remove saved sessions', () => {
      store.save(makeSessions());
      expect(store.hasSavedSessions()).toBe(true);

      store.clear();
      expect(store.hasSavedSessions()).toBe(false);
      expect(store.load()).toEqual([]);
    });
  });

  describe('hasSavedSessions', () => {
    it('should return false when no sessions saved', () => {
      expect(store.hasSavedSessions()).toBe(false);
    });

    it('should return true when sessions are saved', () => {
      store.save(makeSessions());
      expect(store.hasSavedSessions()).toBe(true);
    });
  });

  describe('without workspace', () => {
    it('should save to global store when no workspace', () => {
      const globalStore = new SessionStore(undefined);
      const sessions = makeSessions(1);
      globalStore.save(sessions);

      const loaded = globalStore.load();
      expect(loaded).toHaveLength(1);

      globalStore.clear();
    });
  });
});
