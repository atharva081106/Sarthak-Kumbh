import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { DatabaseService } from '../../database/database.service';
import { env } from '../../config/env';
import { LoginDto, RegisterDto } from './auth.dto';
import { generateTotpSecret, verifyTotpCode } from './totp.util';

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    if (!dto.dpdpConsentAccepted) {
      throw new BadRequestException('Explicit DPDP privacy consent is required to register');
    }
    const existing = await this.db.query(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL`,
      [dto.email],
    );
    if (existing.rows.length > 0) {
      throw new ConflictException('Account with this email already exists');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const userRes = await this.db.query<{ id: string; email: string; full_name: string; preferred_language: string }>(
      `INSERT INTO users (email, password_hash, full_name, preferred_language)
       VALUES (LOWER($1), $2, $3, $4)
       RETURNING id, email, full_name, preferred_language`,
      [dto.email, passwordHash, dto.fullName.trim(), dto.preferredLanguage ?? 'en'],
    );
    const user = userRes.rows[0];

    await this.db.query(
      `INSERT INTO user_roles (user_id, role_id)
       SELECT $1, id FROM roles WHERE name = 'registered' ON CONFLICT DO NOTHING`,
      [user.id],
    );

    await this.db.query(
      `INSERT INTO consents (user_id, purpose, granted, policy_version)
       VALUES ($1, 'account_and_itineraries', true, 'DPDP-2026.1')`,
      [user.id],
    );

    return this.issueTokens(user.id, user.email, ['registered']);
  }

  async login(dto: LoginDto) {
    const userRes = await this.db.query<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      is_active: boolean;
      mfa_enabled: boolean;
      mfa_secret: string | null;
      deleted_at: string | null;
    }>(
      `SELECT id, email, password_hash, full_name, is_active, mfa_enabled, mfa_secret, deleted_at
       FROM users WHERE LOWER(email) = LOWER($1)`,
      [dto.email],
    );
    const user = userRes.rows[0];
    if (!user || !user.is_active || user.deleted_at) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const valid = await argon2.verify(user.password_hash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.mfa_enabled && user.mfa_secret) {
      if (!dto.totpCode || !verifyTotpCode(user.mfa_secret, dto.totpCode)) {
        throw new UnauthorizedException('Valid 6-digit MFA TOTP code required');
      }
    }

    const roles = await this.getUserRoles(user.id);
    return this.issueTokens(user.id, user.email, roles);
  }

  async setupMfa(userId: string) {
    const secret = generateTotpSecret();
    await this.db.query(`UPDATE users SET mfa_secret = $1 WHERE id = $2`, [secret, userId]);
    return {
      secret,
      otpauthUri: `otpauth://totp/SARTHAK_Kumbh?secret=${secret}&issuer=SARTHAK_Kumbh`,
    };
  }

  async enableMfa(userId: string, code: string) {
    const res = await this.db.query<{ mfa_secret: string | null }>(
      `SELECT mfa_secret FROM users WHERE id = $1`,
      [userId],
    );
    const secret = res.rows[0]?.mfa_secret;
    if (!secret || !verifyTotpCode(secret, code)) {
      throw new BadRequestException('Invalid TOTP verification code');
    }
    await this.db.query(`UPDATE users SET mfa_enabled = true WHERE id = $1`, [userId]);
    return { mfaEnabled: true };
  }

  async refresh(refreshToken: string) {
    let payload: { sub: string; email: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, { secret: env.JWT_REFRESH_SECRET });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const userRes = await this.db.query<{ id: string; email: string; refresh_token_hash: string | null; is_active: boolean }>(
      `SELECT id, email, refresh_token_hash, is_active FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [payload.sub],
    );
    const user = userRes.rows[0];
    if (!user || !user.is_active || !user.refresh_token_hash) {
      throw new UnauthorizedException('Session revoked');
    }
    const matches = await argon2.verify(user.refresh_token_hash, refreshToken);
    if (!matches) {
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    const roles = await this.getUserRoles(user.id);
    return this.issueTokens(user.id, user.email, roles);
  }

  async logout(userId: string) {
    await this.db.query(`UPDATE users SET refresh_token_hash = NULL WHERE id = $1`, [userId]);
    return { loggedOut: true };
  }

  private async getUserRoles(userId: string): Promise<string[]> {
    const res = await this.db.query<{ name: string }>(
      `SELECT r.name FROM roles r
       INNER JOIN user_roles ur ON ur.role_id = r.id
       WHERE ur.user_id = $1`,
      [userId],
    );
    return res.rows.map((r) => r.name);
  }

  private async issueTokens(userId: string, email: string, roles: string[]) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, email, roles },
      { secret: env.JWT_ACCESS_SECRET, expiresIn: env.JWT_ACCESS_TTL as never },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, email },
      { secret: env.JWT_REFRESH_SECRET, expiresIn: env.JWT_REFRESH_TTL as never },
    );
    const refreshHash = await argon2.hash(refreshToken, { type: argon2.argon2id });
    await this.db.query(`UPDATE users SET refresh_token_hash = $1 WHERE id = $2`, [refreshHash, userId]);

    return {
      accessToken,
      refreshToken,
      user: { id: userId, email, roles },
    };
  }
}
