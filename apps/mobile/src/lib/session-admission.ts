import { ApiError } from './api-error';

// Credentials may exist while getMe is still pending. Only the controller's
// verified state admits business requests, including delayed upload continuations.
// Held on globalThis for the same Fast Refresh reason as the session token.
const holder = globalThis as { __tongzhangAdmitted?: boolean };
export const sessionAdmission = {
  set(value: boolean) {
    holder.__tongzhangAdmitted = value;
  },
  require() {
    if (!holder.__tongzhangAdmitted)
      throw new ApiError('SESSION_VERIFICATION_REQUIRED', '请先登录并完成在线核验');
  },
};
