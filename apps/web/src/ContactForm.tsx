import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router";
import { FieldError } from "./FieldError";
import { api, getWhenReady } from "./api";
import { Connecting } from "./Connecting";

type Product = { slug: string; name: string };
type FieldErrors = Record<string, string[] | undefined>;

export function ContactForm() {
  const [products, setProducts] = useState<Product[]>([]);
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    async function loadProducts() {
      try {
        const res = await getWhenReady("/products");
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
      const res = await api("/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form)),
      });
      const data: { token: string; error: string; fields?: FieldErrors } = await res.json();

      if (res.ok) {
        navigate(`/t/${data.token}`, { state: { created: true } });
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

  return (
    <form onSubmit={handleSubmit}>
        <h1>Contact support</h1>
        {products.length === 0 && !error && <Connecting />}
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