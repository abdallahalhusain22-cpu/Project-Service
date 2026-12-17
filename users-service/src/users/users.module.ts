import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OnlineGateway } from '../online/online.gateway.js';
import { OnlineService } from '../online/online.service.js';
import { Profile, ProfileSchema } from './profile.schema.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: Profile.name, schema: ProfileSchema }])],
  controllers: [UsersController],
  providers: [UsersService, OnlineService, OnlineGateway],
})
export class UsersModule {}
