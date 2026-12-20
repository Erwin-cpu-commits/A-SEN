import { useState } from 'react';
import { Check, Copy, Leaf, Package } from 'lucide-react';
import { MARKET_PRODUCTS } from '../data/catalog';
import type { MarketProduct, RedemptionRecord } from '../types';

interface MarketViewProps {
  points: number;
  redemptions: RedemptionRecord[];
  onRedeem: (product: MarketProduct) => void;
}

const CATEGORIES = ['All', 'Kitchen', 'Everyday', 'Home'] as const;

export function MarketView({ points, redemptions, onRedeem }: MarketViewProps) {
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>('All');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleProducts =
    filter === 'All'
      ? MARKET_PRODUCTS
      : MARKET_PRODUCTS.filter((p) => p.category === filter);

  const handleCopyVoucher = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#e2e8e2]">
        <div className="max-w-xl">
          <h1 className="text-3xl font-semibold tracking-tight text-[#111d15]">
            Eco rewards market
          </h1>
          <p className="text-[#526056] mt-2 text-[15px] leading-relaxed">
            Exchange verified eco points for reusable everyday goods and claim your pickup voucher immediately.
          </p>
        </div>
        <div className="text-left md:text-right shrink-0">
          <p className="text-xs font-medium text-[#526056]">Available balance</p>
          <p className="text-3xl font-semibold font-mono tabular-nums text-[#157a46]">
            {points} <span className="text-sm font-sans font-normal text-[#526056]">pts</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#eef2ee] rounded-lg w-fit overflow-x-auto max-w-full">
        {CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setFilter(category)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === category
                ? 'bg-white text-[#111d15] shadow-sm'
                : 'text-[#526056] hover:text-[#111d15]'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleProducts.map((product) => {
          const canAfford = points >= product.cost;
          const shortfall = product.cost - points;
          const imgFailed = failedImages[product.id];

          return (
            <article
              key={product.id}
              className="bg-white rounded-2xl border border-[#e2e8e2] overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#f1f4f0] overflow-hidden relative">
                {imgFailed ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#526056] bg-gradient-to-br from-[#eef3ee] to-[#e4ece5]">
                    <Leaf className="w-7 h-7 text-[#157a46]" />
                    <span className="text-xs font-medium">{product.name}</span>
                  </div>
                ) : (
                  <img
                    src={product.image}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs text-[#526056]">
                    {product.category} ·{' '}
                    <span className="font-mono tabular-nums text-[#111d15] font-medium">
                      {product.cost} pts
                    </span>
                  </p>
                  <h2 className="text-base font-semibold text-[#111d15] mt-1">
                    {product.name}
                  </h2>
                  <p className="text-sm text-[#526056] mt-1 leading-relaxed">
                    {product.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onRedeem(product)}
                  className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    canAfford
                      ? 'bg-[#157a46] hover:bg-[#0f6136] text-white cursor-pointer'
                      : 'bg-[#f1f4f1] text-[#6d7b71] cursor-not-allowed'
                  }`}
                >
                  {canAfford ? 'Redeem reward' : `Need ${shortfall} more pts`}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <section className="pt-4 border-t border-[#e2e8e2] space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-[#111d15]">
            Redemption history
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#526056]">
            {redemptions.length} redeemed
          </span>
        </div>

        {redemptions.length === 0 ? (
          <div className="flex items-center gap-3 py-6 text-sm text-[#526056]">
            <Package className="w-4 h-4 shrink-0" />
            <span>No rewards redeemed yet. Earn points on the Home tab to unlock your first item.</span>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#e2e8e2] divide-y divide-[#edf1ed]">
            {redemptions.map((rec) => (
              <div
                key={rec.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-medium text-[#111d15]">
                    {rec.productName}
                  </p>
                  <p className="text-xs text-[#526056] mt-0.5 tabular-nums">
                    {new Date(rec.redeemedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}{' '}
                    · -{rec.cost} pts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyVoucher(rec.id, rec.voucherCode)}
                  className="inline-flex items-center gap-2 self-start sm:self-center px-3 py-1.5 rounded-lg bg-[#f4f7f4] hover:bg-[#e8efe9] text-xs font-mono font-medium text-[#111d15] transition-colors cursor-pointer"
                >
                  <span>{rec.voucherCode}</span>
                  {copiedId === rec.id ? (
                    <Check className="w-3.5 h-3.5 text-[#157a46]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#526056]" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
