import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, KeyRound, RotateCw, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { askAi, saveAiKey } from "@/lib/dashboard";
import { inputClass } from "@/components/feedback/styles";
import { Skeleton } from "./primitives";

function List({ title, items }) {
  if (!items?.length) return null;
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-[14.5px] text-slate marker:text-slate">
        {items.map((item) => (
          <li key={item} className="pl-1">
            {item}
          </li>
        ))}
      </ol>
    </section>
  );
}

const ghostButton =
  "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-ash px-3.5 text-[13px] text-ink transition-[background-color,transform] duration-150 hover:bg-halo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.98] disabled:cursor-wait disabled:opacity-60";
const solidButton =
  "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-brand px-4 text-[13px] font-medium text-ivory transition-[background-color,transform] duration-150 hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.98] disabled:cursor-wait disabled:opacity-60";

/** The hidden place to paste the API key. It's saved to backend/.env. */
function KeySettings({ status, onSaved, onClose }) {
  const id = useId();
  const [state, setState] = useState({ saving: false, error: "" });

  const save = async (key) => {
    setState({ saving: true, error: "" });
    try {
      onSaved(await saveAiKey(key));
    } catch (err) {
      setState({ saving: false, error: err.message });
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(new FormData(e.currentTarget).get("key").trim());
      }}
      className="dash-swap mb-5 rounded-[10px] border border-rule bg-halo/70 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <label htmlFor={id} className="text-[14px] font-medium text-ink">
          Anthropic API key
        </label>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI settings"
          className="-mt-1 -mr-1 grid size-8 cursor-pointer place-items-center rounded-[8px] text-slate hover:bg-ivory hover:text-ink"
        >
          <X size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-1 text-[12.5px] leading-snug text-smoke">
        {status.configured ? `A key ending in …${status.hint} is saved. ` : ""}
        Saved on the server in <code className="text-slate">backend/.env</code>, which git ignores. It’s never sent
        back to the browser.
      </p>
      <input
        id={id}
        name="key"
        type="password"
        autoComplete="off"
        spellCheck={false}
        placeholder="sk-ant-…"
        required
        className={cn(inputClass, "mt-3 h-10 text-[14px]")}
      />
      {state.error && (
        <p role="alert" className="mt-2 text-[13px] text-destructive">
          {state.error}.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" disabled={state.saving} className={solidButton}>
          {state.saving ? "Saving…" : "Save key"}
        </button>
        {status.configured && (
          <button type="button" disabled={state.saving} onClick={() => save("")} className={ghostButton}>
            Remove key
          </button>
        )}
      </div>
    </form>
  );
}

function Insights({ ai, count }) {
  const { insights } = ai;
  if (insights.status === "loading") {
    return (
      <div aria-busy="true">
        <span className="sr-only">Reading the feedback…</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="mt-5 first:mt-0">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-2.5 h-3.5 w-[90%]" />
            <Skeleton className="mt-2 h-3.5 w-[75%]" />
            <Skeleton className="mt-2 h-3.5 w-[82%]" />
          </div>
        ))}
      </div>
    );
  }
  if (insights.status === "ready") {
    const { improvement, learned, suggestions } = insights.data;
    return (
      <div className="dash-swap">
        <List title="Improvement" items={improvement} />
        <List title="Learned" items={learned} />
        <List title="Future Suggestions" items={suggestions} />
        <button type="button" onClick={ai.generate} className={cn(ghostButton, "mt-5")}>
          <RotateCw size={14} strokeWidth={1.75} aria-hidden="true" />
          Refresh insights
        </button>
      </div>
    );
  }
  return (
    <div className="rounded-[10px] border border-dashed border-ash px-4 py-5">
      <p className="text-[14px] text-slate">
        {insights.status === "error"
          ? `${insights.error}.`
          : ai.hasOlder
            ? "The filters changed. Make new insights for these responses?"
            : `Summarize what ${count === 1 ? "1 response says" : `these ${count} responses say`}: what to improve, what people learned, and what to try next.`}
      </p>
      <button type="button" onClick={ai.generate} disabled={!count} className={cn(solidButton, "mt-3.5")}>
        <Sparkles size={14} strokeWidth={1.75} aria-hidden="true" />
        {insights.status === "error" ? "Try again" : "Generate insights"}
      </button>
    </div>
  );
}

