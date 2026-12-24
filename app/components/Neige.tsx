"use client";
import { usePeriodeDesFetes } from "@/lib/fetes";

/**
 * Quelques flocons à six branches qui tombent lentement dans le bandeau
 * d'accueil, pendant les fêtes.
 *
 * À poser dans un parent en `position: relative` : la couche le recouvre sans
 * capter les clics. Les flocons sont calculés à partir de leur rang et non au
 * hasard, pour rester identiques d'un rendu à l'autre.
 *
 * Coupé pour les visiteurs qui ont demandé à limiter les animations, et réduit
 * de moitié sur téléphone.
 */
const NB_FLOCONS = 26;

const FLOCONS = Array.from({ length: NB_FLOCONS }, (_, i) => ({
  gauche: (i * 37 + 11) % 100,                            // en % de la largeur
  taille: 10 + ((i * 7) % 9),                             // de 10 à 18 px
  duree: 18 + ((i * 5) % 10),                             // de 18 à 27 s pour traverser
  retard: -((i * 13) % 27),                               // négatif : déjà en chute au chargement
  derive: (i % 2 === 0 ? 1 : -1) * (8 + ((i * 3) % 12)),  // balancement en px
  rotation: 10 + ((i * 7) % 12),                          // de 10 à 21 s pour un tour
  opacite: 0.7 + ((i * 11) % 4) / 12,                     // de 0,7 à 0,95
}));

/** Une branche : un trait et deux paires de ramures, répétée six fois. */
function Flocon({ taille }: { taille: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round">
      {[0, 60, 120, 180, 240, 300].map(angle => (
        <g key={angle} transform={`rotate(${angle} 12 12)`}>
          <line x1={12} y1={12} x2={12} y2={2} />
          <polyline points="9.6,3.4 12,5.6 14.4,3.4" />
          <polyline points="10.2,6.8 12,8.6 13.8,6.8" />
        </g>
      ))}
    </svg>
  );
}

export default function Neige() {
  const enFetes = usePeriodeDesFetes();
  if (!enFetes) return null;

  return (
    <div
      aria-hidden
      style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 1, containerType: "size" }}
    >
      <style>{`
        @keyframes rdv-neige {
          0%   { transform: translate(0, -24px); }
          50%  { transform: translate(var(--derive), 50cqh); }
          100% { transform: translate(0, calc(100cqh + 24px)); }
        }
        @keyframes rdv-tourne { to { transform: rotate(360deg); } }
        .rdv-flocon {
          position: absolute;
          top: 0;
          line-height: 0;
          filter: drop-shadow(0 0 1.5px rgba(120, 90, 60, 0.45));
          animation: rdv-neige linear infinite;
          will-change: transform;
        }
        @media (max-width: 640px) { .rdv-flocon:nth-of-type(2n) { display: none; } }
        @media (prefers-reduced-motion: reduce) { .rdv-flocon { display: none; } }
      `}</style>
      {FLOCONS.map((f, i) => (
        <span
          key={i}
          className="rdv-flocon"
          style={{
            left: `${f.gauche}%`,
            opacity: f.opacite,
            animationDuration: `${f.duree}s`,
            animationDelay: `${f.retard}s`,
            ["--derive" as string]: `${f.derive}px`,
          }}
        >
          <span style={{ display: "block", animation: `rdv-tourne ${f.rotation}s linear infinite` }}>
            <Flocon taille={f.taille} />
          </span>
        </span>
      ))}
    </div>
  );
}
