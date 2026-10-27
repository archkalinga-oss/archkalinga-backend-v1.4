import type { PublicResponseConstructor } from "../../common/serializers/interfaces/public-response-constructor.js";
import { SessionTokensSerializer } from "./session-tokens-serializer.js";
import { ConfigureTwoFactorResponseSerializer } from "./configure-two-factor-response-serializer.js";
import { SessionOtpChallengeSerializer } from "./session-otp-challenge-serializer.js";
import { BootstrapSessionResponseSerializer } from "./bootstrap-session-response-serializer.js";
import { LogoutSessionResponseSerializer } from "./logout-session-response-serializer.js";
import { ListSessionResponseItemSerializer } from "./list-session-response-item-serializer.js";
import { ReauthenticateSessionResponseSerializer } from "./reauthenticate-session-response-serializer.js";
import { SignupAccountResponseSerializer } from "./signup-account-response-serializer.js";
import { VerifyEmailAccountResponseSerializer } from "./verify-email-account-response-serializer.js";
import { ResetPasswordAccountResponseSerializer } from "./reset-password-account-response-serializer.js";
import { CurrentUserResponseSerializer } from "./current-user-response-serializer.js";
import { DiscoverWorkspaceMembersResponseItemSerializer } from "./discover-workspace-members-response-item-serializer.js";
import { UserDirectoryResponseItemSerializer } from "./user-directory-response-item-serializer.js";
import { OffboardingUserProfileResponseSerializer } from "./offboarding-user-profile-response-serializer.js";
import { OffboardingUserProfileResponseReporteeDutiesItemSerializer } from "./offboarding-user-profile-response-reportee-duties-item-serializer.js";
import { OffboardingUserProfileResponseWorkspacesItemSerializer } from "./offboarding-user-profile-response-workspaces-item-serializer.js";
import { OffboardingUserProfileResponseProjectsItemSerializer } from "./offboarding-user-profile-response-projects-item-serializer.js";

export const UsersResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  OtpController_validate: SessionTokensSerializer,
  OtpController_configure: ConfigureTwoFactorResponseSerializer,
  "SessionController_login.anyOf.0": SessionTokensSerializer,
  "SessionController_login.anyOf.1": SessionOtpChallengeSerializer,
  SessionController_bootstrap: BootstrapSessionResponseSerializer,
  SessionController_refresh: SessionTokensSerializer,
  SessionController_logout: LogoutSessionResponseSerializer,
  SessionController_logoutAll: LogoutSessionResponseSerializer,
  "SessionController_list.items": ListSessionResponseItemSerializer,
  SessionController_revoke: LogoutSessionResponseSerializer,
  SessionController_reauthenticate: ReauthenticateSessionResponseSerializer,
  AccountController_signup: SignupAccountResponseSerializer,
  AccountController_verifyEmail: VerifyEmailAccountResponseSerializer,
  AccountController_resend: SignupAccountResponseSerializer,
  AccountController_forgotPassword: SignupAccountResponseSerializer,
  AccountController_resetPassword: ResetPasswordAccountResponseSerializer,
  AccountController_changePassword: ResetPasswordAccountResponseSerializer,
  ProfileController_me: CurrentUserResponseSerializer,
  ProfileController_update: CurrentUserResponseSerializer,
  "ProfileController_discovery.items":
    DiscoverWorkspaceMembersResponseItemSerializer,
  "ProfileController_users.items": UserDirectoryResponseItemSerializer,
  ProfileController_offboarding: OffboardingUserProfileResponseSerializer,
  "ProfileController_offboarding.properties.reporteeDuties.items":
    OffboardingUserProfileResponseReporteeDutiesItemSerializer,
  "ProfileController_offboarding.properties.workspaces.items":
    OffboardingUserProfileResponseWorkspacesItemSerializer,
  "ProfileController_offboarding.properties.projects.items":
    OffboardingUserProfileResponseProjectsItemSerializer,
  ProfileController_setDisabled: ConfigureTwoFactorResponseSerializer,
};
