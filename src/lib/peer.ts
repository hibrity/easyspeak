import { Peer } from 'peerjs';

const PEER_PREFIX = 'easyspeak-';

export function sanitizeUsername(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

export function peerIdForUsername(username: string) {
  return `${PEER_PREFIX}${sanitizeUsername(username)}`;
}

export function usernameFromPeerId(peerId: string) {
  return peerId.startsWith(PEER_PREFIX) ? peerId.slice(PEER_PREFIX.length) : peerId;
}

export function createPeer(username: string) {
  const turnUsername = import.meta.env.VITE_TURN_USERNAME as string | undefined;
  const turnCredential = import.meta.env.VITE_TURN_CREDENTIAL as string | undefined;
  const iceServers: RTCIceServer[] = [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:global.stun.twilio.com:3478',
      ],
    },
  ];
  if (turnUsername && turnCredential) {
    iceServers.push({
      urls: [
        'turn:openrelay.metered.ca:80',
        'turn:openrelay.metered.ca:443',
        'turns:openrelay.metered.ca:443',
      ],
      username: turnUsername,
      credential: turnCredential,
    });
  }
  return new Peer(peerIdForUsername(username), {
    host: '0.peerjs.com',
    port: 443,
    path: '/',
    secure: true,
    debug: 2,
    pingInterval: 5000,
    config: { iceServers },
  });
}
