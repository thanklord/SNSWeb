const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".main-nav");

if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const isExpanded = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isExpanded));
    menuButton.setAttribute("aria-label", isExpanded ? "Open menu" : "Close menu");
    navigation.classList.toggle("is-open", !isExpanded);
  });

  navigation.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open menu");
      navigation.classList.remove("is-open");
    }
  });
}

document.querySelector("#print-press-pack")?.addEventListener("click", () => window.print());

const googleSheetCsvUrl = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTn4SaIjQs4Rmsl0sYUH79hxqYbP2z9xjfiIJHgE8f4B1SI1N9NPK9faDErOnDWxtabpVgykRmT_cIq/pub?gid=0&single=true&output=csv";

function parseCsv(csvText) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < csvText.length; index += 1) {
    const character = csvText[index];

    if (character === '"') {
      if (quoted && csvText[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === ',' && !quoted) {
      row.push(field.trim());
      field = "";
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && csvText[index + 1] === '\n') index += 1;
      row.push(field.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (field !== "" || row.length) {
    row.push(field.trim());
    if (row.some((value) => value !== "")) rows.push(row);
  }

  if (!rows.length) return [];

  const headers = rows.shift().map((header) => header.replace(/^\ufeff/, '').trim());
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] || ""])));
}

function parseShowDate(value) {
  const parts = value.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if (!parts) return null;
  const date = new Date(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function safeUrl(value) {
  if (!value || /^tbc$/i.test(value.trim()) || /^n\/a$/i.test(value.trim())) return null;
  try {
    const url = new URL(value, window.location.href);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch (_) {
    return null;
  }
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function loadShowDates() {
  const container = document.querySelector("#dates-list");
  if (!container) return;

  let csvText = "";

  try {
    const response = await fetch(googleSheetCsvUrl, { cache: "no-store" });
    if (!response.ok) throw new Error(`Google Sheet returned ${response.status}`);
    csvText = await response.text();
  } catch (_) {
    try {
      const response = await fetch("data/Show_Dates.csv", { cache: "no-store" });
      if (!response.ok) throw new Error(`Local CSV returned ${response.status}`);
      csvText = await response.text();
    } catch (error) {
      container.innerHTML = '<p class="dates-loading">New dates coming soon.</p>';
      return;
    }
  }

  const shows = parseCsv(csvText)
    .map((show) => ({ ...show, dateObject: parseShowDate(show.Date) }))
    .filter((show) => show.dateObject)
    .sort((first, second) => first.dateObject - second.dateObject);

  if (!shows.length) {
    container.innerHTML = '<p class="dates-loading">New dates coming soon.</p>';
    return;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = shows.filter((show) => show.dateObject >= today);
  const visibleShows = upcoming.length ? upcoming : shows;

  container.innerHTML = visibleShows.map((show) => {
    const day = show.dateObject.toLocaleDateString("en-GB", { day: "2-digit" });
    const month = show.dateObject.toLocaleDateString("en-GB", { month: "short" }).toUpperCase();
    const year = show.dateObject.getFullYear();
    const ticketUrl = safeUrl(show.TicketLink);
    const ticket = ticketUrl
      ? `<a class="date-ticket" href="${ticketUrl}" target="_blank" rel="noreferrer">TICKETS &#8599;</a>`
      : '<span class="date-ticket is-unavailable">TICKETS TBC</span>';

    return `<article class="date-row">
      <time class="date-day" datetime="${show.dateObject.toISOString().slice(0, 10)}">${day}<small>${month} ${year}</small></time>
      <div class="date-details"><strong>${escapeHtml(show.Venue)}</strong><span>${escapeHtml(show['Town/City'])}</span></div>
      ${ticket}
    </article>`;
  }).join("");

  const years = [...new Set(visibleShows.map((show) => show.dateObject.getFullYear()))];
  const dateNote = document.querySelector(".dates-note");
  if (dateNote) dateNote.textContent = `${years.join(" / ")} TOUR DATES`;
}

loadShowDates();