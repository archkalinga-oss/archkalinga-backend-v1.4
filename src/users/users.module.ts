import { AdminService } from './services/admin.service.js';
import { LoginThrottleGuard } from './guards/login-throttle.guard.js';
import { OtpController } from './controllers/otp.controller.js';
import { OtpService } from './services/otp.service.js';
import { Module } from '@nestjs/common';
import { AccountController } from './controllers/account.controller.js';
import { SessionController } from './controllers/session.controller.js';
import { ProfileController } from './controllers/profile.controller.js';
import { AccountService } from './services/account.service.js';
import { SessionService } from './services/session.service.js';
import { ProfileService } from './services/profile.service.js';
import { SessionGuard } from './guards/session.guard.js';
import { PASSWORD_HASHER } from './constants/password-hasher.ts';
import { ArgonPasswordHasher } from './services/argon-password-hasher.ts';

@Module({
  controllers: [
    OtpController,
    AccountController,
    SessionController,
    ProfileController,
  ],
  providers: [
    AdminService,
    LoginThrottleGuard,
    OtpService,
    AccountService,
    SessionService,
    ProfileService,
    SessionGuard,
    {
      provide: PASSWORD_HASHER,
      useClass: ArgonPasswordHasher,
    },
  ],
  exports: [SessionGuard, SessionService],
})
export class UsersModule {}
