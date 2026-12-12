export function getPublicUrl() {
  return process.env.AURACALC_PUBLIC_URL || process.env.NEXORA_PUBLIC_URL
    || (process.env.CF_PAGES === '1' ? 'https://auracalc-calculator-platform.pages.dev/' : undefined);
}
