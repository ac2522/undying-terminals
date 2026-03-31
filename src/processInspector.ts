import { execSync } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import { ProcessInfo } from './types';

/**
 * Cross-platform process inspector that detects running processes,
 * their working directories, and Claude Code sessions.
 */
export class ProcessInspector {
  private readonly platform: NodeJS.Platform;

  constructor(platform?: NodeJS.Platform) {
    this.platform = platform ?? process.platform;
  }

  /**
   * Get the current working directory of a process by PID.
   */
  getCwd(pid: number): string | undefined {
    try {
      if (this.platform === 'linux') {
        return this.getCwdLinux(pid);
      } else if (this.platform === 'darwin') {
        return this.getCwdDarwin(pid);
      }
    } catch {
      // Process may have exited
    }
    return undefined;
  }

  private getCwdLinux(pid: number): string | undefined {
    const cwdLink = `/proc/${pid}/cwd`;
    try {
      return fs.readlinkSync(cwdLink);
    } catch {
      return undefined;
    }
  }

  private getCwdDarwin(pid: number): string | undefined {
    try {
      const output = execSync(`lsof -p ${pid} -Fn 2>/dev/null | grep '^ncwd' || lsof -p ${pid} -Fn 2>/dev/null | grep '^n/' | head -1`, {
        encoding: 'utf-8',
        timeout: 5000,
      }).trim();
      // lsof output format: "n/path/to/dir"
      if (output.startsWith('n')) {
        return output.substring(1);
      }
    } catch {
      // Process may have exited
    }
    return undefined;
  }

  /**
   * Get child processes of a given PID.
   */
  getChildProcesses(pid: number): ProcessInfo[] {
    try {
      if (this.platform === 'linux') {
        return this.getChildProcessesLinux(pid);
      } else if (this.platform === 'darwin') {
        return this.getChildProcessesDarwin(pid);
      }
    } catch {
      // Process may have exited
    }
    return [];
  }

  private getChildProcessesLinux(pid: number): ProcessInfo[] {
    try {
      // Get all child PIDs
      const output = execSync(`ps --ppid ${pid} -o pid=,args= 2>/dev/null`, {
        encoding: 'utf-8',
        timeout: 5000,
      }).trim();

      if (!output) { return []; }

      const results: ProcessInfo[] = [];
      for (const line of output.split('\n')) {
        const trimmed = line.trim();
        const spaceIdx = trimmed.indexOf(' ');
        if (spaceIdx === -1) { continue; }
        const childPid = parseInt(trimmed.substring(0, spaceIdx), 10);
        if (isNaN(childPid)) { continue; }
        const fullCmd = trimmed.substring(spaceIdx + 1).trim();
        const parts = fullCmd.split(/\s+/);
        results.push({
          pid: childPid,
          command: parts[0],
          args: parts.slice(1),
          cwd: this.getCwd(childPid),
        });
      }
      return results;
    } catch {
      return [];
    }
  }

  private getChildProcessesDarwin(pid: number): ProcessInfo[] {
    try {
      const output = execSync(`ps -o pid=,command= -g ${pid} 2>/dev/null`, {
        encoding: 'utf-8',
        timeout: 5000,
      }).trim();

      if (!output) { return []; }

      const results: ProcessInfo[] = [];
      for (const line of output.split('\n')) {
        const trimmed = line.trim();
        const spaceIdx = trimmed.indexOf(' ');
        if (spaceIdx === -1) { continue; }
        const childPid = parseInt(trimmed.substring(0, spaceIdx), 10);
        if (isNaN(childPid) || childPid === pid) { continue; }
        const fullCmd = trimmed.substring(spaceIdx + 1).trim();
        const parts = fullCmd.split(/\s+/);
        results.push({
          pid: childPid,
          command: parts[0],
          args: parts.slice(1),
          cwd: this.getCwd(childPid),
        });
      }
      return results;
    } catch {
      return [];
    }
  }

  /**
   * Recursively find Claude Code processes in the process tree.
   */
  findClaudeProcesses(pid: number): ProcessInfo[] {
    const children = this.getChildProcesses(pid);
    const claudeProcesses: ProcessInfo[] = [];

    for (const child of children) {
      if (this.isClaudeProcess(child)) {
        claudeProcesses.push(child);
      }
      // Also check grandchildren (claude may be a child of a shell)
      const grandchildren = this.getChildProcesses(child.pid);
      for (const gc of grandchildren) {
        if (this.isClaudeProcess(gc)) {
          claudeProcesses.push(gc);
        }
      }
    }

    return claudeProcesses;
  }

