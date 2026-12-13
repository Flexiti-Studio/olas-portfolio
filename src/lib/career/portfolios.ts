/** The portfolio sites Speed Apply can put on a CV, cover letter or Ask Bot answer. */
export const PORTFOLIOS = {
  main: { label: "Main site", url: "https://ola.flexitistudio.com" },
  vercel: { label: "Vercel site", url: "https://olas-portfolio.vercel.app" },
} as const;

export type PortfolioKey = keyof typeof PORTFOLIOS;

// flexitistudio.com had no DNS records on 2026-12-13, so the working site is the default.
export const DEFAULT_PORTFOLIO: PortfolioKey = "vercel";

export const isPortfolioKey = (value: unknown): value is PortfolioKey =>
  typeof value === "string" && Object.hasOwn(PORTFOLIOS, value);

export const portfolioUrl = (value: unknown) => PORTFOLIOS[isPortfolioKey(value) ? value : DEFAULT_PORTFOLIO].url;

/** Points any portfolio link already in the text at the chosen site. */
export function swapPortfolioUrl(text: string, url: string) {
  const host = url.replace("https://", "");
  return Object.values(PORTFOLIOS).reduce((out, p) => out.replaceAll(p.url.replace("https://", ""), host), text);
}
