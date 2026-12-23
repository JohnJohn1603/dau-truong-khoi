// Thông điệp giữa client và phòng chơi (JSON). Phòng có thể chạy trên máy chủ (qua WebSocket) hoặc ngay trong trình duyệt
// của người tạo phòng khi chơi gần nhau (qua WebRTC). Client JavaScript dùng đúng các tên trường này.
import type { AtkType, Diff, WeaponId } from './data.ts';
import type { FState, Phase, SimEvent } from './sim.ts';

export type ClientMsg =
  | { t: 'create'; name: string; weapon?: WeaponId; character?: string }
  | { t: 'join'; code: string; name: string; weapon?: WeaponId; character?: string }
  /** fill: lấp chỗ trống bằng bot (mặc định có); không lấp thì phòng vẫn cần ít nhất 2 người đấu. */
  | { t: 'start'; diff: Diff; fill?: boolean; map?: string }
  | { t: 'opt'; diff: Diff; fill?: boolean; map?: string } // chủ phòng đổi tuỳ chọn trong phòng chờ: mọi người thấy ngay
  | { t: 'leave' }
  | { t: 'ping'; ct: number }
  /** Di chuyển và hướng nhìn, gửi ~30 lần/giây. rtt: độ trễ khứ hồi client đo được (giây); interp: client đang hiển thị người khác chậm bao nhiêu (giây). */
  | { t: 'in'; fwd: number; side: number; sprint: boolean; yaw: number; rtt: number; interp?: number }
  /** Thao tác; seq tăng dần để phòng báo lại đã xử lý tới đâu (ack). */
  | { t: 'act'; seq: number; a: 'attack' | 'parry' | 'parryUp' | 'feint' | 'dodge' | 'skill' | 'jump'; type?: AtkType; side?: number };

export interface LobbyPlayer { pid: number; name: string; host: boolean; }
export interface RosterWire { id: number; name: string; short: string; tab: number; weapon: WeaponId; character: string; human: boolean; }
/** Trạng thái một người đấu trong ảnh chụp: mảng gọn theo thứ tự FIELDS để gói tin nhỏ. */
export const FIELDS = ['id', 'x', 'z', 'vx', 'vz', 'yaw', 'hp', 'st', 'state', 't', 'dur', 'atkType', 'riposte', 'morphed', 'flash', 'deadT', 'killType', 'wins', 'dodgeSide', 'walk', 'mom', 'armor', 'skSide', 'hand', 'y'] as const;

export type ServerMsg =
  | { t: 'error'; msg: string }
  | { t: 'lobby'; code: string; you: number; players: LobbyPlayer[]; diff: Diff; size: number; fill: boolean; map: string }
  | { t: 'pong'; ct: number }
  | { t: 'start'; roster: RosterWire[]; you: number; tune: unknown; map: string }
  /** Ảnh chụp ~20 lần/giây: thời gian phòng, pha, hiệp, mọi người đấu (theo FIELDS), sự kiện kể từ ảnh trước, ack thao tác của người nhận. */
  | { t: 'snap'; now: number; phase: Phase; phaseT: number; round: number; f: (number | string | boolean | null)[][]; ev: SimEvent[]; ack: number }
  | { t: 'ended' };

/** Giới thiệu kết nối khi chơi gần nhau: máy chủ chỉ ghép cặp và chuyển tiếp, trận chạy trong trình duyệt người tạo phòng.
 *  Nếu hai máy không nối thẳng được, gói tin trận đi vòng qua máy chủ bằng 'relay'. */
export type SignalClientMsg =
  | { t: 'nearHost' }                              // xin một mã phòng gần nhau, máy này làm chủ
  | { t: 'nearInfo'; name: string; players: number; size: number; open: boolean } // (chủ phòng) thông tin hiện trong danh sách phòng
  | { t: 'nearWatch'; on: boolean }                // bật / tắt nhận danh sách phòng gần nhau trong cùng mạng
                                                   // (người vào gửi 'join' như thường; mã là phòng gần nhau thì máy chủ trả 'nearOk')
  | { t: 'sig'; to: number; d: unknown }           // thông tin WebRTC (offer / answer / ICE) gửi cho bên kia
  | { t: 'relay'; to: number; m: unknown };        // gói tin trận đi vòng qua máy chủ
/** Một phòng gần nhau trong danh sách: cùng mạng với người xem (cùng địa chỉ Internet, như mọi máy sau một cục wifi). */
export interface NearRoom { code: string; name: string; players: number; size: number; open: boolean; }
export type SignalServerMsg =
  | { t: 'nearCode'; code: string }
  | { t: 'nearRooms'; rooms: NearRoom[] }
  | { t: 'nearPeer'; peer: number }                // (tới chủ phòng) có người muốn vào
  | { t: 'nearOk'; host: number }                  // (tới người vào) chủ phòng là ai
  | { t: 'nearGone'; peer: number }                // bên kia đã ngắt khỏi máy chủ
  | { t: 'sig'; from: number; d: unknown }
  | { t: 'relay'; from: number; m: unknown };

export type { FState };
