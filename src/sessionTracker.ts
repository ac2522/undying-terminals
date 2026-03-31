import * as vscode from 'vscode';
import { ProcessInspector } from './processInspector';
import { TrackedTerminal, SavedSession } from './types';
import { generateId } from './utils';

/**
 * Tracks active VS Code terminals and detects Claude Code sessions.
 * Uses periodic polling to inspect processes since VS Code doesn't
 * provide direct process info APIs.
 */
export class SessionTracker implements vscode.Disposable {
  private tracked = new Map<vscode.Terminal, TrackedTerminal>();
  private inspector: ProcessInspector;
  private pollTimer: ReturnType<typeof setInterval> | undefined;
  private disposables: vscode.Disposable[] = [];

  constructor(
    private pollIntervalMs: number = 10000,
    inspector?: ProcessInspector,
  ) {
    this.inspector = inspector ?? new ProcessInspector();
  }

  /**
   * Start tracking terminals.
   */
  start(): void {
    // Track existing terminals
    for (const terminal of vscode.window.terminals) {
      this.trackTerminal(terminal);
    }

    // Listen for new terminals
    this.disposables.push(
      vscode.window.onDidOpenTerminal(t => this.trackTerminal(t)),
      vscode.window.onDidCloseTerminal(t => this.untrackTerminal(t)),
    );

    // Start polling for process info
    this.pollTimer = setInterval(() => this.pollAll(), this.pollIntervalMs);

    // Do an initial poll
    this.pollAll();
  }

  /**
   * Get all currently tracked terminals as SavedSessions.
   */
  getSessions(): SavedSession[] {
    const sessions: SavedSession[] = [];
    for (const [terminal, tracked] of this.tracked) {
      sessions.push({
        id: generateId(),
        name: terminal.name || tracked.name,
        cwd: tracked.cwd || '',
        shellPath: tracked.shellPath,
        isClaudeSession: tracked.isClaudeSession,
        claudeSessionId: tracked.claudeSessionId,
        claudeSessionName: tracked.claudeSessionName,
        claudeFlags: tracked.claudeFlags,
        pid: tracked.pid,
        savedAt: Date.now(),
      });
    }
    return sessions;
  }

  /**
   * Get count of tracked terminals.
   */
  get count(): number {
    return this.tracked.size;
  }

  /**
   * Get count of Claude sessions.
   */
  get claudeCount(): number {
    let count = 0;
    for (const tracked of this.tracked.values()) {
      if (tracked.isClaudeSession) { count++; }
    }
    return count;
  }

  private trackTerminal(terminal: vscode.Terminal): void {
    if (this.tracked.has(terminal)) { return; }

    const tracked: TrackedTerminal = {
      terminalIndex: vscode.window.terminals.indexOf(terminal),
      name: terminal.name,
      isClaudeSession: false,
      trackedAt: Date.now(),
    };

    this.tracked.set(terminal, tracked);

    // Get PID asynchronously
    terminal.processId.then(pid => {
      if (pid !== undefined) {
        tracked.pid = pid;
        this.inspectProcess(tracked);
      }
    });
  }

  private untrackTerminal(terminal: vscode.Terminal): void {
    this.tracked.delete(terminal);
  }

  private async pollAll(): Promise<void> {
    for (const [terminal, tracked] of this.tracked) {
      if (tracked.pid) {
        this.inspectProcess(tracked);
      } else {
        // Try to get PID again
        try {
          const pid = await terminal.processId;
          if (pid !== undefined) {
            tracked.pid = pid;
            this.inspectProcess(tracked);
          }
        } catch {
          // Terminal may have closed
        }
      }
      // Update name in case it changed
      tracked.name = terminal.name;
    }
  }

  private inspectProcess(tracked: TrackedTerminal): void {
    if (!tracked.pid) { return; }

    // Update CWD
    const cwd = this.inspector.getCwd(tracked.pid);
    if (cwd) { tracked.cwd = cwd; }

    // Update shell path
    const shellPath = this.inspector.getShellPath(tracked.pid);
    if (shellPath) { tracked.shellPath = shellPath; }

    // Look for Claude processes
    const claudeProcs = this.inspector.findClaudeProcesses(tracked.pid);
    if (claudeProcs.length > 0) {
      const claude = claudeProcs[0];
      tracked.isClaudeSession = true;
      tracked.claudeSessionId = this.inspector.extractClaudeSessionId(claude) || tracked.claudeSessionId;
      tracked.claudeSessionName = this.inspector.extractClaudeSessionName(claude) || tracked.claudeSessionName;
      tracked.claudeFlags = this.inspector.extractClaudeFlags(claude);

      // If we couldn't get session ID from args, try to find it from history
      if (!tracked.claudeSessionId && tracked.cwd) {
        tracked.claudeSessionId = this.inspector.findClaudeSessionFromHistory(tracked.cwd);
      }
    } else {
      // Claude may have exited but we still want to track the terminal
      // Don't clear isClaudeSession once set - the session ID is still valid for resume
    }
  }

  dispose(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.tracked.clear();
  }
}
