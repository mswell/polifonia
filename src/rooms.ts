export const rooms = ["mirante", "cafe", "farol"] as const;
export type Room = typeof rooms[number];

export function isRoom(value: unknown): value is Room {
  return rooms.some(room => room === value);
}
