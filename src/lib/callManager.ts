import type { Socket } from 'socket.io-client';
import type { CallState, CallType, User } from './types';

interface CallCallbacks {
  onStateChange: (state: CallState | null) => void;
  onLocalStream: (stream: MediaStream | null) => void;
  onRemoteStream: (stream: MediaStream | null) => void;
  onError: (message: string) => void;
}

interface IncomingCallPayload {
  callId: string;
  from: string;
  fromName?: string;
  callType: CallType;
  sdp?: RTCSessionDescriptionInit;
}

interface SignalPayload {
  callId: string;
  from: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

const ICE_SERVERS = [
  {
    urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'],
  },
];

function createId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sessionDescription(description: RTCSessionDescription | null) {
  return description ? { type: description.type, sdp: description.sdp } : undefined;
}

export class CallManager {
  private socket: Socket;
  private callbacks: CallCallbacks;
  private currentUser: User;
  private state: CallState | null = null;
  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private offer: RTCSessionDescriptionInit | null = null;
  private audioContext: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;

  constructor(socket: Socket, currentUser: User, callbacks: CallCallbacks) {
    this.socket = socket;
    this.currentUser = currentUser;
    this.callbacks = callbacks;
    this.socket.on('incoming-call', this.handleIncoming);
    this.socket.on('call-accepted', this.handleAccepted);
    this.socket.on('call-rejected', this.handleEnded);
    this.socket.on('ice-candidate', this.handleIceCandidate);
    this.socket.on('end-call', this.handleEnded);
  }

  startCall = async (peer: User, callType: CallType) => {
    if (this.state) {
      throw new Error('Já existe uma chamada ativa.');
    }
    const callId = createId();
    this.setState({
      callId,
      peerId: peer.id,
      peerName: peer.displayName,
      callType,
      direction: 'outgoing',
      status: 'ringing',
    });
    try {
      await this.setupPeerConnection(peer.id, callId, callType);
      const offer = await this.peerConnection!.createOffer();
      await this.peerConnection!.setLocalDescription(offer);
      this.offer = offer;
      this.socket.emit('call-user', {
        to: peer.id,
        callId,
        callType,
        sdp: sessionDescription(this.peerConnection!.localDescription),
        fromName: this.currentUser.displayName,
      });
    } catch (error) {
      this.endCall(false);
      throw error;
    }
  };

  acceptCall = async () => {
    const state = this.state;
    if (!state || state.direction !== 'incoming') {
      return;
    }
    this.stopRingtone();
    try {
      await this.setupPeerConnection(state.peerId, state.callId, state.callType);
      if (this.offer) {
        await this.peerConnection!.setRemoteDescription(this.offer);
        await this.flushCandidates();
      }
      const answer = await this.peerConnection!.createAnswer();
      await this.peerConnection!.setLocalDescription(answer);
      this.socket.emit('call-accepted', {
        to: state.peerId,
        callId: state.callId,
        sdp: sessionDescription(this.peerConnection!.localDescription),
      });
      this.setState({ ...state, status: 'active' });
    } catch (error) {
      this.callbacks.onError(error instanceof Error ? error.message : 'Falha ao atender a chamada.');
      this.endCall(true);
    }
  };

  rejectCall = () => {
    const state = this.state;
    if (!state) {
      return;
    }
    this.socket.emit('call-rejected', { to: state.peerId, callId: state.callId });
    this.endCall(false);
  };

  endCall = (notify = true) => {
    const state = this.state;
    if (notify && state) {
      this.socket.emit('end-call', { to: state.peerId, callId: state.callId });
    }
    this.stopRingtone();
    this.localStream?.getTracks().forEach((track) => track.stop());
    this.localStream = null;
    this.remoteStream = null;
    this.peerConnection?.close();
    this.peerConnection = null;
    this.pendingCandidates = [];
    this.offer = null;
    this.callbacks.onLocalStream(null);
    this.callbacks.onRemoteStream(null);
    this.setState(null);
  };

