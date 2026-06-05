import { Bot, Sparkles, Code2, BookOpen, Lightbulb } from 'lucide-react';

interface WelcomeScreenProps {
  onPrompt: (text: string) => void;
}

const suggestions = [
  {
    icon: <Sparkles size={16} />,
    label: 'Brainstorm ideas',
    prompt: 'Help me brainstorm creative ideas for a new project.',
  },
  {
    icon: <Code2 size={16} />,
    label: 'Write some code',
    prompt: 'Write a React component for a responsive navbar.',
  },
  {
    icon: <BookOpen size={16} />,
    label: 'Explain a concept',
    prompt: 'Explain how neural networks work in simple terms.',
  },
  {
    icon: <Lightbulb size={16} />,
    label: 'Give me advice',
    prompt: 'What are the best practices for building scalable web apps?',
  },
];

export function WelcomeScreen({ onPrompt }: WelcomeScreenProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 px-4 pb-8">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-500/25">
          <Bot size={32} className="text-white" />
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white">How can I help you today?</h1>
          <p className="mt-1 text-sm text-gray-500">Start a conversation or pick a suggestion below</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 w-full max-w-lg">
        {suggestions.map((s) => (
          <button
            key={s.label}
            onClick={() => onPrompt(s.prompt)}
            className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#1a1a1a] p-4 text-left hover:border-violet-500/40 hover:bg-[#1e1e2e] transition-all group"
          >
            <span className="text-violet-400 group-hover:text-violet-300 mt-0.5 shrink-0">{s.icon}</span>
            <div>
              <p className="text-sm font-medium text-gray-300 group-hover:text-white">{s.label}</p>
              <p className="mt-0.5 text-xs text-gray-600 line-clamp-2">{s.prompt}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
