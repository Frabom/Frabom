// Conta i miei commit nei repo clonati in locale (Gitea, privati) e disegna img/commit.svg.
// Uso: node scripts/scheda-commit.mjs <cartella-con-i-repo>
import { execFileSync } from "node:child_process";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const radice = process.argv[2];
if (!radice) throw new Error("manca la cartella dei repo");
// le mie firme; info@dfndevelopment.it è condivisa, lì conta solo col mio nome
const MIE_EMAIL = ["sonomitico2005@gmail.com", "dibellacube@gmail.com", "73389956+Frabom@users.noreply.github.com", "ubuntu@vps-3b9181d3.vps.ovh.net"];
const MIE_CONDIVISE = ["Frabom <info@dfndevelopment.it>", "DFN Development <info@dfndevelopment.it>"];
const mio = (nome, email) => MIE_EMAIL.includes(email) || MIE_CONDIVISE.includes(`${nome} <${email}>`);

function trovaRepo(dir, livello = 0, out = []) {
  let voci;
  try { voci = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  if (voci.some((v) => v.name === ".git")) return out.push(dir), out;
  if (livello < 4)
    for (const v of voci)
      if (v.isDirectory() && v.name !== "node_modules" && !v.name.startsWith("."))
        trovaRepo(join(dir, v.name), livello + 1, out);
  return out;
}

const commit = new Map(); // hash -> giorno, così un commit su più rami conta una volta
let repo = 0;
for (const r of trovaRepo(radice)) {
  const log = execFileSync("git", ["-C", r, "log", "--all", "--no-merges",
    "--format=%H%x09%ad%x09%an%x09%ae", "--date=short"], { encoding: "utf8", maxBuffer: 1 << 28 });
  let visti = 0;
  for (const riga of log.split("\n").filter(Boolean)) {
    const [h, d, nome, email] = riga.split("\t");
    if (mio(nome, email) && !commit.has(h)) commit.set(h, d), visti++;
  }
  if (visti) repo++;
}

const perGiorno = {};
for (const d of commit.values()) perGiorno[d] = (perGiorno[d] ?? 0) + 1;
const giorni = Object.keys(perGiorno).sort();

let serie = 0, migliore = 0, prima = null;
for (const d of giorni) {
  const ieri = prima && (new Date(d) - new Date(prima)) / 864e5 === 1;
  serie = ieri ? serie + 1 : 1;
  migliore = Math.max(migliore, serie);
  prima = d;
}

// calendario delle ultime 53 settimane, colonne da lunedì
const SETT = 53, LATO = 13, PASSO = 16, X0 = 40, Y0 = 150;
const oggi = new Date(); oggi.setUTCHours(0, 0, 0, 0);
const inizio = new Date(oggi); inizio.setUTCDate(oggi.getUTCDate() - ((oggi.getUTCDay() + 6) % 7) - (SETT - 1) * 7);
const COLORI = ["#1e293b", "#7c2d12", "#c2410c", "#f97316", "#fdba74"];
const livello = (n) => (n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4);
let celle = "", mesi = "", meseVisto = -1;
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
for (let s = 0; s < SETT; s++)
  for (let g = 0; g < 7; g++) {
    const d = new Date(inizio); d.setUTCDate(inizio.getUTCDate() + s * 7 + g);
    if (d > oggi) continue;
    const chiave = d.toISOString().slice(0, 10), n = perGiorno[chiave] ?? 0;
    celle += `<rect x="${X0 + s * PASSO}" y="${Y0 + g * PASSO}" width="${LATO}" height="${LATO}" rx="3" fill="${COLORI[livello(n)]}"><title>${chiave}: ${n}</title></rect>`;
    if (g === 0 && d.getUTCMonth() !== meseVisto && d.getUTCDate() <= 7) {
      meseVisto = d.getUTCMonth();
      mesi += `<text x="${X0 + s * PASSO}" y="${Y0 - 10}" class="p">${MESI[meseVisto]}</text>`;
    }
  }

const fmt = (n) => n.toLocaleString("it-IT");
const numeri = [[fmt(commit.size), "commit"], [fmt(repo), "repo privati"], [fmt(giorni.length), "giorni attivi"],
  [fmt(migliore), "giorni di fila"]];
const W = X0 * 2 + SETT * PASSO - (PASSO - LATO);
const colonna = (W - X0 * 2) / numeri.length;
const blocchi = numeri.map(([v, t], i) =>
  `<text x="${X0 + i * colonna}" y="88" class="n">${v}</text><text x="${X0 + i * colonna}" y="112" class="p">${t}</text>`).join("");
const F = `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI Variable Display', 'Segoe UI', Inter, Helvetica, Arial, sans-serif`;
const H = Y0 + 7 * PASSO + 30;

writeFileSync(new URL("../img/commit.svg", import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>text{font-family:${F}}.n{font-size:30px;font-weight:700;fill:#fff;letter-spacing:-.5px}.p{font-size:13px;font-weight:500;fill:#94a3b8}.t{font-size:15px;font-weight:600;fill:#f97316}</style>
<rect width="${W}" height="${H}" rx="18" fill="#0f172a"/>
<text x="${X0}" y="40" class="t">Il lavoro che GitHub non vede · repo privati su Gitea</text>
${blocchi}${mesi}${celle}
<text x="${W - X0}" y="${H - 12}" text-anchor="end" class="p">aggiornato al ${oggi.toLocaleDateString("it-IT")}</text>
</svg>
`);
console.log({ commit: commit.size, repo, giorni: giorni.length, migliore, dal: giorni[0] });
