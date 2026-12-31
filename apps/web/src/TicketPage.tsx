import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useParams } from "react-router";
import { FieldError } from "./FieldError";
import { api, getWhenReady } from "./api";
import { Connecting } from "./Connecting";

type Message = { author: "customer" | "agent"; body: string; createdAt: string };
type TicketData = {
  ticket: { product: string; subject: string; status: string; createdAt: string };
  messages: Message[];
};

const statusText: Record<string, string> = {
  open: "Open: we'll reply soon",
  waiting: "Waiting for your reply",
  resolved: "Resolved",
};

export function TicketPage() {
  const { token } = useParams();
  const location = useLocation();
  const [data, setData] = useState<TicketData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [replyError, setReplyError] = useState("");
  const [fieldError, setFieldError] = useState<string[]>();
  const [sending, setSending] = useState(false);

  async function loadTicket() {
    try {
      const res = await getWhenReady(`/tickets/${token}`);

      if (res.status === 404) {
        setLoadError("We couldn't find that ticket. Check that you have the whole link.");
        return;
      }
      if (!res.ok) throw new Error("Could not load ticket");

      setData(await res.json());
    } catch {
      setLoadError("Could not load your ticket. Please try again later.");
    }
  }

  useEffect(() => {
    loadTicket();
  }, [token]);

  async function handleReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const message = new FormData(form).get("message");

    setSending(true);
    setReplyError("");
    setFieldError(undefined);

    try {
      const res = await api(`/tickets/${token}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });

      if (res.ok) {
        form.reset();
        await loadTicket();
      } else {
        const problem = await res.json();
        setReplyError(problem.error);
        setFieldError(problem.fields?.message);
      }
    } catch {
      setReplyError("Could not send your reply. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (loadError) return <p className="error" role="alert">{loadError}</p>;
  if (!data) return <Connecting/>;

  const { ticket, messages } = data;

  return (
    <>
      {location.state?.created && (
        <p className="notice" role="status">
          Thanks, we got your message! <strong>Bookmark this page</strong>: this
          private link is how you'll see our reply.
        </p>
      )}

      <h1>{ticket.subject}</h1>
      <p className="muted">
        {ticket.product} · {statusText[ticket.status] ?? ticket.status}
      </p>

      <ul className="messages">
        {messages.map((message, index) => (
          <li key={index} className={message.author}>
            <p className="muted">
              {message.author === "agent" ? "AltTab Support" : "You"} ·{" "}
              {new Date(message.createdAt).toLocaleString()}
            </p>
            <p className="body">{message.body}</p>
          </li>
        ))}
      </ul>

      <form onSubmit={handleReply}>
        <label>
          Add a reply
          <textarea name="message" rows={4} required maxLength={10000} />
          <FieldError messages={fieldError} />
        </label>

        {replyError && <p className="error" role="alert">{replyError}</p>}

        <button disabled={sending}>{sending ? "Sending..." : "Send reply"}</button>
      </form>
    </>
  );
}