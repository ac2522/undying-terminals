import * as vscode from 'vscode';
import { SavedSession } from './types';
import { delay, buildClaudeResumeCommand, getDefaultShell } from './utils';

/**
 * Restores terminal sessions from saved state.
 */
export class SessionRestorer {
  constructor(
    private delayMs: number = 500,
    private resumeClaude: boolean = true,
  ) {}

  /**
   * Restore all saved sessions, creating terminals and optionally
   * resuming Claude Code sessions.
   */
  async restoreAll(sessions: SavedSession[]): Promise<vscode.Terminal[]> {
    const terminals: vscode.Terminal[] = [];

    for (const session of sessions) {
      const terminal = await this.restoreOne(session);
      if (terminal) {
        terminals.push(terminal);
      }
      // Delay between terminal creations for stability
      if (this.delayMs > 0) {
        await delay(this.delayMs);
      }
    }

    return terminals;
  }

  /**
   * Restore a single terminal session.
   */
  async restoreOne(session: SavedSession): Promise<vscode.Terminal | undefined> {
    try {
      const options: vscode.TerminalOptions = {
        name: this.getTerminalName(session),
        cwd: session.cwd || undefined,
        shellPath: session.shellPath || getDefaultShell(),
        shellArgs: session.shellArgs,
        env: session.env,
      };

      const terminal = vscode.window.createTerminal(options);

      // If it's a Claude session and resume is enabled, send the resume command
      if (session.isClaudeSession && this.resumeClaude) {
        const cmd = buildClaudeResumeCommand(
          session.claudeSessionId,
          session.claudeSessionName,
          session.claudeFlags,
        );
        // Small delay to let the shell initialize
        await delay(300);
        terminal.sendText(cmd);
      }

      return terminal;
    } catch (e) {
      console.error(`Failed to restore terminal "${session.name}":`, e);
      return undefined;
    }
  }

  private getTerminalName(session: SavedSession): string {
    if (session.isClaudeSession) {
      const suffix = session.claudeSessionName || session.claudeSessionId?.substring(0, 8) || '';
      return suffix ? `Claude: ${suffix}` : `Claude (restored)`;
    }
    return session.name || 'Restored Terminal';
  }
}
