const PAIRS = { surf_aqua_fix: "surf_aqua", surf_ardon_fix: "surf_ardon", surf_autosave_fix: "surf_autosave", surf_benevolent_refix: "surf_benevolent", surf_bluewall_v2: "surf_bluewall", surf_calycate_ksf: "surf_calycate", surf_cavemissile_fix: "surf_cavemissile", surf_chaos_fix: "surf_chaos", surf_chateau_fix: "surf_chateau", surf_cinnamon_fix: "surf_cinnamon", surf_cubic_ksf: "surf_cubic", surf_cyberwave_ksf: "surf_cyberwave", surf_derpis_ksf: "surf_derpis", surf_doodles_njv: "surf_doodles", surf_eon_fix: "surf_eon", surf_eryr2_fix: "surf_eryr2", surf_fiellu_ksf: "surf_fiellu", surf_flow_ksf: "surf_flow", surf_flyin_fortress_fix: "surf_flyin_fortress", surf_fortress_ksf: "surf_fortress", surf_fortum_fix: "surf_fortum", surf_frequency_njv: "surf_frequency", surf_glass7_ksf: "surf_glass7", surf_greek_ksf: "surf_greek", surf_grid_ksf: "surf_grid", surf_harmony_fix: "surf_harmony", surf_heaven_njv: "surf_heaven", surf_hotwheels_fix: "surf_hotwheels", surf_lament_ksf: "surf_lament", surf_leesriize_ksf: "surf_leesriize", surf_listless_ksf: "surf_listless", surf_medley_fix: "surf_medley", surf_mesa_fixed: "surf_mesa", surf_minuet_ksf: "surf_minuet", surf_mom_fix: "surf_mom", surf_monotony_ksf: "surf_monotony", surf_neoplasma_ksf: "surf_neoplasma", surf_neoteric_retexture: "surf_neoteric", surf_not_so_sinister_ksf: "surf_not_so_sinister", surf_pyzire_retexture: "surf_pyzire", surf_quartus_ksf: "surf_quartus", surf_quickie_fix: "surf_quickie", surf_race_final: "surf_race", surf_rebel_scaz_ksf: "surf_rebel_scaz", surf_rocco_v2: "surf_rocco", surf_roman_v2: "surf_roman", surf_royal_fix: "surf_royal", surf_salvador_ksf: "surf_salvador", surf_santorini_ksf: "surf_santorini", surf_satellite_fix: "surf_satellite", surf_school_fix: "surf_school", surf_seaworld_fix: "surf_seaworld", surf_sequoia_fix: "surf_sequoia", surf_shady_h: "surf_shady", surf_sinister_evil_fix: "surf_sinister_evil", surf_sinsane_ksf: "surf_sinsane", surf_sofia_fix: "surf_sofia", surf_tensile_njv: "surf_tensile", surf_tronic_njv: "surf_tronic", surf_tropic_ksf: "surf_tropic", surf_tundra_v2: "surf_tundra", surf_twilight_njv: "surf_twilight", surf_tycho_fix: "surf_tycho", surf_utopia_njv: "surf_utopia", surf_vestige_fix: "surf_vestige", surf_whoknows_ksf: "surf_whoknows" };
const BACK = Object.fromEntries(Object.entries(PAIRS).map(([ksf, momentum]) => [momentum, ksf]));
const own = (list, name) => Object.hasOwn(list, name) ? list[name] : null;
const low = (name) => String(name || "").trim().toLowerCase();
export const toMomentum = (name) => own(PAIRS, low(name)) || low(name);
export const toKsf = (name) => own(BACK, low(name)) || low(name);
export function otherName(name) {
  const n = low(name), full = n.startsWith("surf_") ? n : `surf_${n}`;
  const other = own(PAIRS, full) || own(BACK, full);
  return other && (full === n ? other : other.slice(5));
}
export const typedName = (text) => low(text).replace(/^(?:https?:\/\/)?(?:[\w-]+\.)?(?:ksf\.surf|momentum-mod\.org)\/(?:maps|replays)\/([\w.-]+).*$/, "$1");
export function mapHas(map, typed) {
  const k = typedName(typed);
  return low(map).includes(k) || !!otherName(map)?.includes(k);
}
