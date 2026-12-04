export interface CreditPack {
  priceId: string;
  credits: number;
  label: string;
  amountSubunits: number; // paise
  currency: string;
}

export function getCreditPacks(): CreditPack[] {
  const packs: CreditPack[] = [];

  if (process.env.STRIPE_PRICE_30_CREDITS) {
    packs.push({
      priceId: process.env.STRIPE_PRICE_30_CREDITS,
      credits: 30,
      label: "30 Insight Credits",
      amountSubunits: 9900,
      currency: "inr",
    });
  }

  if (process.env.STRIPE_PRICE_100_CREDITS) {
    packs.push({
      priceId: process.env.STRIPE_PRICE_100_CREDITS,
      credits: 100,
      label: "100 Insight Credits",
      amountSubunits: 24900,
      currency: "inr",
    });
  }

  return packs;
}
