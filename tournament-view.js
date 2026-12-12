import { getLanguage, getLocale } from './i18n.js?v=0.9.0';
import { tournamentText } from './tournament-messages.js?v=0.9.0';

const DEFAULT_ESCAPE = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]));
const list = value => Array.isArray(value) ? value : [];
const count = value => Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : 0;
const plain = value => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const isSide = value => value === 'home' || value === 'away';
const issueKeys = [
  ['unknownScorers', 'Maaleja ilman maalintekijää: {count}.'],
  ['unknownSaves', 'Torjuntoja ilman maalivahtia: {count}.'],
  ['unknownGoalsAgainst', 'Päästettyjä maaleja ilman maalivahtia: {count}.'],
  ['unnamedPlayers', 'Pelaajarivejä ilman sukunimeä: {count}.'],
  ['ambiguousPlayers', 'Ristiriitaisia pelaajarivejä: {count}. Tarkista nimet ja numerot; rivit pidetään erillään.'],
  ['duplicateMatches', 'Samasta ottelusta on mahdollisesti useita versioita: {count}. Valitse mukaan vain oikea versio.'],
];
const localScope = 'Kooste sisältää vain tällä laitteella olevat valitut ottelut. Muiden toimitsijoiden kirjaukset eivät tule mukaan automaattisesti.';
const ongoingNote = 'Mukana on keskeneräisiä otteluita. Voitot, tasapelit ja tappiot lasketaan vain päättyneistä otteluista.';
const percentLegend = '— = ei laukauksia maalia kohti tai puutteelliset maalivahtitiedot.';
const percentFormula = 'Torjunta-% = torjunnat / (torjunnat + päästetyt maalit) × 100. Tyhjän maalin osumat eivät kuulu maalivahdin lukuihin.';
const playerLegend = 'M = maalit · S = syötöt · P = pisteet · J = jäähyminuutit';

