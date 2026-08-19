UPDATE users
SET email = LOWER(TRIM(email));

CREATE UNIQUE INDEX ux_users_email_normalized ON users (LOWER(email));
