-- Applied with explicit approval. No database timezone change.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule('pokeruniverse-cleanup-every-minute','* * * * *','SELECT pokeruniverse.cleanup();');
