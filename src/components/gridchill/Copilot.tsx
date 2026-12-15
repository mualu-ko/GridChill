import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCopilotAnalysis } from "@/lib/copilot.functions";

export function Copilot({
  summary,
  fallback,
}: {
  summary: string;
  fallback: { decision: string[]; alert: string };
}) {
  const run = useServerFn(getCopilotAnalysis);
  const m = useMutation({ mutationFn: () => run({ data: { summary } }) });
  const ai = m.data?.text;
  return (
    <section className="rounded-md border border-border bg-card p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h3 className="min-w-0 font-display text-lg font-medium text-foreground">
          Dispatch notes and operator alert
        </h3>
        <Button size="sm" onClick={() => m.mutate()} disabled={m.isPending}>
          <RefreshCw className={m.isPending ? "animate-spin" : ""} />{" "}
          {m.isPending ? "Writing…" : "Write with AI"}
        </Button>
      </div>
      {m.data?.error && <p className="mt-3 text-sm text-destructive">{m.data.error}</p>}
      {m.isError && (
        <p className="mt-3 text-sm text-destructive">Couldn't reach the AI copilot. Try again.</p>
      )}
      {ai ? (
        <pre className="mt-4 whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
          {ai}
        </pre>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-medium text-foreground">What the controller will do</p>
            <ul className="space-y-2 text-sm text-foreground">
              {fallback.decision.map((d) => (
                <li key={d} className="border-l-2 border-border pl-3">
                  {d}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-foreground">
              WhatsApp message to the operator
            </p>
            <div className="rounded-md border border-border bg-secondary p-3 text-sm leading-relaxed text-foreground">
              {fallback.alert}
            </div>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        The notes above come from fixed rules. “Write with AI” asks the model for a plain-language
        explanation of this scenario.
      </p>
    </section>
  );
}
