import { ArrowLeft, Mail, Phone } from 'lucide-react';

export type PolicyKind = 'privacy' | 'terms' | 'refund' | 'shipping';

interface PolicyPageProps {
  kind: PolicyKind;
  onBackToStore: () => void;
  onNavigate: (path: string) => void;
}

export function PolicyPage({ kind, onBackToStore, onNavigate }: PolicyPageProps) {
  const title =
    kind === 'privacy'
      ? 'Privacy Policy'
      : kind === 'terms'
        ? 'Terms & Conditions'
        : kind === 'shipping'
          ? 'Shipping Policy'
          : 'Refund & Cancellation Policy';

  return (
    <section className="w-full px-4 sm:px-6 lg:px-10 py-8 sm:py-12 md:py-16">
      <button
        type="button"
        onClick={onBackToStore}
        className="inline-flex items-center gap-2 font-ui uppercase text-xs sm:text-sm tracking-wider text-[#585855] hover:text-[#fa291b] transition-colors cursor-pointer mb-6 sm:mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to store</span>
      </button>

      <div className="max-w-3xl space-y-8">
        <div>
          <div className="font-ui uppercase text-xs tracking-wider text-[#fa291b] mb-2">
            Burnstore India · Policy
          </div>
          <h1 className="font-display uppercase text-4xl sm:text-5xl md:text-6xl leading-[0.95] text-[#0b0b0c]">
            {title}
          </h1>
          <p className="mt-3 text-xs text-[#585855] uppercase font-ui tracking-wider">
            Last updated: 2026 · Burnstore
          </p>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[#cccac2] pb-4">
          <a
            href="/privacy-policy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/privacy-policy');
            }}
            className={`font-ui uppercase text-xs px-3 py-1.5 border ${
              kind === 'privacy'
                ? 'bg-[#0b0b0c] text-white border-[#0b0b0c]'
                : 'border-[#bdbab0] text-[#0b0b0c] hover:border-[#0b0b0c]'
            }`}
          >
            Privacy Policy
          </a>
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/terms');
            }}
            className={`font-ui uppercase text-xs px-3 py-1.5 border ${
              kind === 'terms'
                ? 'bg-[#0b0b0c] text-white border-[#0b0b0c]'
                : 'border-[#bdbab0] text-[#0b0b0c] hover:border-[#0b0b0c]'
            }`}
          >
            Terms &amp; Conditions
          </a>
          <a
            href="/shipping-policy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/shipping-policy');
            }}
            className={`font-ui uppercase text-xs px-3 py-1.5 border ${
              kind === 'shipping'
                ? 'bg-[#0b0b0c] text-white border-[#0b0b0c]'
                : 'border-[#bdbab0] text-[#0b0b0c] hover:border-[#0b0b0c]'
            }`}
          >
            Shipping Policy
          </a>
          <a
            href="/refund-policy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/refund-policy');
            }}
            className={`font-ui uppercase text-xs px-3 py-1.5 border ${
              kind === 'refund'
                ? 'bg-[#0b0b0c] text-white border-[#0b0b0c]'
                : 'border-[#bdbab0] text-[#0b0b0c] hover:border-[#0b0b0c]'
            }`}
          >
            Refund &amp; Cancellation
          </a>
        </div>

        {kind === 'privacy' && (
          <div className="space-y-6 text-sm sm:text-base text-[#2c2c2a] leading-relaxed">
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">1. Information we collect</h2>
              <p>
                When you place an order or browse Burnstore, we collect the details needed to
                process and ship your order across India: full name, email address, 10-digit Indian
                mobile number, delivery street address, city, state, and PIN code. If you sign in
                with Google, your account name and email are used to sync your saved wishlist and
                order history.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">2. How we use your data</h2>
              <p>
                Customer details are used strictly to process payments via Razorpay, coordinate
                print-on-demand production and courier dispatch, send order status updates, and
                provide customer support. We do not sell or rent customer personal data to third
                parties.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">3. Payments &amp; security</h2>
              <p>
                Online UPI, card, and netbanking payments are handled securely through Razorpay
                Payment Links. Burnstore never stores your card numbers, CVV, or UPI PIN on its
                servers.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">4. Cookies &amp; local storage</h2>
              <p>
                We store your shopping bag, wishlist items, and guest order receipts locally in your
                browser so you do not lose your cart between visits.
              </p>
            </div>
          </div>
        )}

        {kind === 'terms' && (
          <div className="space-y-6 text-sm sm:text-base text-[#2c2c2a] leading-relaxed">
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">1. Storefront &amp; drops</h2>
              <p>
                Burnstore operates limited-run Desi Hip-Hop streetwear drops and accessories across
                India. All product prices are listed in Indian Rupees (INR). Promotional coupons and
                discounted prices apply only while active and are subject to minimum order terms.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">2. Orders &amp; shipping</h2>
              <p>
                Standard shipping across India is ₹69, and orders with a subtotal of ₹999 or more
                qualify for free shipping. Orders are fulfilled in partnership with our print and
                logistics partners. Please verify your delivery PIN code, mobile number, and garment
                measurements before confirming checkout.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">3. Payments</h2>
              <p>
                We accept prepaid UPI, Cards, and Netbanking via Razorpay. Burnstore reserves the
                right to cancel orders with incomplete delivery information or failed payment
                verification.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">4. Intellectual property</h2>
              <p>
                All artwork, typography, product photography, and Burnstore branding remain the
                intellectual property of Burnstore.
              </p>
            </div>
          </div>
        )}

        {kind === 'shipping' && (
          <div className="space-y-6 text-sm sm:text-base text-[#2c2c2a] leading-relaxed">
            <p>
              At Burnstore, we work with Qikink as our print-on-demand and fulfillment partner to
              print, pack, and deliver high-quality Desi Hip-Hop apparel, notebooks, and
              accessories straight to your doorstep across India. Our goal is to keep shipping
              smooth, reliable, and transparent for every drop.
            </p>

            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">1. Order Processing Time</h2>
              <p>
                All Burnstore drops are made-to-order through Qikink once you place your order.
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Made-to-order fulfillment (Qikink):</strong> 2–4 business days to print,
                  quality-check, and dispatch.
                </li>
                <li>
                  Processing times may extend slightly during major drop launches or public
                  holidays.
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">2. Delivery Time</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Estimated delivery across India:</strong> 4–9 business days after
                  dispatch, depending on your city and PIN code.
                </li>
                <li>
                  Shipping is handled directly by Qikink&rsquo;s partner courier networks across
                  serviceable Indian PIN codes.
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">3. Shipping Charges &amp; Payment</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Free shipping</strong> on all orders with a subtotal of ₹999 or more.
                </li>
                <li>
                  <strong>₹69 flat shipping</strong> on orders below ₹999.
                </li>
                <li>
                  Exact shipping charges are shown clearly at checkout before payment. Prepaid
                  UPI, Cards, and Netbanking via Razorpay are supported.
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">4. Order Tracking</h2>
              <p>
                Once your order is printed and dispatched by Qikink, your courier tracking link and
                Qikink fulfillment reference are updated on your order inside{' '}
                <strong>My orders</strong> so you can track delivery progress anytime.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">5. Delayed or Missing Orders</h2>
              <p>
                If your order is delayed or hasn&rsquo;t arrived within the estimated delivery
                window, email us at{' '}
                <a
                  href="mailto:burnster1826@gmail.com"
                  className="underline underline-offset-4 text-[#0b0b0c] hover:text-[#fa291b]"
                >
                  burnster1826@gmail.com
                </a>{' '}
                with your Order Number (e.g. BS-XXXXXXXX) and we will coordinate with Qikink and
                the courier to resolve it quickly.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">6. Returns &amp; Cancellations</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Made-to-order Qikink items cannot be returned unless delivered damaged, defective,
                  or incorrect.
                </li>
                <li>
                  Cancellation is only possible before the order enters print production or shipping.
                </li>
              </ul>
              <p>
                Read our full{' '}
                <a
                  href="/refund-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/refund-policy');
                  }}
                  className="underline underline-offset-4 text-[#0b0b0c] hover:text-[#fa291b]"
                >
                  Refund &amp; Cancellation Policy
                </a>{' '}
                for details.
              </p>
            </div>
          </div>
        )}

        {kind === 'refund' && (
          <div className="space-y-6 text-sm sm:text-base text-[#2c2c2a] leading-relaxed">
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">1. Order cancellations</h2>
              <p>
                Orders can be cancelled before they enter print production or packing
                (&ldquo;Pending fulfillment&rdquo; status). Once an order is packed or shipped, it
                cannot be cancelled.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">2. Damaged, defective, or wrong items</h2>
              <p>
                Every Burnstore item is made-to-order via Qikink and cannot be returned unless
                delivered damaged, defective, or incorrect. If you receive a print defect, damaged
                package, or wrong item, contact us within 7 days of delivery with your order number
                and clear unboxing photos. We will arrange a free replacement or full refund after
                verification.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">3. Size exchanges</h2>
              <p>
                Please check our size chart (measurements in inches) prior to ordering. Size
                exchanges on unworn items with tags intact are subject to drop stock availability.
              </p>
            </div>
            <div className="space-y-2">
              <h2 className="font-ui uppercase text-lg text-[#0b0b0c]">4. Refund timeline</h2>
              <p>
                Approved refunds for prepaid Razorpay orders are processed back to your original
                payment method within 5–7 business days.
              </p>
            </div>
          </div>
        )}

        <div className="bg-[#eceae4] border border-[#d4d1c9] p-5 space-y-2 text-sm">
          <div className="font-ui uppercase text-xs tracking-wider text-[#585855]">
            Support &amp; Grievance Contact
          </div>
          <p className="font-semibold text-[#0b0b0c]">Burnstore · India</p>
          <div className="flex flex-wrap gap-5 pt-1">
            <a
              href="mailto:burnster1826@gmail.com"
              className="inline-flex items-center gap-1.5 hover:text-[#fa291b] transition-colors"
            >
              <Mail className="w-4 h-4 text-[#fa291b]" />
              <span>burnster1826@gmail.com</span>
            </a>
            <a
              href="tel:+919411514418"
              className="inline-flex items-center gap-1.5 tabular-nums hover:text-[#fa291b] transition-colors"
            >
              <Phone className="w-4 h-4 text-[#fa291b]" />
              <span>+91 9411514418</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
