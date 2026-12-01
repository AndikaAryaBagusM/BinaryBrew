import { BrandWordmark } from "./brand-wordmark";

// A compact indigo band with the logo (Design §6.1): the top of customer
// screens that have no other header, such as the C-08 edge states and the
// empty cart, so the shop is recognisable even when something went wrong.
export function LogoBand() {
  return (
    <header className="motif bg-brand-dark px-4 py-3 text-on-brand">
      <div className="mx-auto max-w-112">
        <BrandWordmark theme="dark" />
      </div>
    </header>
  );
}
