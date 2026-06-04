-- Enable Postgres unaccent extension cho search tiếng Việt không dấu.
-- Cho phép gõ "nguyen van" tìm được "Nguyễn Văn", "tra o long" tìm được "trà ô long".
--
-- Sử dụng: unaccent(column) ILIKE unaccent(query)
-- Áp dụng ở customer, product, order, supplier search.
CREATE EXTENSION IF NOT EXISTS unaccent;
