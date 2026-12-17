import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { CurrentUser, GatewayGuard, LoggedInGuard, type GatewayUser } from '../common/gateway-auth.js';
import { OnlineService } from '../online/online.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UsersService } from './users.service.js';

// Through the gateway: /api/users/...
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly online: OnlineService,
  ) {}

  // GET /users -> all members (public fields only). Used by the /users page (ISR).
  @Get()
  @UseGuards(GatewayGuard)
  list() {
    return this.users.list();
  }

  // GET /users/me -> my profile (created on first visit)
  @Get('me')
  @UseGuards(LoggedInGuard)
  me(@CurrentUser() user: GatewayUser) {
    return this.users.getMe(user);
  }

  // PATCH /users/me  { phone?, faculty?, bio? } -> my updated profile
  @Patch('me')
  @UseGuards(LoggedInGuard)
  update(@CurrentUser() user: GatewayUser, @Body() dto: UpdateProfileDto) {
    return this.users.updateMe(user, dto);
  }

  // GET /users/online -> who is online right now (same data the WebSocket pushes)
  @Get('online')
  @UseGuards(GatewayGuard)
  whoIsOnline() {
    return this.online.snapshot();
  }

  // GET /users/:userId -> one member's public profile
  @Get(':userId')
  @UseGuards(GatewayGuard)
  findOne(@Param('userId') userId: string) {
    return this.users.findOne(userId);
  }
}
