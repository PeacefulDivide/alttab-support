import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Product = { slug: string; name: string };
type FieldErrors = Record<string, string[] | undefined>;

export function ContactForm() {
  const [products, setProducts] = useState<Product[]>([]);
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [token, setToken] = useState("");

  useEffect(() => {
    async function loadProducts() {
      try {
        const res = await fetch("/api/products");
        if (!res.ok) throw new Error("Could not load products");
        const data = await res.json();
        setProducts(data.products);
      } catch {
        setError("Support is unavailable right now. Please try again later.");
      }
    }

    loadProducts();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    setSending(true);
    setError("");
    setFields({});

    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form)),
      });
      const data = await res.json();

      if (res.ok) {
        setToken(data.token);
      } else {
        setError(data.error);
        setFields(data.fields ?? {});
      }
    } catch {
      setError("Could not reach support. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (token) {
    return (
      <p role="status">
        Thanks! We got your message. Your ticket code is <code>{token}</code>
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Product
        <select name="product" required defaultValue="">
          <option value="" disabled>Choose one</option>
          {products.map((product) => (
            <option key={product.slug} value={product.slug}>
              {product.name}
            </option>
          ))}
        </select>
        <FieldError messages={fields.product} />
      </label>

      <label>
        Subject
        <input name="subject" required maxLength={200} />
        <FieldError messages={fields.subject} />
      </label>

      <label>
        Your email
        <input name="email" type="email" required maxLength={254} />
        <FieldError messages={fields.email} />
      </label>

      <label>
        How can we help?
        <textarea name="message" rows={6} required maxLength={10000} />
        <FieldError messages={fields.message} />
      </label>

      {error && <p className="error" role="alert">{error}</p>}

      <button disabled={sending}>{sending ? "Sending..." : "Send message"}</button>
    </form>
  );
}

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages) return null;
  return <span className="error">{messages[0]}</span>;
}