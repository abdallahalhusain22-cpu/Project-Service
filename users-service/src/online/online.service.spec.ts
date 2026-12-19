import { OnlineService } from './online.service.js';

describe('OnlineService (who is online now)', () => {
  it('counts a user once, even with two tabs', () => {
    const online = new OnlineService();
    expect(online.add('u1', 'Mona', 's1')).toBe(true); // came online
    expect(online.add('u1', 'Mona', 's2')).toBe(false); // second tab
    expect(online.snapshot().count).toBe(1);
  });

  it('goes offline only when the last tab closes', () => {
    const online = new OnlineService();
    online.add('u1', 'Mona', 's1');
    online.add('u1', 'Mona', 's2');
    expect(online.remove('u1', 's1')).toBe(false);
    expect(online.snapshot().count).toBe(1);
    expect(online.remove('u1', 's2')).toBe(true);
    expect(online.snapshot()).toEqual({ count: 0, users: [] });
  });

  it('lists users by name with id and since', () => {
    const online = new OnlineService();
    online.add('u2', 'Omar', 's1');
    online.add('u1', 'Ahmed', 's2');
    const { users } = online.snapshot();
    expect(users.map((u) => u.name)).toEqual(['Ahmed', 'Omar']);
    expect(users[0]).toMatchObject({ id: 'u1' });
    expect(typeof users[0].since).toBe('string');
  });
});
