-- Runs once, when Docker creates an empty database volume.
-- Passwords come from .env through the container environment.
\getenv migrator_password MIGRATOR_DB_PASSWORD
\getenv app_password APP_DB_PASSWORD

-- Owns the database and every table. Used only to run migrations.
CREATE ROLE payroll_migrator LOGIN PASSWORD :'migrator_password';

-- Used by the running API. Owns nothing; each migration grants what it needs.
CREATE ROLE payroll_app LOGIN PASSWORD :'app_password';

CREATE DATABASE payroll OWNER payroll_migrator;
REVOKE ALL ON DATABASE payroll FROM PUBLIC;
GRANT CONNECT ON DATABASE payroll TO payroll_app;

-- Emptied and rebuilt on every test run.
CREATE DATABASE payroll_test OWNER payroll_migrator;
REVOKE ALL ON DATABASE payroll_test FROM PUBLIC;
GRANT CONNECT ON DATABASE payroll_test TO payroll_app;
