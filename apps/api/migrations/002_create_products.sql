BEGIN;

CREATE TABLE products (
  slug       text PRIMARY KEY CHECK (slug ~ '^[a-z0-9-]+$'),
  name       text NOT NULL,
  is_active  boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO products (slug, name, sort_order) VALUES
  ('kept',          'Kept',           1),
  ('oilbook',       'Oilbook',        2),
  ('lumalens',      'LumaLens',       3),
  ('padmute',       'PadMute',        4),
  ('shutter-shade', 'Shutter Shade',  5),
  ('other',         'Something else', 99);

ALTER TABLE tickets DROP CONSTRAINT tickets_product_check;

ALTER TABLE tickets
  ADD CONSTRAINT tickets_product_fkey
  FOREIGN KEY (product) REFERENCES products (slug);

COMMIT;