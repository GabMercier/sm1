/**
 * Centralized logging utility for the application.
 *
 * Features:
 * - Manual toggle for debug/info logs
 * - Consistent formatting with prefixes
 * - Flow operations always logged for debugging production issues
 *
 * Usage:
 *   import { logger } from '@/lib/logger';
 *   logger.debug('Debug message', data);
 *   logger.info('Info message');
 *   logger.warn('Warning message');
 *   logger.error('Error message', error);
 *   logger.flow('Flow operation', { flowId, response });
 */

/**
 * ========================================
 * TOGGLE THIS TO ENABLE/DISABLE DEBUG LOGS
 * ========================================
 */

                const ENABLE_DEBUG_LOGS = false;

/**
 * Set to `true` to show debug/info logs
 * Set to `false` to hide debug/info logs (for production)
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'flow';

const LOG_STYLES: Record<LogLevel, string> = {
  debug: 'color: #6b7280', // gray
  info: 'color: #3b82f6',  // blue
  warn: 'color: #f59e0b',  // amber
  error: 'color: #ef4444', // red
  flow: 'color: #10b981',  // green
};

const LOG_PREFIXES: Record<LogLevel, string> = {
  debug: '[DEBUG]',
  info: '[INFO]',
  warn: '[WARN]',
  error: '[ERROR]',
  flow: '[FLOW]',
};

/**
 * Format arguments for console output
 */
const formatArgs = (level: LogLevel, args: unknown[]): unknown[] => {
  const prefix = LOG_PREFIXES[level];
  const timestamp = new Date().toISOString().split('T')[1].slice(0, 12);

  if (typeof args[0] === 'string') {
    return [`%c${prefix} ${timestamp} ${args[0]}`, LOG_STYLES[level], ...args.slice(1)];
  }

  return [`%c${prefix} ${timestamp}`, LOG_STYLES[level], ...args];
};

export const logger = {
  /**
   * Debug logs - only shown in development mode
   * Use for temporary debugging, data exploration, variable inspection
   */
  debug: (...args: unknown[]): void => {
    if (ENABLE_DEBUG_LOGS) {
      console.log(...formatArgs('debug', args));
    }
  },

  /**
   * Info logs - only shown in development mode
   * Use for general information, state changes, user actions
   */
  info: (...args: unknown[]): void => {
    if (ENABLE_DEBUG_LOGS) {
      console.log(...formatArgs('info', args));
    }
  },

  /**
   * Warning logs - always shown
   * Use for potential issues, deprecations, fallback behavior
   */
  warn: (...args: unknown[]): void => {
    console.warn(...formatArgs('warn', args));
  },

  /**
   * Error logs - always shown
   * Use for errors, exceptions, failed operations
   */
  error: (...args: unknown[]): void => {
    console.error(...formatArgs('error', args));
  },

  /**
   * Flow logs - only shown when debug is enabled
   * Use for Power Automate flow calls, API requests, critical operations
   */
  flow: (...args: unknown[]): void => {
    if (ENABLE_DEBUG_LOGS) {
      console.log(...formatArgs('flow', args));
    }
  },

  /**
   * Group logs together (development only)
   */
  group: (label: string, fn: () => void): void => {
    if (ENABLE_DEBUG_LOGS) {
      console.group(label);
      fn();
      console.groupEnd();
    }
  },

  /**
   * Collapsed group (development only)
   */
  groupCollapsed: (label: string, fn: () => void): void => {
    if (ENABLE_DEBUG_LOGS) {
      console.groupCollapsed(label);
      fn();
      console.groupEnd();
    }
  },

  /**
   * Table output (development only)
   */
  table: (data: unknown): void => {
    if (ENABLE_DEBUG_LOGS) {
      console.table(data);
    }
  },
};

export default logger;
