"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = void 0;
var LogLevel;
(function (LogLevel) {
    LogLevel[LogLevel["DEBUG"] = 0] = "DEBUG";
    LogLevel[LogLevel["INFO"] = 1] = "INFO";
    LogLevel[LogLevel["WARN"] = 2] = "WARN";
    LogLevel[LogLevel["ERROR"] = 3] = "ERROR";
})(LogLevel || (LogLevel = {}));
class Logger {
    level;
    constructor(level = process.env.LOG_LEVEL || 'info') {
        this.level = LogLevel[level.toUpperCase()] ?? LogLevel.INFO;
    }
    formatLog(levelName, message, context) {
        const timestamp = new Date().toISOString();
        const contextStr = context ? ` ${JSON.stringify(context)}` : '';
        return `[${timestamp}] ${levelName}: ${message}${contextStr}`;
    }
    debug(message, context) {
        if (this.level <= LogLevel.DEBUG) {
            console.log(this.formatLog('DEBUG', message, context));
        }
    }
    info(message, context) {
        if (this.level <= LogLevel.INFO) {
            console.log(this.formatLog('INFO', message, context));
        }
    }
    warn(message, context) {
        if (this.level <= LogLevel.WARN) {
            console.warn(this.formatLog('WARN', message, context));
        }
    }
    error(message, error, context) {
        if (this.level <= LogLevel.ERROR) {
            let errorStr = '';
            if (error instanceof Error) {
                errorStr = ` ${error.message}\n${error.stack}`;
            }
            console.error(this.formatLog('ERROR', message, context ?? error) + errorStr);
        }
    }
}
exports.logger = new Logger();
