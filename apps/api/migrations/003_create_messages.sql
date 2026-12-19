CREATE TABLE messages (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ticket_id        bigint NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
  author           text NOT NULL CHECK (author IN ('customer', 'agent')),
  body             text NOT NULL CHECK (length(body) BETWEEN 1 AND 10000),
  is_internal_note boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),

  -- Customers can never write internal notes
  CHECK (NOT (is_internal_note AND author = 'customer'))
);

CREATE INDEX messages_ticket_id_idx ON messages (ticket_id, created_at);