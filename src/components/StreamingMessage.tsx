import { Bot } from 'lucide-react';

interface StreamingMessageProps {
  content: string;
}

export function StreamingMessage({ content }: StreamingMessageProps) {
  return (
    <div className="group flex gap-4 px-4 py-5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600">
        <Bot size={15} className="text-white" />
      </div>
      <div className="relative max-w-[75%] flex flex-col gap-1 items-start">
        <div className="rounded-2xl px-4 py-3 text-sm leading-relaxed bg-[#1e1e1e] text-gray-200 border border-white/5 rounded-tl-sm whitespace-pre-wrap">
          {content || '\u00A0'}
          <span className="inline-block w-[2px] h-4 ml-0.5 bg-violet-400 animate-pulse align-middle" />
        </div>
      </div>
    </div>
  );
}
