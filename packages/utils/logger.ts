enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

interface LogContext {
  [key: string]: any;
}

class Logger {
  private level: LogLevel;

  constructor(level: string = process.env.LOG_LEVEL || 'info') {
    this.level = LogLevel[level.toUpperCase() as keyof typeof LogLevel] ?? LogLevel.INFO;
  }

  private formatLog(levelName: string, message: string, context?: LogContext): string {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` ${JSON.stringify(context)}` : '';
    return `[${timestamp}] ${levelName}: ${message}${contextStr}`;
  }

  debug(message: string, context?: LogContext): void {
    if (this.level <= LogLevel.DEBUG) {
      console.log(this.formatLog('DEBUG', message, context));
    }
  }

  info(message: string, context?: LogContext): void {
    if (this.level <= LogLevel.INFO) {
      console.log(this.formatLog('INFO', message, context));
    }
  }

  warn(message: string, context?: LogContext): void {
    if (this.level <= LogLevel.WARN) {
      console.warn(this.formatLog('WARN', message, context));
    }
  }

  error(message: string, error?: Error | LogContext, context?: LogContext): void {
    if (this.level <= LogLevel.ERROR) {
      let errorStr = '';
      if (error instanceof Error) {
        errorStr = ` ${error.message}\n${error.stack}`;
      }
      console.error(this.formatLog('ERROR', message, context ?? (error as LogContext)) + errorStr);
    }
  }
}

export const logger = new Logger();
