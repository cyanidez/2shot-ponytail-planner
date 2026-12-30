import config from './childrensday2027-config.json';

export const { eventName, eventSubtitle, location, eventDates, rounds, schedule } = config;

// Darken a hex color, keeping its hue, until it is readable as text on the light theme
const MIN_CONTRAST = 5.5; // against white, leaving headroom for tinted backgrounds
const contrastOnWhite = (rgb) => {
  const [r, g, b] = rgb.map(v => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
};
const toReadable = (hex) => {
  let rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  while (contrastOnWhite(rgb) < MIN_CONTRAST) rgb = rgb.map(v => Math.floor(v * 0.97));
  return `#${rgb.map(v => v.toString(16).padStart(2, '0')).join('')}`;
};
const withReadableColor = (item) => ({ ...item, color: toReadable(item.color) });

export const members = config.members.map(withReadableColor);
export const activities = config.activities.map(withReadableColor);

export const getMemberById = (id) => members.find(m => m.id === id);
export const getActivityById = (id) => activities.find(a => a.id === id);

// Member photos are shared with the On Cloud 9 planner
export const getMemberImageUrl = (name) => `/images/oncloud9/${name.toLowerCase()}.webp`;

export const getSlotMembers = (actId, date, round) => schedule[actId]?.[date]?.[round] || [];

// Parse as local time so the weekday is right in every timezone
const toLocalDate = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const formatShortDate = (dateStr) =>
  toLocalDate(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const getDayName = (dateStr) =>
  ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][toLocalDate(dateStr).getDay()];

// Day colors follow the official schedule posters
export const getDateColor = (dateStr) =>
  ({ FRI: '#00699a', SAT: '#9400c0', SUN: '#b80000' })[getDayName(dateStr)];

export const formatRoundTime = (r) => `${r.start} - ${r.end}`;

export const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

// Tickets and coupons are totalled only from the activities that use them
export const getPassTotals = (entries) => [
  { cost: 'ticket', label: 'Tickets', emoji: '🎫' },
  { cost: 'coupon', label: 'Coupons', emoji: '🎟️' },
].map(pass => ({
  ...pass,
  activityNames: activities.filter(a => a.cost === pass.cost).map(a => a.name),
  ...getTotals(entries.filter(e => e.activity.cost === pass.cost)),
}));

const COST_LABELS = { ticket: '1 Ticket', coupon: '1 Coupon' };
export const getCostLabel = (activity) => COST_LABELS[activity.cost] || null;

// "+" marks a starting price: the real cost depends on what is bought
export const formatPrice = ({ price, priceFrom }) => `฿${price.toLocaleString('en-US')}${priceFrom ? '+' : ''}`;

export const PRICE_NOTES = [
  'ราคารวมเป็นการประมาณขั้นต่ำ เครื่องหมาย + คือราคาเริ่มต้น จ่ายจริงอาจสูงกว่านี้',
  ...activities.map(a =>
    `${a.name}: ${a.priceFrom ? 'เริ่มต้น ' : ''}${a.price} บาท/ครั้ง${a.cost === 'coupon' ? ' (ใช้คูปองจาก Merchandise)' : ''}`),
];

// plan key: activityId|date|round|memberId
export const planKey = (actId, date, round, memberId) => `${actId}|${date}|${round}|${memberId}`;

// Expand the saved plan into entries sorted by time, dropping any that no longer match the schedule
export const getPlanEntries = (plan) =>
  Object.entries(plan)
    .map(([key, count]) => {
      const [actId, date, round, memberId] = key.split('|');
      return {
        key, count, date,
        round: rounds.find(r => r.round === Number(round)),
        activity: getActivityById(actId),
        member: getMemberById(memberId),
        valid: getSlotMembers(actId, date, round).includes(memberId),
      };
    })
    .filter(e => e.valid && e.count > 0)
    .sort((a, b) =>
      a.date.localeCompare(b.date)
      || a.round.round - b.round.round
      || activities.indexOf(a.activity) - activities.indexOf(b.activity));

export const getTotals = (entries) => entries.reduce((t, e) => {
  t.count += e.count;
  if (e.activity.cost) t[e.activity.cost] += e.count;
  t.price += e.activity.price * e.count;
  t.priceFrom ||= Boolean(e.activity.priceFrom);
  return t;
}, { count: 0, ticket: 0, coupon: 0, price: 0, priceFrom: false });
