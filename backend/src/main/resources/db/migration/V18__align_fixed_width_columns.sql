alter table addresses alter column country_code type varchar(2);
alter table orders alter column currency type varchar(3);
alter table payments alter column presentment_currency type varchar(3);
alter table refresh_sessions alter column token_hash type varchar(64);
