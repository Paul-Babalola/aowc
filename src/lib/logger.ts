let _requestId: string | undefined;
let _organizationId: string | undefined;

export function setLogContext(requestId?: string, organizationId?: string) {
  _requestId = requestId;
  _organizationId = organizationId;
}

interface LogEntry {
  level: string;
  timestamp: string;
  requestId?: string;
  organizationId?: string;
  message: string;
  context?: unknown;
}

function write(level: string, message: string, context?: unknown) {
  const entry: LogEntry = {
    level,
    timestamp: new Date().toISOString(),
    message,
  };
  if (_requestId) entry.requestId = _requestId;
  if (_organizationId) entry.organizationId = _organizationId;
  if (context !== undefined) entry.context = context;

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, context?: unknown) => write("info", message, context),
  warn: (message: string, context?: unknown) => write("warn", message, context),
  error: (message: string, context?: unknown) => write("error", message, context),
};
