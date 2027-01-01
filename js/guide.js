// Field-guide content builders: species dossier, ballistics tables, weapon glyphs.
import { SPECIES_LIST, CATEGORY_COLORS } from './species.js';
import { WEAPONS, WEAPON_ORDER } from './weapons.js';
import { clamp, lerp } from './utils.js';

export function weaponIcon(id) {
  if (id === 'ridgeline' || id === 'bruin') {
    const heavy = id === 'bruin';
    return `<svg viewBox="0 0 64 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 15.5 13 12l17-1.2h8l3-2.4h8l1 3.2 8 .6v2.2l-8 .5-1 2.8h-7l-3-2.1-12 .7-5 4.2-3.8-.7 2.2-4.3-7.5 1.2Z" fill="currentColor" fill-opacity=".16"/>
      <path d="M19 10.8h2v3.4h-2zM17.5 9.2v6.6M23 9.2v6.6M19.5 8h19M18 8h2.4M37.6 8h2.4${heavy ? 'M26 10h7v2h-7z' : ''}"/>
      <circle cx="24.2" cy="9.3" r="1.05" fill="currentColor" stroke="none"/><circle cx="34.7" cy="9.3" r="1.05" fill="currentColor" stroke="none"/>
      <path d="M47 11.5c1.5-2.6 5-2.6 6.6 0" stroke-width="1.2"/>
    </svg>`;
  }
  if (id === 'whisper') {
    return `<svg viewBox="0 0 64 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 4c8 7 7 12 7 17M53 4c-8 7-7 12-7 17" />
      <path d="M16 21c-1 2-2 3-4 4M46 21c1 2 2 3 4 4" stroke-width="1.2"/>
      <path d="M29 4v20M26 6l3 18 3-18M26 7l-4-3M36 7l4-3" stroke-width="1.2"/>
      <path d="M33 10h17M50 10l-4-2.4M50 10l-4 2.4" stroke-width="1.3"/>
      <path d="M9 4 3 7M53 4l6 3" stroke-width="1.2"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 64 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 16.5 14 13.2l16-.8 2.5-2 18-.6 1 2.4 7 .6v2l-7 .5-1 2.5-19 .6-3 4.6-4-.8 2.2-4.6-15 1Z" fill="currentColor" fill-opacity=".16"/>
    <path d="M26 11.2v6.6M37 10.8v6.6M37.5 8.4h10M29 19l-1 2h6M12 15.5c3-1.8 5.2-1.8 7 0" stroke-width="1.3"/>
  </svg>`;
}

export function buildLoadoutCards(selected = 'ridgeline') {
  return WEAPON_ORDER.map(id => {
    const w = WEAPONS[id];
    const bars = Object.entries(w.stats).map(([k, v]) => `<i style="--v:${clamp(v, 4, 100)}%" title="${k} ${v}"></i>`).join('');
    return `<button class="loadout-card${id === selected ? ' active' : ''}" data-weapon="${id}" aria-pressed="${id === selected}">
      <span class="lc-slot">${w.slot}</span>
      <span class="lc-icon">${weaponIcon(id)}</span>
      <span class="lc-name">${w.short}</span>
      <span class="lc-type">${w.type}</span>
      <span class="lc-stats">${bars}</span>
    </button>`;
  }).join('');
}

export function buildWeaponSlots(selected = 'ridgeline') {
  return WEAPON_ORDER.map(id => {
    const w = WEAPONS[id];
    return `<div class="wslot${id === selected ? ' active' : ''}" data-wslot="${id}"><i>${w.slot}</i><span class="ws-name"></span></div>`;
  }).join('');
}

// Simple vacuum-trajectory approximation, shared with the in-scope readouts.
export function dropAt(weapon, dist) {
  const v = weapon.muzzleVelocity;
  const g = 9.81 * (weapon.gravityScale ?? 1);
  // angle above line of sight that crosses zero at the weapon's zero distance
  const ang = g * weapon.zero / (2 * v * v);
  const t = dist / (Math.max(20, v) * Math.cos(ang));
  if (weapon.arrow) return 0.5 * g * t * t - Math.tan(ang) * dist;
  // include a mild velocity decay from drag at mid-range
  const decay = Math.exp(-(weapon.drag ?? 0.04) * t * 1.9);
  const te = dist / (v * (0.55 + 0.45 * decay) * Math.cos(ang));
  return 0.5 * g * te * te - Math.tan(ang) * dist;
}
export function windDriftAt(weapon, dist, windSpeed = 3.4) {
  const t = dist / Math.max(20, weapon.muzzleVelocity);
  const k = weapon.arrow ? 0.5 : 0.28;
  return 0.5 * (windSpeed || 3.4) * (weapon.windFactor ?? 1) * k * t * t * (weapon.arrow ? 1 : 3.0);
}
export function energyAt(weapon, dist) {
  if (!weapon.mass) return 0;
  const t = dist / weapon.muzzleVelocity;
  const v = weapon.muzzleVelocity * Math.exp(-(weapon.drag ?? 0.04) * t * 2.2);
  return 0.5 * weapon.mass * v * v;
}

const MASS = { ridgeline: 0.00972, bruin: 0.01944, whisper: 0.0081, marshland: 0.0021 };

export function ballisticsHTML() {
  const rows = WEAPON_ORDER.map(id => {
    const w = WEAPONS[id]; w.mass = MASS[id];
    const d200 = dropAt(w, 200), d300 = dropAt(w, 300);
    const drift = windDriftAt(w, 200, 3.4);
    const e0 = energyAt(w, 0), e200 = energyAt(w, 200);
    const dropStr = d => `${(d * 100).toFixed(d < 0 ? 0 : 0)} cm`;
    return `<tr>
      <td>${w.name}<br><em>${w.type}</em></td>
      <td>${w.muzzleVelocity} m/s</td>
      <td>${w.zero} m</td>
      <td>${dropStr(dropAt(w, 100))} / ${dropStr(d200)} / ${dropStr(d300)}</td>
      <td>${(drift * 100).toFixed(0)} cm</td>
      <td>${e0 ? Math.round(e0) + ' J' : '—'}${e200 ? ' <em>/ ' + Math.round(e200) + ' J</em>' : ''}</td>
      <td>${w.pellets > 1 ? w.pellets + ' pellets' : w.arrow ? 'single broadhead' : 'single projectile'}</td>
    </tr>`;
  }).join('');
  const cards = WEAPON_ORDER.map(id => {
    const w = WEAPONS[id];
    const stats = Object.entries(w.stats).map(([k, v]) => `<div class="sd-stat"><span>${k}<b>${v}</b></span><div class="bar"><i style="width:${v}%"></i></div></div>`).join('');
    return `<div class="ball-card">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
        <div><h3>${w.name}</h3><span class="btype">${w.type} · slot ${w.slot}</span></div>
        <span style="width:74px;color:var(--gold-2);flex:0 0 auto">${weaponIcon(id)}</span>
      </div>
      <p>${w.desc}</p>
      <div class="ball-stats">
        <div class="ball-stat"><span>Muzzle</span><b>${w.muzzleVelocity} m/s</b></div>
        <div class="ball-stat"><span>Zero</span><b>${w.zero} m</b></div>
        <div class="ball-stat"><span>Capacity</span><b>${w.magSize} rds</b></div>
        <div class="ball-stat"><span>Noise</span><b>${w.noise} m</b></div>
      </div>
      <div class="sd-stats" style="margin-top:11px">${stats}</div>
    </div>`;
  }).join('');
  return `<div class="ballistics-wrap">
    <div class="ballistics-intro">
      <p>All four arms are simulated with bullet drop, drag, wind drift and travel time. Scope and bow sights are zeroed at ${WEAPONS.ridgeline.zero}–${WEAPONS.whisper.zero} m depending on the weapon: hold low on distant game, or use the lower hash marks of the duplex reticle.</p>
    </div>
    <div class="ball-grid">${cards}</div>
    <div class="ball-table-wrap">
      <table class="ball-table">
        <thead><tr><th>Arm</th><th>Muzzle velocity</th><th>Zero</th><th>Drop @ 100 / 200 / 300 m</th><th>Drift @ 200 m<em style="display:block;font-weight:600;letter-spacing:.08em;text-transform:none;color:var(--muted)">full-value 3.4 m/s wind</em></th><th>Energy muzzle / 200 m</th><th>Projectile</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="ball-note"><b>How to read it:</b> drop is measured below the line of sight with the rifle zeroed as shown. Arrows arc sharply — at 60 m a full-power recurve arrow falls more than a metre unless you hold high. Shotgun pellets shed energy quickly, so let birds come inside 35 m. Wind drift is shown for a full-value breeze; a crossing breeze pushes bullets and arrows sideways in the direction it blows. Use the wind ribbon at the top of the HUD to judge the angle.</div>
  </div>`;
}

export function speciesCardsHTML(records = {}) {
  return SPECIES_LIST.map(def => {
    const rec = records[def.id];
    return `<button class="species-card" data-species="${def.id}" style="--cat:${CATEGORY_COLORS[def.category] || '#e7b15a'}">
      <span class="sc-initial">${def.name.charAt(0)}</span>
      <span class="sc-name">${def.name}</span>
      <span class="sc-meta">${def.category}<em>· ${def.points} pts</em></span>
      ${rec?.count ? `<span class="sc-taken">×${rec.count}</span>` : ''}
    </button>`;
  }).join('');
}

export function speciesDetailHTML(def, records = {}) {
  const col = CATEGORY_COLORS[def.category] || '#e7b15a';
  const rec = records[def.id];
  const stat = (name, value) => `<div class="sd-stat"><span>${name}<b>${value}</b></span><div class="bar"><i style="width:${clamp(value, 0, 100)}%"></i></div></div>`;
  const sex = def.sexes.join(' / ');
  const weight = def.weights[1] >= 30 ? `${def.weights[0]}–${def.weights[1]} kg` : `${def.weights[0]}–${def.weights[1]} kg`;
  const weapon = def.category === 'Waterfowl' || def.category === 'Upland Bird'
    ? 'Marshland 12g or Whisper Recurve'
    : def.health >= 130 ? 'Bruin .375 (or a perfect .308 shot)'
      : def.category === 'Predator' ? 'Bruin .375 or Ridgeline .308'
        : 'Ridgeline .308 or Whisper Recurve';
  return `<div class="sd-top">
      <div><div class="sd-cat" style="color:${col}">${def.category}</div><h3 class="sd-name">${def.name}</h3><div class="sd-sci">${def.sci}</div></div>
      <div class="sd-score"><b>${def.points}</b><span>BASE SCORE</span></div>
    </div>
    <p class="sd-desc">${def.desc}</p>
    <div class="sd-hint">“${def.hint}”</div>
    <div class="sd-stats">
      ${stat('Sight', def.sight)}${stat('Hearing', def.hearing)}${stat('Scent', def.smell)}
    </div>
    <div class="sd-facts">
      <div class="sd-fact"><span>Sexes</span><b>${sex}</b></div>
      <div class="sd-fact"><span>Live weight</span><b>${weight}</b></div>
      <div class="sd-fact"><span>Base vitality</span><b>${def.health} HP</b></div>
      <div class="sd-fact"><span>Recommended arm</span><b>${weapon}</b></div>
      <div class="sd-fact"><span>Home range</span><b>${def.homeRange} m radius</b></div>
      <div class="sd-fact"><span>Callable</span><b>${def.lure ? 'Yes — answer with Q' : 'No — spot & stalk'}</b></div>
    </div>
    <div class="sd-record">${rec?.count
      ? `Journal record: <b>${rec.count}</b> harvested · best score <b>${rec.best}</b> · ${rec.trophy ? 'trophy taken' : 'no trophy yet'}.`
      : `Not yet entered in your journal. ${def.category === 'Predator' ? 'Approach with a heavy rifle and keep your distance.' : 'Find sign, read the wind, and make the first shot count.'}`}</div>`;
}
