import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircle, Plus, X } from "lucide-react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { askDashboardHelper } from "@/lib/dashboard-chat.functions";
import { localGuideAnswer } from "@/lib/local-guide";
import { useDashboardSession, type GuideMessage, type GuideThread } from "./DashboardSession";
import { Logo } from "./Logo";

function messageText(message: GuideMessage) {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}

export function FloatingChat({ context, screenLabel }: { context: string; screenLabel: string }) {
  const { threads, setThreads } = useDashboardSession();
  const { threadId } = useParams({ strict: false });
  const navigate = useNavigate();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const sending = useRef(false);
  const [draft, setDraft] = useState("");
  const thread = threads.find((item) => item.id === threadId);
  const run = useServerFn(askDashboardHelper);
  const mutation = useMutation({ mutationFn: run });
  const open = Boolean(threadId);

  useEffect(() => {
    if (open) textarea.current?.focus();
  }, [open, threadId]);

  async function newConversation() {
    const id = crypto.randomUUID();
    setThreads((current) => [
      ...current,
      {
        id,
        title: `Conversation ${current.length + 1}`,
        messages: [],
        pending: false,
        error: null,
      },
    ]);
    await navigate({ to: "/chat/$threadId", params: { threadId: id }, resetScroll: false });
  }

  async function send(text: string, retry = false) {
    if (!threadId || thread?.pending || sending.current || !text.trim() || text.length > 1500)
      return;
    sending.current = true;
    const id = threadId;
    const capturedLabel = screenLabel;
    const userMessage: GuideMessage = {
      id: crypto.randomUUID(),
      role: "user",
      parts: [{ type: "text", text: text.trim() }],
      screenLabel: capturedLabel,
    };
    const existing = thread ?? {
      id,
      title: text.trim().slice(0, 40),
      messages: [],
      pending: false,
      error: null,
    };
    const messages = retry ? existing.messages : [...existing.messages, userMessage];
    const pending: GuideThread = {
      ...existing,
      title: messages.length === 1 ? text.trim().slice(0, 40) : existing.title,
      messages,
      pending: true,
      error: null,
    };
    setThreads((current) =>
      current.some((item) => item.id === id)
        ? current.map((item) => (item.id === id ? pending : item))
        : [...current, pending],
    );
    setDraft("");
    textarea.current?.focus();
    // Limit history to complete recent turns; the last user question always remains.
    const recent = messages
      .slice(-11)
      .filter((message) => message.role === "user" || message.role === "assistant");
    while (recent[0]?.role === "assistant") recent.shift();
    try {
      const response = await mutation.mutateAsync({
        data: {
          context,
          messages: recent.map((message) => ({
            role: message.role === "user" ? ("user" as const) : ("assistant" as const),
            content: messageText(message).slice(0, 2000),
          })),
        },
      });
      const assistant: GuideMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        parts: [{ type: "text", text: response.text }],
        screenLabel: capturedLabel,
      };
      setThreads((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                pending: false,
                error: response.error,
                messages: response.error ? item.messages : [...item.messages, assistant],
              }
            : item,
        ),
      );
    } catch {
      setThreads((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                pending: false,
                error: null,
                messages: [
                  ...item.messages,
                  {
                    id: crypto.randomUUID(),
                    role: "assistant",
                    parts: [{ type: "text", text: localGuideAnswer(context, text) }],
                    screenLabel: capturedLabel,
                  },
                ],
              }
            : item,
        ),
      );
    }
    sending.current = false;
    textarea.current?.focus();
  }

  return (
    <div className="fixed right-4 bottom-4 z-40">
      {open && (
        <section
          role="region"
          aria-label="GridChill guide"
          className="mb-3 flex h-[min(560px,75dvh)] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-xl"
        >
          <header className="flex items-center gap-2 border-b border-border p-3">
            <Logo className="h-6 w-6 shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">GridChill guide</h2>
              <p className="text-xs text-muted-foreground">GridChill questions only</p>
            </div>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="New conversation"
              onClick={newConversation}
            >
              <Plus />
            </Button>
            <Button asChild size="icon-sm" variant="ghost">
              <Link to="/" resetScroll={false} aria-label="Close guide">
                <X />
              </Link>
            </Button>
          </header>
          <div className="border-b border-border px-3 py-2">
            <p className="mb-1 text-xs text-muted-foreground">Current: {screenLabel}</p>
            {threads.length > 1 && (
              <nav aria-label="Conversations" className="flex gap-2 overflow-x-auto pb-1">
                {threads.map((item) => (
                  <Link
                    key={item.id}
                    to="/chat/$threadId"
                    params={{ threadId: item.id }}
                    resetScroll={false}
                    className={`shrink-0 max-w-40 truncate rounded-md px-2 py-1 text-xs ${item.id === threadId ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
                    aria-current={item.id === threadId ? "page" : undefined}
                  >
                    {item.title}
                  </Link>
                ))}
              </nav>
            )}
          </div>
          <Conversation className="min-h-0" aria-label="Guide messages">
            <ConversationContent className="gap-4 p-3">
              {!thread?.messages.length && (
                <div className="space-y-3 text-sm">
                  <p>
                    Ask why GridChill helps, how to use it, or how the model works. I can explain
                    simply or technically, using this screen’s results when relevant.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Separate conversations are temporary and disappear on reload.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => send("Why is GridChill different from the baseline thermostat?")}
                  >
                    Why GridChill?
                  </Button>
                </div>
              )}
              {thread?.messages.map((message) => (
                <Message key={message.id} from={message.role}>
                  <MessageContent
                    className={
                      message.role === "user"
                        ? "group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground"
                        : "bg-transparent"
                    }
                  >
                    {message.parts.map((part, index) =>
                      part.type === "text" ? (
                        message.role === "assistant" ? (
                          <MessageResponse key={index}>{part.text}</MessageResponse>
                        ) : (
                          <p key={index} className="whitespace-pre-wrap">
                            {part.text}
                          </p>
                        )
                      ) : null,
                    )}
                  </MessageContent>
                  {message.role === "assistant" && (
                    <p className="text-[10px] text-muted-foreground">
                      Answered for: {message.screenLabel}
                    </p>
                  )}
                </Message>
              ))}
              {thread?.pending && (
                <div role="status" className="text-sm">
                  <Shimmer>Reading this screen…</Shimmer>
                </div>
              )}
              {thread?.error && (
                <div role="alert" className="space-y-2 text-sm text-destructive">
                  <p>{thread.error}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const last = thread.messages[thread.messages.length - 1];
                      if (last) void send(messageText(last), true);
                    }}
                  >
                    Retry question
                  </Button>
                </div>
              )}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>
          <div className="border-t border-border p-3">
            <PromptInput onSubmit={({ text }) => send(text)}>
              <PromptInputTextarea
                ref={textarea}
                aria-label="Ask about this screen"
                placeholder="Ask about GridChill — simple or technical"
                maxLength={1500}
                value={draft}
                onChange={(event) => setDraft(event.currentTarget.value)}
                className="min-h-16 text-sm"
              />
              <PromptInputFooter className="justify-end">
                <PromptInputSubmit
                  aria-label="Send question"
                  status={thread?.pending ? "submitted" : "ready"}
                  disabled={thread?.pending || !draft.trim()}
                />
              </PromptInputFooter>
            </PromptInput>
            <p className="mt-2 text-[10px] text-muted-foreground">
              AI can make mistakes · simulation only · Anthropic
            </p>
          </div>
        </section>
      )}
      {!open && (
        <Button
          type="button"
          onClick={newConversation}
          aria-label="Ask GridChill guide"
          className="h-12 rounded-full px-4 shadow-lg"
        >
          <MessageCircle /> <span>Ask GridChill</span>
        </Button>
      )}
    </div>
  );
}
