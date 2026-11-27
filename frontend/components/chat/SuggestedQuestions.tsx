"use client";

import { textos } from "@/lib/textos";

type Question = { id?: string; text: string };

type SuggestedQuestionsProps = {
  questions: Question[];
  onPick: (question: Question) => void;
};

export function SuggestedQuestions({ questions, onPick }: SuggestedQuestionsProps) {
  if (questions.length === 0) return null;

  return (
    <div className="space-y-2 px-4 md:px-5">
      <h3 className="text-ui font-semibold text-ink">{textos.chat.sugerencias}</h3>
      <div className="flex flex-wrap gap-2">
        {questions.map((question, index) => (
          <button
            key={question.id ?? index}
            type="button"
            onClick={() => onPick(question)}
            className="min-h-11 min-w-11 max-w-full break-words rounded-full border border-muted bg-surface px-3 py-2 text-xs text-ink-2 hover:bg-side focus-visible:ring-2 focus-visible:ring-focus"
          >
            {question.text}
          </button>
        ))}
      </div>
    </div>
  );
}
