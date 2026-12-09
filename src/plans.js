// Prices set from competitor research (see gtm/pricing.md): OpenCorporates Essentials £2,250/yr for 500 calls/month;
// APIs.nl Peppol lookup €12–15/month for 10,000 calls; W System Peppol €19/month for 5,000 units.
export const PLANS = {
  demo: { name: 'Demo', monthly: null, perMinute: 10, price_eur: 0 },
  free: { name: 'Free', monthly: 250, perMinute: 20, price_eur: 0 },
  starter: { name: 'Starter', monthly: 3000, perMinute: 60, price_eur: 19 },
  pro: { name: 'Pro', monthly: 15000, perMinute: 120, price_eur: 59 },
  business: { name: 'Business', monthly: 75000, perMinute: 300, price_eur: 199 },
  rapidapi: { name: 'Marketplace', monthly: null, perMinute: 600, price_eur: null },
};
export const DEMO_KEY = 'demo';
export const VERSION = '0.1.0';
