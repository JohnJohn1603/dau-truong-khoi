// Nối thẳng hai trình duyệt bằng WebRTC, dùng khi chơi gần nhau: người tạo phòng chạy phòng chơi ngay trong trình duyệt,
// người vào nói chuyện thẳng với họ. Máy chủ chỉ chuyển thông tin kết nối (offer / answer / ICE) lúc đầu.
// Hai kênh dữ liệu: "rel" chắc chắn và đúng thứ tự (sảnh, thao tác, ảnh chụp có sự kiện), "fast" mất thì thôi
// (di chuyển, ảnh chụp không có sự kiện), để một gói mất không bắt mọi gói sau phải chờ như WebSocket.
// Cùng wifi thì trình duyệt tự tìm đường trong mạng nội bộ; khác mạng thì thử xuyên qua Internet nhờ máy STUN công cộng.
const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
/** Không nối thẳng được trong khoảng này thì đi vòng qua máy chủ. */
export const CONNECT_TIMEOUT = 8000;

/**
 * role 'offer' (người vào) hoặc 'answer' (chủ phòng). signal(d) gửi d cho bên kia qua máy chủ; gói của bên kia đưa vào peer.onSignal(d).
 * Gán peer.onOpen / onMessage / onClose. peer.close() tự đóng (không gọi onClose).
 */
export function makePeer(role, signal) {
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  const rel = pc.createDataChannel('rel', { negotiated: true, id: 0 });
  const fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
  const queued = []; // ICE đến trước khi có mô tả phiên của bên kia
  const peer = {
    pc, open: false, closed: false, onOpen: null, onMessage: null, onClose: null,
    /** unreliable: gửi qua kênh "fast" nếu đã mở. */
    send(m, unreliable) { const ch = unreliable && fast.readyState === 'open' ? fast : rel; if (ch.readyState === 'open') ch.send(JSON.stringify(m)); },
    close() { if (peer.closed) return; peer.closed = true; try { pc.close(); } catch (e) { } },
    async onSignal(d) {
      if (peer.closed || !d) return;
      try {
        if (d.sdp) {
          await pc.setRemoteDescription(d.sdp);
          if (d.sdp.type === 'offer') { await pc.setLocalDescription(); signal({ sdp: pc.localDescription.toJSON() }); }
          while (queued.length) await pc.addIceCandidate(queued.shift());
        } else if (d.ice) {
          if (pc.remoteDescription) await pc.addIceCandidate(d.ice); else queued.push(d.ice);
        }
      } catch (e) { console.warn('WebRTC:', e); }
    },
    /** Đường đã chọn: 'lan' (trong mạng nội bộ) hoặc 'internet', kèm ping đo được (giây) nếu có. */
    async route() {
      try {
        const st = await pc.getStats(); let pair = null;
        st.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = st.get(r.selectedCandidatePairId); });
        if (!pair) st.forEach(r => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; });
        const loc = pair && st.get(pair.localCandidateId), rem = pair && st.get(pair.remoteCandidateId);
        const lan = !!loc && !!rem && loc.candidateType === 'host' && (rem.candidateType === 'host' || rem.candidateType === 'prflx');
        return { kind: lan ? 'lan' : 'internet', rtt: pair?.currentRoundTripTime ?? null };
      } catch (e) { return { kind: 'internet', rtt: null }; }
    },
  };
  const recv = ev => { let m; try { m = JSON.parse(ev.data); } catch { return; } if (!peer.closed) peer.onMessage?.(m); };
  rel.onmessage = recv; fast.onmessage = recv;
  rel.onopen = () => { peer.open = true; if (!peer.closed) peer.onOpen?.(); };
  const ended = () => { if (peer.closed) return; peer.closed = true; try { pc.close(); } catch (e) { } peer.onClose?.(); };
  rel.onclose = ended;
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') ended(); };
  pc.onicecandidate = e => { if (e.candidate) signal({ ice: e.candidate.toJSON() }); };
  if (role === 'offer') pc.setLocalDescription().then(() => signal({ sdp: pc.localDescription.toJSON() }), e => console.warn('WebRTC:', e));
  return peer;
}
