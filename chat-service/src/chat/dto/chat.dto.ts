import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class CreateRoomDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsString()
  ticketId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  participants?: string[];
}

export class JoinRoomPayload {
  @IsString()
  @IsNotEmpty()
  roomId: string;

  @IsOptional()
  @IsString()
  user?: string;
}

export class SendMessagePayload {
  @IsString()
  @IsNotEmpty()
  roomId: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  sender?: string;

  @IsOptional()
  @IsIn(['customer', 'agent', 'system'])
  senderRole?: 'customer' | 'agent' | 'system';

  @IsString()
  @IsNotEmpty()
  content: string;
}

export class TypingPayload {
  @IsString()
  @IsNotEmpty()
  roomId: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  user?: string;

  @IsBoolean()
  isTyping: boolean;
}

export class UpdateRoomStatusDto {
  @IsIn(['open', 'closed'])
  status: 'open' | 'closed';
}