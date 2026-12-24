import { useEffect, useRef, useState } from 'react';
import type { CallState } from '../lib/types';
import { initials } from '../lib/utils';

interface CallPanelProps {
  call: CallState | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  onAccept: () => void;
  onReject: () => void;
  onEnd: () => void;
  onToggleMicrophone: () => boolean;
  onToggleCamera: () => boolean;
}

function formatDuration(seconds: number) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remaining = String(seconds % 60).padStart(2, '0');
  return `${minutes}:${remaining}`;
}

export default function CallPanel({
  call,
  localStream,
  remoteStream,
  onAccept,
  onReject,
  onEnd,
  onToggleMicrophone,
  onToggleCamera,
}: CallPanelProps) {
  const [seconds, setSeconds] = useState(0);
  const [microphoneOn, setMicrophoneOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    setSeconds(0);
    setMicrophoneOn(true);
    setCameraOn(true);
  }, [call?.callId]);

  useEffect(() => {
    if (call?.status !== 'active') {
      setSeconds(0);
      return;
    }
    const interval = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(interval);
  }, [call?.status, call?.callId]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, call]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, call]);

  useEffect(() => {
    if (remoteAudioRef.current && remoteStream && call?.callType === 'voice') {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, call]);

  if (!call) {
    return null;
  }

  if (call.status === 'incoming') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
        <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-8 text-center shadow-2xl">
          <span className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-slate-700 text-2xl font-bold text-white">
            {initials(call.peerName)}
          </span>
          <h2 className="text-xl font-bold text-white">{call.peerName}</h2>
          <p className="mt-2 text-slate-400">Chamada de {call.callType === 'video' ? 'vídeo' : 'voz'} recebida</p>
          <div className="mt-8 flex justify-center gap-4">
            <button type="button" onClick={onReject} className="rounded-xl bg-red-600 px-6 py-3 font-bold text-white">Recusar</button>
            <button type="button" onClick={() => void onAccept()} className="rounded-xl bg-emerald-500 px-6 py-3 font-bold text-slate-950">Atender</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black">
      {call.callType === 'video' && remoteStream ? (
        <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center text-white">
          <span className="flex h-28 w-28 items-center justify-center rounded-full bg-slate-800 text-4xl font-bold">
            {initials(call.peerName)}
          </span>
          <h2 className="mt-6 text-2xl font-bold">{call.peerName}</h2>
          <p className="mt-2 text-slate-400">{call.status === 'active' ? formatDuration(seconds) : 'Chamando...'}</p>
        </div>
      )}

      {call.callType === 'video' && remoteStream && (
        <div className="absolute left-1/2 top-6 -translate-x-1/2 rounded-full bg-black/60 px-4 py-2 text-sm text-white">
          {call.peerName} · {formatDuration(seconds)}
        </div>
      )}

      {call.callType === 'voice' && remoteStream && <audio ref={remoteAudioRef} autoPlay />}

      {call.callType === 'video' && localStream && (
        <video
          ref={localVideoRef}
          autoPlay
          playsInline
          muted
          className="absolute bottom-28 right-6 h-36 w-28 rounded-2xl border border-slate-700 object-cover"
        />
      )}

      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-2xl bg-slate-900/90 p-3">
        <button
          type="button"
          onClick={() => setMicrophoneOn(onToggleMicrophone())}
          className={`rounded-xl px-4 py-3 text-sm font-semibold ${microphoneOn ? 'bg-slate-700 text-white' : 'bg-red-600 text-white'}`}
        >
          {microphoneOn ? '🎤 Microfone' : '🔇 Microfone'}
        </button>
        {call.callType === 'video' && (
          <button
            type="button"
            onClick={() => setCameraOn(onToggleCamera())}
            className={`rounded-xl px-4 py-3 text-sm font-semibold ${cameraOn ? 'bg-slate-700 text-white' : 'bg-red-600 text-white'}`}
          >
            {cameraOn ? '📹 Câmera' : '🚫 Câmera'}
          </button>
        )}
        <button type="button" onClick={onEnd} className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white">
          Desligar
        </button>
      </div>
    </div>
  );
}
