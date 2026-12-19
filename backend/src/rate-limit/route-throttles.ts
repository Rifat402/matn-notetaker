const MINUTE = 60_000;

/**
 * Per-route limits for expensive or sensitive routes. Limits are resolved per
 * request from the validated environment, so deployments (and the e2e stack)
 * can tune them without code changes.
 */
export const CREDENTIAL_THROTTLE = {
  default: { ttl: MINUTE, limit: () => Number(process.env.AUTH_RATE_LIMIT ?? 10) },
};

export const EXPORT_THROTTLE = {
  default: { ttl: MINUTE, limit: () => Number(process.env.EXPORT_RATE_LIMIT ?? 10) },
};