  /**
   * Check if a process is a Claude Code process.
   */
  isClaudeProcess(proc: ProcessInfo): boolean {
    const cmd = path.basename(proc.command);
    return cmd === 'claude' || proc.command.includes('claude-code') ||
      proc.args.some(a => a.includes('claude'));
  }

  /**
   * Extract Claude session ID from process arguments.
   */
  extractClaudeSessionId(proc: ProcessInfo): string | undefined {
    const allArgs = [proc.command, ...proc.args];
    for (let i = 0; i < allArgs.length; i++) {
      const arg = allArgs[i];
      if ((arg === '--session-id' || arg === '--resume' || arg === '-r') && i + 1 < allArgs.length) {
        return allArgs[i + 1];
      }
      if (arg.startsWith('--session-id=')) {
        return arg.split('=')[1];
      }
      if (arg.startsWith('--resume=')) {
        return arg.split('=')[1];
      }
    }
    return undefined;
  }

  /**
   * Extract Claude session name from process arguments.
   */
  extractClaudeSessionName(proc: ProcessInfo): string | undefined {
    const allArgs = [proc.command, ...proc.args];
    for (let i = 0; i < allArgs.length; i++) {
      const arg = allArgs[i];
      if ((arg === '--name' || arg === '-n') && i + 1 < allArgs.length) {
        return allArgs[i + 1];
      }
      if (arg.startsWith('--name=')) {
        return arg.split('=')[1];
      }
    }
    return undefined;
  }

  /**
   * Extract additional Claude CLI flags from process arguments.
   */
  extractClaudeFlags(proc: ProcessInfo): string[] {
    const flags: string[] = [];
    const keepFlags = [
      '--dangerously-skip-permissions',
      '--verbose',
      '--model',
      '--max-turns',
    ];
    const allArgs = proc.args;
    for (let i = 0; i < allArgs.length; i++) {
      const arg = allArgs[i];
      for (const flag of keepFlags) {
        if (arg === flag) {
          flags.push(arg);
          // If flag takes a value, include it
          if ((flag === '--model' || flag === '--max-turns') && i + 1 < allArgs.length) {
            flags.push(allArgs[i + 1]);
            i++;
          }
        }
      }
    }
    return flags;
  }

  /**
   * Get the shell path for a terminal PID.
   */
  getShellPath(pid: number): string | undefined {
    try {
      if (this.platform === 'linux') {
        const exe = fs.readlinkSync(`/proc/${pid}/exe`);
        return exe;
      } else if (this.platform === 'darwin') {
        const output = execSync(`ps -o comm= -p ${pid} 2>/dev/null`, {
          encoding: 'utf-8',
          timeout: 5000,
        }).trim();
        return output || undefined;
      }
    } catch {
      // Process may have exited
    }
    return undefined;
  }

  /**
   * Try to find Claude session ID from ~/.claude/ directory for a given project path.
   */
  findClaudeSessionFromHistory(projectPath: string): string | undefined {
    try {
      const homeDir = process.env.HOME || process.env.USERPROFILE || '';
      const historyFile = path.join(homeDir, '.claude', 'projects', this.sanitizePath(projectPath), '.history');

      if (!fs.existsSync(historyFile)) {
        // Try the global history
        const globalHistory = path.join(homeDir, '.claude', 'history.jsonl');
        if (fs.existsSync(globalHistory)) {
          return this.findSessionInHistory(globalHistory, projectPath);
        }
        return undefined;
      }

      // Read the most recent session from the project history
      const files = fs.readdirSync(historyFile);
      if (files.length === 0) { return undefined; }

      // Sort by modification time, newest first
      const sorted = files
        .map(f => ({ name: f, mtime: fs.statSync(path.join(historyFile, f)).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime);

      // The filename is typically the session ID
      return sorted[0].name.replace(/\.json$/, '');
    } catch {
      return undefined;
    }
  }

  private findSessionInHistory(historyFile: string, projectPath: string): string | undefined {
    try {
      const content = fs.readFileSync(historyFile, 'utf-8');
      const lines = content.trim().split('\n').reverse();
      for (const line of lines) {
        try {
          const entry = JSON.parse(line);
          if (entry.cwd === projectPath || entry.directory === projectPath) {
            return entry.sessionId || entry.session_id;
          }
        } catch {
          continue;
        }
      }
    } catch {
      // File may not exist or be malformed
    }
    return undefined;
  }

  private sanitizePath(p: string): string {
    // Claude stores projects with path separators replaced
    return p.replace(/\//g, '-').replace(/^-/, '');
  }
}
