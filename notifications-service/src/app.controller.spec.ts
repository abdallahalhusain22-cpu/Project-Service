import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule =
      await Test.createTestingModule({
        controllers: [AppController],
        providers: [AppService],
      }).compile();

    appController = app.get<AppController>(
      AppController,
    );
  });

  it('should be defined', () => {
    expect(appController).toBeDefined();
  });

  it('should return healthy status', () => {
    const result = appController.health();

    expect(result.status).toBe('ok');
    expect(result.service).toBe(
      'notifications-service',
    );
  });

  it('should return a valid timestamp', () => {
    const result = appController.health();

    expect(
      Number.isNaN(Date.parse(result.timestamp)),
    ).toBe(false);
  });
});