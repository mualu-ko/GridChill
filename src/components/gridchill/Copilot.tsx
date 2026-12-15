import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bot, MessageCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCopilotAnalysis } from "@/lib/copilot.functions";

export function Copilot({ summary, fallback }: { summary: string; fallback: { decision: string[]; alert: string } }) {
  const run = useServerFn(getCopilotAnalysis);
  const m = useMutation({ mutationFn: () => run({ data: { summary } }) });
  const ai = m.data?.text;
  return (
    <div className="rounded-xl border border-primary/30 bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Bot className="h-5 w-5 shrink-0 text-primary" />
          <h3 className="truncate font-semibold text-foreground">AI Dispatch Copilot & Operator WhatsApp Alert</h3>
        </div>
        <Button size="sm" onClick={() => m.mutate()} disabled={m.isPending}>
          <RefreshCw className={m.isPending ? "animate-spin" : ""} /> {m.isPending ? "Analysing…" : "Refresh AI Analysis"}
        </Button>
      </div>
      {m.data?.error && <p className="mt-3 text-sm text-destructive">{m.data.error}</p>}
      {m.isError && <p className="mt-3 text-sm text-destructive">Couldn't reach the AI copilot. Try again.</p>}
      {ai ? (
        <pre className="mt-4 whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">{ai}</pre>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Dispatch decision (rule summary)</p>
            <ul className="space-y-2 text-sm text-foreground">
              {fallback.decision.map((d) => <li key={d} className="border-l-2 border-primary pl-3">{d}</li>)}
            </ul>
          </div>
          <div>
            <p className="mb-2 flex items-center gap-1 text-xs uppercase tracking-wide text-muted-foreground"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp alert preview</p>
            <div className="rounded-lg rounded-tl-none bg-accent p-3 text-sm text-accent-foreground">{fallback.alert}</div>
          </div>
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">Press “Refresh AI Analysis” for a live AI-written explanation of the current scenario.</p>
    </div>
  );
}
