import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Mic,
  Paperclip,
  Image as ImageIcon,
  Sliders,
  Settings as SettingsIcon,
  MessageSquare,
  Sparkles,
  ArrowRight,
  Copy,
  Check,
  RotateCcw,
  Bot,
  Plus,
  ImagePlus,
  X,
  History
} from 'lucide-react';
import { ChatMessage, ScreenType, GeneratedImage } from '../types';



const ChatMessageList = React.memo(({
  messages, userName, generatedImages, isLoading, isGeneratingImage, imageGenerationError
}: {
  messages: ChatMessage[]; userName: string; generatedImages: GeneratedImage[];
  isLoading: boolean; isGeneratingImage: boolean; imageGenerationError: string;
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedCopyId, setSelectedCopyId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const node = messagesEndRef.current;
      const scroller = node?.parentElement;
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  return (
      <div className="flex-1 min-h-0 overflow-y-auto space-y-3 px-1 pt-[4.5rem] pb-3 pr-2 overscroll-contain">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';

          return (
            <div
              key={msg.id}
              className={`sayai-chat-message-item flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {/* Assistant avatar on left */}
              {!isUser && (
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-600 via-fuchsia-600 to-cyan-400 p-[1.5px] flex-shrink-0 shadow-[0_0_10px_rgba(168,85,247,0.5)]">
                  <div className="w-full h-full rounded-full bg-[#07091e] flex items-center justify-center text-xs font-bold text-white">
                    <img src="/assets/say-ai-logo.svg" alt="SAY AI" className="w-6 h-6 object-contain" />
                  </div>
                </div>
              )}

              {/* Message Bubble */}
              <div
                onClick={() => setSelectedCopyId(prev => prev === msg.id ? null : msg.id)}
                className={`min-w-[5.5rem] max-w-[82%] sm:max-w-md md:max-w-lg rounded-[1.5rem] px-4 py-3 sm:px-4 sm:py-3.5 text-[14px] leading-[1.6] shadow-md break-words cursor-pointer transition-shadow ${
                  isUser
                    ? 'bg-gradient-to-br from-sky-600 to-blue-700 text-white shadow-[0_5px_16px_rgba(14,165,233,0.16)]'
                    : 'bg-[#101f32]/95 text-slate-100 border border-cyan-300/15 shadow-sm'
                }`}
              >
                {/* Message body text */}
                <div className="whitespace-pre-wrap space-y-1">
                  {msg.text}
                </div>
                {isUser && Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.attachments.map((name, index) => <span key={index} className="rounded-lg bg-black/20 px-2 py-1 text-[11px] text-white/85">📎 {name}</span>)}
                  </div>
                )}

                {/* 1-Click Download Card inside chat bubble if message mentions ZIP or source */}
                {!isUser && (msg.text.includes('SAY-AI-FULL-PROJECT.zip') || msg.text.includes('Download') || msg.id === 'msg-2') && (
                  <div className="mt-3 p-2.5 rounded-xl bg-purple-950/80 border border-purple-400/40 shadow-inner flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xl">📦</span>
                      <div className="truncate">
                        <div className="font-bold text-white text-xs truncate">SAY-AI-FULL-PROJECT.zip</div>
                        <div className="text-[10px] text-purple-300">Complete project source • 1-Click</div>
                      </div>
                    </div>
                    <a
                      href="/SAY-AI-FULL-PROJECT.zip"
                      download="SAY-AI-FULL-PROJECT.zip"
                      className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs flex-shrink-0 shadow-[0_0_10px_rgba(168,85,247,0.5)] active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <span>Download</span>
                    </a>
                  </div>
                )}

                {/* Copy appears only after the message bubble is tapped */}
                {selectedCopyId === msg.id && (
                  <div className="mt-1 flex justify-end">
                    <button
                      onClick={(event) => { event.stopPropagation(); handleCopy(msg.id, msg.text); setSelectedCopyId(null); }}
                      title="Copy message"
                      aria-label="Copy message"
                      className="rounded-full p-1.5 text-slate-300/85 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                    >
                      {copiedId === msg.id ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                )}
              </div>

              {/* User avatar on right */}
              {isUser && (
                <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-[0_0_8px_rgba(59,130,246,0.5)]" aria-label={userName}>{(userName.trim()[0] || 'G').toUpperCase()}</div>
              )}
            </div>
          );
        })}

        {generatedImages.slice(0, 6).map(image => <div key={image.id} className="flex justify-start pl-10"><div className="max-w-[82%] rounded-2xl border border-purple-400/25 bg-[#101f32]/95 p-2"><img src={image.imageUrl} alt={image.prompt} loading="lazy" decoding="async" className="max-h-[340px] w-full rounded-xl object-contain" /><div className="px-1 pt-2 text-xs text-slate-300">{image.prompt}</div><a href={image.imageUrl} download className="mt-2 inline-flex rounded-lg bg-purple-600/80 px-3 py-1.5 text-xs font-semibold text-white">Download photo</a></div></div>)}
        {isGeneratingImage && <div className="ml-10 rounded-xl border border-purple-400/20 bg-[#101f32] px-3 py-2 text-xs text-purple-200">Creating your photo…</div>}
        {imageGenerationError && <div className="ml-10 text-xs text-rose-300">{imageGenerationError}</div>}

        {/* Typing indicator */}
        {isLoading && (
          <div className="flex items-end gap-2.5 justify-start">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-600 via-fuchsia-600 to-cyan-400 p-[1.5px] flex-shrink-0">
              <div className="w-full h-full rounded-full bg-[#07091e] flex items-center justify-center">
                <img src="/assets/say-ai-logo.svg" alt="SAY AI" className="w-6 h-6 object-contain" />
              </div>
            </div>
            <div className="rounded-2xl rounded-bl-none p-3.5 bg-[#0f143a]/90 border border-purple-500/25 flex items-center gap-1.5 shadow-[0_0_15px_rgba(168,85,247,0.2)]">
              <div className="w-2 h-2 rounded-full bg-purple-400 animate-bounce" />
              <div className="w-2 h-2 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:0.2s]" />
              <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce [animation-delay:0.4s]" />
              <span className="text-xs text-purple-200/80 ml-2">SAY AI is thinking...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
  );
});

type ChatAttachment = { name: string; mimeType: string; data: string };

interface ChatViewProps {
  onNavigate: (screen: ScreenType) => void;
  messages: ChatMessage[];
  onSendMessage: (text: string, attachments?: ChatAttachment[]) => Promise<void>;
  onNewChat: () => void;
  isLoading: boolean;
  userName?: string;
  onGenerateImage: (prompt: string, category: string) => Promise<void> | void;
  generatedImages: GeneratedImage[];
  isGeneratingImage: boolean;
  imageGenerationError?: string;
  onSwipeProgress?: (progress: number) => void;
  onSwipeFinish?: (openHistory: boolean) => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  onNavigate,
  messages,
  onSendMessage,
  onNewChat,
  isLoading,
  userName = 'Guest User',
  onGenerateImage,
  generatedImages,
  isGeneratingImage,
  imageGenerationError = '',
  onSwipeProgress,
  onSwipeFinish
}) => {
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState('');
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [imageMode, setImageMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number; pointerId: number; horizontal: boolean } | null>(null);

  const handleChatPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, button, a, [contenteditable="true"], form')) return;
    // Start from the left side, but keep clear of Android's extreme screen-edge gesture.
    const startLimit = Math.min(180, window.innerWidth * 0.42);
    if (event.clientX < 18 || event.clientX > startLimit) return;
    swipeStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
      horizontal: false
    };
  };

  const handleChatPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - start.x;
    const deltaY = Math.abs(event.clientY - start.y);

    // Lock only after a deliberate rightward gesture; abandon vertical movement immediately.
    if (!start.horizontal && deltaY > 10 && deltaY > Math.abs(deltaX) * 1.05) {
      swipeStartRef.current = null;
      return;
    }
    if (!start.horizontal && deltaX > 6 && deltaX > deltaY * 1.1) {
      start.horizontal = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is optional; the root capture handlers remain available.
      }
    }
    if (start.horizontal) {
      if (event.cancelable) event.preventDefault();
      onSwipeProgress?.(Math.max(0, Math.min(1, deltaX / Math.max(1, window.innerWidth))));
    }
  };

  const handleChatPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || start.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - start.x;
    const deltaY = Math.abs(event.clientY - start.y);
    const requiredDistance = Math.max(48, Math.min(64, window.innerWidth * 0.14));
    const isClearRightSwipe =
      start.horizontal &&
      deltaX >= requiredDistance &&
      deltaY <= Math.max(56, deltaX * 0.65);

      if (isClearRightSwipe) {
      onSwipeFinish?.(true);
      if (!onSwipeFinish) onNavigate('history');
    } else {
      onSwipeFinish?.(false);
    }
  };

  const handleChatPointerCancel = () => {
    swipeStartRef.current = null;
    onSwipeProgress?.(0);
    onSwipeFinish?.(false);
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!inputText.trim() && attachments.length === 0) || isLoading) return;
    const msg = inputText.trim() || 'Please analyze the attached media.';
    const selectedFiles = attachments;
    setInputText('');
    setAttachments([]);
    setAttachmentError('');
    await onSendMessage(msg, selectedFiles);
    if (imageMode) { await onGenerateImage(msg, 'Realistic'); setImageMode(false); }
  };

  const readFileAsBase64 = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Could not read ' + file.name));
    reader.readAsDataURL(file);
  });

  const extractVideoFrames = async (file: File): Promise<ChatAttachment[]> => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = url;
    try {
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('Could not open video ' + file.name));
      });
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      if (!duration) throw new Error('This video could not be processed.');
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const times = [...new Set([Math.min(0.2, duration / 2), duration / 2, Math.max(0, duration - 0.2)])];
      const frames: ChatAttachment[] = [];
      for (let i = 0; i < times.length; i++) {
        video.currentTime = times[i];
        await new Promise<void>((resolve, reject) => {
          video.onseeked = () => resolve();
          video.onerror = () => reject(new Error('Could not read video frame.'));
        });
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Video preview is not supported on this device.');
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        frames.push({ name: file.name + ' — frame ' + (i + 1), mimeType: 'image/jpeg', data: canvas.toDataURL('image/jpeg', 0.78).split(',')[1] });
      }
      return frames;
    } finally {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
    }
  };

  const handleFilesSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setAttachmentError('');
    try {
      const added: ChatAttachment[] = [];
      for (const file of files) {
        if (added.length >= 5) throw new Error('You can attach up to 5 files at a time.');
        if (file.type.startsWith('image/')) {
          if (file.size > 10 * 1024 * 1024) throw new Error(file.name + ' is larger than 10 MB.');
          added.push({ name: file.name, mimeType: file.type || 'image/jpeg', data: await readFileAsBase64(file) });
        } else if (file.type.startsWith('video/')) {
          if (file.size > 30 * 1024 * 1024) throw new Error(file.name + ' is larger than 30 MB.');
          added.push(...await extractVideoFrames(file));
        } else {
          throw new Error('Please select image or video files only.');
        }
      }
      setAttachments(prev => [...prev, ...added]);
    } catch (error) {
      setAttachmentError(error instanceof Error ? error.message : 'Could not attach this file.');
    }
  };

  // Web Speech recognition toggle
  const toggleListening = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Speech recognition is not supported in this browser. Please type your message.');
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const SpeechRecognition = (window as unknown as { SpeechRecognition: any; webkitSpeechRecognition: any }).SpeechRecognition ||
        (window as unknown as { SpeechRecognition: any; webkitSpeechRecognition: any }).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };

      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  // Text to speech playback
  const handleSpeak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text.replace(/[#*`_✅🚀❤️]/g, ''));
      utterance.pitch = 1.0;
      utterance.rate = 1.05;
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div onPointerDownCapture={handleChatPointerDown} onPointerMoveCapture={handleChatPointerMove} onPointerUpCapture={handleChatPointerUp} onPointerCancelCapture={handleChatPointerCancel} style={{ touchAction: 'pan-y', overscrollBehavior: 'contain' }} className="sayai-chat sayai-screen relative flex-1 flex flex-col min-h-0 h-[calc(100dvh-142px)] max-w-4xl mx-auto w-full px-3 sm:px-4 pt-2 pb-3 sm:pb-4">
      <div className="absolute top-3 left-0 z-30 flex h-12 w-full shrink-0 items-center justify-start px-2 pointer-events-none bg-transparent">
        <button
          type="button"
          onClick={() => { setInputText(''); onNewChat(); }}
          className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300/30 bg-[#102b40]/95 text-cyan-100 shadow-[0_3px_12px_rgba(34,211,238,.12)] hover:bg-[#16435a] active:scale-95 transition-all"
          aria-label="Start a new chat"
          title="New chat"
        >
          <Plus className="h-5 w-5" />
        </button>
        <div className="pointer-events-auto ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#242424]/95 text-white shadow-sm hover:bg-[#333333] active:scale-95 transition-all"
            aria-label="Open chat history"
            title="Chat history"
          >
            <History className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#242424]/95 text-white shadow-sm hover:bg-[#333333] active:scale-95 transition-all"
            aria-label="Open settings"
            title="Settings"
          >
            <SettingsIcon className="h-5 w-5" />
          </button>
        </div>
      </div>

      <ChatMessageList
        messages={messages}
        userName={userName}
        generatedImages={generatedImages}
        isLoading={isLoading}
        isGeneratingImage={isGeneratingImage}
        imageGenerationError={imageGenerationError}
      />

      {/* 1-Click ZIP Download Bar directly above chat box */}
      <div className="hidden">
        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-950/90 via-[#151042] to-indigo-950/90 border border-purple-500/40 shadow-[0_0_15px_rgba(168,85,247,0.3)]">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-sm">📦</span>
            <span className="font-bold text-white tracking-wide">SAY-AI-FULL-PROJECT.zip</span>
            <span className="text-[10px] text-purple-300 hidden sm:inline">• 9.14 MB Complete Source</span>
          </div>
          <a
            href="/SAY-AI-FULL-PROJECT.zip"
            download="SAY-AI-FULL-PROJECT.zip"
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-[11px] shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            <span>⬇ 1-Click Download</span>
          </a>
        </div>
      </div>

      {/* Composer Input Bar matching Image 4 & Image 1 left */}
      <form onSubmit={handleSend} className="pt-1 pb-[max(.5rem,env(safe-area-inset-bottom))] relative z-20">
        <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={handleFilesSelected} />
        <div className="relative rounded-[1.45rem] bg-[#0b1a2a]/95 border border-cyan-300/20 p-2 flex items-center gap-2 shadow-[0_8px_24px_rgba(0,0,0,.22)] focus-within:border-cyan-300/55 transition-all">
          <div className="relative flex-shrink-0">
            <button type="button" onClick={() => setPlusMenuOpen(v => !v)} title="More options" aria-label="More options" className="w-10 h-10 rounded-full border border-purple-400/30 bg-purple-950/70 text-purple-200 flex items-center justify-center"><Plus className="w-5 h-5" /></button>
            {plusMenuOpen && <div className="absolute bottom-12 left-0 z-40 w-52 rounded-2xl border border-purple-400/25 bg-[#101a31] p-2 shadow-2xl">
              <button type="button" onClick={() => { setPlusMenuOpen(false); setImageMode(true); setInputText(v => v || 'Create a realistic photo of '); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-white hover:bg-purple-500/15"><ImagePlus className="h-5 w-5 text-fuchsia-300" /><span><b className="block">Create photo</b><small className="text-slate-400">Generate from your prompt</small></span></button>
              <button type="button" onClick={() => { setPlusMenuOpen(false); fileInputRef.current?.click(); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-white hover:bg-cyan-500/10"><Paperclip className="h-5 w-5 text-cyan-300" /><span><b className="block">Upload photo/video</b><small className="text-slate-400">Choose from gallery</small></span></button>
            </div>}
          </div>
          <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder={imageMode ? 'Describe the photo you want…' : isListening ? 'Listening to your voice...' : 'Message SAY AI…'} disabled={isLoading} className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none px-1 py-2" />
          <button type="button" onClick={toggleListening} aria-label="Voice input" className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${isListening ? 'bg-red-500 text-white animate-pulse' : 'text-slate-400 hover:text-cyan-300'}`}><Mic className="w-4 h-4" /></button>
          <button type="submit" disabled={(!inputText.trim() && attachments.length === 0) || isLoading} aria-label="Send message" className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-600 via-fuchsia-600 to-indigo-600 disabled:opacity-40 flex items-center justify-center text-white shadow-[0_0_16px_rgba(168,85,247,0.6)] active:scale-95 flex-shrink-0"><Send className="w-4 h-4 ml-0.5" /></button>
        </div>
        {imageMode && <div className="px-3 pt-2 text-xs text-fuchsia-200">✨ Photo generation mode is on <button type="button" onClick={() => setImageMode(false)} className="ml-2 underline text-slate-300">Cancel</button></div>}
        {(attachments.length > 0 || attachmentError) && (
          <div className="mt-2 flex flex-wrap items-center gap-2 px-2">
            {attachments.map((file, index) => (
              <span key={index} className="inline-flex max-w-full items-center gap-1 rounded-lg border border-cyan-300/20 bg-[#10263a] px-2 py-1 text-[11px] text-cyan-100">
                <span className="max-w-[180px] truncate">{file.name}</span>
                <button type="button" onClick={() => setAttachments(prev => prev.filter((_, i) => i !== index))} className="ml-1 text-slate-300" aria-label="Remove attachment">×</button>
              </span>
            ))}
            {attachmentError && <span className="text-xs text-rose-300">{attachmentError}</span>}
          </div>
        )}
      </form>
    </div>
  );
};
