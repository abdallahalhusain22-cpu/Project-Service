import { Injectable } from '@nestjs/common';

// Who is online right now, in memory.
//   userId -> { name, sockets }
// A user with 2 tabs has 2 sockets. They go offline only when the LAST tab closes.
// (Memory is fine here: "online" only means "has an open connection to this server now".)

export type OnlineUser = { id: string; name: string; since: string };
export type OnlineSnapshot = { count: number; users: OnlineUser[] };

type Entry = { name: string; since: Date; sockets: Set<string> };

@Injectable()
export class OnlineService {
  private readonly users = new Map<string, Entry>();

  // Returns true if the user just came online (first socket).
  add(userId: string, name: string, socketId: string): boolean {
    let entry = this.users.get(userId);
    const cameOnline = !entry;
    if (!entry) {
      entry = { name, since: new Date(), sockets: new Set() };
      this.users.set(userId, entry);
    }
    entry.name = name;
    entry.sockets.add(socketId);
    return cameOnline;
  }

  // Returns true if the user just went offline (last socket closed).
  remove(userId: string, socketId: string): boolean {
    const entry = this.users.get(userId);
    if (!entry) return false;
    entry.sockets.delete(socketId);
    if (entry.sockets.size > 0) return false;
    this.users.delete(userId);
    return true;
  }

  snapshot(): OnlineSnapshot {
    const users = [...this.users.entries()]
      .map(([id, e]) => ({ id, name: e.name, since: e.since.toISOString() }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { count: users.length, users };
  }
}
