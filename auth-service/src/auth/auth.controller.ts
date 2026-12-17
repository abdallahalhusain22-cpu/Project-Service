import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { CurrentUser, JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { JwtPayload } from './jwt-payload.js';

// Through the gateway: /api/auth/register, /api/auth/login, /api/auth/me
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // POST /auth/register  { name, email, password }  ->  201 { user, accessToken, expiresIn }
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  // POST /auth/login  { email, password }  ->  200 { user, accessToken, expiresIn }
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  // GET /auth/me  (Authorization: Bearer <token>)  ->  the logged-in user
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: JwtPayload) {
    return this.auth.me(user.sub);
  }
}
