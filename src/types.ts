/**
 * Represents a saved terminal session that can be restored.
 */
export interface SavedSession {
  /** Unique identifier for this saved session */
  id: string;
  /** Terminal display name */
  name: string;
  /** Working directory at time of save */
  cwd: string;
  /** Shell executable path (e.g., /bin/bash, /bin/zsh) */
  shellPath?: string;
  /** Shell arguments */
  shellArgs?: string[];
  /** Whether this terminal was running Claude Code */
  isClaudeSession: boolean;
  /** Claude Code session ID for --resume */
  claudeSessionId?: string;
  /** Claude Code session name (from --name or /rename) */
  claudeSessionName?: string;
  /** Additional CLI flags used with Claude (e.g., --dangerously-skip-permissions) */
  claudeFlags?: string[];
  /** Environment variables set for this terminal */
  env?: Record<string, string>;
  /** Timestamp when this session was saved */
  savedAt: number;
  /** Workspace folder URI this terminal belongs to */
  workspaceFolder?: string;
  /** The process ID of the terminal shell (for tracking) */
  pid?: number;
}

/**
 * State file persisted to disk.
 */
export interface PersistedState {
  version: number;
  sessions: SavedSession[];
  savedAt: number;
  workspacePath?: string;
}

/**
 * Tracked terminal - an active terminal being monitored.
 */
export interface TrackedTerminal {
  /** VS Code terminal instance */
  terminalIndex: number;
  /** Terminal name */
  name: string;
  /** Process ID of the shell */
  pid?: number;
  /** Detected working directory */
  cwd?: string;
  /** Whether Claude Code is running */
  isClaudeSession: boolean;
  /** Claude session ID */
  claudeSessionId?: string;
  /** Claude session name */
  claudeSessionName?: string;
  /** Claude CLI flags */
  claudeFlags?: string[];
  /** Shell path */
  shellPath?: string;
  /** When tracking started */
  trackedAt: number;
}

/**
 * Result of inspecting a process.
 */
export interface ProcessInfo {
  pid: number;
  command: string;
  args: string[];
  cwd?: string;
}
