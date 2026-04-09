-- Add grammar_note column to custom_vocab
alter table custom_vocab add column if not exists grammar_note text;
