import { useState, useEffect } from 'react';
import ProjectSwitcher from '../components/ProjectSwitcher';
import {
  eventName, eventSubtitle, location, eventDates, rounds, members, activities,
  getMemberById, getActivityById, getMemberImageUrl, getSlotMembers,
  formatShortDate, getDayName, getDateColor, formatRoundTime, toMinutes,
  getCostLabel, formatPrice, PRICE_NOTES, planKey, getPlanEntries, getTotals, getPassTotals,
} from './data/childrensday2027-data';
import '../oncloud9/oncloud9.css';
import './childrensday2027.css';

const PLAN_KEY = 'childrensday2027_plan';
const FILTER_KEY = 'childrensday2027_filter_members';
const MAX_COUNT = 20;

const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

const formatTotals = (totals) =>
  `${formatPrice(totals)} · ${totals.count} ครั้ง · 🎫 ${totals.ticket} tickets · 🎟️ ${totals.coupon} coupons`;

export default function ChildrensDay2027App() {
  const [activeTab, setActiveTab] = useState('planner');
  const [plan, setPlan] = useState(() => load(PLAN_KEY, {}));
  const [filterIds, setFilterIds] = useState(() => load(FILTER_KEY, []));
  const [showFilter, setShowFilter] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [selection, setSelection] = useState(null); // { actId, date, round, memberId }

  useEffect(() => {
    const previous = document.title;
    document.title = 'Planner BNK48 Childrens Day 2027';
    return () => { document.title = previous; };
  }, []);
  useEffect(() => { localStorage.setItem(PLAN_KEY, JSON.stringify(plan)); }, [plan]);
  useEffect(() => { localStorage.setItem(FILTER_KEY, JSON.stringify(filterIds)); }, [filterIds]);

  const selectionKey = selection
    && planKey(selection.actId, selection.date, selection.round, selection.memberId);

  const saveCount = (count) => {
    setPlan(prev => {
      const next = { ...prev };
      if (count > 0) next[selectionKey] = count;
      else delete next[selectionKey];
      return next;
    });
    setSelection(null);
  };

  const clearAll = () => {
    setPlan({});
    setFilterIds([]);
    setShowClearConfirm(false);
  };

  const entries = getPlanEntries(plan);
  const totals = getTotals(entries);
  const isVisible = (id) => filterIds.length === 0 || filterIds.includes(id);
  const viewProps = { plan, isVisible, onSelect: setSelection };

  return (
    <div className="oc9-app cd27-app">
      <header className="oc9-header">
        <div className="oc9-header-inner">
          <div className="oc9-logo">
            <img className="cd27-logo" src="/images/childrensday2027/logo.webp" alt="" width="480" height="408" />
            <div>
              <div className="oc9-event-name">{eventName}</div>
              <div className="oc9-event-sub">{eventSubtitle} · Jan 8 – 10, 2027 · {location}</div>
            </div>
          </div>
          <div className="oc9-header-right">
            <ProjectSwitcher />
            <button className="oc9-clear-btn" onClick={() => setShowClearConfirm(true)}>🗑 Clear All</button>
          </div>
        </div>
      </header>

      {showClearConfirm && (
        <div className="oc9-overlay" onClick={() => setShowClearConfirm(false)}>
          <div className="oc9-modal oc9-confirm-modal" onClick={e => e.stopPropagation()}>
            <p>ยืนยันล้างแผนทั้งหมด?</p>
            <div className="oc9-confirm-btns">
              <button className="oc9-btn-danger" onClick={clearAll}>ล้างข้อมูล</button>
              <button className="oc9-btn-cancel" onClick={() => setShowClearConfirm(false)}>ยกเลิก</button>
            </div>
          </div>
        </div>
      )}

      {showFilter && (
        <FilterModal
          selected={filterIds}
          onConfirm={(ids) => { setFilterIds(ids); setShowFilter(false); }}
          onClose={() => setShowFilter(false)}
        />
      )}

      {selection && (
        <SelectionModal
          key={selectionKey}
          selection={selection}
          current={plan[selectionKey] || 0}
          onSave={saveCount}
          onClose={() => setSelection(null)}
        />
      )}

      <nav className="oc9-tabs">
        {[
          ['now', '🕐 NOW'],
          ['planner', '📅 Planner'],
          ['members', '👤 Members'],
          ['summary', '📊 Summary'],
        ].map(([id, label]) => (
          <button key={id} className={`oc9-tab ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)}>
            {label}
          </button>
        ))}
      </nav>

      <main className="oc9-main">
        {activeTab === 'now' && <NowView plan={plan} entries={entries} />}
        {activeTab === 'planner' && (
          <PlannerView {...viewProps} filterCount={filterIds.length} onOpenFilter={() => setShowFilter(true)} />
        )}
        {activeTab === 'members' && <MembersView {...viewProps} />}
        {activeTab === 'summary' && <SummaryView entries={entries} totals={totals} />}
      </main>

      <footer className="oc9-footer">
        <p>Made for BNK48 fans · แผนนี้ทำเพื่อวางแผน ไม่ใช่ข้อมูลทางการ</p>
        {totals.count > 0 && <div className="oc9-footer-ticker">{formatTotals(totals)}</div>}
      </footer>
    </div>
  );
}

function MemberAvatar({ member, large = false }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className={`oc9-member-initial ${large ? 'large' : ''}`} style={{ background: member.color }}>
        {member.name[0]}
      </div>
    );
  }
  return <img src={getMemberImageUrl(member.name)} alt={member.name} onError={() => setFailed(true)} />;
}

function RoundLabel({ round }) {
  return (
    <>
      <span className="cd27-round">รอบ {round.round}</span>
      <span className="cd27-time">{formatRoundTime(round)}</span>
    </>
  );
}

// ─── Planner ──────────────────────────────────────────────────────────────────

function PlannerView({ plan, isVisible, onSelect, filterCount, onOpenFilter }) {
  const [mode, setMode] = useState('activity'); // 'activity' | 'timeline'
  const [activeDate, setActiveDate] = useState('all');
  const [activeActId, setActiveActId] = useState(null);

  const changeMode = (next) => {
    setMode(next);
    if (next === 'timeline' && activeDate === 'all') setActiveDate(eventDates[0]);
  };

  const dates = activeDate === 'all' ? eventDates : [activeDate];
  const shownActivities = activeActId ? activities.filter(a => a.id === activeActId) : activities;

  return (
    <div className="oc9-planner">
      <div className="oc9-mode-toggle-row">
        <button className={`oc9-mode-btn ${mode === 'activity' ? 'active' : ''}`} onClick={() => changeMode('activity')}>📋 ดูตามกิจกรรม</button>
        <button className={`oc9-mode-btn ${mode === 'timeline' ? 'active' : ''}`} onClick={() => changeMode('timeline')}>🗓 ดูตามเวลา</button>
      </div>

      <div className="oc9-planner-topbar">
        <div className="oc9-date-tabs">
          {mode === 'activity' && (
            <button
              className={`oc9-date-tab ${activeDate === 'all' ? 'active' : ''}`}
              style={{ '--dc': '#6d28d9' }}
              onClick={() => setActiveDate('all')}
            >
              <span className="oc9-date-day">ALL</span>
              <span className="oc9-date-num">ทุกวัน</span>
            </button>
          )}
          {eventDates.map(d => (
            <button
              key={d}
              className={`oc9-date-tab ${activeDate === d ? 'active' : ''}`}
              style={{ '--dc': getDateColor(d) }}
              onClick={() => setActiveDate(d)}
            >
              <span className="oc9-date-day">{getDayName(d)}</span>
              <span className="oc9-date-num">{formatShortDate(d)}</span>
            </button>
          ))}
        </div>
        <button className={`oc9-filter-toggle ${filterCount > 0 ? 'active' : ''}`} onClick={onOpenFilter}>
          🔍 {filterCount > 0 ? `${filterCount} คน` : <span>Filter by<br />member</span>}
        </button>
      </div>

      <div className="cd27-notice">
        ⚠️ ปิดรับแถวก่อนหมดเวลา 15 นาที · ไม่อนุญาตให้ต่อแถวแทนกัน · ออกจากแถวถือว่าสละสิทธิ์
      </div>

      {mode === 'timeline' ? (
        <TimelineTable date={activeDate} plan={plan} isVisible={isVisible} onSelect={onSelect} />
      ) : (
        <>
          <div className="oc9-act-filter-bar">
            {[{ id: null, emoji: '🏫', name: 'ทั้งหมด' }, ...activities].map(act => (
              <button
                key={act.id ?? 'all'}
                className={`oc9-act-filter-btn ${activeActId === act.id ? 'active' : ''}`}
                style={act.color && { '--act-fc': act.color }}
                onClick={() => setActiveActId(act.id)}
                title={act.name}
              >
                <span className="oc9-act-filter-emoji">{act.emoji}</span>
                <span className="oc9-act-filter-label">{act.name}</span>
              </button>
            ))}
          </div>
          {dates.map(date => (
            <div key={date}>
              {activeDate === 'all' && (
                <div className="oc9-date-section-header" style={{ '--dc': getDateColor(date) }}>
                  <span className="oc9-date-section-day">{getDayName(date)}</span>
                  <span className="oc9-date-section-num">{formatShortDate(date)}</span>
                </div>
              )}
              {shownActivities.map(act => (
                <ActivityTable key={act.id} activity={act} date={date} plan={plan} isVisible={isVisible} onSelect={onSelect} />
              ))}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function ActivityTable({ activity, date, plan, isVisible, onSelect }) {
  const [collapsed, setCollapsed] = useState(false);
  const plannedCount = Object.keys(plan).filter(k => k.startsWith(`${activity.id}|${date}|`)).length;
  const costLabel = getCostLabel(activity);

  return (
    <div className="oc9-activity-block" style={{ '--act-color': activity.color }}>
      <div className="oc9-activity-header" onClick={() => setCollapsed(c => !c)}>
        <div className="oc9-activity-title">
          <span className="oc9-activity-emoji">{activity.emoji}</span>
          <span className="oc9-activity-name">{activity.name}</span>
          {activity.nameEn && <span className="oc9-activity-name-en">{activity.nameEn}</span>}
        </div>
        <div className="oc9-activity-meta">
          {costLabel && <span className="oc9-ticket-badge">{costLabel}</span>}
          {plannedCount > 0 && <span className="oc9-planned-badge">+{plannedCount}</span>}
          <span className="oc9-collapse-icon">{collapsed ? '▼' : '▲'}</span>
        </div>
      </div>
      {!collapsed && (
        <div className="oc9-schedule-scroll">
          {activity.cost === 'coupon' && (
            <div className="oc9-activity-desc" style={{ paddingTop: 8 }}>ใช้คูปองที่ได้จาก Merchandise</div>
          )}
          <table className="oc9-schedule-table">
            <tbody>
              {rounds.map(r => (
                <tr key={r.round}>
                  <td className="oc9-slot-cell"><RoundLabel round={r} /></td>
                  {getSlotMembers(activity.id, date, r.round).map(memberId => {
                    const member = getMemberById(memberId);
                    const count = plan[planKey(activity.id, date, r.round, memberId)] || 0;
                    return (
                      <td key={memberId} className="oc9-station-cell">
                        <div
                          className={`oc9-member-cell ${count ? 'planned' : ''} ${isVisible(memberId) ? '' : 'dimmed'}`}
                          style={{ '--mc': member.color }}
                          onClick={() => onSelect({ actId: activity.id, date, round: r.round, memberId })}
                        >
                          <div className="oc9-member-photo">
                            <MemberAvatar member={member} />
                            {count > 0 && <span className="oc9-count-badge">×{count}</span>}
                          </div>
                          <div className="oc9-member-label" style={{ color: member.color }}>{member.name}</div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TimelineTable({ date, plan, isVisible, onSelect }) {
  return (
    <div className="oc9-timeline">
      <div className="oc9-tl-hint">แตะชื่อ Member เพื่อเลือกรอบที่จะเข้า</div>
      <div className="oc9-timeline-scroll">
        <table className="oc9-tl-table">
          <thead>
            <tr>
              <th className="oc9-tl-th-time"></th>
              {activities.map(act => (
                <th key={act.id} className="oc9-tl-th-act" style={{ '--act-fc': act.color }}>
                  <span className="oc9-tl-act-emoji">{act.emoji}</span>
                  <span className="oc9-tl-act-name">{act.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rounds.map(r => (
              <tr key={r.round}>
                <td className="oc9-tl-td-time"><RoundLabel round={r} /></td>
                {activities.map(act => (
                  <td key={act.id} className="oc9-tl-td-cell">
                    {getSlotMembers(act.id, date, r.round).map(memberId => {
                      const member = getMemberById(memberId);
                      const count = plan[planKey(act.id, date, r.round, memberId)] || 0;
                      return (
                        <div
                          key={memberId}
                          className={`oc9-tl-member ${count ? 'planned' : ''} ${isVisible(memberId) ? '' : 'dimmed'}`}
                          style={{ '--mc': member.color }}
                          onClick={() => onSelect({ actId: act.id, date, round: r.round, memberId })}
                        >
                          {member.name}
                          {count > 0 && <span className="oc9-tl-badge">×{count}</span>}
                        </div>
                      );
                    })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Modals ───────────────────────────────────────────────────────────────────

function FilterModal({ selected, onConfirm, onClose }) {
  const [temp, setTemp] = useState(selected);
  const [search, setSearch] = useState('');

  const toggle = (id) => setTemp(prev =>
    prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const matches = members.filter(m => m.name.toLowerCase().includes(search.trim().toLowerCase()));
  const generations = [...new Set(matches.map(m => m.generation))].sort();

  return (
    <div className="oc9-overlay" onClick={onClose}>
      <div className="oc9-filter-modal" onClick={e => e.stopPropagation()}>
        <div className="oc9-modal-header">
          <span>กรองสมาชิก</span>
          <button className="oc9-modal-close" aria-label="ปิด" onClick={onClose}>×</button>
        </div>
        <div className="oc9-filter-modal-search">
          <input
            className="oc9-search-input"
            placeholder="ค้นหาชื่อ..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            autoFocus
          />
        </div>
        <div className="oc9-filter-modal-actions">
          <button className="oc9-filter-action-btn" onClick={() => setTemp(members.map(m => m.id))}>เลือกทั้งหมด</button>
          <button className="oc9-filter-action-btn" onClick={() => setTemp([])}>ล้างทั้งหมด</button>
        </div>
        <div className="oc9-filter-modal-body">
          {generations.map(gen => (
            <div key={gen} className="oc9-filter-group-section">
              <div className="oc9-filter-group-label">BNK48 Gen {gen}</div>
              <div className="oc9-filter-chips">
                {matches.filter(m => m.generation === gen).map(m => (
                  <button
                    key={m.id}
                    className={`oc9-member-chip ${temp.includes(m.id) ? 'selected' : ''}`}
                    style={{ '--mc': m.color }}
                    onClick={() => toggle(m.id)}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="oc9-modal-footer">
          <span className="oc9-filter-count">{temp.length === 0 ? 'แสดงทุกคน' : `เลือก ${temp.length} คน`}</span>
          <button className="oc9-btn-confirm" onClick={() => onConfirm(temp)}>ยืนยัน</button>
        </div>
      </div>
    </div>
  );
}

function SelectionModal({ selection, current, onSave, onClose }) {
  const [count, setCount] = useState(current || 1);
  const member = getMemberById(selection.memberId);
  const activity = getActivityById(selection.actId);
  const round = rounds.find(r => r.round === selection.round);
  const costLabel = getCostLabel(activity);

  return (
    <div className="oc9-overlay" onClick={onClose}>
      <div className="oc9-modal" onClick={e => e.stopPropagation()}>
        <div className="oc9-modal-header">
          <span style={{ color: member.color }}>{member.name}</span>
          <button className="oc9-modal-close" aria-label="ปิด" onClick={onClose}>×</button>
        </div>
        <div className="oc9-modal-body">
          <div className="oc9-modal-photo"><MemberAvatar member={member} large /></div>
          <div className="oc9-modal-info">
            <div className="oc9-modal-act">{activity.emoji} {activity.name}</div>
            <div className="oc9-modal-slot">
              {getDayName(selection.date)} {formatShortDate(selection.date)} · รอบ {round.round} · {formatRoundTime(round)}
            </div>
            <div className="oc9-modal-slot">ปิดรับแถว {round.close}</div>
            <div className="oc9-modal-price">
              {[costLabel, activity.price > 0 && formatPrice(activity)].filter(Boolean).join(' · ')} /ครั้ง
            </div>
          </div>
          <div className="oc9-counter">
            <button className="oc9-cnt-btn" aria-label="ลด" onClick={() => setCount(c => Math.max(0, c - 1))}>−</button>
            <input
              className="oc9-cnt-input"
              inputMode="numeric"
              aria-label="จำนวนครั้ง"
              value={count}
              onChange={e => {
                const value = Number(e.target.value);
                if (Number.isInteger(value) && value >= 0 && value <= MAX_COUNT) setCount(value);
              }}
            />
            <button className="oc9-cnt-btn" aria-label="เพิ่ม" onClick={() => setCount(c => Math.min(MAX_COUNT, c + 1))}>+</button>
          </div>
        </div>
        <div className="oc9-modal-footer">
          <button className="oc9-btn-confirm" onClick={() => onSave(count)}>ยืนยัน</button>
          {current > 0 && <button className="oc9-btn-remove" onClick={() => onSave(0)}>ลบออก</button>}
        </div>
      </div>
    </div>
  );
}

// ─── Now ──────────────────────────────────────────────────────────────────────

function NowView({ plan, entries }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const pad = n => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const isEventDay = eventDates.includes(today);
  const current = isEventDay && rounds.find(r => minutes >= toMinutes(r.start) && minutes < toMinutes(r.end));
  const next = isEventDay && rounds.find(r => toMinutes(r.start) > minutes);
  const planned = current ? entries.filter(e => e.date === today && e.round === current) : [];

  return (
    <div className="oc9-happening">
      <div className="oc9-clock-bar">
        <span className="oc9-clock">{pad(now.getHours())}:{pad(now.getMinutes())}</span>
        <span className="oc9-clock-label">เวลาปัจจุบัน</span>
      </div>

      {!isEventDay && (
        <div className="oc9-happening-empty">
          <div className="oc9-empty-icon">📅</div>
          <p>วันนี้ไม่ใช่วันงาน</p>
          <p className="oc9-empty-sub">งานจัดวันที่ 8 – 10 ม.ค. 2570 · {location}</p>
        </div>
      )}

      {isEventDay && !current && (
        <div className="oc9-happening-empty">
          <div className="oc9-empty-icon">⏳</div>
          <p>{next ? 'ยังไม่ถึงเวลากิจกรรม' : 'กิจกรรมวันนี้จบแล้ว'}</p>
          {next && <p className="oc9-empty-sub">รอบต่อไป: รอบ {next.round} · {formatRoundTime(next)}</p>}
        </div>
      )}

      {current && (
        <div className="oc9-happening-slot">
          <div className="oc9-happening-slot-header">
            <span className="oc9-live-badge">● LIVE</span>
            <span className="oc9-slot-time">รอบ {current.round} · {formatRoundTime(current)}</span>
          </div>
          <div className="cd27-notice">
            {minutes < toMinutes(current.close) ? `ปิดรับแถวเวลา ${current.close}` : 'ปิดรับแถวรอบนี้แล้ว'}
          </div>
          {planned.length === 0 ? (
            <p className="oc9-no-plan">ไม่มีแผนในรอบนี้</p>
          ) : (
            <div className="oc9-happening-items">
              {planned.map(e => (
                <div key={e.key} className="oc9-happening-card" style={{ borderColor: e.member.color }}>
                  <div className="oc9-happening-member" style={{ color: e.member.color }}>{e.member.name}</div>
                  <div className="oc9-happening-meta">{e.activity.emoji} {e.activity.name}</div>
                  <div className="oc9-happening-count">×{e.count}</div>
                </div>
              ))}
            </div>
          )}
          <div className="oc9-happening-all-acts">
            <div className="oc9-happening-all-title">กิจกรรมทั้งหมดในรอบนี้:</div>
            {activities.map(act => (
              <div key={act.id} className="oc9-happening-act-row">
                <span className="oc9-happening-act-name" style={{ color: act.color }}>{act.name}</span>
                <div className="oc9-happening-stations">
                  {getSlotMembers(act.id, today, current.round).map(id => {
                    const member = getMemberById(id);
                    const isPlanned = plan[planKey(act.id, today, current.round, id)];
                    return (
                      <span key={id} className={`oc9-station-chip ${isPlanned ? 'planned' : ''}`} style={{ color: member.color }}>
                        {member.name}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Members ──────────────────────────────────────────────────────────────────

function MembersView({ plan, isVisible, onSelect }) {
  const [search, setSearch] = useState('');
  const matches = members
    .filter(m => m.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="oc9-ms-wrap">
      <div className="oc9-ms-toolbar">
        <input className="oc9-ms-search" placeholder="ค้นหาชื่อ..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div className="oc9-ms-list">
        {matches.map(m => (
          <MemberCard key={m.id} member={m} plan={plan} dimmed={!isVisible(m.id)} onSelect={onSelect} />
        ))}
      </div>
    </div>
  );
}

function MemberCard({ member, plan, dimmed, onSelect }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`oc9-ms-card ${dimmed ? 'oc9-ms-card--dimmed' : ''}`} style={{ '--mc': member.color }}>
      <div className="oc9-ms-card-header" onClick={() => setOpen(o => !o)}>
        <div className="oc9-ms-card-left">
          <div className="oc9-ms-photo"><MemberAvatar member={member} /></div>
          <div>
            <div className="oc9-ms-name" style={{ color: member.color }}>{member.name}</div>
            <div className="oc9-ms-gen">BNK48 Gen {member.generation}</div>
          </div>
        </div>
        <span className="oc9-collapse-icon">{open ? '▲' : '▼'}</span>
      </div>
      {open && (
        <div className="oc9-ms-body">
          {eventDates.map(date => {
            const slots = rounds.flatMap(r => activities
              .filter(act => getSlotMembers(act.id, date, r.round).includes(member.id))
              .map(act => ({ r, act })));
            return (
              <div key={date} className="oc9-ms-day">
                <div className="oc9-ms-day-label" style={{ color: getDateColor(date) }}>
                  {getDayName(date)} · {formatShortDate(date)}
                </div>
                {slots.length === 0 && <div className="oc9-ms-empty">ไม่มีกิจกรรม</div>}
                <div className="oc9-ms-slots">
                  {slots.map(({ r, act }) => {
                    const count = plan[planKey(act.id, date, r.round, member.id)] || 0;
                    return (
                      <div
                        key={r.round}
                        className={`oc9-ms-slot-row ${count ? 'planned' : ''}`}
                        style={{ '--act-color': act.color }}
                        onClick={() => onSelect({ actId: act.id, date, round: r.round, memberId: member.id })}
                      >
                        <span className="oc9-ms-slot-time"><RoundLabel round={r} /></span>
                        <span className="oc9-ms-slot-act">{act.emoji} {act.name}</span>
                        <span className="oc9-ms-slot-count">{count ? `×${count}` : '+ plan'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Summary ──────────────────────────────────────────────────────────────────

// Group sorted entries into [{ date, rounds: [{ round, entries }] }]
const groupByDateAndRound = (entries) => eventDates
  .map(date => ({
    date,
    rounds: rounds
      .map(round => ({ round, entries: entries.filter(e => e.date === date && e.round === round) }))
      .filter(g => g.entries.length > 0),
  }))
  .filter(g => g.rounds.length > 0);

// One row per member: activities merged across rounds, plus the member's total
const groupByMember = (entries) => members
  .map(member => {
    const own = entries.filter(e => e.member === member);
    const items = activities
      .map(activity => ({ activity, count: getTotals(own.filter(e => e.activity === activity)).count }))
      .filter(item => item.count > 0);
    return { member, items, ...getTotals(own) };
  })
  .filter(m => m.count > 0)
  .sort((a, b) => b.count - a.count);

const buildPlanLines = (entries) => groupByDateAndRound(entries).flatMap(day => [
  { text: `${getDayName(day.date)}  ${formatShortDate(day.date)}  ·  ${formatPrice(getTotals(day.rounds.flatMap(g => g.entries)))}`, size: 15, bold: true, color: getDateColor(day.date), gap: 12 },
  ...day.rounds.flatMap(({ round, entries: items }) => [
    { text: `รอบ ${round.round}  ${formatRoundTime(round)}`, size: 11, color: '#665d7a', x: 10, gap: 4 },
    ...items.map(e => ({
      text: `${e.activity.emoji} ${e.activity.name} — ${e.member.name} ×${e.count}`, size: 13, color: '#2b2140', x: 20,
    })),
  ]),
]);

const buildMemberLines = (entries) => groupByMember(entries).flatMap(({ member, items, ...totals }) => [
  { text: member.name, right: formatPrice(totals), size: 15, bold: true, color: member.color, gap: 10 },
  ...items.map(({ activity, count }) => ({
    text: `${activity.emoji} ${activity.name} ×${count}`, size: 13, color: '#2b2140', x: 10,
  })),
]);

// Canvas does not wait for web fonts, so load Kanit first; give up after 3s and use a fallback font
const loadImageFonts = () => Promise.race([
  Promise.all([400, 700].map(weight => document.fonts.load(`${weight} 16px Kanit`, 'กA฿'))).catch(() => {}),
  new Promise(resolve => setTimeout(resolve, 3000)),
]);

function renderSummaryImage(entries, bodyLines) {
  const totals = getTotals(entries);
  const lines = [
    { text: eventName, size: 20, bold: true, color: '#2b2140' },
    { text: `${eventSubtitle} · Jan 8 – 10, 2027`, size: 12, color: '#665d7a' },
    { text: `รวม ${formatPrice(totals)} · ${totals.count} ครั้ง`, size: 14, bold: true, color: '#6d28d9' },
    ...getPassTotals(entries).map(p => ({
      text: `${p.emoji} ${p.label} ${p.count} ใบ · ${formatPrice(p)}  (${p.activityNames.join(' + ')})`, size: 11, color: '#2b2140',
    })),
    ...bodyLines,
  ];
  PRICE_NOTES.forEach((note, i) => lines.push({ text: `* ${note}`, size: 10, color: '#665d7a', gap: i === 0 ? 14 : 0 }));

  const scale = 2;
  const width = 390;
  const pad = 18;
  const lineHeight = l => l.size + 9 + (l.gap || 0);
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = (pad * 2 + lines.reduce((h, l) => h + lineHeight(l), 0)) * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let y = pad;
  lines.forEach(l => {
    y += lineHeight(l);
    ctx.font = `${l.bold ? 700 : 400} ${l.size}px Kanit, 'Noto Sans Thai', sans-serif`;
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, pad + (l.x || 0), y - 6, width - pad * 2 - (l.x || 0));
    if (l.right) {
      ctx.fillStyle = '#0b6b45';
      ctx.fillText(l.right, width - pad - ctx.measureText(l.right).width, y - 6);
    }
  });
  return canvas.toDataURL('image/png');
}

function SummaryView({ entries, totals }) {
  const [image, setImage] = useState(null); // { title, fileName, url }

  if (entries.length === 0) {
    return (
      <div className="oc9-summary-empty">
        <div className="oc9-empty-icon">📋</div>
        <p>ยังไม่มีแผน</p>
        <p className="oc9-empty-sub">ไปที่ Planner เพื่อเลือกกิจกรรม</p>
      </div>
    );
  }

  const openImage = async (title, fileName, bodyLines) => {
    await loadImageFonts();
    setImage({ title, fileName, url: renderSummaryImage(entries, bodyLines) });
  };
  const openPlanImage = () => openImage('สรุปแผน', 'childrensday2027-plan.png', buildPlanLines(entries));
  const openMemberImage = () => openImage('สรุปต่อเมมเบอร์', 'childrensday2027-members.png', buildMemberLines(entries));

  return (
    <div className="oc9-summary">
      <button className="oc9-download-btn" onClick={openPlanImage}>
        📥 บันทึกสรุปแผนเป็นรูป
      </button>

      {image && (
        <div className="oc9-overlay" onClick={() => setImage(null)}>
          <div className="oc9-modal" onClick={e => e.stopPropagation()}>
            <div className="oc9-modal-header">
              <span>{image.title}</span>
              <button className="oc9-modal-close" aria-label="ปิด" onClick={() => setImage(null)}>×</button>
            </div>
            <img src={image.url} alt={image.title} style={{ width: '100%', display: 'block' }} />
            <div className="oc9-modal-footer">
              <a className="oc9-btn-confirm" style={{ textAlign: 'center', textDecoration: 'none' }} href={image.url} download={image.fileName}>
                ดาวน์โหลด
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="oc9-summary-totals">
        {[['ราคารวม (ประมาณ)', formatPrice(totals)], ['ทั้งหมด', `${totals.count} ครั้ง`]].map(([label, value]) => (
          <div key={label} className="oc9-total-item">
            <span className="oc9-total-label">{label}</span>
            <span className="oc9-total-value">{value}</span>
          </div>
        ))}
        {getPassTotals(entries).map(p => (
          <div key={p.cost} className="oc9-total-item">
            <span className="oc9-total-label">{p.label}</span>
            <span className="oc9-total-value">{p.emoji} {p.count} ใบ</span>
            <span className="oc9-day-cost">{formatPrice(p)}</span>
            <span className="oc9-total-label">จาก {p.activityNames.join(' + ')}</span>
          </div>
        ))}
      </div>

      <div className="cd27-price-note">
        <strong>หมายเหตุเรื่องราคา</strong>
        <ul>{PRICE_NOTES.map(note => <li key={note}>{note}</li>)}</ul>
      </div>

      {groupByDateAndRound(entries).map(day => (
        <div key={day.date} className="oc9-summary-day">
          <div className="oc9-summary-day-header" style={{ '--dc': getDateColor(day.date) }}>
            <span>{getDayName(day.date)} · {formatShortDate(day.date)}</span>
            <span className="oc9-day-cost">{formatPrice(getTotals(day.rounds.flatMap(g => g.entries)))}</span>
          </div>
          {day.rounds.map(({ round, entries: items }) => (
            <div key={round.round} className="oc9-summary-slot-group">
              <div className="oc9-summary-slot-header">
                <span className="oc9-summary-slot-time">รอบ {round.round} · {formatRoundTime(round)}</span>
              </div>
              {activities.filter(act => items.some(e => e.activity === act)).map(act => (
                <div key={act.id} className="oc9-summary-act-row" style={{ '--act-color': act.color }}>
                  <span className="oc9-summary-act-name">{act.emoji} {act.name}</span>
                  <div className="oc9-summary-members">
                    {items.filter(e => e.activity === act).map(e => (
                      <span key={e.key} className="oc9-summary-member-chip" style={{ '--mc': e.member.color }}>
                        <span style={{ color: e.member.color }}>{e.member.name}</span>
                        <span className="oc9-summary-chip-count">×{e.count}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}

      <div className="oc9-summary-day">
        <div className="oc9-summary-day-header">
          <span>สรุปต่อเมมเบอร์</span>
          <button className="cd27-save-btn" onClick={openMemberImage}>📥 บันทึกเป็นรูป</button>
        </div>
        {groupByMember(entries).map(({ member, items, price, priceFrom }) => (
          <div key={member.id} className="oc9-mb-row oc9-mb-row-header">
            <div className="oc9-mb-row-left">
              <div className="oc9-ms-photo"><MemberAvatar member={member} /></div>
              <div>
                <div className="oc9-mb-name" style={{ color: member.color }}>{member.name}</div>
                <div className="cd27-mb-acts">
                  {items.map(({ activity, count }) => (
                    <span key={activity.id}>{activity.emoji} {activity.name} ×{count}</span>
                  ))}
                </div>
              </div>
            </div>
            <span className="oc9-mb-cost">{formatPrice({ price, priceFrom })}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
