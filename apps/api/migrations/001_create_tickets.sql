CREATE TABLE tickets (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_token        text NOT NULL UNIQUE,
    product             text NOT NULL
                        CHECK (product IN ('kept', 'oilbook', 'lumalens', 'padmute', 'shuttershade', 'other')),
    subject             text NOT NULL CHECK (length(subject) BETWEEN 1 AND 200),
    status              text NOT NULL DEFAULT 'open'
                        CHECK (status IN ('open', 'waiting', 'resolved')),
    priority            text NOT NULL DEFAULT 'normal'
                        CHECK (priority IN ('low', 'normal', 'high')),
    customer_email      text NOT NULL,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    first_response_at   timestamptz
);