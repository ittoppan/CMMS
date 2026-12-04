export const SESSION_STATUS_PATH = "/api/v1/session.php";
export const SESSION_EXPIRED_CODE = "SESSION_EXPIRED";
export const SESSION_EXPIRED_LOGIN_PATH = "/login?error=session_expired";

export interface SessionStatus {
  success: boolean;
  user_id?: number;
  timeout_mins: number;
  last_activity: number;
  server_time: number;
  expires_in_seconds: number | null;
}

export async function responseErrorCode(res: Response): Promise<string> {
  try {
    const data = await res.clone().json();
    return typeof data?.code === "string" ? data.code : "";
  } catch {
    return "";
  }
}

export function loginPathForErrorCode(code: string): string {
  return code === SESSION_EXPIRED_CODE ? SESSION_EXPIRED_LOGIN_PATH : "/login";
}