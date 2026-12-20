import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import type { TicketStatus } from '../../schemas/ticket.schema.js';

export class CreateTicketDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;
}

export class UpdateTicketStatusDto {
  @IsIn(['open', 'solved'])
  status: TicketStatus;
}