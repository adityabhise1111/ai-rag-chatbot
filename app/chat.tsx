
'use client';

import { useChat } from '@ai-sdk/react';
import { useState } from 'react';
import { DefaultChatTransport } from 'ai';

type RagStatusInfo = {
  status: 'classifying' | 'searching' | 'direct' | 'generating' | 'error';
  message: string;
};

export default function Chat() {
  const [input, setInput] = useState('');
  const [ragStatus, setRagStatus] = useState<RagStatusInfo | null>(null);

  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),

    // Prevent random ID generation during prerendering.
    experimental_throttle: 50,

    // Receive routing status events from the API.
    onData: (dataPart) => {
      if (dataPart.type === 'data-rag-status') {
        setRagStatus(dataPart.data as RagStatusInfo);
      }
    },

    onFinish: () => {
      // Keep the final routing result visible after the answer finishes.
    },
  });

  const isLoading = status === 'submitted' || status === 'streaming';

  const statusLabel = (() => {
    switch (ragStatus?.status) {
      case 'classifying':
        return '🧠 Mercury Decide';
      case 'searching':
        return '🔎 RAG active';
      case 'direct':
        return '💬 Direct mode';
      case 'generating':
        return '✨ Generating answer';
      case 'error':
        return '⚠️ Processing error';
      default:
        return '';
    }
  })();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col p-6">
      <h1 className="mb-2 text-2xl font-bold">AI Chatbot</h1>

      <p className="mb-6 text-sm text-gray-500">
        Powered by Vercel AI SDK, OpenRouter, and Supabase RAG
      </p>

      {/* Live RAG/direct routing status */}
      {isLoading && ragStatus && (
        <div
          className="mb-4 rounded-lg border bg-gray-50 p-3"
          aria-live="polite"
        >
          <p className="text-sm font-semibold text-gray-800">
            {statusLabel}
          </p>

          <p className="mt-1 text-sm text-gray-600">
            {ragStatus.message}
          </p>
        </div>
      )}

      <div className="flex-1 space-y-4">
        {messages.map((message) => (
          <div key={message.id} className="rounded-lg border p-3">
            <strong>
              {message.role === 'user' ? 'You' : 'Assistant'}
            </strong>

            <div className="mt-2 whitespace-pre-wrap">
              {message.parts.map((part, index) =>
                part.type === 'text' ? (
                  <span key={index}>{part.text}</span>
                ) : null
              )}
            </div>
          </div>
        ))}

        {error && (
          <p className="text-red-600">
            Error: {error.message}
          </p>
        )}
      </div>

      <form
        className="mt-6 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();

          const text = input.trim();

          if (!text || isLoading) return;

          // Clear the previous request's status.
          setRagStatus(null);

          sendMessage({ text });
          setInput('');
        }}
      >
        <input
          className="min-w-0 flex-1 rounded-lg border p-3"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask something..."
          disabled={isLoading}
        />

        <button
          className="rounded-lg bg-black px-5 text-white disabled:opacity-50"
          disabled={isLoading || !input.trim()}
        >
          {isLoading ? 'Thinking...' : 'Send'}
        </button>
      </form>
    </main>
  );
}
