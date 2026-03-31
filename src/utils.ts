import * as crypto from 'crypto';

/**
 * Generate a short unique ID for sessions.
 */
export function generateId(): string {
  return crypto.randomBytes(8).toString('hex');
}

/**
 * Delay execution for a given number of milliseconds.
 */
export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Get the default shell for the current platform.
 */
export function getDefaultShell(): string {
  if (process.platform === 'win32') {
    return process.env.COMSPEC || 'cmd.exe';
  }
  return process.env.SHELL || '/bin/bash';
}

/**
 * Build the claude command with resume flags.
 */
export function buildClaudeResumeCommand(
  sessionId?: string,
  sessionName?: string,
  flags?: string[],
): string {
  const parts = ['claude'];

  if (sessionId) {
    parts.push('--resume', sessionId);
  } else if (sessionName) {
    parts.push('--resume', sessionName);
  } else {
    parts.push('--continue');
  }

  if (flags && flags.length > 0) {
    parts.push(...flags);
  }

  return parts.join(' ');
}