function svg(name) {
  const paths = {
    back: '<path d="m14 6-6 6 6 6M8 12h13"/>',
    arrow: '<path d="m9 6 6 6-6 6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 11h18M8 15h2M14 15h2"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/>',
    shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
    open: '<path d="M14 3h7v7m0-7L10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${paths[name] || paths.info}</svg>`;
}

function dateValue(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? date : null;
}

function dateLabel(day, language) {
  const date = dateValue(day);
  return date ? new Intl.DateTimeFormat(getLocale(language), { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' }).format(date) : tournamentText('Ottelupäivä puuttuu', {}, language);
}

function percentage(goalie, language) {
  if (goalie.complete === false || typeof goalie.savePercentage !== 'number' || !Number.isFinite(goalie.savePercentage)) return '—';
  return `${new Intl.NumberFormat(getLocale(language), { minimumFractionDigits:1, maximumFractionDigits:1 }).format(goalie.savePercentage)} %`;
}

function numberLabel(player) {
  const numbers = list(player.numbers).map(plain).filter(Boolean);
  return numbers.length ? [...new Set(numbers)].join('/') : plain(player.n);
}

function teamCount(rows) {
  return new Set(rows.map(row => plain(row.teamKey || row.teamName)).filter(Boolean)).size;
}

function issueLines(stats, tr) {
  return issueKeys.filter(([key]) => count(stats.issues?.[key]) > 0).map(([key, source]) => tr(source, { count:count(stats.issues[key]) }));
}

function goalieIncomplete(stats) {
  return count(stats.issues?.unknownSaves) > 0 || count(stats.issues?.unknownGoalsAgainst) > 0 || list(stats.goalies).some(goalie => goalie.complete === false);
}

/** Day entries for the existing match archive; no match data is changed. */
export function renderDayCards(groups, { language = getLanguage(), escapeHTML = DEFAULT_ESCAPE } = {}) {
  const esc = value => escapeHTML(String(value ?? ''));
  const tr = (source, values = {}) => tournamentText(source, values, language);
  if (!list(groups).length) return '';
  return `<section class="day-cards-section" aria-labelledby="day-cards-title">
    <div class="day-section-heading"><div><h2 id="day-cards-title">${esc(tr('Päiväkoosteet'))}</h2><p>${esc(tr('Pistepörssi ja maalivahtitilastot päivän otteluista.'))}</p></div></div>
    <div class="day-cards">${groups.map(group => {
      const date = dateLabel(group.day, language), games = list(group.games).length;
      return `<button type="button" class="day-card" data-action="day-summary" data-day="${esc(group.day)}" aria-label="${esc(tr('Avaa päivän {date} kooste', { date }))}">
        <span class="day-calendar">${svg('calendar')}</span><span class="day-card-copy"><strong>${dateValue(group.day) ? `<time datetime="${esc(group.day)}">${esc(date)}</time>` : esc(date)}</strong><small>${esc(games === 1 ? tr('1 ottelu') : tr('{count} ottelua', { count:games }))}</small></span><span class="day-card-arrow">${svg('arrow')}</span>
      </button>`;
    }).join('')}</div>
  </section>`;
}

function renderPlayers(stats, tr, esc) {
  const players = list(stats.players), teams = teamCount(players) > 1;
  return `<section class="day-panel day-points" aria-labelledby="day-points-title">
    <div class="day-section-heading"><h2 id="day-points-title">${esc(tr('Pistepörssi'))}</h2><span class="day-count">${players.length}</span></div>
    ${players.length ? `<div class="day-table-scroll"><table class="day-table"><thead><tr>
      <th scope="col" class="day-rank-col"><span class="sr-only">${esc(tr('Sija'))}</span>#</th><th scope="col" class="day-name-col">${esc(tr('Pelaaja'))}</th>
      <th scope="col"><abbr title="${esc(tr('Maalit'))}">${esc(tr('M'))}</abbr></th><th scope="col"><abbr title="${esc(tr('Syötöt'))}">${esc(tr('S'))}</abbr></th><th scope="col" class="day-points-col"><abbr title="${esc(tr('Pisteet'))}">${esc(tr('P'))}</abbr></th><th scope="col"><abbr title="${esc(tr('Jäähyminuutit'))}">${esc(tr('J'))}</abbr></th>
    </tr></thead><tbody>${players.map((player, index) => {
      const rank = count(player.rank) || index + 1, number = numberLabel(player);
      return `<tr><td class="day-rank-col"><span class="day-rank${rank === 1 ? ' day-rank-first' : ''}">${rank}</span></td><th scope="row" class="day-name-col"><span class="day-player-name">${number ? `<span class="day-jersey">#${esc(number)}</span>` : ''}<span>${esc(plain(player.name) || tr('Nimi puuttuu'))}</span></span>${teams ? `<small class="day-team-name">${esc(player.teamName)}</small>` : ''}</th><td>${count(player.goals)}</td><td>${count(player.assists)}</td><td class="day-points-col"><strong>${count(player.points)}</strong></td><td>${count(player.penaltyMinutes)}</td></tr>`;
    }).join('')}</tbody></table></div><p class="day-footnote">${esc(tr(playerLegend))}</p>` : `<p class="day-empty">${esc(tr('Ei pelaajatilastoja valituissa otteluissa.'))}</p>`}
  </section>`;
}

function renderGoalies(stats, tr, esc, language) {
  const goalies = list(stats.goalies), teams = teamCount(goalies) > 1;
  return `<section class="day-panel day-goalies" aria-labelledby="day-goalies-title">
    <div class="day-section-heading"><h2 id="day-goalies-title">${esc(tr('Maalivahdit'))}</h2><span class="day-goalie-icon">${svg('shield')}</span></div>
    ${goalies.length ? `<div class="day-table-scroll"><table class="day-table day-goalie-table"><thead><tr><th scope="col" class="day-name-col">${esc(tr('Pelaaja'))}</th><th scope="col">${esc(tr('Torjunnat'))}</th><th scope="col">${esc(tr('Päästetyt'))}</th><th scope="col" class="day-points-col">${esc(tr('Torjunta-%'))}</th></tr></thead><tbody>${goalies.map(goalie => {
      const number = numberLabel(goalie);
      return `<tr><th scope="row" class="day-name-col"><span class="day-player-name">${number ? `<span class="day-jersey">#${esc(number)}</span>` : ''}<span>${esc(plain(goalie.name) || tr('Nimi puuttuu'))}</span></span>${teams ? `<small class="day-team-name">${esc(goalie.teamName)}</small>` : ''}${goalie.complete === false ? `<small class="day-incomplete-label">${esc(tr('Puutteelliset tiedot'))}</small>` : ''}</th><td>${count(goalie.saves)}</td><td>${count(goalie.goalsAgainst)}</td><td class="day-points-col"><strong>${esc(percentage(goalie, language))}</strong></td></tr>`;
    }).join('')}</tbody></table></div>` : `<p class="day-empty">${esc(tr('Ei kirjattuja maalivahtitietoja.'))}</p>`}
    <p class="day-footnote">${esc(tr(percentLegend))}</p><p class="day-footnote day-formula">${esc(tr(percentFormula))}</p>
  </section>`;
}

function renderMatches(games, selection, stats, tr, esc) {
  const selectedMatches = new Map(list(stats.matches).map(match => [String(match.id), match]));
  const selected = games.filter(game => isSide(selection[game.id])).length;
  return `<section class="day-panel day-matches" aria-labelledby="day-matches-title">
    <div class="day-section-heading"><h2 id="day-matches-title">${esc(tr('Valitut ottelut'))}</h2><span class="day-selection-count">${esc(tr('{selected} / {total} mukana', { selected, total:games.length }))}</span></div>
    <p class="day-selection-help">${esc(tr('Valitse kustakin ottelusta joukkue, jonka tilastot otetaan mukaan.'))}</p>
    <div class="day-match-list">${games.map(game => {
      const id = String(game.id ?? ''), side = selection[id], included = isSide(side), match = selectedMatches.get(id);
      const home = plain(game.home) || tr('Koti'), away = plain(game.away) || tr('Vieras');
      const score = match ? (side === 'away' ? `${count(match.goalsAgainst)}–${count(match.goalsFor)}` : `${count(match.goalsFor)}–${count(match.goalsAgainst)}`) : '';
      return `<article class="day-match${included ? ' is-selected' : ''}">
        <div class="day-match-top"><label class="day-match-check"><input type="checkbox" data-day-game="${esc(id)}"${included ? ' checked' : ''} aria-label="${esc(tr('Ota ottelu {home} – {away} mukaan', { home, away }))}"><span class="day-match-name"><strong>${esc(home)} <span class="day-versus">–</span> ${esc(away)}</strong><small>${esc(tr(game.finished ? 'Päättynyt' : 'Kesken'))}${!included ? ` · ${esc(tr('Ei mukana'))}` : ''}</small></span></label>${score ? `<span class="day-match-score">${score}</span>` : ''}</div>
        <div class="day-match-controls"><label class="day-side-label"><span>${esc(tr('Tilastoitava joukkue'))}</span><select data-day-side="${esc(id)}"><option value=""${!included ? ' selected' : ''}>${esc(tr('Valitse joukkue'))}</option><option value="home"${side === 'home' ? ' selected' : ''}>${esc(home)} · ${esc(tr('Koti'))}</option><option value="away"${side === 'away' ? ' selected' : ''}>${esc(away)} · ${esc(tr('Vieras'))}</option></select></label>
        <div class="day-match-actions"><button type="button" class="day-small-button" data-action="day-goalie-details" data-id="${esc(id)}" aria-label="${esc(tr('Maalivahtitiedot: {home} – {away}', { home, away }))}">${svg('shield')}<span>${esc(tr('Maalivahtitiedot'))}</span></button><button type="button" class="day-small-button" data-action="day-open-match" data-id="${esc(id)}" aria-label="${esc(tr('Avaa ottelu: {home} – {away}', { home, away }))}">${svg('open')}<span>${esc(tr('Avaa ottelu'))}</span></button></div></div>
      </article>`;
    }).join('')}</div>
  </section>`;
}

/** Pure markup: the app owns selections, event handling and persistence. */
export function renderDaySummary({ day = '', games = [], selection = {}, stats = {}, language = getLanguage(), escapeHTML = DEFAULT_ESCAPE } = {}) {
  const esc = value => escapeHTML(String(value ?? ''));
  const tr = (source, values = {}) => tournamentText(source, values, language);
  const totals = stats.totals || {}, matches = list(stats.matches), issues = issueLines(stats, tr), missingGoalies = goalieIncomplete(stats);
  const date = dateLabel(day, language), hasMatches = matches.length > 0;
  return `<div class="day-summary">
    <header class="day-heading"><div><button type="button" class="day-back" data-action="day-back">${svg('back')}<span>${esc(tr('Otteluihin'))}</span></button><h1>${esc(tr('Päivän kooste'))}</h1><p>${dateValue(day) ? `<time datetime="${esc(day)}">${esc(date)}</time>` : esc(date)}</p></div><button type="button" class="button primary day-export" data-action="day-export"${hasMatches ? '' : ' disabled'}>${svg('download')}<span>${esc(tr('Tallenna tekstikooste'))}</span></button></header>
    <section class="day-hero" aria-label="${esc(tr('Yhteenveto'))}"><div class="day-hero-grid"><div class="day-metric"><span>${esc(tr('Ottelut'))}</span><strong>${count(totals.matches)}</strong></div><div class="day-metric"><span>${esc(tr('Maalit'))}</span><strong>${count(totals.goalsFor)}<i>–</i>${count(totals.goalsAgainst)}</strong><small>${esc(tr('Tehdyt – päästetyt'))}</small></div><div class="day-record"><div><span>${esc(tr('Voitot'))}</span><strong>${count(totals.wins)}</strong></div><div><span>${esc(tr('Tasapelit'))}</span><strong>${count(totals.draws)}</strong></div><div><span>${esc(tr('Tappiot'))}</span><strong>${count(totals.losses)}</strong></div><small>${esc(tr('Päättyneet ottelut'))}</small></div></div>${matches.some(match => !match.finished) ? `<p class="day-live-note">${svg('info')}<span>${esc(tr(ongoingNote))}</span></p>` : ''}</section>
    ${!hasMatches ? `<p class="day-empty-selection">${svg('info')}<span>${esc(tr('Valitse vähintään yksi ottelu ja tilastoitava joukkue alapuolelta.'))}</span></p>` : ''}
    ${issues.length || missingGoalies ? `<aside class="day-review" aria-labelledby="day-review-title"><span class="day-review-icon">${svg('info')}</span><div><h2 id="day-review-title">${esc(tr(missingGoalies ? 'Täydennä maalivahtitiedot' : 'Tarkistettavat tiedot'))}</h2>${missingGoalies ? `<p>${esc(tr('Avaa ottelun maalivahtitiedot alempana. Puuttuvilla tiedoilla torjuntaprosenttia ei näytetä.'))}</p>` : ''}${issues.length ? `<ul>${issues.map(line => `<li>${esc(line)}</li>`).join('')}</ul>` : ''}</div></aside>` : ''}
    <div class="day-stat-grid">${renderPlayers(stats, tr, esc)}${renderGoalies(stats, tr, esc, language)}</div>
    ${renderMatches(list(games), selection || {}, stats, tr, esc)}
    <p class="day-local-note">${svg('info')}<span>${esc(tr(localScope))}</span></p>
  </div>`;
}

/** Text export is generated from the same aggregate data as the on-screen view. */
export function tournamentTextReport({ day = '', stats = {}, language = getLanguage() } = {}) {
  const tr = (source, values = {}) => tournamentText(source, values, language);
  const totals = stats.totals || {}, matches = list(stats.matches), players = list(stats.players), goalies = list(stats.goalies), issues = issueLines(stats, tr);
  const playerTeam = teamCount(players) > 1, goalieTeam = teamCount(goalies) > 1;
  const lines = [
    `KIEKKOKIRJURI — ${tr('Päivän kooste')}`, dateLabel(day, language), '', tr('Yhteenveto'),
    `${tr('Ottelut')}: ${count(totals.matches)}`,
    `${tr('Voitot')}: ${count(totals.wins)} · ${tr('Tasapelit')}: ${count(totals.draws)} · ${tr('Tappiot')}: ${count(totals.losses)} (${tr('Päättyneet ottelut')})`,
    `${tr('Tehdyt – päästetyt')}: ${count(totals.goalsFor)}–${count(totals.goalsAgainst)}`,
    `${tr('Laukaukset maalia kohti')}: ${count(totals.shots)} · ${tr('Torjunnat')}: ${count(totals.saves)} · ${tr('Jäähyminuutit')}: ${count(totals.penaltyMinutes)}`,
  ];
  if (matches.some(match => !match.finished)) lines.push(tr(ongoingNote));
  lines.push('', tr('Ottelut ja tulokset'));
  if (!matches.length) lines.push(tr('Ei valittuja otteluita.'));
  for (const match of matches) lines.push(`${plain(match.teamName)} ${count(match.goalsFor)}–${count(match.goalsAgainst)} ${plain(match.opponent)} · ${tr(match.finished ? 'Päättynyt' : 'Kesken')}`);
  lines.push('', tr('Pistepörssi'));
  if (!players.length) lines.push(tr('Ei pelaajatilastoja valituissa otteluissa.'));
  else {
    lines.push([tr('Sija'), tr('Numero'), tr('Pelaaja'), ...(playerTeam ? [tr('Joukkue')] : []), tr('M'), tr('S'), tr('P'), tr('J')].join(' | '));
    for (const [index, player] of players.entries()) lines.push([count(player.rank) || index + 1, numberLabel(player) ? `#${numberLabel(player)}` : '—', plain(player.name) || tr('Nimi puuttuu'), ...(playerTeam ? [plain(player.teamName)] : []), count(player.goals), count(player.assists), count(player.points), count(player.penaltyMinutes)].join(' | '));
    lines.push(tr(playerLegend));
  }
  lines.push('', tr('Maalivahdit'));
  if (!goalies.length) lines.push(tr('Ei kirjattuja maalivahtitietoja.'));
  else {
    lines.push([tr('Numero'), tr('Pelaaja'), ...(goalieTeam ? [tr('Joukkue')] : []), tr('Torjunnat'), tr('Päästetyt'), tr('Torjunta-%')].join(' | '));
    for (const goalie of goalies) lines.push([numberLabel(goalie) ? `#${numberLabel(goalie)}` : '—', plain(goalie.name) || tr('Nimi puuttuu'), ...(goalieTeam ? [plain(goalie.teamName)] : []), count(goalie.saves), count(goalie.goalsAgainst), percentage(goalie, language), ...(goalie.complete === false ? [tr('Puutteelliset tiedot')] : [])].join(' | '));
  }
  lines.push(tr(percentLegend), tr(percentFormula));
  if (issues.length || goalieIncomplete(stats)) {
    lines.push('', tr(goalieIncomplete(stats) ? 'Täydennä maalivahtitiedot' : 'Tarkistettavat tiedot'));
    lines.push(...issues.map(line => `• ${line}`));
  }
  lines.push('', tr(localScope));
  return lines.join('\n');
}
