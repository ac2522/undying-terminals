# Undying Terminals

A VS Code extension that persists and restores terminal sessions across crashes, shutdowns, and restarts — with special support for **Claude Code** session resumption.

## The Problem

You're deep in a VS Code session with 20-30 terminals open, many running Claude Code sessions. Your laptop dies, VS Code crashes, or you restart. All terminals are gone. All Claude conversations vanish.

## The Solution

Undying Terminals automatically:
- **Tracks** all open terminal sessions (working directory, shell, process info)
- **Detects** Claude Code sessions and captures their session IDs
- **Saves** session state periodically and on VS Code close
- **Restores** terminals on VS Code restart, with Claude sessions resumed via `claude --resume`

## Features

- **Automatic session tracking** — monitors all terminals via process inspection
- **Claude Code detection** — finds running Claude processes and extracts session IDs, names, and flags
- **Cross-platform** — works on Linux (`/proc` filesystem) and macOS (`lsof`/`ps`)
- **Auto-save** — saves session state every 30 seconds and when terminals close
- **Auto-restore prompt** — on VS Code startup, prompts to restore saved sessions
- **Selective restore** — restore all sessions, only non-Claude sessions, or dismiss
- **Status bar indicator** — shows tracked terminal and Claude session counts
- **Manual controls** — save, restore, clear, and view status via command palette

## Installation

### From Source
```bash
git clone https://github.com/YOUR_USERNAME/undying-terminals.git
cd undying-terminals
npm install
npm run compile
```

Then install in VS Code:
```bash
# Package the extension
npx vsce package
# Install the .vsix file
code --install-extension undying-terminals-0.1.0.vsix
```

### Development
```bash
npm install
npm run watch    # Watch mode for development
npm run test:unit  # Run unit tests
```

Press `F5` in VS Code to launch an Extension Development Host.

## How It Works

### Session Tracking
1. On activation, the extension starts monitoring all open terminals
2. Every 10 seconds (configurable), it inspects terminal processes:
   - Gets the working directory via `/proc/<pid>/cwd` (Linux) or `lsof` (macOS)
   - Scans child processes for Claude Code instances
   - Extracts Claude session IDs, names, and CLI flags from process arguments
3. Session data is saved to `.vscode/undying-terminals.json` in your workspace

### Claude Detection
The extension detects Claude Code by:
- Scanning child processes of each terminal shell
- Looking for processes named `claude` or `claude-code`
- Extracting `--session-id`, `--resume`, `--name` flags from process arguments
- Falling back to `~/.claude/` history files for session ID lookup

### Session Restoration
On VS Code startup:
1. Checks for saved session data
2. Prompts: "Restore All", "Restore Non-Claude", or "Dismiss"
3. Creates terminals with saved working directories and shell paths
4. For Claude sessions: sends `claude --resume <session-id>` to resume conversations

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `undyingTerminals.enableAutoRestore` | `true` | Prompt to restore sessions on startup |
| `undyingTerminals.enableAutoSave` | `true` | Periodically save session state |
| `undyingTerminals.pollIntervalSeconds` | `10` | Process inspection interval |
| `undyingTerminals.resumeClaudeSessions` | `true` | Resume Claude sessions with `--resume` |
| `undyingTerminals.maxSavedSessions` | `50` | Max sessions to save |
| `undyingTerminals.restoreDelay` | `500` | Delay (ms) between restoring terminals |

## Commands

Open the command palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) and type "Undying":

- **Save All Sessions Now** — manually save current terminal state
- **Restore All Saved Sessions** — restore from saved state
- **Clear All Saved Sessions** — delete saved session data
- **Show Session Status** — display tracking/saved counts

## How Session Data Is Stored

Sessions are saved in two locations:
1. **Workspace**: `.vscode/undying-terminals.json` — preferred, workspace-specific
2. **Global**: `~/.undying-terminals/` — backup, keyed by workspace path

The saved data includes:
- Terminal name and working directory
- Shell path and arguments
- Claude session ID, name, and CLI flags
- Environment variables
- Timestamp

## Requirements

- VS Code 1.85.0 or later
- Linux or macOS (Windows support planned)
- [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code) for Claude session features

## License

MIT
