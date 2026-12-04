/**
 * Cancellation guidance: steps and a letter template.
 * Pure TypeScript: no React or DOM imports.
 */
const GENERIC_STEPS: readonly string[] = [
  'Sign in to your account on the merchant\'s website or app.',
  'Open Account, Billing, or Membership settings and look for "Cancel" or "Manage subscription".',
  'Follow the prompts until you see a cancellation confirmation. Skip any "pause" or discount offers if you want to leave.',
  'Save the confirmation email or a screenshot as proof.',
  'Check your next statement to confirm the charge has stopped.',
];

const SOFTWARE_STEPS: readonly string[] = [
  'If you subscribed through the Apple App Store or Google Play, cancel there instead of on the merchant\'s site.',
  'Export any files or projects you want to keep before your access ends.',
];

const MEAL_STEPS: readonly string[] = [
  'Look for a weekly cutoff date in your account. Skipping or cancelling after it may still trigger the next delivery and charge.',
  'Cancel or pause before that cutoff, then check that no upcoming orders are still scheduled.',
];

const CATEGORY_STEPS: Readonly<Record<string, readonly string[]>> = {
  fitness: [
    'Read your membership contract. Many gyms require written notice or a visit in person, and some require 30 days of notice.',
    'If the gym asks for a letter, send the email below by certified mail or email and keep a copy.',
  ],
  software: SOFTWARE_STEPS,
  'ai-tools': SOFTWARE_STEPS,
  creative: SOFTWARE_STEPS,
  music: [
    'Check where you are billed. If it is through Apple, Google Play, or a phone carrier, cancel there.',
    'Download or note down any playlists you want to keep before your access ends.',
  ],
  video: [
    'Check where you are billed. If it is through Apple, Google Play, or a bundle with another provider, cancel there.',
    'Many services let you keep watching until the end of the paid period.',
  ],
  'cloud-storage': [
    'Download or move your files to another place before the plan ends. Storage over the free limit may become read-only or be deleted.',
    'Confirm your backups and photo sync are pointed somewhere else.',
  ],
  vpn: [
    'Check your plan length. For annual plans, turn off auto-renew before the renewal date.',
    'Set up another VPN first if you rely on this one for work or travel.',
  ],
  news: [
    'Some publications only accept cancellations by phone or live chat, so have your account email ready.',
    'You may be offered a discounted rate. Decline it if you want to cancel.',
  ],
  'meal-kit': MEAL_STEPS,
  'food-drink': MEAL_STEPS,
};

export function getCancellationSteps(category: string): string[] {
  return [...GENERIC_STEPS, ...(CATEGORY_STEPS[category] ?? [])];
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function longDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${month} ${Number(match[3])}, ${match[1]}` : iso;
}

export function getCancellationEmail(
  merchant: string,
  lastChargedDate: string,
  today: Date = new Date(),
): string {
  const todayIso = today.toISOString().slice(0, 10);
  return [
    `Subject: Please cancel my ${merchant} subscription`,
    '',
    'Hello,',
    '',
    `I would like to cancel my ${merchant} subscription effective immediately.`,
    `My most recent charge was on ${longDate(lastChargedDate)}. Please do not bill me again.`,
    '',
    'Please confirm the cancellation in writing and let me know if a refund is due for any unused time.',
    '',
    'Thank you,',
    `[Your name and account email]`,
    '',
    `Sent on ${longDate(todayIso)}`,
  ].join('\n');
}
