-- Standalone reference schema for the site-level authority in a lab database.
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE site_reservation (
    request_id text PRIMARY KEY,
    vrf_id bigint NOT NULL,
    site_id text NOT NULL,
    block cidr NOT NULL CHECK (family(block) = 4),
    state text NOT NULL CHECK (state IN ('held','active','released')),
    expires_at timestamptz,
    CHECK (state <> 'held' OR expires_at IS NOT NULL),
    EXCLUDE USING gist (vrf_id WITH =, block inet_ops WITH &&)
      WHERE (state IN ('held','active'))
);