function Chat({ responses }) {
  const id = useId();
  const [messages, setMessages] = useState([]);
  const [state, setState] = useState({ asking: false, error: "" });
  const list = useRef(null);

  useEffect(() => {
    list.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, state.asking]);

  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const question = new FormData(form).get("question").trim();
    if (!question || state.asking) return;
    const history = messages;
    setMessages([...history, { role: "user", text: question }]);
    setState({ asking: true, error: "" });
    form.reset();
    try {
      const { answer } = await askAi(responses, question, history);
      setMessages((m) => [...m, { role: "assistant", text: answer }]);
      setState({ asking: false, error: "" });
    } catch (err) {
      setState({ asking: false, error: err.message });
    }
  };

  return (
    <div className="mt-auto pt-6">
      {(messages.length > 0 || state.asking) && (
        <ul ref={list} aria-live="polite" className="mb-4 flex max-h-[340px] flex-col gap-3 overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <li
              key={i}
              className={cn(
                "dash-swap max-w-[88%] px-3.5 py-2 font-serif text-[14.5px] leading-snug whitespace-pre-line",
                m.role === "user"
                  ? "self-end rounded-[12px] rounded-br-[2px] bg-brand text-ivory"
                  : "self-start rounded-[12px] rounded-bl-[2px] bg-[#c9d2e0] text-ink",
              )}
            >
              <span className="sr-only">{m.role === "user" ? "You: " : "AI: "}</span>
              {m.text}
            </li>
          ))}
          {state.asking && (
            <li className="self-start rounded-[12px] rounded-bl-[2px] bg-[#c9d2e0] px-3.5 py-2.5">
              <span className="sr-only">The AI is writing…</span>
              <span aria-hidden="true" className="flex gap-1">
                {[0, 1, 2].map((d) => (
                  <span
                    key={d}
                    className="size-1.5 animate-pulse rounded-full bg-slate"
                    style={{ animationDelay: `${d * 150}ms` }}
                  />
                ))}
              </span>
            </li>
          )}
        </ul>
      )}
      {state.error && (
        <p role="alert" className="mb-2 text-[13px] text-destructive">
          {state.error}.
        </p>
      )}
      <form onSubmit={onSubmit} className="flex gap-2.5">
        <label htmlFor={id} className="sr-only">
          Ask a question about these responses
        </label>
        <input
          id={id}
          name="question"
          autoComplete="off"
          maxLength={2000}
          placeholder="Ask a question about these responses…"
          className={cn(inputClass, "h-11 min-w-0 flex-1 text-[13.5px]")}
        />
        <button type="submit" disabled={state.asking || !responses.length} className={cn(solidButton, "h-11 shrink-0")}>
          Ask AI
          <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

export function AiPanel({ ai, responses, className }) {
  const [settings, setSettings] = useState(false);
  const { key } = ai;

  return (
    <aside
      aria-labelledby="ai-insights-title"
      className={cn("flex flex-col rounded-[10px] border border-rule bg-white px-5 py-5 sm:px-6", className)}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id="ai-insights-title" className="flex items-center gap-2.5 font-serif text-[27px] leading-none text-brand">
          <Sparkles size={20} strokeWidth={1.5} aria-hidden="true" />
          AI Insights
        </h2>
        <button
          type="button"
          onClick={() => setSettings((s) => !s)}
          aria-label="AI settings"
          aria-expanded={settings}
          title="AI settings"
          className={cn(
            "grid size-9 cursor-pointer place-items-center rounded-[8px] text-smoke/70 transition-colors hover:bg-halo hover:text-ink focus-visible:outline-2 focus-visible:outline-brand",
            settings && "bg-halo text-ink",
          )}
        >
          <KeyRound size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {settings && key.status === "ready" && (
        <KeySettings
          status={key}
          onSaved={(k) => {
            ai.setKey(k);
            setSettings(false);
          }}
          onClose={() => setSettings(false)}
        />
      )}

      {key.status === "loading" ? (
        <Skeleton className="h-24 w-full rounded-[10px]" />
      ) : !key.configured ? (
        !settings && (
          <div className="rounded-[10px] border border-dashed border-ash px-4 py-5">
            <p className="text-[14px] text-slate">
              AI Insights summarizes these responses and answers questions about them. It needs an Anthropic API key.
            </p>
            <button type="button" onClick={() => setSettings(true)} className={cn(solidButton, "mt-3.5")}>
              <KeyRound size={14} strokeWidth={1.75} aria-hidden="true" />
              Add API key
            </button>
          </div>
        )
      ) : (
        <>
          <Insights ai={ai} count={responses.length} />
          <Chat responses={responses} />
        </>
      )}
    </aside>
  );
}
