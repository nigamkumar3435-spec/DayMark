import { ensureDemoUser, DEMO_EMAIL, DEMO_PASSWORD } from "../lib/db/seed";

const timezone =
  process.env.SEED_TIMEZONE ||
  Intl.DateTimeFormat().resolvedOptions().timeZone ||
  "UTC";

const user = ensureDemoUser(timezone);
console.log(
  `Seeded demo account: ${user.name} <${DEMO_EMAIL}> (password: ${DEMO_PASSWORD}, timezone: ${user.timezone})`
);
