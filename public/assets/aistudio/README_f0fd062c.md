# Burnstore

Run with Node 22.13+ using `npm run dev` for a local demo with simulated owner identity and local order data. Keep this development server private. Run `npm test` and `npm run validate` before deploying. The build inlines all assets in the Sites Worker. Hosting uses R2 for one limited drop, with separate order objects for demo, test and live modes.

## Store setup

Edit public/catalog.js and public/images for the real inventory and photos before selling. Keep IDs stable after taking orders. Update the size guide, shipping policy, business and return details in public/app.js. The current products, sizes, stock and commercial terms are examples.

The default checkout simulates payments. In Sites, keep STORE_ADMIN_EMAIL set to the store owner's signed-in email. Configure Razorpay secrets RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the hosting environment, set STORE_MODE to test and redeploy to use test links. Review the complete payment flow on a test account. STORE_MODE live enables real orders including cash on delivery. Only use live mode after confirming operations, stock, policies, public access and payment keys.

Under Manage orders, review new orders and mark them packed, shipped and delivered. Payment links are verified server-side on return and on Check payment. Use Check payment for abandoned links to release expired reservations. There is no automatic refund or shipment service. Handle refunds in Razorpay. Public visitors need a ChatGPT sign-in to place or review orders.
