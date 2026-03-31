import * as fs from 'fs';
import * as path from 'path';
import { PersistedState, SavedSession } from './types';

const STATE_VERSION = 1;
const STATE_FILENAME = 'undying-terminals.json';

/**
 * Handles persistence of terminal session data to disk.
 * Stores per-workspace in .vscode/ and a global fallback in ~/.undying-terminals/
 */
export class SessionStore {
  private globalStorePath: string;

  constructor(private workspacePath?: string) {
    const homeDir = process.env.HOME || process.env.USERPROFILE || '/tmp';
    this.globalStorePath = path.join(homeDir, '.undying-terminals');
  }

  /**
   * Save sessions to disk. Saves to workspace .vscode/ if available,
   * otherwise to global store.
   */
  save(sessions: SavedSession[]): void {
    const state: PersistedState = {
      version: STATE_VERSION,
      sessions,
      savedAt: Date.now(),
      workspacePath: this.workspacePath,
    };

    const json = JSON.stringify(state, null, 2);

    // Save to workspace
    if (this.workspacePath) {
      const wsDir = path.join(this.workspacePath, '.vscode');
      this.ensureDir(wsDir);
      fs.writeFileSync(path.join(wsDir, STATE_FILENAME), json, 'utf-8');
    }

    // Always save to global store as backup
    this.ensureDir(this.globalStorePath);
    const globalFile = this.workspacePath
      ? path.join(this.globalStorePath, this.workspaceKey() + '.json')
      : path.join(this.globalStorePath, 'default.json');
    fs.writeFileSync(globalFile, json, 'utf-8');
  }

  /**
   * Load sessions from disk. Prefers workspace .vscode/ over global store.
   */
  load(): SavedSession[] {
    // Try workspace first
    if (this.workspacePath) {
      const wsFile = path.join(this.workspacePath, '.vscode', STATE_FILENAME);
      const sessions = this.loadFromFile(wsFile);
      if (sessions) { return sessions; }
    }

    // Fall back to global store
    const globalFile = this.workspacePath
      ? path.join(this.globalStorePath, this.workspaceKey() + '.json')
      : path.join(this.globalStorePath, 'default.json');
    return this.loadFromFile(globalFile) || [];
  }

  /**
   * Clear saved sessions.
   */
  clear(): void {
    if (this.workspacePath) {
      const wsFile = path.join(this.workspacePath, '.vscode', STATE_FILENAME);
      this.removeFile(wsFile);
    }
    const globalFile = this.workspacePath
      ? path.join(this.globalStorePath, this.workspaceKey() + '.json')
      : path.join(this.globalStorePath, 'default.json');
    this.removeFile(globalFile);
  }

  /**
   * Check if there are saved sessions.
   */
  hasSavedSessions(): boolean {
    return this.load().length > 0;
  }

  private loadFromFile(filePath: string): SavedSession[] | null {
    try {
      if (!fs.existsSync(filePath)) { return null; }
      const content = fs.readFileSync(filePath, 'utf-8');
      const state: PersistedState = JSON.parse(content);
      if (state.version !== STATE_VERSION) { return null; }
      return state.sessions;
    } catch {
      return null;
    }
  }

  private ensureDir(dir: string): void {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private removeFile(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Ignore
    }
  }

  private workspaceKey(): string {
    if (!this.workspacePath) { return 'default'; }
    // Create a safe filename from workspace path
    return this.workspacePath
      .replace(/[^a-zA-Z0-9]/g, '_')
      .replace(/_+/g, '_')
      .substring(0, 100);
  }
}
