CREATE TABLE workspaces (
  owner TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL,
  revision TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}'
);
