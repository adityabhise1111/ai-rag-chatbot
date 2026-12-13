'use client';

import { useChat } from '@ai-sdk/react';
import { useState, useRef, useEffect } from 'react';
import { DefaultChatTransport } from 'ai';
import {
  Bot,
  User,
  Send,
  Sparkles,
  Search,
  Brain,
  MessageSquare,
  AlertCircle,
  Copy,
  Check,
  FileUp,
  RotateCcw,
  Trash2,
  Moon,
  Sun,
  FileText,
  CornerDownLeft,
  ChevronDown,
  Layers,
  Cpu,
  LoaderCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { SimpleTooltip } from '@/components/ui/tooltip';

type RagStatusInfo = {
  status: 'classifying' | 'searching' | 'direct' | 'generating' | 'error';
  message: string;
};

type PdfUploadStatus =
  | { status: 'uploading' | 'processing'; filename: string }
  | { status: 'ready'; filename: string; chunksCreated: number }
  | { status: 'error'; filename: string; message: string };

const SUGGESTED_PROMPTS = [
  {
    title: 'Summarize Documents',
    prompt: 'Can you summarize the main findings in the uploaded documents?',
    icon: FileText,
  },
  {
    title: 'Analyze RAG Pipeline',
    prompt: 'How does the hybrid RAG routing mechanism work in this system?',
    icon: Brain,
  },
  {
    title: 'Compare Key Metrics',
    prompt: 'What are the key statistics and data points mentioned across the papers?',
    icon: Layers,
  },
  {
    title: 'General Knowledge',
    prompt: 'What are the latest breakthroughs in agentic AI architecture?',
    icon: Sparkles,
  },
];

export default function Chat() {
  const [input, setInput] = useState('');
  const [ragStatus, setRagStatus] = useState<RagStatusInfo | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState<'chat' | 'pipeline'>('chat');
  const [pdfUpload, setPdfUpload] = useState<PdfUploadStatus | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const { messages, sendMessage, status, error, setMessages } = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    experimental_throttle: 50,
    onData: (dataPart) => {
      if (dataPart.type === 'data-rag-status') {
        setRagStatus(dataPart.data as RagStatusInfo);
      }
    },
    onFinish: () => {
      // Completed response
    },
  });

  const isLoading = status === 'submitted' || status === 'streaming';
  const isUploadingPdf =
    pdfUpload?.status === 'uploading' || pdfUpload?.status === 'processing';

  // Toggle theme
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Scroll to bottom on new messages or status changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, ragStatus]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handlePromptClick = (promptText: string) => {
    setInput(promptText);
    textareaRef.current?.focus();
  };

  const handleFormSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = input.trim();
    if (!text || isLoading || isUploadingPdf) return;

    setRagStatus(null);
    sendMessage({ text });
    setInput('');
  };

  const handlePdfUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    setPdfUpload({ status: 'uploading', filename: file.name });

    try {
      const formData = new FormData();
      formData.append('file', file);

      const uploadResponse = await fetch('/api/document/upload', {
        method: 'POST',
        body: formData,
      });
      const uploadResult: {
        document?: { id: string };
        error?: string;
      } = await uploadResponse.json();

      if (!uploadResponse.ok || !uploadResult.document?.id) {
        throw new Error(uploadResult.error ?? 'PDF upload failed.');
      }

      setPdfUpload({ status: 'processing', filename: file.name });

      const processResponse = await fetch('/api/document/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: uploadResult.document.id }),
      });
      const processResult: {
        chunksCreated?: number;
        error?: string;
      } = await processResponse.json();

      if (!processResponse.ok) {
        throw new Error(processResult.error ?? 'PDF processing failed.');
      }

      setPdfUpload({
        status: 'ready',
        filename: file.name,
        chunksCreated: processResult.chunksCreated ?? 0,
      });
    } catch (error) {
      setPdfUpload({
        status: 'error',
        filename: file.name,
        message: error instanceof Error ? error.message : 'PDF upload failed.',
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleFormSubmit();
    }
  };

  const getStatusBadge = (statusInfo: RagStatusInfo) => {
    switch (statusInfo.status) {
      case 'classifying':
        return {
          icon: <Brain className="h-3.5 w-3.5 animate-pulse text-purple-400" />,
          label: 'Perplexity Decision',
          variant: 'purple' as const,
          bgClass: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
        };
      case 'searching':
        return {
          icon: <Search className="h-3.5 w-3.5 animate-spin text-sky-400" />,
          label: 'Vector Search Active',
          variant: 'info' as const,
          bgClass: 'bg-sky-500/10 border-sky-500/20 text-sky-400',
        };
      case 'direct':
        return {
          icon: <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />,
          label: 'Direct Mode',
          variant: 'success' as const,
          bgClass: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
        };
      case 'generating':
        return {
          icon: <Sparkles className="h-3.5 w-3.5 animate-pulse text-blue-400" />,
          label: 'Synthesizing Answer',
          variant: 'default' as const,
          bgClass: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
        };
      case 'error':
        return {
          icon: <AlertCircle className="h-3.5 w-3.5 text-rose-400" />,
          label: 'Pipeline Error',
          variant: 'destructive' as const,
          bgClass: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
        };
      default:
        return {
          icon: <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />,
          label: 'Status',
          variant: 'outline' as const,
          bgClass: 'bg-muted border-border text-muted-foreground',
        };
    }
  };

  // Helper to render message text with markdown-style formatting and highlight citations
  const renderFormattedText = (rawText: string) => {
    // Break into paragraphs
    const paragraphs = rawText.split('\n\n');

    return (
      <div className="space-y-3 leading-relaxed">
        {paragraphs.map((paragraph, pIdx) => {
          // Check for code block fences
          if (paragraph.startsWith('```') && paragraph.endsWith('```')) {
            const lines = paragraph.split('\n');
            const lang = lines[0].replace('```', '').trim();
            const code = lines.slice(1, -1).join('\n');

            return (
              <div
                key={pIdx}
                className="my-3 overflow-hidden rounded-lg border border-border bg-muted/40 font-mono text-xs shadow-inner"
              >
                <div className="flex items-center justify-between border-b border-border bg-muted/70 px-3 py-1.5 text-muted-foreground">
                  <span className="text-[11px] font-semibold uppercase tracking-wider">
                    {lang || 'code'}
                  </span>
                  <button
                    onClick={() => navigator.clipboard.writeText(code)}
                    className="flex items-center gap-1 hover:text-foreground transition-colors"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </button>
                </div>
                <pre className="overflow-x-auto p-3 text-foreground/90">
                  <code>{code}</code>
                </pre>
              </div>
            );
          }

          // Check for list items
          const lines = paragraph.split('\n');
          const isBulletList = lines.every(
            (line) => line.trim().startsWith('- ') || line.trim().startsWith('* ')
          );

          if (isBulletList && lines.length > 1) {
            return (
              <ul key={pIdx} className="list-disc pl-5 space-y-1.5">
                {lines.map((line, lIdx) => (
                  <li key={lIdx}>
                    {renderInlineFormatted(line.replace(/^[-*]\s+/, ''))}
                  </li>
                ))}
              </ul>
            );
          }

          return (
            <p key={pIdx} className="whitespace-pre-wrap">
              {renderInlineFormatted(paragraph)}
            </p>
          );
        })}
      </div>
    );
  };

  const renderInlineFormatted = (text: string) => {
    // Regex for [Source X] citations or bold text
    const parts = text.split(/(\[Source\s*\d+[^\]]*\]|\*\*[^*]+\*\*|`[^`]+`)/g);

    return parts.map((part, index) => {
      if (part.startsWith('[Source') && part.endsWith(']')) {
        return (
          <span
            key={index}
            className="inline-flex items-center gap-1 mx-1 px-1.5 py-0.5 rounded border border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono text-xs font-medium cursor-help hover:bg-blue-500/20 transition-colors shadow-xs"
            title="Referenced from vector database chunk"
          >
            <FileText className="h-3 w-3" />
            {part.slice(1, -1)}
          </span>
        );
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={index} className="font-semibold text-foreground">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={index}
            className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground/90 border border-border/60"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  };

  return (
    <div className="flex h-screen w-full flex-col bg-background text-foreground transition-colors duration-300">
      {/* Top Header */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border/80 bg-background/80 px-4 sm:px-6 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20">
            <Bot className="h-5 w-5" />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500 border-2 border-background" />
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight sm:text-lg">
                Enterprise AI Assistant
              </h1>
              <Badge variant="secondary" className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.2">
                RAG v2.0
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground hidden sm:block">
              OpenRouter Free &bull; NVIDIA Nemotron 1B &bull; Supabase pgvector
            </p>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <SimpleTooltip content="Clear conversation">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMessages([]);
                  setRagStatus(null);
                }}
                className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </Button>
            </SimpleTooltip>
          )}

          <SimpleTooltip content={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="h-8 w-8 rounded-lg"
              aria-label="Toggle theme"
            >
              {isDarkMode ? (
                <Sun className="h-4 w-4 text-amber-400 transition-transform duration-200 hover:rotate-45" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700 transition-transform duration-200 hover:-rotate-12" />
              )}
            </Button>
          </SimpleTooltip>
        </div>
      </header>

      {/* Main Conversation Canvas */}
      <main className="relative flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Welcome Screen / Empty State */}
          {messages.length === 0 && (
            <div className="my-auto flex min-h-[60vh] flex-col items-center justify-center text-center">
              <div className="relative mb-6">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600/20 to-indigo-600/20 border border-blue-500/30 text-blue-500 shadow-xl shadow-blue-500/10">
                  <Sparkles className="h-8 w-8 animate-pulse-glow text-blue-500" />
                </div>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Knowledge at your fingertips
              </h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Ask anything. The assistant autonomously classifies queries with Perplexity, retrieves deep context from Supabase, or provides instant direct answers.
              </p>

              {/* Feature Badges */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Badge variant="outline" className="gap-1.5 py-1 text-xs font-normal">
                  <Brain className="h-3.5 w-3.5 text-purple-400" />
                  Perplexity Intent Classifier
                </Badge>
                <Badge variant="outline" className="gap-1.5 py-1 text-xs font-normal">
                  <Search className="h-3.5 w-3.5 text-sky-400" />
                  2048-dim Vector Embeddings
                </Badge>
                <Badge variant="outline" className="gap-1.5 py-1 text-xs font-normal">
                  <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                  Streaming Neural Generation
                </Badge>
              </div>

              {/* Starter Prompt Cards */}
              <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2 text-left">
                {SUGGESTED_PROMPTS.map((item, index) => {
                  const Icon = item.icon;
                  return (
                    <Card
                      key={index}
                      onClick={() => handlePromptClick(item.prompt)}
                      className="group cursor-pointer border border-border/80 bg-card/60 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-card hover:shadow-md"
                    >
                      <div className="flex items-center gap-2.5 font-medium text-sm text-foreground group-hover:text-primary transition-colors">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <Icon className="h-4 w-4" />
                        </div>
                        {item.title}
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
                        {item.prompt}
                      </p>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* Message History */}
          {messages.map((message) => {
            const isUser = message.role === 'user';
            const textContent = message.parts
              .filter((p) => p.type === 'text')
              .map((p) => p.text)
              .join('\n');

            return (
              <div
                key={message.id}
                className={`group flex items-start gap-3 sm:gap-4 transition-opacity animate-in fade-in-0 duration-200 ${
                  isUser ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                {/* Avatar */}
                <Avatar className={`h-8 w-8 shrink-0 ${isUser ? 'bg-primary text-primary-foreground' : 'bg-gradient-to-tr from-blue-600 to-indigo-600 text-white'}`}>
                  <AvatarFallback className={isUser ? 'bg-primary text-primary-foreground' : 'bg-blue-600 text-white'}>
                    {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </AvatarFallback>
                </Avatar>

                {/* Message Bubble & Content */}
                <div
                  className={`relative flex max-w-[85%] sm:max-w-[78%] flex-col rounded-2xl px-4 py-3 shadow-sm ${
                    isUser
                      ? 'bg-primary text-primary-foreground rounded-tr-xs'
                      : 'border border-border/80 bg-card/90 text-card-foreground rounded-tl-xs backdrop-blur-xs'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-4 text-[11px] font-medium opacity-80">
                    <span>{isUser ? 'You' : 'Assistant'}</span>
                    {!isUser && (
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <Sparkles className="h-3 w-3 text-blue-400" />
                        RAG Powered
                      </span>
                    )}
                  </div>

                  {/* Body Text */}
                  <div className="text-sm">
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{textContent}</p>
                    ) : (
                      renderFormattedText(textContent)
                    )}
                  </div>

                  {/* Actions / Copy button for Assistant */}
                  {!isUser && textContent && (
                    <div className="mt-2.5 flex items-center justify-between border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                      <span className="text-[10px]">Model stream response</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopy(message.id, textContent)}
                        className="h-6 gap-1 px-2 text-[11px] hover:text-foreground"
                      >
                        {copiedId === message.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-500" />
                            <span className="text-emerald-500 font-medium">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Active Live RAG Status Pill */}
          {isLoading && ragStatus && (
            <div className="flex items-center gap-3 animate-in fade-in-0 duration-300">
              <Avatar className="h-8 w-8 shrink-0 bg-muted border border-border">
                <AvatarFallback>
                  <Cpu className="h-4 w-4 animate-spin text-blue-500" />
                </AvatarFallback>
              </Avatar>

              <div className="flex flex-col gap-1.5 rounded-2xl border border-border/90 bg-muted/30 px-4 py-2.5 backdrop-blur-md shadow-xs max-w-md">
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 rounded-full bg-blue-500 animate-ping" />
                  <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    {getStatusBadge(ragStatus).icon}
                    {getStatusBadge(ragStatus).label}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {ragStatus.message}
                </p>
              </div>
            </div>
          )}

          {/* Pipeline Thinking Skeleton (when waiting for first token) */}
          {isLoading && !ragStatus && (
            <div className="flex items-center gap-3 animate-in fade-in duration-300">
              <Avatar className="h-8 w-8 shrink-0 bg-blue-600/10 border border-blue-500/20 text-blue-500">
                <AvatarFallback>
                  <Sparkles className="h-4 w-4 animate-pulse text-blue-500" />
                </AvatarFallback>
              </Avatar>
              <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-xs">
                <div className="flex gap-1.5 items-center">
                  <span className="h-2 w-2 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 rounded-full bg-blue-500 animate-bounce" />
                </div>
                <span className="ml-2 text-xs text-muted-foreground font-medium">
                  Formulating response...
                </span>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <Card className="border-rose-500/30 bg-rose-500/10 p-4 text-rose-600 dark:text-rose-400">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-sm">Request Failed</h4>
                  <p className="text-xs mt-1 text-rose-600/80 dark:text-rose-400/80">
                    {error.message}
                  </p>
                  <p className="text-[11px] mt-2 opacity-80">
                    Please check API keys for OpenRouter / NVIDIA or verify network connectivity.
                  </p>
                </div>
              </div>
            </Card>
          )}

          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Floating Bottom Input Dock */}
      <footer className="sticky bottom-0 z-30 border-t border-border/80 bg-background/80 p-3 sm:p-4 backdrop-blur-md">
        <div className="mx-auto max-w-3xl">
          <form
            onSubmit={handleFormSubmit}
            className="relative flex flex-col rounded-2xl border border-input bg-card shadow-lg transition-all focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20"
          >
            {pdfUpload && (
              <p
                role={pdfUpload.status === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className={`px-4 pt-3 text-xs ${
                  pdfUpload.status === 'error'
                    ? 'text-rose-500'
                    : pdfUpload.status === 'ready'
                      ? 'text-emerald-500'
                      : 'text-muted-foreground'
                }`}
              >
                {pdfUpload.status === 'uploading' &&
                  `Uploading ${pdfUpload.filename}…`}
                {pdfUpload.status === 'processing' &&
                  `Creating searchable embeddings for ${pdfUpload.filename}…`}
                {pdfUpload.status === 'ready' &&
                  `${pdfUpload.filename} is ready (${pdfUpload.chunksCreated} searchable chunks). PDFs are kept for 1 hour.`}
                {pdfUpload.status === 'error' &&
                  `${pdfUpload.filename}: ${pdfUpload.message}`}
              </p>
            )}
            <Textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything or query uploaded documents... (Enter to send, Shift+Enter for new line)"
              disabled={isLoading || isUploadingPdf}
              className="min-h-[50px] max-h-36 resize-none border-0 bg-transparent px-4 py-3.5 text-sm shadow-none focus-visible:ring-0 focus-visible:outline-none"
            />

            <div className="flex items-center justify-between border-t border-border/40 px-3 py-2 bg-muted/20 rounded-b-2xl">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  ref={pdfInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={handlePdfUpload}
                  tabIndex={-1}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isLoading || isUploadingPdf}
                  onClick={() => pdfInputRef.current?.click()}
                  aria-label="Upload a PDF"
                  title="Upload a PDF (maximum 4 MB)"
                  className="h-8 gap-1.5 rounded-lg px-2.5 text-xs"
                >
                  {isUploadingPdf ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileUp className="h-3.5 w-3.5" />
                  )}
                  <span>Upload PDF</span>
                </Button>
                <span className="hidden sm:inline">
                  <Brain className="mr-1 inline h-3.5 w-3.5 text-blue-500" />
                  RAG Auto-Router Enabled
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={isLoading || isUploadingPdf || !input.trim()}
                  className="h-8 gap-1.5 rounded-lg px-3.5 text-xs font-semibold bg-primary hover:bg-primary/90 transition-all shadow-xs"
                >
                  {isLoading ? (
                    <>
                      <Sparkles className="h-3.5 w-3.5 animate-spin" />
                      <span>Thinking...</span>
                    </>
                  ) : (
                    <>
                      <span>Send</span>
                      <CornerDownLeft className="h-3.5 w-3.5" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>

          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            AI can make mistakes. Please verify important information against source documents.
          </p>
        </div>
      </footer>
    </div>
  );
}
