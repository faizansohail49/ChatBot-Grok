import { useState, useRef, useEffect } from 'react';
import { Send, Square, Zap, ZapOff } from 'lucide-react';

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
  streaming: boolean;
  onToggleStreaming: () => void;
}

export function ChatInput({ onSend, isLoading, streaming, onToggleStreaming }: ChatInputProps) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  };

  useEffect(() => {
    adjustHeight();
  }, [value]);

  const submit = () => {
    if (!value.trim() || isLoading) return;
    onSend(value.trim());
    setValue('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-white/10 bg-[#0f0f0f] px-4 py-4">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-end gap-3 rounded-2xl border border-white/10 bg-[#1a1a1a] px-4 py-3 focus-within:border-violet-500/50 focus-within:ring-1 focus-within:ring-violet-500/20 transition-all">
          <button
            type="button"
            onClick={onToggleStreaming}
            title={streaming ? 'Streaming on — click to disable' : 'Streaming off — click to enable'}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all ${
              streaming
                ? 'text-violet-400 hover:bg-white/5'
                : 'text-gray-600 hover:bg-white/5'
            }`}
          >
            {streaming ? <Zap size={15} /> : <ZapOff size={15} />}
          </button>
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Message ChatBot…"
            rows={1}
            className="flex-1 resize-none bg-transparent text-sm text-gray-200 placeholder-gray-600 outline-none leading-relaxed max-h-48 scrollbar-thin"
          />
          <button
            onClick={submit}
            disabled={!value.trim() || isLoading}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all ${
              value.trim() && !isLoading
                ? 'bg-violet-600 text-white hover:bg-violet-500 cursor-pointer'
                : 'bg-white/5 text-gray-600 cursor-not-allowed'
            }`}
          >
            {isLoading ? <Square size={14} /> : <Send size={14} />}
          </button>
        </div>
        <p className="mt-2 text-center text-[10px] text-gray-700">
          ChatBot may make mistakes. Press Shift+Enter for a new line.
        </p>
      </div>
    </div>
  );
}
