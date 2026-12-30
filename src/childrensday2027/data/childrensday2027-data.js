import config from './childrensday2027-config.json';

export const {
  eventName, eventSubtitle, location, eventDates, rounds, members, activities, schedule,
} = config;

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
  ({ FRI: '#22b8e6', SAT: '#c65cff', SUN: '#ff5c5c' })[getDayName(dateStr)];

export const formatRoundTime = (r) => `${r.start} - ${r.end}`;

export const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

const COST_LABELS = { ticket: '1 Ticket', coupon: '1 Coupon' };
export const getCostLabel = (activity) => COST_LABELS[activity.cost] || null;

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
  return t;
}, { count: 0, ticket: 0, coupon: 0 });