  toggleMicrophone = () => {
    const tracks = this.localStream?.getAudioTracks() || [];
    if (tracks.length === 0) {
      return false;
    }
    const enabled = !tracks[0].enabled;
    tracks.forEach((track) => {
      track.enabled = enabled;
    });
    return enabled;
  };

  toggleCamera = () => {
    const tracks = this.localStream?.getVideoTracks() || [];
    if (tracks.length === 0) {
      return false;
    }
    const enabled = !tracks[0].enabled;
    tracks.forEach((track) => {
      track.enabled = enabled;
    });
    return enabled;
  };

  destroy = () => {
    this.endCall(false);
    this.socket.off('incoming-call', this.handleIncoming);
    this.socket.off('call-accepted', this.handleAccepted);
    this.socket.off('call-rejected', this.handleEnded);
    this.socket.off('ice-candidate', this.handleIceCandidate);
    this.socket.off('end-call', this.handleEnded);
  };

  private setState(state: CallState | null) {
    this.state = state;
    this.callbacks.onStateChange(state);
  }

  private async setupPeerConnection(peerId: string, callId: string, callType: CallType) {
    const peerConnection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.peerConnection = peerConnection;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callType === 'video',
    });
    this.localStream = stream;
    this.callbacks.onLocalStream(stream);
    stream.getTracks().forEach((track) => peerConnection.addTrack(track, stream));
    peerConnection.ontrack = (event) => {
      this.remoteStream = event.streams[0] || new MediaStream([event.track]);
      this.callbacks.onRemoteStream(this.remoteStream);
    };
    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('ice-candidate', {
          to: peerId,
          callId,
          candidate: event.candidate.toJSON(),
        });
      }
    };
  }

  private async flushCandidates() {
    if (!this.peerConnection) {
      return;
    }
    for (const candidate of this.pendingCandidates) {
      await this.peerConnection.addIceCandidate(candidate);
    }
    this.pendingCandidates = [];
  }

  private handleIncoming = (payload: IncomingCallPayload) => {
    if (this.state) {
      this.socket.emit('call-rejected', { to: payload.from, callId: payload.callId });
      return;
    }
    this.offer = payload.sdp || null;
    this.setState({
      callId: payload.callId,
      peerId: payload.from,
      peerName: payload.fromName || 'Chamada',
      callType: payload.callType || 'voice',
      direction: 'incoming',
      status: 'incoming',
    });
    this.startRingtone();
  };

  private handleAccepted = async (payload: SignalPayload) => {
    if (!this.state || this.state.callId !== payload.callId || !this.peerConnection || !payload.sdp) {
      return;
    }
    try {
      await this.peerConnection.setRemoteDescription(payload.sdp);
      await this.flushCandidates();
      this.setState({ ...this.state, status: 'active' });
    } catch (error) {
      this.callbacks.onError(error instanceof Error ? error.message : 'Falha na chamada.');
    }
  };

  private handleIceCandidate = async (payload: SignalPayload) => {
    if (!this.state || this.state.callId !== payload.callId || !payload.candidate) {
      return;
    }
    try {
      if (this.peerConnection?.remoteDescription) {
        await this.peerConnection.addIceCandidate(payload.candidate);
      } else {
        this.pendingCandidates.push(payload.candidate);
      }
    } catch (error) {
      this.callbacks.onError(error instanceof Error ? error.message : 'Falha no candidato ICE.');
    }
  };

  private handleEnded = (payload: SignalPayload) => {
    if (this.state?.callId === payload.callId) {
      this.endCall(false);
    }
  };

  private startRingtone() {
    try {
      this.stopRingtone();
      this.audioContext = new AudioContext();
      this.oscillator = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();
      this.oscillator.type = 'sine';
      this.oscillator.frequency.value = 440;
      gain.gain.value = 0.04;
      this.oscillator.connect(gain);
      gain.connect(this.audioContext.destination);
      this.oscillator.start();
      void this.audioContext.resume();
    } catch {
      this.audioContext = null;
    }
  }

  private stopRingtone() {
    this.oscillator?.stop();
    this.oscillator?.disconnect();
    this.oscillator = null;
    if (this.audioContext) {
      void this.audioContext.close();
      this.audioContext = null;
    }
  }
}
