/**
 * API object definitions: the single source for every parameter list on the site.
 *
 * Endpoint pages, webhook pages and object pages all render these with <Fields>, so a field is
 * described once and nested objects can be expanded inline ("Show child parameters").
 *
 * Descriptions are Markdown. Link between pages with root-relative links ("/objects/payment/").
 */

export interface EnumValue {
  value: string;
  description: string;
}

export interface Field {
  name: string;
  /** Shown next to the name: "string", "integer", "object", "array of objects"… */
  type: string;
  /** Request fields: must be sent. */
  required?: boolean;
  /** Request fields that are required only in some cases, e.g. "granularity is week". */
  requiredIf?: string;
  /** Response/webhook fields: may be missing. Shown as "Optional". */
  optional?: boolean;
  description: string;
  enum?: EnumValue[];
  /** Name of the schema (a key of `schemas`) describing this field's child parameters. */
  children?: string;
  /**
   * Example value used to build the example JSON on the page (see src/lib/examples.ts).
   * Fields with children get their example from the child schema instead.
   */
  example?: unknown;
  /** Show this optional field in default examples (it's usually sent). */
  inDefaultExample?: boolean;
}

export interface Schema {
  title: string;
  /** Request objects are sent to PonchoPay; response objects are sent by PonchoPay. */
  kind: 'request' | 'response';
  description: string;
  fields: Field[];
}

const PAYMENT_METHOD_TYPES: EnumValue[] = [
  { value: 'tax_free_childcare', description: 'Tax-Free Childcare.' },
  { value: 'childcare_vouchers', description: 'Childcare Vouchers.' },
  { value: 'credit_debit_card', description: 'Credit or debit card, including Klarna and Pay by Bank (see `variant`).' },
];

const EXPIRY_DESCRIPTION =
  "Expiry ([ISO 8601](https://en.wikipedia.org/wiki/ISO_8601) date-time), at least 10 minutes after the request. Defaults to 30 days. The parent must add card details by then (see [`payment_captured`](/webhooks/events/payment-captured/)). An expired payment can't be paid, and no webhook is sent when it expires. You can still cancel it.";

