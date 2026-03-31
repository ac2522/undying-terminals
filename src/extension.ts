import * as vscode from 'vscode';
import { SessionTracker } from './sessionTracker';
import { SessionStore } from './sessionStore';
import { SessionRestorer } from './sessionRestorer';

let tracker: SessionTracker | undefined;
let store: SessionStore | undefined;
let autoSaveTimer: ReturnType<typeof setInterval> | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const config = vscode.workspace.getConfiguration('undyingTerminals');
  const workspacePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

  store = new SessionStore(workspacePath);

  const pollInterval = (config.get<number>('pollIntervalSeconds') || 10) * 1000;
  tracker = new SessionTracker(pollInterval);

  const restorer = new SessionRestorer(
    config.get<number>('restoreDelay') || 500,
    config.get<boolean>('resumeClaudeSessions') ?? true,
  );

  // Register commands
  context.subscriptions.push(
    vscode.commands.registerCommand('undyingTerminals.saveNow', () => {
      saveAllSessions();
      vscode.window.showInformationMessage(
        `Undying Terminals: Saved ${tracker?.count || 0} sessions (${tracker?.claudeCount || 0} Claude).`
      );
    }),

    vscode.commands.registerCommand('undyingTerminals.restoreAll', async () => {
      const sessions = store!.load();
      if (sessions.length === 0) {
        vscode.window.showInformationMessage('Undying Terminals: No saved sessions to restore.');
        return;
      }

      const claudeCount = sessions.filter(s => s.isClaudeSession).length;
      const msg = `Restore ${sessions.length} terminals (${claudeCount} Claude sessions)?`;
      const choice = await vscode.window.showInformationMessage(msg, 'Restore All', 'Cancel');
      if (choice !== 'Restore All') { return; }

      const restored = await restorer.restoreAll(sessions);
      vscode.window.showInformationMessage(
        `Undying Terminals: Restored ${restored.length} terminals.`
      );
      // Clear saved sessions after successful restore
      store!.clear();
    }),

    vscode.commands.registerCommand('undyingTerminals.clearSaved', () => {
      store!.clear();
      vscode.window.showInformationMessage('Undying Terminals: Cleared all saved sessions.');
    }),

    vscode.commands.registerCommand('undyingTerminals.showStatus', () => {
      const tracked = tracker?.count || 0;
      const claude = tracker?.claudeCount || 0;
      const saved = store!.load();
      const savedClaude = saved.filter(s => s.isClaudeSession).length;
      vscode.window.showInformationMessage(
        `Undying Terminals: Tracking ${tracked} terminals (${claude} Claude). ` +
        `${saved.length} saved (${savedClaude} Claude).`
      );
    }),
  );

  // Start tracking
  tracker.start();
  context.subscriptions.push(tracker);

  // Auto-save periodically
  if (config.get<boolean>('enableAutoSave') ?? true) {
    // Save every 30 seconds
    autoSaveTimer = setInterval(() => saveAllSessions(), 30000);

    // Save when a terminal closes (session state may change)
    context.subscriptions.push(
      vscode.window.onDidCloseTerminal(() => {
        // Short delay to let tracker update
        setTimeout(() => saveAllSessions(), 500);
      }),
    );
  }

  // Auto-restore on startup
  if (config.get<boolean>('enableAutoRestore') ?? true) {
    const saved = store.load();
    if (saved.length > 0) {
      const claudeCount = saved.filter(s => s.isClaudeSession).length;
      const regularCount = saved.length - claudeCount;

      let msg = `Undying Terminals found ${saved.length} saved session(s)`;
      if (claudeCount > 0) {
        msg += ` (${claudeCount} Claude)`;
      }
      msg += '. Restore them?';

      vscode.window.showInformationMessage(msg, 'Restore All', 'Restore Non-Claude', 'Dismiss')
        .then(async choice => {
          if (choice === 'Restore All') {
            await restorer.restoreAll(saved);
            store!.clear();
          } else if (choice === 'Restore Non-Claude') {
            const nonClaude = saved.filter(s => !s.isClaudeSession);
            await restorer.restoreAll(nonClaude);
            // Keep Claude sessions in store for later
            const claudeOnly = saved.filter(s => s.isClaudeSession);
            store!.save(claudeOnly);
          }
        });
    }
  }

  // Status bar item
  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = 'undyingTerminals.showStatus';
  statusBar.tooltip = 'Undying Terminals - Click for status';
  context.subscriptions.push(statusBar);

  // Update status bar periodically
  const updateStatusBar = () => {
    const count = tracker?.count || 0;
    const claude = tracker?.claudeCount || 0;
    if (count > 0) {
      statusBar.text = `$(terminal) ${count}${claude > 0 ? ` (${claude} Claude)` : ''}`;
      statusBar.show();
    } else {
      statusBar.hide();
    }
  };
  const statusTimer = setInterval(updateStatusBar, 5000);
  updateStatusBar();

  context.subscriptions.push({
    dispose: () => {
      if (autoSaveTimer) { clearInterval(autoSaveTimer); }
      clearInterval(statusTimer);
    },
  });

  console.log('Undying Terminals activated');
}

export function deactivate(): void {
  // Save sessions on deactivation (VS Code closing)
  saveAllSessions();
  console.log('Undying Terminals deactivated - sessions saved');
}

function saveAllSessions(): void {
  if (!tracker || !store) { return; }
  const sessions = tracker.getSessions();
  if (sessions.length > 0) {
    store.save(sessions);
  }
}
