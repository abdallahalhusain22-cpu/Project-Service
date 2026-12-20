import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsNotEmpty, IsNumber, IsString, Max, MaxLength, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { EVENT_TYPES, type EventType } from '../event.schema.js';

// A field is checked when its event type needs it, and also when it was sent without being needed.
const isOrder = (event: CreateEventDto, value: unknown) => event.type !== 'review.created' || value !== undefined;
const isReview = (event: CreateEventDto, value: unknown) => event.type === 'review.created' || value !== undefined;

export class SoldItemDto {
  @IsString()
  @IsNotEmpty()
  productId: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsInt()
  @Min(1)
  quantity: number;
}

// Body of POST /analytics/events, sent by orders-service and reviews-service.
// An order event needs orderId, amount and items. A review event needs productId, productName,
// userName and rating.
export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  eventId: string;

  @IsIn(EVENT_TYPES)
  type: EventType;

  @ValidateIf(isOrder)
  @IsString()
  @IsNotEmpty()
  orderId?: string;

  @ValidateIf(isOrder)
  @IsNumber()
  @Min(0)
  amount?: number;

  @ValidateIf(isOrder)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => SoldItemDto)
  items?: SoldItemDto[];

  @ValidateIf(isReview)
  @IsString()
  @IsNotEmpty()
  productId?: string;

  @ValidateIf(isReview)
  @IsString()
  @IsNotEmpty()
  productName?: string;

  @ValidateIf(isReview)
  @IsString()
  @IsNotEmpty()
  userName?: string;

  @ValidateIf(isReview)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;
}
