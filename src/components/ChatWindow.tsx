import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatMessage, User } from '../lib/types';
import { formatTime, initials } from '../lib/utils';

interface ChatWindowProps {
  currentUser: User;
  peer: User;
  messages: ChatMessage[];
  online: boolean;
  typing: boolean;
  onSendText: (text: string) => void;
  onSendFile: (file: File, kind: 'image' | 'file') => void;
  onSendAudio: (blob: Blob) => void;
  onTyping: () => void;
  onStartCall: (callType: 'voice' | 'video') => void;
  onBack: () => void;
  onError: (message: string) => void;
}

export default function ChatWindow({
  currentUser,
  peer,
  messages,
  online,
  typing,
  onSendText,
  onSendFile,
  onSendAudio,
  onTyping,
  onStartCall,
  onBack,
  onError,
}: ChatWindowProps) {
  const [draft, setDraft] = useState('');
  const [recording, setRecording] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  function sendText(event: FormEvent) {
    event.preventDefault();
    if (draft.trim()) {
      onSendText(draft);
      setDraft('');
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (draft.trim()) {
        onSendText(draft);
        setDraft('');
      }
    }
  }

  function handleFile(event: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'file') {
    const file = event.target.files?.[0];
    if (file) {
      onSendFile(file, kind);
    }
    event.target.value = '';
  }

  async function toggleRecording() {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        if (blob.size > 0) {
          onSendAudio(blob);
        }
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível acessar o microfone.');
    }
  }

  return (
    <div className="flex h-full flex-col bg-slate-950">
      <header className="flex items-center gap-3 border-b border-slate-800 bg-slate-900 p-4">
        <button type="button" onClick={onBack} className="text-slate-400 md:hidden">←</button>
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-700 font-bold text-slate-200">
          {initials(peer.displayName)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-white">{peer.displayName}</h2>
          <p className="text-xs text-slate-400">@{peer.username} · {online ? 'online' : 'offline'}</p>
        </div>
        <button
          type="button"
          onClick={() => onStartCall('voice')}
          className="rounded-xl bg-slate-800 px-3 py-2 text-sm text-slate-200 hover:bg-slate-700"
          title="Ligação de voz"
        >
          📞 Voz
        </button>
        <button
          type="button"
          onClick={() => onStartCall('video')}
          className="rounded-xl bg-slate-800 px-3 py-2 text-sm text-slate-200 hover:bg-slate-700"
          title="Videochamada"
        >
          📹 Vídeo
        </button>
      </header>

      <section className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="py-10 text-center text-sm text-slate-500">Nenhuma mensagem ainda. Diga olá!</p>
        )}
        {messages.map((message) => {
          const own = message.from === currentUser.id;
          return (
            <div key={message.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${own ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-100'}`}>
                {message.kind === 'text' && <p className="whitespace-pre-wrap break-words">{message.text}</p>}
                {message.kind === 'image' && message.dataUrl && (
                  <img src={message.dataUrl} alt={message.name || 'Imagem'} className="max-h-64 rounded-lg" />
                )}
                {message.kind === 'audio' && message.dataUrl && (
                  <audio controls src={message.dataUrl} className="max-w-full" />
                )}
                {message.kind === 'file' && message.dataUrl && (
                  <a href={message.dataUrl} download={message.name} className="text-sm underline">
                    📎 {message.name || 'Arquivo'}
                  </a>
                )}
                <div className={`mt-1 flex items-center gap-2 text-[10px] ${own ? 'text-emerald-100' : 'text-slate-400'}`}>
                  <time>{formatTime(message.createdAt)}</time>
                  {own && <span>{message.status === 'read' ? 'Lida ✓✓' : 'Enviada ✓'}</span>}
                </div>
              </div>
            </div>
          );
        })}
        {typing && <p className="text-xs italic text-slate-400">{peer.displayName} está digitando...</p>}
        <div ref={endRef} />
      </section>

      <form onSubmit={sendText} className="border-t border-slate-800 bg-slate-900 p-3">
        <div className="mb-2 flex flex-wrap gap-2">
          <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => handleFile(event, 'image')} />
          <input ref={fileInputRef} type="file" className="hidden" onChange={(event) => handleFile(event, 'file')} />
          <button type="button" onClick={() => imageInputRef.current?.click()} className="rounded-lg bg-slate-800 px-3 py-1 text-xs text-slate-200">🖼 Imagem</button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="rounded-lg bg-slate-800 px-3 py-1 text-xs text-slate-200">📎 Arquivo</button>
          <button type="button" onClick={() => void toggleRecording()} className={`rounded-lg px-3 py-1 text-xs ${recording ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-200'}`}>
            {recording ? '■ Parar gravação' : '🎤 Áudio'}
          </button>
        </div>
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              onTyping();
            }}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder="Escreva uma mensagem..."
            className="min-w-0 flex-1 resize-none rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-emerald-500"
          />
          <button type="submit" disabled={!draft.trim()} className="rounded-xl bg-emerald-500 px-5 py-3 font-bold text-slate-950 disabled:opacity-50">
            Enviar
          </button>
        </div>
      </form>
    </div>
  );
}