export const schemas = {
  InitiatePayment: {
    title: 'InitiatePayment',
    kind: 'request',
    description: 'The body of an [Initiate a payment](/endpoints/initiate-payment/) request.',
    fields: [
      {
        name: 'urn',
        type: 'string',
        example: 'INTTEST',
        required: true,
        description: "The Integration URN of the location this is for, from the Integration URNs table under Settings → API integration. Each location has its own. It's the location's Ofsted URN if it had one when it was created; otherwise a generated code starting `IU`.",
      },
      {
        name: 'amount',
        type: 'integer',
        example: 1256,
        required: true,
        description: 'Amount in pence: £12.56 is `1256`.',
      },
      {
        name: 'metadata',
        type: 'string',
        example: 'order-67651',
        required: true,
        description:
          'Your reference, such as an order ID. Returned in every webhook. Part of the `token`.',
      },
      {
        name: 'email',
        type: 'string',
        example: 'parent@example.com',
        required: true,
        description: "Parent's email address.",
      },
      {
        name: 'token',
        type: 'string',
        example: 'TOKEN_FROM_YOUR_SERVER',
        required: true,
        description: '[Authentication token](/getting-started/authentication/#initiation-token) computed from your integration key and `metadata`.',
      },
      {
        name: 'note',
        type: 'string',
        example: 'Summer holiday club',
        description: 'Text shown with the payment.',
      },
      {
        name: 'expiry',
        type: 'string',
        example: '2026-12-31T23:59:59.000Z',
        description: EXPIRY_DESCRIPTION,
      },
      {
        name: 'constraints',
        type: 'object',
        description: 'How the payment can be split across payment methods. If omitted, none apply.',
        children: 'PaymentConstraints',
      },
      {
        name: 'line_items',
        type: 'array of objects',
        description:
          "What the payment is for. **Required to offer Klarna.** Items' `amount × quantity` must total `amount`.",
        children: 'LineItem',
      },
    ],
  },

  PaymentConstraints: {
    title: 'PaymentConstraints',
    kind: 'request',
    description: 'Optional rules for how a payment can be paid.',
    fields: [
      {
        name: 'minimum_card_amount',
        type: 'integer',
        example: 500,
        description:
          "Minimum Card payment, in pence, up to the payment's `amount`. Card payments must be on for the provider.",
      },
    ],
  },

  LineItem: {
    title: 'LineItem',
    kind: 'request',
    description: 'One item a payment is for. Line items are required to offer Klarna.',
    fields: [
      {
        name: 'description',
        type: 'string',
        example: 'Holiday club day',
        required: true,
        description: "What's being paid for.",
      },
      {
        name: 'amount',
        type: 'integer',
        example: 2000,
        required: true,
        description: 'Price of one item, in pence.',
      },
      {
        name: 'quantity',
        type: 'integer',
        example: 2,
        required: true,
        description: 'Number of items.',
      },
    ],
  },

  PaymentCallback: {
    title: 'PaymentCallback',
    kind: 'response',
    description: 'The body of every payment webhook.',
    fields: [
      {
        name: 'id',
        type: 'string',
        example: '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d62',
        description:
          'Event ID. Unchanged when the event is manually resent.',
      },
      {
        name: 'date',
        type: 'string',
        example: '2026-11-24T10:15:31.000Z',
        description:
          "When the event was created, in UTC with milliseconds ([ISO 8601](https://en.wikipedia.org/wiki/ISO_8601) date-time). Unchanged when resent. Events created together, such as `payment_completed` and `payment_in_bank`, can share a `date`, so don't use it to order events.",
      },
      {
        name: 'event',
        type: 'string',
        example: 'payment_completed',
        description: 'Event type.',
        enum: [
          { value: 'payment_captured', description: 'Payment secured. The parent paid by Card, Pay by Bank or Express Tax-Free Childcare, or left a card as a guarantee for Standard Tax-Free Childcare or vouchers (only with payment guarantee on). For a scheduled subscription payment, sent before the charge.' },
          { value: 'payment_updated', description: 'Amount or a payment method changed.' },
          { value: 'payment_reported_complete', description: "Parent says they've paid with Standard Tax-Free Childcare or Childcare Vouchers, outside PonchoPay. Sent automatically for a scheduled subscription payment." },
          { value: 'payment_completed', description: 'Payment confirmed. Standard Tax-Free Childcare and vouchers on the current lifecycle are confirmed once found in the bank.' },
          { value: 'payment_in_bank', description: "Every payment method is in the provider's bank account: Card payments when Adyen pays out, Tax-Free Childcare and vouchers when reconciled or marked in bank." },
          { value: 'payment_refunded', description: 'Payment fully or partly refunded.' },
          { value: 'payment_cancelled', description: 'Payment cancelled.' },
        ],
      },
      {
        name: 'payment',
        type: 'object',
        description: 'Payment as of when the event was first sent.',
        children: 'Payment',
      },
      {
        name: 'request',
        type: 'object',
        description: 'From the request that created the payment.',
        children: 'Request',
      },
      {
        name: 'updates',
        type: 'array of strings',
        example: ['$.payment.amount'],
        optional: true,
        description:
          'Only on `payment_updated`. JSON paths of what changed: `$.payment.amount`, `$.payment.payment_methods[n]` or both. Knock-on changes, such as to `payment.method`, aren\'t listed.',
      },
    ],
  },

  Payment: {
    title: 'Payment',
    kind: 'response',
    description: 'A payment as it appears in webhooks. Amounts are in pence.',
    fields: [
      {
        name: 'id',
        type: 'string',
        example: '6d2f1c7e-8a4b-4f0e-b3a9-5c8e1d2f7a60',
        description:
          'Payment ID ([UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier)), used to [cancel the payment](/endpoints/cancel-payment/).',
      },
      {
        name: 'reference',
        type: 'string',
        example: 'PP-4X7k2Q',
        description: 'Short, human-readable reference.',
      },
      {
        name: 'amount',
        type: 'integer',
        example: 4274,
        description: 'Amount in pence.',
      },
      {
        name: 'refunded_amount',
        type: 'integer',
        example: 0,
        description: 'Amount of the refund that triggered this event. `0` except on `payment_refunded`.',
      },
      {
        name: 'refunded_total',
        type: 'integer',
        example: 0,
        description: 'Total refunded so far, up to `amount`.',
      },
      {
        name: 'method',
        type: 'string',
        example: 'credit_debit_card',
        description: 'How the payment was paid.',
        enum: [
          ...PAYMENT_METHOD_TYPES,
          {
            value: 'ponchopay',
            description: "No method selected yet, split across methods, or the method couldn't be determined.",
          },
        ],
      },
      {
        name: 'payment_methods',
        type: 'array of objects',
        description: 'Payment methods the parent selected, with amounts. Empty until they select one. Only `payment_cancelled` can be sent before then.',
        children: 'PaymentMethod',
      },
    ],
  },

  PaymentMethod: {
    title: 'PaymentMethod',
    kind: 'response',
    description: 'One payment method of a payment or recurring payment. A split payment has one entry per method.',
    fields: [
      {
        name: 'id',
        type: 'string',
        example: 'a1c3e5f7-2b4d-4f6a-8c0e-1d3f5a7c9e20',
        description: 'Payment method ID. Accepted by [update](/endpoints/update-payment-method/) and [refund](/endpoints/refund-payment-method/) for payments only, not recurring payments.',
      },
      {
        name: 'type',
        type: 'string',
        example: 'credit_debit_card',
        description: 'Payment method type.',
        enum: [
          ...PAYMENT_METHOD_TYPES,
          { value: 'ponchopay', description: "Method couldn't be determined." },
        ],
      },
      {
        name: 'variant',
        type: 'string',
        example: 'visa',
        optional: true,
        inDefaultExample: true,
        description: 'Method detail, depending on `type`.',
        enum: [
          { value: 'instant', description: '`tax_free_childcare` paid with Express checkout.' },
          { value: 'manual', description: '`tax_free_childcare` paid any other way, such as Standard checkout.' },
          {
            value: 'edenred, sodexo, fair_care, …',
            description: '`childcare_vouchers`: voucher provider.',
          },
          {
            value: 'visa, mc, amex, klarna, klarna_account, paybybank, …',
            description:
              '`credit_debit_card`: card brand or method. Sent once the payment is taken or the recurring payment set up. May be missing on older ones.',
          },
        ],
      },
      {
        name: 'amount',
        type: 'integer',
        example: 4274,
        description: 'Amount allocated to this method, in pence.',
      },
      {
        name: 'refunded_amount',
        type: 'integer',
        example: 0,
        description: 'Amount of the refund that triggered this event, if it was for this method. Otherwise `0`.',
      },
      {
        name: 'refunded_total',
        type: 'integer',
        example: 0,
        description: 'Total refunded from this method so far, up to `amount`.',
      },
    ],
  },

  Request: {
    title: 'Request',
    kind: 'response',
    description: 'Details from the request that created the payment or recurring payment.',
    fields: [
      {
        name: 'metadata',
        type: 'string',
        example: 'order-67651',
        description:
          'The `metadata` you sent to [initiate the payment](/endpoints/initiate-payment/) or [recurring payment](/endpoints/initiate-subscription/).',
      },
    ],
  },

  WebhookHeaders: {
    title: 'Webhook headers',
    kind: 'response',
    description: 'HTTP headers sent with every webhook.',
    fields: [
      {
        name: 'signature',
        type: 'string',
        description:
          'HMAC-SHA256 of the raw body, keyed with your integration key. [Verify it](/webhooks/overview/#verify-and-handle-webhooks) before using the body.',
      },
      {
        name: 'content-type',
        type: 'string',
        description: 'Always `application/json`.',
      },
      {
        name: 'user-agent',
        type: 'string',
        description: '`PonchoPay/<version>`.',
      },
    ],
  },

  SubscriptionCallback: {
    title: 'SubscriptionCallback',
    kind: 'response',
    description: 'The body of every recurring payment webhook.',
    fields: [
      {
        name: 'id',
        type: 'string',
        example: '9c0d1e2f-3a4b-4c5d-6e7f-8a9b0c1d2e39',
        description:
          'Event ID. Unchanged when the event is manually resent.',
      },
      {
        name: 'date',
        type: 'string',
        example: '2026-11-24T10:16:02.000Z',
        description:
          'When the event was first sent ([ISO 8601](https://en.wikipedia.org/wiki/ISO_8601) date-time).',
      },
      {
        name: 'event',
        type: 'string',
        example: 'recurring_payment_set_up',
        description: 'Event type.',
        enum: [
          {
            value: 'recurring_payment_captured',
            description: 'Parent completed card pre-authorisation. For Tax-Free Childcare and vouchers, only with payment guarantee on.',
          },
          {
            value: 'recurring_payment_set_up',
            description: 'Recurring payment ready to take payments.',
          },
          {
            value: 'recurring_payment_cancel',
            description: 'Recurring payment cancelled.',
          },
        ],
      },
      {
        name: 'subscription',
        type: 'object',
        description: 'Recurring payment as of when the event was first sent.',
        children: 'Subscription',
      },
      {
        name: 'request',
        type: 'object',
        description: 'From the request that created the recurring payment.',
        children: 'Request',
      },
    ],
  },

  Subscription: {
    title: 'Subscription',
    kind: 'response',
    description: 'A recurring payment as it appears in webhooks. Amounts are in pence.',
    fields: [
      {
        name: 'id',
        type: 'string',
        example: 'e4b8c2d6-1f3a-4c5e-9b7d-2a6f8e0c4b19',
        description:
          'Recurring payment ID ([UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier)), used to [cancel the recurring payment](/endpoints/cancel-subscription/).',
      },
      {
        name: 'reference',
        type: 'string',
        example: 'PR-9M3t5W',
        description: 'Short, human-readable reference.',
      },
      {
        name: 'amount',
        type: 'integer',
        example: 8500,
        description: 'Amount per payment, in pence.',
      },
      {
        name: 'payment_methods',
        type: 'array of objects',
        description: "Payment methods set up for the recurring payment. Refund fields are always `0`. Refund the payments it generates instead. These IDs don't work with [update](/endpoints/update-payment-method/) or [refund](/endpoints/refund-payment-method/).",
        children: 'PaymentMethod',
      },
    ],
  },

  RedirectBody: {
    title: 'Redirect body',
    kind: 'response',
    description: "Form fields posted to your redirect URL when the parent is sent back to your site.",
    fields: [
      {
        name: 'metadata',
        type: 'string',
        example: 'order-67651',
        description: 'The `metadata` from your initiation request.',
      },
      {
        name: 'provider_redirect',
        type: 'string',
        optional: true,
        example: 'https://club.example.com/thank-you',
        description:
          "The provider's own redirect URL, if set. Only for booking platforms integrating on a provider's behalf. Send the parent on to it after handling the redirect.",
      },
    ],
  },

  ValidateLocation: {
    title: 'ValidateLocation',
    kind: 'response',
    description: 'Whether a location can take payments, and with which payment methods.',
    fields: [
      {
        name: 'verification_status',
        type: 'boolean',
        example: true,
        description: 'Whether the location is verified. Only verified locations can take payments.',
      },
      {
        name: 'card_payments_enabled',
        type: 'boolean',
        example: true,
        description: 'Whether the location can take Card and bank payments.',
      },
      {
        name: 'childcare_voucher_payments_enabled',
        type: 'boolean',
        example: true,
        description: 'Whether the location can take Childcare Vouchers.',
      },
      {
        name: 'tax_free_childcare_payments_enabled',
        type: 'boolean',
        example: true,
        description: 'Whether the location can take Tax-Free Childcare.',
      },
    ],
  },

  InitiateSubscription: {
    title: 'InitiateSubscription',
    kind: 'request',
    description: 'The body of an [Initiate a subscription](/endpoints/initiate-subscription/) request.',
    fields: [
      {
        name: 'urn',
        type: 'string',
        required: true,
        example: 'INTTEST',
        description: "The Integration URN of the location this is for, from the Integration URNs table under Settings → API integration. Each location has its own. It's the location's Ofsted URN if it had one when it was created; otherwise a generated code starting `IU`.",
      },
      {
        name: 'amount',
        type: 'integer',
        required: true,
        example: 8500,
        description: 'Amount per payment, in pence: £85.00 is `8500`.',
      },
      {
        name: 'metadata',
        type: 'string',
        required: true,
        example: 'membership-2291',
        description:
          'Your reference for the recurring payment. Returned in its webhooks. Part of the `token`.',
      },
      {
        name: 'email',
        type: 'string',
        required: true,
        example: 'parent@example.com',
        description: "Parent's email address.",
      },
      {
        name: 'token',
        type: 'string',
        required: true,
        example: 'TOKEN_FROM_YOUR_SERVER',
        description:
          '[Authentication token](/getting-started/authentication/#initiation-token) computed from your integration key and `metadata`.',
      },
      {
        name: 'note',
        type: 'string',
        example: 'After-school club, autumn term',
        description: 'Text attached to the recurring payment.',
      },
      {
        name: 'repetition',
        type: 'object',
        required: true,
        description: 'How often to take a payment.',
        children: 'SubscriptionRepetition',
      },
      {
        name: 'ending',
        type: 'object',
        description: 'When the recurring payment stops. If omitted, it runs until cancelled.',
        children: 'SubscriptionEnding',
      },
      {
        name: 'additional_one_time_payment',
        type: 'object',
        description:
          'A one-off payment taken with the recurring payment, such as a registration fee. If you include it, the returned URL opens its checkout, and that checkout can also set up the recurring payment. Use [`recurring_payment_set_up`](/webhooks/events/recurring-payment-set-up/) to confirm setup. Takes only the fields below. `urn` and `email` come from the recurring payment. `token` and `line_items` are ignored.',
        children: 'AdditionalPayment',
      },
    ],
  },

  SubscriptionRepetition: {
    title: 'SubscriptionRepetition',
    kind: 'request',
    description: 'How often a recurring payment takes a payment. The fields depend on `granularity`.',
    fields: [
      {
        name: 'granularity',
        type: 'string',
        required: true,
        example: 'month',
        description: 'Unit of time between payments.',
        enum: [
          { value: 'day', description: 'Every `period` days.' },
          { value: 'week', description: 'Every `period` weeks, on the given `weekdays`.' },
          { value: 'month', description: 'Every `period` months, on the given `day`.' },
          { value: 'year', description: 'Every `period` years.' },
        ],
      },
      {
        name: 'period',
        type: 'integer',
        required: true,
        example: 1,
        description: 'Units of `granularity` between payments: `2` with `month` is every other month.',
      },
      {
        name: 'weekdays',
        type: 'array of strings',
        requiredIf: 'granularity is week',
        example: ['monday'],
        description:
          'Days to take a payment, each listed once: `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday` or `sunday`.',
      },
      {
        name: 'day',
        type: 'integer',
        requiredIf: 'granularity is month',
        inDefaultExample: true,
        example: 1,
        description: 'Day of the month to take a payment.',
      },
    ],
  },

  SubscriptionEnding: {
    title: 'SubscriptionEnding',
    kind: 'request',
    description: 'When a recurring payment stops taking payments. The fields depend on `condition`.',
    fields: [
      {
        name: 'condition',
        type: 'string',
        required: true,
        example: 'occurrences',
        description: 'How the recurring payment ends.',
        enum: [
          { value: 'never', description: 'Runs until cancelled.' },
          { value: 'occurrences', description: 'After a number of payments.' },
          { value: 'date', description: 'On a date.' },
        ],
      },
      {
        name: 'occurrences',
        type: 'integer',
        requiredIf: 'condition is occurrences',
        inDefaultExample: true,
        example: 12,
        description: 'Number of payments to take, at least `1`.',
      },
      {
        name: 'date',
        type: 'string',
        requiredIf: 'condition is date',
        example: '2027-07-31',
        description:
          'When to stop taking payments ([ISO 8601](https://en.wikipedia.org/wiki/ISO_8601) date). Dates very far ahead are rejected (use `never`).',
      },
    ],
  },

  AdditionalPayment: {
    title: 'AdditionalPayment',
    kind: 'request',
    description:
      'A one-off payment taken with a recurring payment. It uses the recurring payment\'s `urn` and `email`.',
    fields: [
      {
        name: 'amount',
        type: 'integer',
        required: true,
        example: 2500,
        description: 'Amount in pence.',
      },
      {
        name: 'metadata',
        type: 'string',
        required: true,
        example: 'membership-2291-registration',
        description:
          'Your reference for the one-off payment. Returned in its webhooks. Not part of the `token`.',
      },
      {
        name: 'note',
        type: 'string',
        example: 'Registration fee',
        description: 'Text shown with the payment.',
      },
      {
        name: 'expiry',
        type: 'string',
        description: EXPIRY_DESCRIPTION,
      },
    ],
  },

  UpdatePaymentMethod: {
    title: 'UpdatePaymentMethod',
    kind: 'request',
    description: 'The body of an [Update a payment method](/endpoints/update-payment-method/) request.',
    fields: [
      {
        name: 'type',
        type: 'string',
        required: true,
        example: 'childcare-voucher',
        description:
          'Payment method type. Webhooks use different names (`credit_debit_card`, `childcare_vouchers`, `tax_free_childcare`). Only `tax-free-childcare` and `childcare-voucher` can be swapped. A swap gives the payment method a new ID.',
        enum: [
          { value: 'card', description: 'Card, including Apple Pay, Google Pay, Klarna and Pay by Bank.' },
          { value: 'childcare-voucher', description: 'Childcare Vouchers.' },
          { value: 'tax-free-childcare', description: 'Tax-Free Childcare.' },
        ],
      },
      {
        name: 'amount',
        type: 'integer',
        required: true,
        example: 4274,
        description: 'New amount for this payment method, in pence.',
      },
      {
        name: 'voucher_provider',
        type: 'string',
        requiredIf: 'type changes to childcare-voucher',
        inDefaultExample: true,
        example: 'cooperating_helping_4ever',
        description:
          "The voucher provider's code: its name, lowercased, with only letters, numbers and spaces kept, spaces replaced by `_`, and repeated `_` collapsed: `Co-operating & Helping 4ever` becomes `cooperating_helping_4ever`. It must match exactly (no trimming, case-sensitive), and is the same as the payment method's `variant` in webhooks, for example `edenred`, `sodexo` or `care_4`. An unknown code gets `400 Something went wrong`.",
      },
    ],
  },

  RefundPaymentMethod: {
    title: 'RefundPaymentMethod',
    kind: 'request',
    description: 'The body of a [Refund a payment method](/endpoints/refund-payment-method/) request.',
    fields: [
      {
        name: 'amount',
        type: 'integer',
        required: true,
        example: 1000,
        description:
          "Amount to refund, in pence, from `1` up to what's left to refund on this payment method.",
      },
    ],
  },

  JwtClaims: {
    title: 'JWT claims',
    kind: 'request',
    description: 'The payload of the JWT used to authenticate management requests.',
    fields: [
      {
        name: 'urn',
        type: 'string',
        required: true,
        example: 'INTTEST',
        description:
          "The Integration URN of one of your locations, usually the one the payment was taken at. Any of your locations works; a URN that isn't yours gets `401 Unauthorized`.",
      },
      {
        name: 'email',
        type: 'string',
        required: true,
        example: 'admin@club.example.com',
        description:
          "Email of who's making the request, recorded as its author. Needn't belong to a PonchoPay user. When no person is acting, for example a background job calling Validate location, use an address that identifies your system, such as your support address.",
      },
      {
        name: 'sig',
        type: 'string',
        required: true,
        example: '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=',
        description:
          '`base64(sha256(body))` of the exact request body. With no body, hash an empty string.',
      },
      {
        name: 'iat',
        type: 'integer',
        required: true,
        example: 1795518000,
        description: 'Issued at, in seconds since the Unix epoch ([RFC 7519](https://datatracker.ietf.org/doc/html/rfc7519#section-4.1.6)). The token is accepted for 5 seconds after this, with 5 seconds of leeway for clock differences.',
      },
      {
        name: 'exp',
        type: 'integer',
        required: false,
        example: 1795518005,
        description:
          'Expiry, in seconds since the Unix epoch ([RFC 7519](https://datatracker.ietf.org/doc/html/rfc7519#section-4.1.4)). Optional: the 5-second limit on `iat` applies either way. The SDKs set it to 5 seconds after `iat`.',
      },
    ],
  },

  PaymentMethodPath: {
    title: 'Path parameters',
    kind: 'request',
    description: 'Path parameters for payment method endpoints.',
    fields: [
      {
        name: 'paymentMethodId',
        type: 'string',
        required: true,
        description: 'From `payment.payment_methods[].id` in [payment webhooks](/objects/payment-method/).',
      },
    ],
  },

  PaymentPath: {
    title: 'Path parameters',
    kind: 'request',
    description: 'Path parameters for payment endpoints.',
    fields: [
      {
        name: 'id',
        type: 'string',
        required: true,
        description: 'From `payment.id` in [payment webhooks](/objects/payment/).',
      },
    ],
  },

  SubscriptionPath: {
    title: 'Path parameters',
    kind: 'request',
    description: 'Path parameters for recurring payment endpoints.',
    fields: [
      {
        name: 'id',
        type: 'string',
        required: true,
        description: 'From `subscription.id` in [recurring payment webhooks](/objects/subscription/).',
      },
    ],
  },
} satisfies Record<string, Schema>;

export type SchemaName = keyof typeof schemas;
