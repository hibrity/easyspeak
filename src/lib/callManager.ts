import type { MediaConnection, Peer } from 'peerjs';
import type { CallState, CallType, Profile } from './types';
import { peerIdForUsername, usernameFromPeerId } from './peer';
import { createId } from './utils';

interface CallCallbacks {
  onStateChange: (state: CallState | null) => void;
  onLocalStream: (stream: MediaStream | null) => void;
  onRemoteStream: (stream: MediaStream | null) => void;
  onError: (message: string) => void;
}

export class CallManager {
  private peer: Peer;
  private callbacks: CallCallbacks;
  private currentUser: Profile;
  private state: CallState | null = null;
  private mediaConnection: MediaConnection | null = null;
  private localStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;

  constructor(peer: Peer, currentUser: Profile, callbacks: CallCallbacks) {
    this.peer = peer;
    this.currentUser = currentUser;
    this.callbacks = callbacks;
    this.peer.on('call', this.handleIncomingCall);
  }

  startCall = async (contactUsername: string, callType: CallType, displayName?: string) => {
    if (this.state) {
      throw new Error('Já existe uma chamada ativa.');
    }
    this.setState({
      callId: createId(),
      peerId: contactUsername,
      peerName: displayName || contactUsername,
      callType,
      direction: 'outgoing',
      status: 'ringing',
    });
    try {
      const stream = await this.getLocalStream(callType);
      const call = this.peer.call(peerIdForUsername(contactUsername), stream, {
        metadata: {
          callType,
          fromName: this.currentUser.displayName,
        },
      });
      this.mediaConnection = call;
      this.bindCall(call);
    } catch (error) {
      this.endCall();
      throw error;
    }
  };

  acceptCall = async () => {
    const state = this.state;
    if (!state || state.direction !== 'incoming' || !this.mediaConnection) {
      return;
    }
    this.stopRingtone();
    try {
      const stream = await this.getLocalStream(state.callType);
      this.mediaConnection.answer(stream);
      this.setState({ ...state, status: 'active' });
    } catch (error) {
      this.callbacks.onError(error instanceof Error ? error.message : 'Falha ao atender a chamada.');
      this.endCall();
    }
  };

  rejectCall = () => {
    this.endCall();
  };

  endCall = () => {
    const connection = this.mediaConnection;
    this.mediaConnection = null;
    this.setState(null);
    connection?.close();
    this.stopRingtone();
    this.localStream?.getTracks().forEach((track) => track.stop());
    this.localStream = null;
    this.callbacks.onLocalStream(null);
    this.callbacks.onRemoteStream(null);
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
    this.endCall();
    this.peer.off('call', this.handleIncomingCall);
  };

  private setState(state: CallState | null) {
    this.state = state;
    this.callbacks.onStateChange(state);
  }

  private async getLocalStream(callType: CallType) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callType === 'video',
    });
    this.localStream = stream;
    this.callbacks.onLocalStream(stream);
    return stream;
  }

  private bindCall(call: MediaConnection) {
    call.on('stream', (stream) => {
      this.callbacks.onRemoteStream(stream);
      if (this.state) {
        this.setState({ ...this.state, status: 'active' });
      }
    });
    call.on('close', () => {
      if (this.mediaConnection === call) {
        this.endCall();
      }
    });
    call.on('error', (error) => {
      const message = String(error.type) === 'peer-unavailable'
        ? 'Contato offline ou ainda não abriu o EasySpeak.'
        : error.message || 'Erro na chamada.';
      this.callbacks.onError(message);
      this.endCall();
    });
  }

  private handleIncomingCall = (call: MediaConnection) => {
    if (this.state) {
      call.close();
      return;
    }
    const callType = (call.metadata?.callType as CallType) || 'voice';
    this.mediaConnection = call;
    this.setState({
      callId: createId(),
      peerId: usernameFromPeerId(call.peer),
      peerName: call.metadata?.fromName || call.peer,
      callType,
      direction: 'incoming',
      status: 'incoming',
    });
    this.bindCall(call);
    this.startRingtone();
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
