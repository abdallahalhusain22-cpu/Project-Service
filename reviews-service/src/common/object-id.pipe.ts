import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

// Pipe: refuses an :id that is not a MongoDB id with 400, before it reaches the database.
@Injectable()
export class ObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^[0-9a-f]{24}$/i.test(value)) throw new BadRequestException('id is not valid');
    return value;
  }
}
