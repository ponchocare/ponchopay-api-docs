/**
 * The default prompt for AI coding agents: the single source for every place it appears.
 *
 * Rendered on /getting-started/ai-agents/ and on each SDK page with <AgentPrompt>, and read by the
 * integration tests that check agents can integrate from it. Change the wording here only.
 *
 * `docsUrl` is the docs site's root URL with a trailing slash, e.g.
 * "https://docs.ponchopay.com/".
 */

export type AgentPromptVariant = 'http' | 'nodejs' | 'php' | 'browser';

export const agentPromptVariants: Array<{ id: AgentPromptVariant; label: string }> = [
  { id: 'http', label: 'No SDK' },
  { id: 'nodejs', label: 'Node.js' },
  { id: 'php', label: 'PHP' },
  { id: 'browser', label: 'Browser' },
];

function sdkSection(variant: AgentPromptVariant, docs: string): string {
  switch (variant) {
    case 'http':
      return `## No SDK
Call the API over HTTP from the server, in this codebase's language. Endpoints are under \${PONCHOPAY_BASE_URL}api/. Build the initiation token, the management JWT and the webhook signature check exactly as the Authentication page says: the encodings differ (standard Base64 with padding for the token, URL-safe Base64 without padding for webhook signatures).`;
    case 'nodejs':
      return `## Use the Node.js SDK
Use @ponchopay/pp-nodejs ^2.0.2 (Node.js 22 or later, ES modules, server only). SDK docs: ${docs}sdks/nodejs/
- Create one Client with the key and PONCHOPAY_BASE_URL.
- initiatePayment() and initiateSubscription() return the URL to send the parent to.
- Verify and parse webhooks with client.parseRequest(request), or client.parseCallback(signature, rawBody) with the raw body. It does the signature check in rule 4 for you. Don't use 2.0.0 or 2.0.1: their webhook helpers reject genuine webhooks.`;
    case 'php':
      return `## Use the PHP SDK
Use ponchopay/pp-php ^1.6.1 (PHP 8.2 or later). SDK docs: ${docs}sdks/php/
- Create one PonchoPay\\Client with the key and PONCHOPAY_BASE_URL.
- initiatePayment() and initiateSubscription() return the URL to send the parent to.
- Verify and parse webhooks with $client->parseCallback($signature, $rawBody), or parseRequest() with a PSR-7 request. It does the signature check in rule 4 for you.`;
    case 'browser':
      return `## Use the browser SDK
Add payment buttons with the <pp-payment> and <pp-subscription> web components from @ponchopay/pp-browser. SDK docs: ${docs}sdks/browser/
- Load the hosted script 1.3.3 (the same code as 1.3.1; 1.3.2 isn't hosted) as a classic <script>, not type="module": it has no CORS headers. Set base to PONCHOPAY_BASE_URL while testing on demo.
- Compute each token on the server from its metadata and render it into the page.
- The token signs only metadata, so anyone can change the amount, line items or urn in the browser. Check payment.amount in the webhook before allocating, and create fixed-price subscriptions, or payments whose location must be fixed, from the server instead.
- A button creates its payment in the parent's browser, so rule 2 doesn't apply: payment.id arrives with the first webhook. Each click creates a new payment with the same metadata; treat the first that moves the order forward as the order's payment.
- You still need server code to compute tokens and handle webhooks. Follow the rules below for it.`;
  }
}

export function agentPrompt(variant: AgentPromptVariant, docsUrl: string): string {
  const docs = docsUrl.endsWith('/') ? docsUrl : `${docsUrl}/`;

  return `Add PonchoPay payments to this codebase. PonchoPay is a UK childcare payments platform: parents pay by Card, Pay by Bank, Tax-Free Childcare or Childcare Vouchers in one hosted checkout, and PonchoPay sends webhooks as each payment progresses.

## Read the docs first
- All the docs in one file: ${docs}llms-full.txt
- Index of pages: ${docs}llms.txt

Read Payment lifecycle, Authentication and the Webhooks overview before you write code. If this prompt and the docs disagree, follow the docs and tell me.

${sdkSection(variant, docs)}

## Before you start, ask me
- What parents pay for: one-off orders, recurring payments (subscriptions), or both.
- My PonchoPay locations and their Integration URNs (Settings → API integration → Integration URNs; not necessarily the Ofsted URN), and how each one maps to a venue, site or setting in this app. Each location has its own URN: every payment and subscription is for one location. Refund, cancel and update requests accept any of my locations' URNs; use the payment's own.
- The public URL where PonchoPay can reach this app for webhooks and redirects. For local work, that's a tunnel such as ngrok.

Read the integration key from the PONCHOPAY_INTEGRATION_KEY environment variable and the PonchoPay URL from PONCHOPAY_BASE_URL. Never ask me to paste the key into the chat or the code.

## Build against demo
Use PONCHOPAY_BASE_URL=https://demo.ponchopay.com/ until I say otherwise. Production is https://pay.ponchopay.com/. Test cards and credentials are on the Testing page.

## Rules
1. Keep the integration key on the server. Never put it in browser code, logs, error messages or the repository.
2. When the server creates a payment or subscription, the response is a 302. Read the URL from the Location header and send the parent there. Don't follow the redirect yourself. Its last path segment is the payment's ID (payment.id), or the subscription's ID if there's no one-off payment: store it so you can cancel before any webhook arrives.
3. Give every payment and every subscription its own unique metadata, and store it against the order or plan. It's how webhooks are matched back.
4. Verify every webhook before parsing it: HMAC-SHA256 of the raw body keyed with the integration key, as URL-safe Base64 without padding, compared in constant time with the signature header. Reply 401 if it's missing or wrong.
5. Webhooks can arrive more than once and out of order. Skip an id you've already handled, and only ever move an order forward by its stage, not by date. PonchoPay doesn't retry failed deliveries, so reply 2xx quickly and do slow work afterwards.
6. Change order state only from webhooks. The redirects come from the parent's browser and aren't signed: use them only to show a status page, and follow provider_redirect only if it matches a URL you stored.
7. For one-off payments, allocate the place on payment_captured. For scheduled subscription payments, payment_captured is sent before the charge and stays if it fails, so allocate on payment_completed. Mark the order paid on payment_completed and reconciled on payment_in_bank. Check payment.amount against the order before allocating.
8. For subscriptions, store the amount, repetition and ending yourself. Mark the subscription active on recurring_payment_set_up. Each scheduled payment sends payment webhooks with the subscription's metadata and a new payment.id: store each one.
9. Handle payment_cancelled, payment_refunded, payment_updated and recurring_payment_cancel. For refunds, cancellations and updates, use only the endpoints in the docs.
10. Write tests for webhook verification (valid, wrong signature, missing header, duplicate id) and for each state change.

## When you finish, tell me
- What you built, and the webhook and redirect URLs to set in the PonchoPay admin under Settings → API integration.
- Which webhooks you handle and what each does to an order.
- How to test it on demo, including the checks under "Before you go live" on the Testing page.
- Anything in the docs that was unclear or missing, or that you had to guess.`;
}
