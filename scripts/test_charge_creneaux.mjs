// Test de charge du tunnel de réservation, sur le salon Test manucure.
//
// Simule N clientes qui, comme lors d'une ouverture de planning, rafraîchissent la page de réservation
// et affichent une semaine de créneaux en boucle. Chaque cliente a sa propre IP simulée (en-tête
// x-forwarded-for) pour que la limite par visiteur se comporte comme en vrai.
//
// À lancer contre le serveur local (npm run dev ou npm start), qui interroge la base de PRODUCTION :
// c'est elle qu'on veut mesurer. Pendant le test, garder ouvert le tableau de bord Supabase
// (Reports > Database, et l'état « Healthy »). Ne jamais le lancer pendant une ouverture de planning.
//
//   node scripts/test_charge_creneaux.mjs                        50 clientes, 1 cycle toutes les 10 s, 2 min
//   node scripts/test_charge_creneaux.mjs --clientes 50 --intervalle 3 --duree 60    phase plus dure
//
// Contexte : panne du 21/10/2026 (base saturée par le rush d'ouverture de Studio Doré).

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, t) => (a.startsWith("--") ? [...acc, [a.slice(2), t[i + 1]]] : acc), []));
const BASE = args.base || "http://localhost:3000";
const SALON = args.salon || "36a61278-916c-4cf8-b146-1f9b16d840fc"; // Test manucure
const CLIENTES = parseInt(args.clientes || "50");
const INTERVALLE_S = parseFloat(args.intervalle || "10");
const DUREE_S = parseInt(args.duree || "120");
const DUREE_PRESTA = 60;

function lundi(decalageSemaines) {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 7 * decalageSemaines);
  return d.toISOString().slice(0, 10);
}

const mesures = { page: [], slots: [] };
const erreurs = { page: {}, slots: {} };

async function appel(type, url, ip) {
  const t0 = performance.now();
  try {
    const res = await fetch(url, { headers: { "x-forwarded-for": ip } });
    await res.arrayBuffer();
    const ms = performance.now() - t0;
    if (res.ok) mesures[type].push(ms);
    else erreurs[type][res.status] = (erreurs[type][res.status] || 0) + 1;
  } catch (e) {
    erreurs[type][e.code || e.message] = (erreurs[type][e.code || e.message] || 0) + 1;
  }
}

async function cliente(n, fin) {
  const ip = `10.99.${Math.floor(n / 250)}.${(n % 250) + 1}`;
  // Départs étalés sur le premier intervalle, comme de vraies visiteuses
  await new Promise(r => setTimeout(r, Math.random() * INTERVALLE_S * 1000));
  while (Date.now() < fin) {
    const debutCycle = Date.now();
    await appel("page", `${BASE}/s/${SALON}/reserver`, ip);
    await appel("slots", `${BASE}/api/booking/slots?salon_id=${SALON}&debut=${lundi(Math.floor(Math.random() * 3))}&jours=7&duree=${DUREE_PRESTA}&cle=charge-${n}`, ip);
    const attente = INTERVALLE_S * 1000 * (0.8 + Math.random() * 0.4) - (Date.now() - debutCycle);
    if (attente > 0) await new Promise(r => setTimeout(r, attente));
  }
}

function centile(t, p) {
  if (!t.length) return "-";
  const s = [...t].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]);
}

console.log(`${CLIENTES} clientes, un cycle (page + semaine) toutes les ${INTERVALLE_S} s, pendant ${DUREE_S} s, contre ${BASE}`);
console.log(`Charge attendue en base : environ ${Math.round((CLIENTES * 13) / INTERVALLE_S)} requêtes par seconde (6 par page, 7 par semaine)\n`);

// Chauffe : en mode dev, la première requête compile la route et fausserait les mesures
await appel("page", `${BASE}/s/${SALON}/reserver`, "10.99.255.1");
await appel("slots", `${BASE}/api/booking/slots?salon_id=${SALON}&debut=${lundi(0)}&jours=7&duree=${DUREE_PRESTA}`, "10.99.255.1");
mesures.page.length = 0; mesures.slots.length = 0;

const fin = Date.now() + DUREE_S * 1000;
const suivi = setInterval(() => {
  const reste = Math.max(0, Math.round((fin - Date.now()) / 1000));
  console.log(`  reste ${reste} s, semaines servies ${mesures.slots.length}, médiane ${centile(mesures.slots, 50)} ms, p95 ${centile(mesures.slots, 95)} ms, erreurs ${JSON.stringify(erreurs.slots)}`);
}, 15000);
await Promise.all(Array.from({ length: CLIENTES }, (_, n) => cliente(n, fin)));
clearInterval(suivi);

for (const type of ["page", "slots"]) {
  const t = mesures[type];
  console.log(`\n${type === "page" ? "Page de réservation" : "Semaine de créneaux"} : ${t.length} réussies, médiane ${centile(t, 50)} ms, p95 ${centile(t, 95)} ms, max ${centile(t, 100)} ms, erreurs ${JSON.stringify(erreurs[type])}`);
}
const total = mesures.page.length * 6 + mesures.slots.length * 7;
console.log(`\nRequêtes en base estimées : ${total}, soit ${Math.round(total / DUREE_S)} par seconde en moyenne.`);
console.log("Verdict : p95 des semaines sous 1 000 ms et aucune erreur 5xx = tenue correcte. Comparer avec le tableau de bord Supabase.");
