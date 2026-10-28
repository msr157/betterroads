import fs from 'node:fs';
import path from 'node:path';

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

const LOG_DIR = process.env.LOG_DIR || path.resolve(process.cwd(), 'logs');
const MAIN_LOG_FILE = path.join(LOG_DIR, 'betterroads.log');
const ERROR_LOG_FILE = path.join(LOG_DIR, 'error.log');

// Ensure log directory exists
try {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
} catch (e) {
  console.error('[LOGGER_INIT] Failed to create log directory:', e);
}

function writeToFile(filePath: string, line: string) {
  try {
    fs.appendFile(filePath, line + '\n', (err) => {
      if (err) {
        // Fallback to console to avoid crashing
        console.error(`[LOGGER_WRITE_ERROR] ${filePath}:`, err.message);
      }
    });
  } catch (err) {
    console.error(`[LOGGER_EXCEPTION] ${filePath}:`, err);
  }
}

function formatMessage(level: LogLevel, category: string, message: string, data?: unknown): string {
  const timestamp = new Date().toISOString();
  let details = '';
  if (data !== undefined) {
    if (data instanceof Error) {
      const cause = (data as Error & { cause?: unknown }).cause;
      const causeText = cause instanceof Error
        ? ` | cause: ${cause.message}`
        : cause && typeof cause === 'object' && 'message' in cause
          ? ` | cause: ${String((cause as { message: unknown }).message)}`
          : cause && typeof cause === 'object' && 'code' in cause
            ? ` | cause.code: ${String((cause as { code: unknown }).code)}`
            : '';
      details = ` | ${data.stack || data.message}${causeText}`;
    } else if (typeof data === 'object') {
      try {
        details = ` | ${JSON.stringify(data)}`;
      } catch {
        details = ` | [Circular/Unserializable Data]`;
      }
    } else {
      details = ` | ${String(data)}`;
    }
  }
  return `[${timestamp}] [${level}] [${category}] ${message}${details}`;
}

export const log = {
  debug(category: string, message: string, data?: unknown) {
    if (process.env.NODE_ENV !== 'production' || process.env.DEBUG === 'true') {
      const line = formatMessage('DEBUG', category, message, data);
      console.debug(line);
      writeToFile(MAIN_LOG_FILE, line);
    }
  },

  info(category: string, message: string, data?: unknown) {
    const line = formatMessage('INFO', category, message, data);
    console.log(line);
    writeToFile(MAIN_LOG_FILE, line);
  },

  warn(category: string, message: string, data?: unknown) {
    const line = formatMessage('WARN', category, message, data);
    console.warn(line);
    writeToFile(MAIN_LOG_FILE, line);
    writeToFile(ERROR_LOG_FILE, line);
  },

  error(category: string, message: string, error?: unknown) {
    const line = formatMessage('ERROR', category, message, error);
    console.error(line);
    writeToFile(MAIN_LOG_FILE, line);
    writeToFile(ERROR_LOG_FILE, line);
  },
};
