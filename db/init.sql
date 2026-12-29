CREATE TABLE IF NOT EXISTS notes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 c smallint NOT NULL DEFAULT 3 CHECK (c BETWEEN 0 AND 3),
 saved boolean NOT NULL DEFAULT false,
 text varchar(4000) NOT NULL CHECK (length(trim(text))>0),
 created_at timestamptz NOT NULL DEFAULT now()
);
