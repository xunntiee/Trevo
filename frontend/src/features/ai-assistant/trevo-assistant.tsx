import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  Database,
  LoaderCircle,
  MessageSquarePlus,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserRound,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { authClient } from "@/lib/auth-client";
import { useApiContext } from "@/hooks/use-api-context";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { chatWithTrevoAi, saveTrevoAiFeedback } from "@/lib/api-client";
import { getAssistantPageContext } from "./assistant-suggestions";

type AssistantMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  sourceLabel?: string;
  href?: string;
  canFeedback?: boolean;
  feedback?: "helpful" | "not_helpful";
};

function createWelcomeMessage(workspaceName: string): AssistantMessage {
  return {
    id: "welcome",
    role: "assistant",
    content: `Xin chào. Tôi có thể đọc số liệu của ${workspaceName} để tóm tắt doanh thu, đơn hàng, khách hàng và tồn kho. Tôi chỉ sử dụng dữ liệu mà tài khoản hiện tại được phép xem.`,
  };
}

function createMessageId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function TrevoAssistant() {
  const location = useLocation();
  const { context } = useApiContext();
  const { data: activeOrganization } = authClient.useActiveOrganization();
  const { data: organizations } = authClient.useListOrganizations();
  const workspaceName = activeOrganization?.name ?? organizations?.[0]?.name ?? "workspace này";
  const pageContext = getAssistantPageContext(location.pathname);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isReplying, setIsReplying] = useState(false);
  const [conversationId, setConversationId] = useState<string>();
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    createWelcomeMessage(workspaceName),
  ]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastScrollTopRef = useRef(0);
  const shouldStickToBottomRef = useRef(true);
  const previousMessageCountRef = useRef(messages.length);

  useEffect(() => {
    setMessages([createWelcomeMessage(workspaceName)]);
    setConversationId(undefined);
  }, [context?.organizationId, workspaceName]);

  useEffect(() => {
    if (!open) {
      return;
    }

    requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (!container) {
        return;
      }

      container.scrollTop = lastScrollTopRef.current;
    });
  }, [open]);

  useEffect(() => {
    if (!open) {
      previousMessageCountRef.current = messages.length;
      return;
    }

    const container = scrollContainerRef.current;
    if (!container) {
      previousMessageCountRef.current = messages.length;
      return;
    }

    const hasNewMessage = messages.length > previousMessageCountRef.current;
    previousMessageCountRef.current = messages.length;

    if (hasNewMessage && shouldStickToBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      requestAnimationFrame(() => {
        if (!scrollContainerRef.current) {
          return;
        }

        lastScrollTopRef.current = scrollContainerRef.current.scrollTop;
      });
    }
  }, [messages, open]);

  function handleMessagesScroll() {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    lastScrollTopRef.current = container.scrollTop;
    const distanceToBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    shouldStickToBottomRef.current = distanceToBottom < 80;
  }

  async function submitPrompt(rawPrompt: string) {
    const prompt = rawPrompt.trim();
    if (!prompt || isReplying) {
      return;
    }

    const userMessage: AssistantMessage = {
      id: createMessageId(),
      role: "user",
      content: prompt,
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");

    if (!context) {
      setMessages((current) => [
        ...current,
        {
          id: createMessageId(),
          role: "assistant",
          content: "Chưa xác định được workspace hiện tại. Hãy tải lại trang rồi thử lại.",
        },
      ]);
      return;
    }

    setIsReplying(true);
    try {
      const reply = await chatWithTrevoAi(context, {
        message: prompt,
        conversationId,
        pageContext: `${pageContext.label}:${location.pathname}`,
      });
      setConversationId(reply.conversationId);
      setMessages((current) => [
        ...current,
        {
          ...reply.message,
          canFeedback: true,
        },
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: createMessageId(),
          role: "assistant",
          content:
            "Tôi chưa thể đọc dữ liệu lúc này. Hãy kiểm tra kết nối backend hoặc quyền truy cập của tài khoản rồi thử lại.",
        },
      ]);
    } finally {
      setIsReplying(false);
    }
  }

  function clearConversation() {
    setMessages([createWelcomeMessage(workspaceName)]);
    setConversationId(undefined);
  }

  async function submitFeedback(
    messageId: string,
    rating: "helpful" | "not_helpful",
  ) {
    if (!context) {
      return;
    }

    setMessages((current) =>
      current.map((message) =>
        message.id === messageId ? { ...message, feedback: rating } : message,
      ),
    );

    try {
      await saveTrevoAiFeedback(context, messageId, { rating });
    } catch {
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId
            ? { ...message, feedback: undefined }
            : message,
        ),
      );
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          size="icon"
          className="fixed bottom-5 right-5 z-40 h-12 w-12 rounded-full border border-white/10 bg-zinc-950 text-white shadow-[0_18px_45px_-12px_rgba(0,0,0,0.55)] transition-transform hover:scale-105 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 sm:bottom-6 sm:right-6"
          aria-label="Mở Trevo AI"
          title="Trevo AI"
        >
          <Sparkles className="h-5 w-5" />
        </Button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="flex h-dvh w-full flex-col gap-0 overflow-hidden p-0 sm:w-[440px] sm:max-w-[440px]"
      >
        <SheetHeader className="border-b bg-zinc-950 px-5 py-4 pr-12 text-left text-white dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-300 text-zinc-950">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <SheetTitle className="text-base text-white">Trevo AI</SheetTitle>
                <span className="rounded-full border border-white/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">
                  MVP
                </span>
              </div>
              <SheetDescription className="truncate text-xs text-white/60">
                {workspaceName} · {pageContext.label}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Database className="h-3.5 w-3.5" />
            Dữ liệu theo quyền hiện tại
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={clearConversation}
          >
            <MessageSquarePlus />
            Cuộc trò chuyện mới
          </Button>
        </div>

        <div
          ref={scrollContainerRef}
          onScroll={handleMessagesScroll}
          className="flex-1 overflow-y-auto bg-[radial-gradient(circle_at_top_right,_rgba(251,191,36,0.08),_transparent_30%)] px-4 py-5"
        >
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-2.5",
                  message.role === "user" && "flex-row-reverse",
                )}
              >
                <div
                  className={cn(
                    "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border",
                    message.role === "assistant"
                      ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
                      : "bg-foreground text-background",
                  )}
                >
                  {message.role === "assistant" ? (
                    <Bot className="h-3.5 w-3.5" />
                  ) : (
                    <UserRound className="h-3.5 w-3.5" />
                  )}
                </div>

                <div
                  className={cn(
                    "max-w-[84%] rounded-2xl px-3.5 py-3 text-sm leading-6 shadow-sm",
                    message.role === "assistant"
                      ? "rounded-tl-sm border bg-card"
                      : "rounded-tr-sm bg-zinc-950 text-white dark:bg-white dark:text-zinc-950",
                  )}
                >
                  <p className="whitespace-pre-line">{message.content}</p>
                  {message.sourceLabel && (
                    <div className="mt-3 border-t pt-2.5">
                      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <Database className="h-3 w-3" />
                        {message.sourceLabel}
                      </p>
                      {message.href && (
                        <Button
                          asChild
                          variant="link"
                          className="mt-1 h-auto p-0 text-xs"
                          onClick={() => setOpen(false)}
                        >
                          <Link to={message.href}>
                            Mở dữ liệu liên quan
                            <ArrowRight />
                          </Link>
                        </Button>
                      )}
                    </div>
                  )}
                  {message.canFeedback && (
                    <div className="mt-2 flex items-center gap-1 border-t pt-2">
                      <span className="mr-1 text-[10px] text-muted-foreground">
                        Hữu ích?
                      </span>
                      <Button
                        type="button"
                        variant={message.feedback === "helpful" ? "secondary" : "ghost"}
                        size="icon"
                        className="h-6 w-6"
                        aria-label="Câu trả lời hữu ích"
                        onClick={() => void submitFeedback(message.id, "helpful")}
                      >
                        <ThumbsUp className="h-3 w-3" />
                      </Button>
                      <Button
                        type="button"
                        variant={message.feedback === "not_helpful" ? "secondary" : "ghost"}
                        size="icon"
                        className="h-6 w-6"
                        aria-label="Câu trả lời không hữu ích"
                        onClick={() => void submitFeedback(message.id, "not_helpful")}
                      >
                        <ThumbsDown className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isReplying && (
              <div className="flex gap-2.5">
                <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
                  <Bot className="h-3.5 w-3.5" />
                </div>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border bg-card px-3.5 py-3 text-sm text-muted-foreground shadow-sm">
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Đang đọc dữ liệu...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="border-t bg-background px-4 py-3">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Gợi ý tại {pageContext.label}
          </p>
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {pageContext.suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="shrink-0 rounded-full border bg-background px-3 py-1.5 text-xs transition-colors hover:border-foreground/30 hover:bg-muted"
                onClick={() => void submitPrompt(suggestion)}
                disabled={isReplying}
              >
                {suggestion}
              </button>
            ))}
          </div>

          <form
            className="relative"
            onSubmit={(event) => {
              event.preventDefault();
              void submitPrompt(input);
            }}
          >
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submitPrompt(input);
                }
              }}
              placeholder="Hỏi về doanh thu, đơn hàng, tồn kho..."
              className="min-h-[72px] resize-none rounded-xl pr-12"
              disabled={isReplying}
            />
            <Button
              type="submit"
              size="icon"
              className="absolute bottom-2.5 right-2.5 rounded-lg"
              disabled={!input.trim() || isReplying}
              aria-label="Gửi câu hỏi"
            >
              <Send />
            </Button>
          </form>
          <p className="mt-2 text-center text-[10px] text-muted-foreground">
            Trevo AI có thể sai. Hãy kiểm tra số liệu nguồn trước khi ra quyết định.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
