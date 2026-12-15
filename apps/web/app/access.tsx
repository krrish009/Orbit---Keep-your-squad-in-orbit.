import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Issued, Options, Session, type Login } from "@orbit/shared-types";
export async function request(route: string, body?: object) {
  const res = await fetch(
    "/api/auth/" + route,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Orbit": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok)
    throw Error(
      data && typeof data === "object" && "error" in data
        ? String(data.error)
        : "Gateway unavailable",
    );
  return data;
}
function script(url: string) {
  return new Promise<void>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = url;
    tag.onload = () => resolve();
    tag.onerror = () => reject(Error("Identity service unavailable"));
    document.head.append(tag);
  });
}
declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        options: {
          size: string;
          sitekey: string;
          callback: (token: string) => void;
        },
      ) => string;
      reset: (id: string) => void;
      remove: (id: string) => void;
    };
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, options: object) => void;
        };
      };
    };
  }
}
export function Access({ enter }: { enter: (user: Login) => void }) {
  const {
    data: options,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["options"],
    queryFn: async () => Options.parse(await request("options")),
    retry: 1,
  });
  const [phone, setPhone] = useState("+91");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [hint, setHint] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const captcha = useRef(""),
    widget = useRef(""),
    google = useRef<HTMLDivElement>(null),
    check = useRef<HTMLDivElement>(null);
  async function run(route: string, body: object) {
    setBusy(true);
    setError("");
    try {
      const data = await request(route, body);
      if (route === "challenge") {
        setHint(Issued.parse(data).devCode ?? "");
        setSent(true);
      } else enter(Session.parse(data));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed");
    } finally {
      setBusy(false);
      if (window.turnstile && widget.current) {
        captcha.current = "";
        window.turnstile.reset(widget.current);
      }
    }
  }
  useEffect(() => {
    if (!options || sent) return;
    let live = true;
    async function init() {
      if (options?.siteKey) {
        if (!window.turnstile)
          await script(
            "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
          );
        if (live && check.current && window.turnstile)
          widget.current = window.turnstile.render(check.current, {
            size: "flexible",
            sitekey: options.siteKey,
            callback: (t) => {
              captcha.current = t;
            },
          });
      }
      if (options?.google) {
        if (!window.google)
          await script("https://accounts.google.com/gsi/client");
        const id = window.google?.accounts.id;
        if (live && google.current && id) {
          id.initialize({
            client_id: options.google,
            callback: ({ credential }) =>
              void run("google", { credential, captcha: captcha.current }),
          });
          id.renderButton(google.current, {
            theme: "filled_black",
            size: "large",
          });
        }
      }
    }
    void init().catch(() => setError("Could not load identity service."));
    return () => {
      live = false;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = "";
      captcha.current = "";
    };
  }, [options, sent]);
  if (options?.authPending)
    return (
      <>
        <div className="eyebrow">
          <ShieldCheck size={16} /> Account access
        </div>
        <h2>Sign-in is being set up</h2>
        <p>Orbit is online. Phone verification is not available yet.</p>
        <button className="primary" onClick={() => void refetch()}>
          Check again
        </button>
      </>
    );
  return (
    <>
      <div className="eyebrow">
        <ShieldCheck size={16} /> Account access
      </div>
      <h2>{sent ? "Check your code" : "Sign in to Orbit"}</h2>
      <p>
        {sent
          ? "Verifying " + phone
          : options?.development
            ? "Use a test number in this local workspace."
            : "Enter your number with country code."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void (sent
            ? run("verify", { phone, code })
            : run("challenge", { phone, captcha: captcha.current }));
        }}
      >
        {sent ? (
          <>
            <label>
              Verification code
              <input
                autoComplete="one-time-code"
                inputMode="numeric"
                required
                pattern="[0-9]{6}"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            {hint && <output>Dev code · {hint}</output>}
          </>
        ) : (
          <label>
            Phone number
            <input
              autoComplete="tel"
              type="tel"
              required
              pattern={"\\+[1-9][0-9]{7,14}"}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[\s-]/g, ""))}
            />
          </label>
        )}
        {!sent && <div ref={check} />}
        <button className="primary" disabled={busy || !options}>
          {busy
            ? "Connecting…"
            : sent
              ? "Verify code"
              : options?.development
                ? "Get test code"
                : "Send code"}
          <ArrowRight size={18} />
        </button>
      </form>
      {sent ? (
        <button
          onClick={() => {
            setSent(false);
            setCode("");
            setError("");
          }}
        >
          Change number
        </button>
      ) : (
        <div ref={google} />
      )}
      {error && <p role="alert">{error}</p>}
      {isError ? (
        <button onClick={() => void refetch()}>
          {process.env.ORBIT_PENDING === "1"
            ? "Sign-in pending backend setup"
            : "Gateway unavailable · Retry"}
        </button>
      ) : (
        options?.development && <aside>Development mode · No SMS sent</aside>
      )}
    </>
  );
}
