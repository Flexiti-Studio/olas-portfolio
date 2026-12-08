export interface PathLevel {
  id: string;
  levelNumber: number;
  code: string;
  stage: string;
  threshold: string;
  title: string;
  shortSubtitle: string;
  summary: string;
  color: string;
  glowColor: string;
  badgeBg: string;
  actions: string[];
  focusTip: string;
}

export interface UsToNigeriaSwap {
  usTerm: string;
  nigeriaEquivalent: string;
  note?: string;
}

export const INCOME_JAIL_LEVELS: PathLevel[] = [
  {
    id: "level-1",
    levelNumber: 1,
    code: "01",
    stage: "FOUNDATION",
    threshold: "₦0–₦500K",
    title: "Earn more",
    shortSubtitle: "01 | Entry & Basics",
    summary:
      "Break out of survival mode by increasing earning power, plugging daily cash leaks, and building your first cash buffer.",
    color: "#22678A",
    glowColor: "rgba(34, 103, 138, 0.35)",
    badgeBg: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    actions: [
      "Learn a paying skill and add side income.",
      "Cut leaks like subscriptions, POS charges, and impulse spending.",
      "Save your first ₦100K–₦200K.",
    ],
    focusTip:
      "Income growth beats extreme frugality at this stage—focus 80% of energy on marketable skills.",
  },
  {
    id: "level-2",
    levelNumber: 2,
    code: "02",
    stage: "CORE",
    threshold: "₦500K–₦5M",
    title: "Pay yourself first",
    shortSubtitle: "02 | Intermediate Skills",
    summary:
      "Automate savings on payday and protect your runway in inflation-resistant yield vehicles instead of idle current accounts.",
    color: "#149A8A",
    glowColor: "rgba(20, 154, 138, 0.35)",
    badgeBg: "bg-teal-500/15 text-teal-300 border-teal-500/30",
    actions: [
      "Move money to savings the day you're paid, using auto-save on PiggyVest, Cowrywise, or similar.",
      "Build an emergency fund of 3–6 months of expenses.",
      "Keep it in a money market fund or a high-yield savings plan, not idle in a current account, because inflation erodes cash.",
    ],
    focusTip:
      "Automation removes willpower from the equation—pay your future self before lifestyle expenses.",
  },
  {
    id: "level-3",
    levelNumber: 3,
    code: "03",
    stage: "ADVANCED",
    threshold: "₦5M–₦50M",
    title: "Start investing",
    shortSubtitle: "03 | Specialized Practice",
    summary:
      "Compound wealth across fixed-income, retirement, equities, and currency-hedged dollar assets.",
    color: "#E09619",
    glowColor: "rgba(224, 150, 25, 0.35)",
    badgeBg: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    actions: [
      "Open a pension RSA (and make voluntary contributions).",
      "Start with Treasury bills, FGN bonds, or money market and fixed-income funds.",
      "Add NGX stocks, mutual funds, or an index fund.",
      "Consider some dollar-based exposure through dollar funds or platforms like Bamboo or Risevest.",
      "Aim for 15–25% of income, as in the original.",
    ],
    focusTip:
      "Diversify across Naira fixed-income for liquidity and USD-denominated assets to hedge devaluation.",
  },
  {
    id: "level-4",
    levelNumber: 4,
    code: "04",
    stage: "MASTERY",
    threshold: "₦50M–₦500M",
    title: "Make assets pay your bills",
    shortSubtitle: "04 | Peak Expertise",
    summary:
      "Transition from trading time for money to living off cash-flowing assets while compounding surplus returns.",
    color: "#D93829",
    glowColor: "rgba(217, 56, 41, 0.35)",
    badgeBg: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    actions: [
      "Build income from dividends, bond coupons, rent, or a business.",
      "Reinvest instead of upgrading your lifestyle.",
    ],
    focusTip:
      "Keep fixed lifestyle costs below passive cashflow so every reinvestment accelerates freedom.",
  },
];

export const US_TO_NIGERIA_SWAPS: UsToNigeriaSwap[] = [
  {
    usTerm: "HYSA",
    nigeriaEquivalent: "Money market fund or savings plan",
  },
  {
    usTerm: "Roth IRA",
    nigeriaEquivalent: "RSA / voluntary pension",
  },
  {
    usTerm: "US stocks/ETFs",
    nigeriaEquivalent: "NGX stocks, local funds, or dollar-based platforms",
  },
  {
    usTerm: "Credit score",
    nigeriaEquivalent: "Mostly irrelevant, but loan history matters (CRC credit bureau)",
  },
];

export const NIGERIA_CAUTIONS: string[] = [
  "Inflation and naira devaluation are the main enemies, so your return needs to beat inflation.",
  "Check that any platform is SEC-registered, and avoid \"double your money\" schemes.",
  "Rates and platform terms change often, so verify current yields before committing.",
];

