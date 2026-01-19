import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { TokenResponseDto } from './dto/token-response.dto';

@Injectable()
export class AuthService {
  constructor(private readonly configService: ConfigService) {}

  async login(_: LoginDto): Promise<TokenResponseDto> {
    return this.issueTokens();
  }

  async refresh(_: RefreshTokenDto): Promise<TokenResponseDto> {
    return this.issueTokens();
  }

  private issueTokens(): TokenResponseDto {
    const accessTokenTtl = this.parseDurationToSeconds(
      this.configService.get<string>('jwt.accessTokenTtl', '15m'),
      900,
    );

    return {
      accessToken: `access-${uuidv4()}`,
      refreshToken: `refresh-${uuidv4()}`,
      tokenType: 'Bearer',
      expiresIn: accessTokenTtl,
    };
  }

  private parseDurationToSeconds(value: string, fallback: number): number {
    if (!value) return fallback;
    const numeric = Number(value);
    if (!Number.isNaN(numeric) && numeric > 0) {
      return Math.trunc(numeric);
    }

    const match = value.match(/^(\d+)([smhd])$/i);
    if (!match) return fallback;

    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();

    switch (unit) {
      case 's':
        return amount;
      case 'm':
        return amount * 60;
      case 'h':
        return amount * 60 * 60;
      case 'd':
        return amount * 60 * 60 * 24;
      default:
        return fallback;
    }
  }
}
