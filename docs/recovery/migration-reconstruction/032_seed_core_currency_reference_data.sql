-- PKE Production migration 032
-- Seed only non-transactional reference data grounded in the agreed business configuration:
-- Indonesian operating base (IDR), existing country markets China (CN) and Pakistan (PK), and USD.
-- No projects, counterparties, locations, transactions, balances, or rates are created.

INSERT INTO public.countries (country_code, country_name, is_active)
VALUES ('ID', 'Indonesia', true)
ON CONFLICT (country_code) DO NOTHING;

INSERT INTO public.currencies (code, name, is_functional, is_active)
VALUES
  ('IDR', 'Indonesian Rupiah', true, true),
  ('USD', 'US Dollar', false, true),
  ('CNY', 'Chinese Yuan Renminbi', false, true),
  ('PKR', 'Pakistani Rupee', false, true)
ON CONFLICT (code) DO NOTHING;
