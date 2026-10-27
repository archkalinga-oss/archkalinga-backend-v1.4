export type SecurityEmailTemplate =
  | "verify-email"
  | "reset-password"
  | "login-otp"
  | "workspace-invitation"
  | "project-invitation";

export function emailSubject(template: SecurityEmailTemplate): string {
  return {
    "verify-email": "Verify email",
    "reset-password": "Reset password",
    "login-otp": "Login verification",
    "workspace-invitation": "Workspace invitation",
    "project-invitation": "Project invitation",
  }[template];
}

/** A fixed same-origin destination carries no credential; code entry uses the existing HTTP APIs. */
export function securityEmailText(
  template: SecurityEmailTemplate,
  token: string,
  webOrigin: string,
): string {
  const path = {
    "verify-email": "/auth/verify-email",
    "reset-password": "/auth/reset-password",
    "login-otp": "/auth/otp",
    "workspace-invitation": "/invitations",
    "project-invitation": "/invitations",
  }[template];
  return `Your ${emailSubject(template).toLowerCase()} code: ${token}\nOpen ${new URL(path, webOrigin).href} and enter this code.\nDo not share this code. If it has expired or was already used, request a new code from the sign-in screen. Invitations must still be active; ask the inviter to resend if revoked or expired.`;
}

export function workflowEmailText(webOrigin: string): string {
  return `Work requiring your attention has changed. Sign in to view your inbox: ${new URL("/inbox", webOrigin).href}\nAccess is checked when you open the notification.`;
}
