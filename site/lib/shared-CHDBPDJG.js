// Made by scripts/sync.mjs from the site's code: change it there.
import { MAPS, REPLAY_CDN, copyLink, fetchReplay, pipeline, redis, replayLinks, runFile } from "./shared-2NKGPTB2.js";
var STEAM64_BASE = 76561197960265728n;
function parseSteamID(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  let m = s.match(/^STEAM_[0-5]:([01]):(\d+)$/i);
  if (m) {
    const id = BigInt(m[2]) * 2n + BigInt(m[1]);
    return { steam2: `STEAM_0:${m[1]}:${m[2]}`, steam64: String(id + STEAM64_BASE) };
  }
  m = s.match(/^\[?U:1:(\d+)\]?$/i);
  if (m) {
    const id = BigInt(m[1]);
    return { steam2: `STEAM_0:${id % 2n}:${id / 2n}`, steam64: String(id + STEAM64_BASE) };
  }
  if (/^7656\d{13}$/.test(s)) {
    const id = BigInt(s) - STEAM64_BASE;
    return { steam2: `STEAM_0:${id % 2n}:${id / 2n}`, steam64: s };
  }
  return null;
}
var siteEnv = async (env) => env;
var ksf_wr_points_default = { "surf_004_fix": 2686, "surf_1024": 2263, "surf_1998": 2292, "surf_1day": 2292, "surf_2012_beta12": 2295, "surf_25_lighters": 2402, "surf_2pacisalive": 2807, "surf_4am": 2253, "surf_4dimensional": 2217, "surf_4head": 2576, "surf_6": 2519, "surf_666": 2385, "surf_81st_network": 2465, "surf_8bit": 2687, "surf_a": 2361, "surf_ab": 2084, "surf_abandoned": 2520, "surf_abstinens": 2565, "surf_ace": 2553, "surf_acerbus": 2214, "surf_acp_fix": 2367, "surf_activation": 2463, "surf_adrift_fix": 2125, "surf_adtr_njv": 2650, "surf_adventure_final": 2244, "surf_aeron": 2626, "surf_aether": 2629, "surf_affliction": 2280, "surf_again_njv": 2346, "surf_agony": 2809, "surf_aircontrol_ksf": 2865, "surf_airflow": 2225, "surf_akai_final": 2684, "surf_alend": 2543, "surf_amaro": 2597, "surf_amateur_v2b": 2340, "surf_ambient_njv": 2330, "surf_amplitude_apex": 2454, "surf_amplitude_encore": 2395, "surf_amplitude_light": 2389, "surf_and_destroy_fix": 2522, "surf_and_subscribe": 2404, "surf_android_ksf": 2175, "surf_andromeda": 3079, "surf_angelina": 2517, "surf_angst": 2325, "surf_animals_ksf": 2278, "surf_annoyance_njv": 2181, "surf_anomaly": 2599, "surf_anoobis": 2642, "surf_antagonist": 2167, "surf_antagonist2": 2044, "surf_anthropomorphic": 2211, "surf_antimatter_v2": 2146, "surf_antimatter2": 2373, "surf_anubis_ksf": 2030, "surf_anything": 2270, "surf_anzchamps": 2474, "surf_aphelion": 2609, "surf_apollo": 2826, "surf_apollonian": 2094, "surf_aqua_fix": 2612, "surf_aquaflow": 2753, "surf_arcade": 2337, "surf_ardon_fix": 2601, "surf_arghmyeyes_retexture": 2360, "surf_artifex": 2302, "surf_artois": 2717, "surf_aser": 2671, "surf_asrown": 2526, "surf_assail": 2681, "surf_ataque_final": 2305, "surf_atonement": 2413, "surf_aura": 2596, "surf_auroria_ksf": 2432, "surf_auroria2": 2237, "surf_autonomy": 2242, "surf_autosave_fix": 2583, "surf_autumn_fix": 2435, "surf_aux": 2354, "surf_awakening": 2279, "surf_awp_sk337_v3": 2761, "surf_axil": 2181, "surf_axiom": 2720, "surf_b_r_o_x_x_x": 2327, "surf_banana_fix": 2183, "surf_banger": 2260, "surf_barbies_malibu_adventure": 2270, "surf_bbb": 2416, "surf_be_gentle": 2324, "surf_beginner": 2647, "surf_beginner_hell": 2507, "surf_beginner2": 2541, "surf_believe": 2642, "surf_ben10": 2443, "surf_benevolent_refix": 2675, "surf_beverages_remix": 2336, "surf_beyer": 2295, "surf_beyer2": 2412, "surf_beyond": 2376, "surf_beyond2": 2463, "surf_bikini_bottom": 2222, "surf_blackheart": 2695, "surf_blackout": 2635, "surf_blackside": 2271, "surf_blub": 2205, "surf_bluewall_v2": 2482, "surf_bluewinter": 2331, "surf_bnw_njv": 2363, "surf_board_this_fix": 2203, "surf_bob": 2251, "surf_bonk": 2232, "surf_boogie_woogie": 2376, "surf_borderlands": 2503, "surf_boreas": 3257, "surf_boring": 2313, "surf_bork_nbv": 2223, "surf_bossfight": 2678, "surf_botanica": 2627, "surf_breach": 2468, "surf_brodderlands": 2155, "surf_brutalist": 2146, "surf_bugs": 2837, "surf_bumpybusride": 2588, "surf_calamity_njv": 2372, "surf_calamity2": 2348, "surf_calibration": 2345, "surf_calycate_ksf": 2666, "surf_calycate2": 2693, "surf_calzone": 2474, "surf_canisius": 2424, "surf_canisius2_fix": 2331, "surf_cannonball": 2611, "surf_carbon": 2532, "surf_cartoon": 2473, "surf_castlewalls": 2164, "surf_catalyst": 2339, "surf_catalyst2": 2307, "surf_cavemissile_fix": 2350, "surf_cavity": 2364, "surf_celestial": 2598, "surf_cement": 2359, "surf_centipedes": 2382, "surf_chaos_fix": 2330, "surf_chasm": 2398, "surf_chateau_fix": 2489, "surf_christmas": 2209, "surf_christmas2": 2103, "surf_christmas3": 2191, "surf_chromatic": 2109, "surf_chungus_fungus": 2113, "surf_cinnamon_fix": 2613, "surf_citypop": 2680, "surf_classics": 2078, "surf_classics2": 2083, "surf_clavius": 2233, "surf_collaboration": 2348, "surf_collection_njv": 2139, "surf_colony": 2527, "surf_color_fix": 2349, "surf_commune_again_beta5": 2201, "surf_commune_beta11": 2181, "surf_commune_too_beta5": 2217, "surf_compact": 2344, "surf_compulsive_njv": 2486, "surf_compulsive_njv_h": 2479, "surf_concept": 2310, "surf_concretejungle_fix": 2208, "surf_conserve": 2611, "surf_consistenza_diversa": 2126, "surf_constrictor_remix": 2526, "surf_construction": 2318, "surf_cookiejar": 2529, "surf_coralis_ksf": 2456, "surf_cordelia": 2247, "surf_core_refix": 2163, "surf_corrosion": 2318, "surf_corruption": 2281, "surf_cosmo": 2520, "surf_cozy": 2542, "surf_crank": 2380, "surf_creation": 2445, "surf_crimson": 2613, "surf_crucible": 2762, "surf_crush": 2614, "surf_crush2": 2600, "surf_crystal": 2359, "surf_crzyfrog_reloaded": 2649, "surf_cubic_ksf": 2144, "surf_curious": 2286, "surf_cyanide": 2330, "surf_cyberwave_ksf": 2635, "surf_cyka_ksf": 2386, "surf_damn": 2544, "surf_damnation": 2981, "surf_deadline": 2478, "surf_deathstar": 2689, "surf_deceptive_final": 2364, "surf_deity_ksf": 2036, "surf_delight": 2542, "surf_delta": 2160, "surf_delusional": 2416, "surf_demise": 3338, "surf_depressing": 2114, "surf_depths": 2750, "surf_derpis_ksf": 2469, "surf_desolate": 2256, "surf_despair": 2538, "surf_destiny_fixed": 2593, "surf_destruction": 2514, "surf_deteriorate": 2332, "surf_devil": 2138, "surf_devs_ksf": 2206, "surf_dhyana": 2366, "surf_diamond_beta1": 2230, "surf_diet_mountain_dew": 2513, "surf_diminsion": 2868, "surf_dionysus": 2458, "surf_disappointed_fix": 2268, "surf_disaster": 2445, "surf_discovery": 2245, "surf_disneyland": 2179, "surf_distraction_v2": 2373, "surf_diverge": 2426, "surf_divided_fix": 2241, "surf_domain": 2630, "surf_doodles_njv": 2326, "surf_doomsday": 2045, "surf_dova": 2742, "surf_dragon": 2538, "surf_dragonfall": 2406, "surf_dread": 2500, "surf_drift": 2126, "surf_drifting": 2123, "surf_driftless": 2425, "surf_duggywuggy": 2550, "surf_dune": 2279, "surf_dusk": 2443, "surf_dynamics_fixed": 2331, "surf_dynasty": 2653, "surf_earthmover": 2510, "surf_ebony": 2408, "surf_echo": 2738, "surf_eclipse": 2403, "surf_ecosystem": 2412, "surf_edge": 2409, "surf_efficacy": 2472, "surf_eggplant": 2572, "surf_egypt2": 2745, "surf_elements_beta3": 2287, "surf_elites_v2": 2506, "surf_elixor": 2113, "surf_elysium": 2392, "surf_elysium2": 2362, "surf_elysium3": 2394, "surf_elysium4": 2386, "surf_elysium5": 2661, "surf_ember": 2406, "surf_ember2": 2505, "surf_embrace": 2330, "surf_emerald": 2619, "surf_endeavor": 2296, "surf_enigma": 2662, "surf_enlightened_ksf": 2864, "surf_entropy_finalv2": 2295, "surf_entropy_hardmode": 2281, "surf_eon_fix": 2787, "surf_epic": 2284, "surf_epiphany": 2423, "surf_epithet": 2703, "surf_era": 2141, "surf_eryr": 2426, "surf_eryr2_fix": 2351, "surf_eternal_beta": 2234, "surf_eternity": 2556, "surf_ethereal": 2585, "surf_eunoia": 2562, "surf_euphoria": 2211, "surf_everdark": 2332, "surf_excavation": 2140, "surf_excess": 2533, "surf_exclave_fix": 2439, "surf_executioner": 2524, "surf_exile": 2162, "surf_exocube": 2406, "surf_exocube_h": 2253, "surf_exogenesis": 2505, "surf_exonic": 2478, "surf_expel": 2486, "surf_extremex": 2390, "surf_extremex2_5": 2122, "surf_exurbia_v2": 2492, "surf_exurbia2": 2577, "surf_exxak": 2557, "surf_ezclap": 2541, "surf_fabas": 2342, "surf_facility": 2539, "surf_faint_fix": 2503, "surf_fairy": 2520, "surf_fantasy": 2481, "surf_fast": 2229, "surf_ferros": 2889, "surf_feudal": 2117, "surf_fiellu_ksf": 2845, "surf_finesse_final": 2218, "surf_fire_eye": 2683, "surf_firedancer": 2530, "surf_flatliners": 2373, "surf_flow_ksf": 2636, "surf_flyin_fortress_fix": 2476, "surf_for_shareholder_value": 2442, "surf_forbidden_tomb": 2334, "surf_forbidden_tomb2": 2219, "surf_forbidden_tomb3": 2197, "surf_forbidden_tomb4": 2315, "surf_forbidden_ways_ksf": 2439, "surf_forgotten": 2910, "surf_fornax": 2786, "surf_forsaken": 2609, "surf_fortress_ksf": 2164, "surf_fortum_fix": 2461, "surf_fractal": 2223, "surf_freaky": 2172, "surf_freedom": 2185, "surf_frequency_njv": 2365, "surf_frey_remake": 2485, "surf_frey2_ksf": 2575, "surf_friday": 2465, "surf_froots_ksf": 2175, "surf_froots2": 2049, "surf_frost": 2654, "surf_fruits": 2322, "surf_fruits2": 2143, "surf_frus_njv": 2352, "surf_fuchnut": 2482, "surf_fuckyall": 2637, "surf_fungus": 2562, "surf_funhouse_v1": 2523, "surf_funhouse2": 2465, "surf_furios": 2461, "surf_garden": 2441, "surf_garden_h": 2139, "surf_gary_barlow": 2519, "surf_gauntlet_final": 2226, "surf_gekar": 2302, "surf_germania": 2191, "surf_ghost_busters": 2073, "surf_gigapede": 2520, "surf_glass7_ksf": 2427, "surf_glass9": 2550, "surf_gleam": 2783, "surf_gleam2": 2528, "surf_globalchaos": 2624, "surf_gloomy": 2134, "surf_goldarn": 2281, "surf_golden_refix": 2390, "surf_goliath": 2146, "surf_gradient": 2125, "surf_graphia": 2405, "surf_grassland": 2409, "surf_greek_ksf": 2472, "surf_greenhouse": 2363, "surf_greensway": 2563, "surf_grid_ksf": 2169, "surf_grotto": 2302, "surf_guitar_hi": 2747, "surf_gurus_fix": 2309, "surf_hades": 2155, "surf_hades2": 2427, "surf_halloween_fix": 2228, "surf_halloween_tf2": 2316, "surf_happyhands": 2511, "surf_happyhands2": 2476, "surf_happyhands3": 2393, "surf_happyhands4": 2380, "surf_happyhands5": 2350, "surf_happyhug": 2065, "surf_hardline": 2113, "surf_harmony_fix": 2380, "surf_haze": 2248, "surf_healthy": 2349, "surf_heaven_njv": 2484, "surf_hedron": 2548, "surf_hektik": 2723, "surf_helium_fix": 2351, "surf_hellenic": 3050, "surf_helljumper": 2890, "surf_helloworld": 2414, "surf_hero": 2504, "surf_highlands": 2539, "surf_hob": 2537, "surf_holiday": 2469, "surf_hollow": 2896, "surf_honour": 2368, "surf_hope": 2424, "surf_hotwheels_fix": 2367, "surf_hourglass": 3063, "surf_huh": 2444, "surf_hurrr": 2467, "surf_hydrogen": 2285, "surf_hyper": 2197, "surf_hyper2": 2198, "surf_iceworld": 2658, "surf_illumination": 2273, "surf_illumination2": 2181, "surf_illusion": 2299, "surf_imaginarium": 2654, "surf_imagine_fix": 2242, "surf_imex": 2351, "surf_impact": 2225, "surf_in_space": 2554, "surf_indecisive": 2803, "surf_industries": 2372, "surf_infamous_ksf": 2246, "surf_infected": 2403, "surf_infected_h": 2401, "surf_inferno": 2734, "surf_infrared": 2223, "surf_ing": 2505, "surf_injection_njv": 2266, "surf_inner": 2362, "surf_innokia": 2254, "surf_inrage": 2469, "surf_inrage2": 2599, "surf_insects": 2417, "surf_insideout_final": 2351, "surf_insignia_b1": 2300, "surf_insomnia": 2169, "surf_inspire": 2687, "surf_instantdeath": 2160, "surf_intense_ksf": 2213, "surf_interceptor": 2220, "surf_interference": 2595, "surf_interstellar": 2311, "surf_intra": 2401, "surf_island": 2779, "surf_ivory": 2584, "surf_ixtab": 2205, "surf_izded": 2664, "surf_jagerbomb": 2412, "surf_jaqen": 2582, "surf_jaqen2": 2497, "surf_jenocide": 2472, "surf_jitterbug": 2454, "surf_jive": 2613, "surf_jizznipples": 2248, "surf_journeys": 2589, "surf_joutsenlaulu": 2214, "surf_jumble": 2529, "surf_junglepics_ksf": 2457, "surf_jusched_beta1": 2212, "surf_juturna": 2544, "surf_kaaba": 2442, "surf_kairo": 2429, "surf_kalium": 2214, "surf_kalium2": 2249, "surf_kartune": 2153, "surf_kawaii": 2442, "surf_kepler": 2396, "surf_kira": 2396, "surf_kismet": 2213, "surf_kitsune": 2482, "surf_kitsune2": 2210, "surf_kloakk": 2922, "surf_klue": 2632, "surf_koa": 2566, "surf_korn": 2469, "surf_kraken": 2830, "surf_krow10": 2920, "surf_kultur": 2141, "surf_kvas": 2824, "surf_kz_mix_journeys": 2222, "surf_kz_protraining": 2134, "surf_lab": 2379, "surf_lament_ksf": 2598, "surf_lax": 2228, "surf_leesriize_ksf": 2408, "surf_leet_xl_beta7z": 3284, "surf_legendary": 2259, "surf_legends": 3070, "surf_leidenfrost": 2594, "surf_lepidus": 2215, "surf_lessons": 2517, "surf_liberation": 2270, "surf_liberation2": 2417, "surf_lies_ksf": 2373, "surf_life_of_cow": 2436, "surf_lighthouse": 2543, "surf_like_this": 2374, "surf_limbo": 2246, "surf_liminal": 2044, "surf_listless_ksf": 2562, "surf_lithium": 2376, "surf_lithium2": 2222, "surf_lockdown": 2691, "surf_lodypreview": 2140, "surf_loentra": 2311, "surf_lolrevlis": 2101, "surf_lolrevlis2": 2370, "surf_looksmodern": 2125, "surf_lore": 2362, "surf_lost": 2457, "surf_lost2": 2546, "surf_loves_spliff": 2166, "surf_lovetunnel": 2860, "surf_low_production": 2786, "surf_loweffort": 2266, "surf_loweffort2": 2444, "surf_lowestbidder": 2742, "surf_lt_omnific": 2071, "surf_lt_unicorn": 2214, "surf_lucid": 2662, "surf_lullaby_ksf": 2353, "surf_luminaris_refix": 2483, "surf_lux": 2774, "surf_map_h": 2303, "surf_map_njv": 2334, "surf_marah": 2519, "surf_marbleblast_intermediate": 2325, "surf_mash-up": 2093, "surf_masonry": 2200, "surf_mate": 2474, "surf_mdrn": 2644, "surf_me": 2422, "surf_medley_fix": 2136, "surf_mellow": 2458, "surf_meme": 2363, "surf_memories": 2372, "surf_mephobia_final": 2108, "surf_mesa_aether": 2522, "surf_mesa_fixed": 2650, "surf_mesa_mine": 2570, "surf_metallic": 2198, "surf_metalpipes": 2636, "surf_metalwall": 2374, "surf_methadone": 2342, "surf_midnight": 2415, "surf_midsommar": 2387, "surf_milkyway": 2706, "surf_minecraft_fix": 2372, "surf_minigolf_ksf": 2219, "surf_minimumwage": 2128, "surf_minuet_ksf": 2763, "surf_misc": 2287, "surf_missing_no": 2453, "surf_mom_fix": 2610, "surf_monkeys": 2579, "surf_monkeys2": 2563, "surf_monolith": 2285, "surf_monotony_ksf": 2337, "surf_morbid": 2340, "surf_morbid2": 2330, "surf_mudkip": 2381, "surf_muerto": 2333, "surf_mushroom_ksf": 2306, "surf_mwag_reloaded": 2172, "surf_mynah_final": 2401, "surf_n_turf": 2607, "surf_nac": 2356, "surf_nebula": 2696, "surf_nemesis": 2387, "surf_neoplasma_ksf": 2140, "surf_neoteric_retexture": 2386, "surf_nesquik": 2338, "surf_network_2009": 2528, "surf_network_2013": 2262, "surf_network2008_final": 2685, "surf_networked": 2378, "surf_nightingale": 2527, "surf_nightmare": 2198, "surf_nikolo": 2585, "surf_noble": 2393, "surf_nocturn": 2240, "surf_north": 2147, "surf_nostromo": 2468, "surf_not_quite_goliath": 2545, "surf_not_so_disaster": 2424, "surf_not_so_generated": 2251, "surf_not_so_prosurf": 2043, "surf_not_so_quick": 2282, "surf_not_so_sinister_ksf": 2436, "surf_nova": 2802, "surf_nsz_fix": 2322, "surf_nuclear": 2698, "surf_null": 3281, "surf_ny_advance": 2214, "surf_ny_momentum_v3_1": 2437, "surf_ny_momentum2_ksf": 2319, "surf_ny_platinum": 2330, "surf_ny_superhappiest_b3": 2583, "surf_nyx": 2707, "surf_nyze": 2110, "surf_oasis": 2452, "surf_oddworld": 2239, "surf_odyssey": 2544, "surf_offskill": 2221, "surf_ofrenda": 2553, "surf_ofsfice": 3103, "surf_olivia": 2812, "surf_olympics": 2499, "surf_omnibus": 2326, "surf_oneiric": 2624, "surf_oompa_loompa": 2497, "surf_oompa2": 2649, "surf_orbion": 2202, "surf_ori_l": 2380, "surf_original": 2426, "surf_orthodox": 2299, "surf_our": 2639, "surf_outra": 2457, "surf_outside": 2330, "surf_overgrowth": 2306, "surf_overgrowth2": 2192, "surf_pagoda": 2841, "surf_palais": 2576, "surf_palette_fix": 2220, "surf_palm": 2703, "surf_pancake": 2631, "surf_pandemonium_njv": 2341, "surf_pandora": 2621, "surf_panta_rhei": 2267, "surf_pantheon": 2838, "surf_papertown": 2949, "surf_paradigm": 2789, "surf_paranoid_enigma": 2273, "surf_parc_colore": 2364, "surf_parrot_selector": 2462, "surf_parrot_selector_h": 2410, "surf_pathfinder": 2486, "surf_pavilion": 2210, "surf_perennial": 2649, "surf_perforated_restored": 2157, "surf_perihelion": 2579, "surf_petrus": 2537, "surf_phantasia": 2518, "surf_pipeline": 2281, "surf_placid": 2376, "surf_plaguelands_beta7a": 2401, "surf_plethora_fix": 2315, "surf_pls": 2484, "surf_pogchamp": 2293, "surf_polonia": 2355, "surf_polygon": 2275, "surf_polytron": 2321, "surf_pools": 2828, "surf_porn_fix": 2567, "surf_portal_game4": 2679, "surf_pox": 3244, "surf_prelude_fix": 2772, "surf_premium": 2386, "surf_presmon_fix": 2500, "surf_prevail": 2478, "surf_pride": 2151, "surf_prime_time_r3vamp": 2940, "surf_primero_fix": 2760, "surf_prismatic_ksf": 2633, "surf_progress_fix": 2404, "surf_proliferation": 2349, "surf_prolix_fix": 2272, "surf_prosaic": 2306, "surf_prosperity_v2": 2231, "surf_prosurf": 2105, "surf_proximity_final": 2328, "surf_psi_fixed": 2243, "surf_psychedelia": 2729, "surf_psycho": 2318, "surf_pure": 2254, "surf_purgatory": 2349, "surf_pyzire_retexture": 2619, "surf_qlimax_q": 2356, "surf_quake": 2086, "surf_quantum_njv": 2574, "surf_quarantine": 2076, "surf_quasar_final": 2254, "surf_quattro": 2252, "surf_queen_of_the_ween": 2558, "surf_quickie_fix": 3020, "surf_quilavar": 2482, "surf_quirky": 2963, "surf_r-ne": 2406, "surf_race_final": 2610, "surf_radiant": 2712, "surf_ragequit": 2298, "surf_rands": 2096, "surf_raphaello": 2568, "surf_rapid": 2650, "surf_raqqit": 2679, "surf_ravine": 2668, "surf_razer_final": 2468, "surf_reactor": 2383, "surf_rebel_resistance_final3": 2878, "surf_rebel_scaz_ksf": 3344, "surf_redemption_b1": 2316, "surf_refraxis": 2487, "surf_remeanian": 2553, "surf_replicant": 2201, "surf_reprise": 2544, "surf_resort": 2471, "surf_resource": 2551, "surf_retroartz": 2500, "surf_reverie": 2914, "surf_revolution_fix": 2384, "surf_rewind": 2292, "surf_rez": 2473, "surf_rez2": 2296, "surf_ripper": 2400, "surf_rise": 2403, "surf_rocco_v2": 2680, "surf_roman_v2": 2702, "surf_rookie": 2315, "surf_royal_fix": 2352, "surf_rst": 2410, "surf_rubiks_cube": 2421, "surf_runewords": 2377, "surf_runewords2": 2375, "surf_runewords2_lod": 2514, "surf_ruse": 2346, "surf_rustic_v2": 2304, "surf_s_t_a_t_i_o_n": 2261, "surf_sacrifice": 2275, "surf_salient": 2326, "surf_salient2": 2259, "surf_salmari": 2480, "surf_salvador_ksf": 2682, "surf_salvation": 2572, "surf_sanctuary": 2405, "surf_sandbrick": 2281, "surf_sanding_ksf": 2440, "surf_sandman_v2": 2351, "surf_sandstorm2": 2459, "surf_sandtrap": 2957, "surf_sandtrap2": 2809, "surf_sanguine": 2225, "surf_santorini_ksf": 2541, "surf_santorini2": 2529, "surf_santorini3": 2251, "surf_satellite_fix": 2836, "surf_saturday": 2580, "surf_savant_njv": 2186, "surf_sc_colours": 2150, "surf_sc_essence_v2": 2183, "surf_scarlet_ksf": 2575, "surf_school_fix": 2345, "surf_sci_fi": 2367, "surf_seaside": 2193, "surf_seaworld_fix": 2470, "surf_secluded": 2321, "surf_second": 2580, "surf_sedona": 2648, "surf_selenka": 2428, "surf_selenka2": 2598, "surf_semesterbreak": 2497, "surf_sempar_njv": 2191, "surf_sensation_fix": 2250, "surf_sentient": 2511, "surf_sequoia_fix": 2644, "surf_seraph": 2544, "surf_serenity": 2440, "surf_serenity2": 2408, "surf_sewers": 2565, "surf_sexplizooimed": 2199, "surf_sexyartz_njv": 2309, "surf_sh": 2357, "surf_shade": 2593, "surf_shady_h": 2649, "surf_shambles": 2493, "surf_shape": 2623, "surf_shibboleth": 2075, "surf_shodan": 2453, "surf_shoria": 2444, "surf_shy": 2417, "surf_sidelines": 2254, "surf_sidistic": 2405, "surf_silent": 2926, "surf_simpsons_source": 2364, "surf_simpsons2": 2250, "surf_sinister_evil_fix": 2357, "surf_sinister2": 2170, "surf_sinner_ksf": 2329, "surf_sinsane_ez": 2638, "surf_sinsane_ksf": 2645, "surf_sinsane2": 2467, "surf_sippysip": 2430, "surf_sirena": 2037, "surf_sirius": 2508, "surf_sketchy": 2572, "surf_skill8": 2283, "surf_skill8_h": 2318, "surf_skipalot": 2558, "surf_sky_ages": 2375, "surf_sky_city": 2176, "surf_slate": 2393, "surf_sleeper": 2596, "surf_slob": 2385, "surf_slob2_fix": 2322, "surf_slobs": 2145, "surf_sluice_final": 2462, "surf_sluice2": 2393, "surf_smaragd_fix": 2420, "surf_smart": 2631, "surf_smile_njv": 2450, "surf_smol": 2454, "surf_sodacity": 2326, "surf_sofia_fix": 2875, "surf_solace": 2379, "surf_solitude": 2489, "surf_spacejam": 2527, "surf_spacemonkeys": 2586, "surf_spaceship_ksf": 2211, "surf_spectra": 2462, "surf_spectrum_njv": 2315, "surf_spooky": 2728, "surf_squirrelsonvacation": 2514, "surf_stagejuan_ksf": 2184, "surf_starvald": 2762, "surf_static": 2290, "surf_stick": 2301, "surf_stickybutt_alpha": 2291, "surf_stitched": 2237, "surf_stonework": 2194, "surf_stonework2": 2309, "surf_stonework3": 2134, "surf_stonework4": 2245, "surf_stonks": 2590, "surf_strafe": 2587, "surf_strike": 2140, "surf_suburbia": 2551, "surf_subway": 2625, "surf_summer_ksf": 2309, "surf_summit": 2975, "surf_sunday": 2464, "surf_sundown": 2515, "surf_sunnyhappylove": 2353, "surf_sunset": 2270, "surf_sunset2_fix": 2207, "surf_surreal": 2598, "surf_swagtoast": 2277, "surf_sylvan": 2511, "surf_symbiosis": 2409, "surf_synada": 2393, "surf_syria": 2448, "surf_syria_again": 2346, "surf_take1": 2634, "surf_taq": 2220, "surf_technical": 2781, "surf_technique": 2329, "surf_techslop": 2595, "surf_techsune_css": 2446, "surf_tempest": 2718, "surf_tempest2": 2365, "surf_tempest4": 2645, "surf_tenacious": 2456, "surf_tendies": 2978, "surf_tensile_njv": 2482, "surf_tensor": 2113, "surf_tensor2": 2069, "surf_tequila": 2643, "surf_the_distance": 2185, "surf_the_gloaming": 2612, "surf_the_internet": 2127, "surf_thembrium_njv": 2383, "surf_theme": 2250, "surf_thesteve": 2243, "surf_theunexpected": 2472, "surf_this_njv": 2395, "surf_threnody": 2783, "surf_timewarp": 2107, "surf_togo": 2519, "surf_tomb_redone": 2642, "surf_topology": 2032, "surf_tormentor": 2207, "surf_torque": 2363, "surf_torque2": 2226, "surf_torrential": 2618, "surf_tranquil": 2491, "surf_transient": 2139, "surf_trapped": 2158, "surf_trapped2": 2415, "surf_treefort": 2116, "surf_treespam": 2123, "surf_triggered_fix": 2265, "surf_trihard": 2144, "surf_tronia_refix": 2275, "surf_tronic_njv": 2352, "surf_tropic_ksf": 2283, "surf_tundra_v2": 2395, "surf_tuscany": 2339, "surf_twilight_njv": 2313, "surf_twist": 2747, "surf_two_colour": 2336, "surf_tycho_fix": 2376, "surf_tycho2": 2493, "surf_ultimate_fix": 2142, "surf_ultimatum": 2356, "surf_undergrowth": 2490, "surf_underworld": 2391, "surf_unraveled": 2130, "surf_unreal_njv": 2287, "surf_unreal2": 2172, "surf_unrequited": 2174, "surf_utopia_njv": 2822, "surf_vacant": 2705, "surf_vale": 2545, "surf_vale2": 2461, "surf_valpect": 2726, "surf_vantica": 2703, "surf_vast": 2111, "surf_vector_final": 2306, "surf_vegetables": 2344, "surf_velocity": 2276, "surf_verge": 2651, "surf_vertigo": 2389, "surf_vestige_fix": 2676, "surf_vienna": 2444, "surf_vitamin_e": 2400, "surf_void": 2843, "surf_volcanic": 2334, "surf_voteforthisone": 2394, "surf_warped": 2502, "surf_wasteland": 2526, "surf_wasteland2": 2551, "surf_water_run_ksf": 2701, "surf_waterworks": 2437, "surf_wazor_ksf": 2322, "surf_weirdcore": 2446, "surf_whatever": 2542, "surf_whiteout": 2619, "surf_whoknows_ksf": 2613, "surf_whoknows2": 2680, "surf_whoknows3": 2525, "surf_whynot": 2403, "surf_whynot2": 2371, "surf_wicked": 2539, "surf_wizard": 2307, "surf_wood": 2676, "surf_x": 2136, "surf_y": 2048, "surf_year3000": 2830, "surf_yellow": 2451, "surf_yolo": 2140, "surf_z": 2298, "surf_zae": 2551, "surf_zbig_ksf": 2375, "surf_zbig2": 2160, "surf_zealand": 2684, "surf_zeitgeist": 2157, "surf_zen": 2149, "surf_zen2": 2518, "surf_zenith": 2503, "surf_zeonine": 2155, "surf_zion": 2430, "surf_zoomathon": 2226, "surf_zoomboys": 2545, "surf_zor": 2833 };
var ksf_bonus_tiers_default = { "surf_4am": { "4": "X" }, "surf_666": { "6": "S" }, "surf_abandoned": { "4": "X" }, "surf_affliction": { "4": "A" }, "surf_agony": { "1": "S" }, "surf_airflow": { "1": "B" }, "surf_amaro": { "1": "B" }, "surf_angelina": { "4": "S" }, "surf_angst": { "1": "A" }, "surf_anomaly": { "1": "A", "3": "S" }, "surf_anoobis": { "1": "S", "9": "A" }, "surf_antagonist": { "2": "X" }, "surf_antagonist2": { "2": "X", "7": "A" }, "surf_anubis": { "4": "X", "7": "S" }, "surf_aphelion": { "2": "A", "5": "A" }, "surf_asrown": { "1": "C" }, "surf_assail": { "4": "X" }, "surf_autosave": { "1": "A", "4": "X" }, "surf_axil": { "1": "A" }, "surf_axiom": { "4": "X" }, "surf_banana": { "1": "S", "3": "A" }, "surf_beginner_hell": { "1": "A" }, "surf_benevolent": { "1": "C" }, "surf_beyer2": { "1": "C" }, "surf_bikini_bottom": { "3": "S", "4": "X" }, "surf_blackheart": { "1": "A", "3": "S" }, "surf_breach": { "3": "S", "4": "X" }, "surf_bugs": { "4": "X" }, "surf_cannonball": { "1": "A", "2": "X" }, "surf_celestial": { "2": "S" }, "surf_cement": { "6": "S" }, "surf_centipedes": { "2": "S", "4": "X", "5": "Y" }, "surf_chasm": { "4": "C" }, "surf_chateau": { "1": "B" }, "surf_chungus_fungus": { "3": "X", "4": "X", "5": "A" }, "surf_cinnamon_fix": { "1": "A" }, "surf_corrosion": { "5": "S" }, "surf_corruption": { "1": "S", "5": "A", "6": "A" }, "surf_crucible": { "1": "X" }, "surf_damnation": { "3": "A" }, "surf_despair": { "4": "X" }, "surf_dova": { "2": "C" }, "surf_dragonfall": { "4": "X", "7": "S" }, "surf_dune": { "1": "A", "2": "S", "4": "S", "5": "S", "8": "S", "10": "Y" }, "surf_earthmover": { "1": "A", "2": "S" }, "surf_ebony": { "4": "A" }, "surf_embrace": { "5": "A" }, "surf_enigma": { "1": "S" }, "surf_enlightened": { "3": "S" }, "surf_eon": { "1": "C", "2": "C" }, "surf_epiphany": { "2": "S" }, "surf_era": { "1": "S" }, "surf_eryr": { "3": "C" }, "surf_eryr2_fix": { "2": "B", "3": "A" }, "surf_eunoia": { "3": "A" }, "surf_excess": { "8": "X" }, "surf_executioner": { "1": "X" }, "surf_exonic": { "2": "A", "3": "Y" }, "surf_expel": { "3": "S", "5": "X" }, "surf_ezclap": { "1": "A" }, "surf_fabas": { "4": "S" }, "surf_facility": { "1": "A", "3": "A", "4": "X" }, "surf_fiellu": { "2": "S", "4": "Y" }, "surf_firedancer": { "4": "X", "5": "S", "6": "A" }, "surf_fornax": { "2": "A", "3": "A", "4": "Y" }, "surf_frost": { "4": "B" }, "surf_frus": { "2": "A" }, "surf_fungus": { "4": "A" }, "surf_garden_h": { "3": "A" }, "surf_gary_barlow": { "1": "S" }, "surf_germania": { "1": "S" }, "surf_gigapede": { "3": "X", "4": "Y", "5": "X", "6": "X" }, "surf_gloomy": { "1": "X" }, "surf_goliath": { "1": "B", "2": "A", "3": "A", "4": "S" }, "surf_hades2": { "3": "B", "4": "X" }, "surf_happyhug": { "1": "S" }, "surf_hardline": { "1": "S", "2": "X" }, "surf_hektik": { "1": "S" }, "surf_helloworld": { "3": "A" }, "surf_highlands": { "3": "A", "4": "X" }, "surf_hollow": { "2": "A" }, "surf_huh": { "3": "B", "4": "S", "6": "A" }, "surf_illumination2": { "3": "C" }, "surf_inferno": { "2": "X" }, "surf_infrared": { "5": "S" }, "surf_innokia": { "3": "B" }, "surf_izded": { "2": "B" }, "surf_jagerbomb": { "2": "A" }, "surf_jaqen": { "3": "B" }, "surf_jaqen2": { "1": "C", "2": "B", "3": "A" }, "surf_jitterbug": { "3": "S" }, "surf_journeys": { "3": "C" }, "surf_jumble": { "2": "S" }, "surf_kairo": { "1": "A", "3": "B", "6": "A" }, "surf_kismet": { "2": "Y" }, "surf_kultur": { "4": "A" }, "surf_kvas": { "3": "A", "4": "X" }, "surf_life_of_cow": { "1": "A" }, "surf_loweffort": { "1": "S" }, "surf_mdrn": { "2": "B", "4": "X" }, "surf_medley": { "3": "X", "4": "Y" }, "surf_memories": { "2": "B" }, "surf_midsommar": { "1": "B", "2": "S", "4": "S" }, "surf_minigolf": { "2": "A" }, "surf_monkeys2": { "4": "S" }, "surf_monolith": { "4": "Y", "5": "X", "6": "X", "7": "S", "8": "X", "9": "Y", "10": "S" }, "surf_n_turf": { "3": "S", "9": "A" }, "surf_nebula": { "3": "B" }, "surf_neoplasma": { "2": "S" }, "surf_neoteric": { "1": "A" }, "surf_nesquik": { "5": "S", "6": "S" }, "surf_nightmare": { "1": "S" }, "surf_not_so_disaster": { "2": "D", "3": "A", "4": "B" }, "surf_not_so_quick": { "1": "A", "2": "C", "4": "A", "5": "B", "6": "A" }, "surf_not_so_zen": { "3": "A", "5": "X", "6": "B" }, "surf_null": { "1": "A", "2": "A", "3": "S", "4": "X", "5": "S" }, "surf_ofrenda": { "2": "A", "6": "S" }, "surf_olivia": { "4": "S" }, "surf_our": { "3": "A", "4": "S" }, "surf_outra": { "3": "S" }, "surf_palm": { "1": "C" }, "surf_pancake": { "1": "C" }, "surf_pandemonium": { "1": "D" }, "surf_panta_rhei": { "2": "A" }, "surf_papertown": { "3": "A", "5": "A" }, "surf_paradigm": { "1": "S", "2": "A" }, "surf_pls": { "4": "S", "9": "B", "10": "S" }, "surf_polonia": { "2": "A" }, "surf_pools": { "3": "A" }, "surf_prosurf": { "3": "S", "4": "Y", "5": "X" }, "surf_pyzire": { "4": "X" }, "surf_quake": { "2": "S", "4": "A", "6": "A" }, "surf_queen_of_the_ween": { "2": "S", "3": "S" }, "surf_quickie_fix": { "3": "D", "5": "B" }, "surf_quirky": { "4": "S" }, "surf_radiant": { "3": "X", "4": "X" }, "surf_remeanian": { "8": "A", "9": "S" }, "surf_resource": { "4": "B" }, "surf_rewind": { "4": "A" }, "surf_rise": { "4": "S" }, "surf_rocco_v2": { "2": "A" }, "surf_rubiks_cube": { "1": "A" }, "surf_runewords": { "4": "B" }, "surf_runewords2": { "4": "A", "5": "B" }, "surf_ruse": { "4": "A", "9": "X" }, "surf_salient": { "2": "A" }, "surf_salient2": { "2": "A" }, "surf_sanctuary": { "3": "X" }, "surf_sandtrap": { "3": "A" }, "surf_sandtrap2": { "4": "S" }, "surf_saturday": { "2": "S" }, "surf_scarlet": { "1": "A" }, "surf_second": { "1": "D" }, "surf_selenka": { "2": "C" }, "surf_selenka2": { "1": "S" }, "surf_seraph": { "1": "B" }, "surf_serenity": { "3": "C" }, "surf_shape": { "1": "Y" }, "surf_shibboleth": { "4": "X", "7": "S", "8": "S" }, "surf_shodan": { "8": "A", "9": "A", "10": "X" }, "surf_shoria": { "1": "C" }, "surf_simpsons2": { "1": "A", "4": "S" }, "surf_sinister_evil": { "1": "A", "2": "A" }, "surf_sinsane": { "1": "X" }, "surf_sinsane2": { "3": "X", "4": "X" }, "surf_sirena": { "3": "S" }, "surf_skipalot": { "2": "S", "4": "A" }, "surf_sky_city": { "1": "X" }, "surf_slate": { "4": "S" }, "surf_smol": { "1": "A", "4": "X" }, "surf_spacemonkeys": { "3": "S" }, "surf_spectra": { "1": "C" }, "surf_starvald": { "1": "X", "2": "X", "3": "X", "4": "X" }, "surf_stitched": { "1": "X" }, "surf_strike": { "1": "S" }, "surf_synada": { "3": "C" }, "surf_technical": { "1": "A" }, "surf_technique": { "4": "A", "5": "A" }, "surf_techslop": { "1": "S" }, "surf_tensor2": { "1": "S", "3": "X", "5": "X", "6": "S" }, "surf_thesteve": { "1": "A", "2": "X" }, "surf_theunexpected": { "1": "A" }, "surf_threnody": { "1": "A" }, "surf_tormentor": { "3": "S", "4": "S" }, "surf_trihard": { "1": "C" }, "surf_tronia": { "2": "A" }, "surf_tycho": { "2": "A", "4": "S" }, "surf_vacant": { "1": "S" }, "surf_valpect": { "1": "S" }, "surf_vantica": { "4": "X" }, "surf_vienna": { "4": "S", "5": "A" }, "surf_vitamin_e": { "1": "A", "2": "S", "7": "X", "8": "Y" }, "surf_warped": { "1": "A", "2": "S" }, "surf_wizard": { "1": "B", "2": "B", "3": "B" }, "surf_zen2": { "3": "C", "5": "S" }, "surf_zeonine": { "2": "A" } };
var ksf_bonus_numbers_default = { "surf_1024": [5, 6, 7, 6, 6, 7, 6, 6, 4], "surf_1998": [5], "surf_1day": [2], "surf_2012_beta12": [3], "surf_25_lighters": [4, 3, 2], "surf_2pacisalive": [2], "surf_4am": [1, 6, 7, 8, 6, 7], "surf_4dimensional": [6], "surf_4head": [2, 3, 5, 3], "surf_6": [2], "surf_666": [2, 3, 1, 3, 3, 6], "surf_81st_network": [4], "surf_8bit": [2], "surf_ab": [4, 5, 4, 6, 6, 7], "surf_abandoned": [3, 3, 2, 9], "surf_ace": [2], "surf_activation": [4, 4, 3, 6], "surf_adrift_fix": [5], "surf_adtr_njv": [2], "surf_adventure_final": [3, 2, 3, 4, 3, 3, 4], "surf_aeron": [4], "surf_affliction": [5, 4, 4, 6, 6, 3, 6, 4, 5, 7], "surf_agony": [7], "surf_aircontrol_ksf": [5, 1], "surf_airflow": [6], "surf_amaro": [6], "surf_amateur_v2b": [3], "surf_and_destroy_fix": [2, 3], "surf_android_ksf": [3, 3, 6], "surf_andromeda": [2], "surf_angelina": [2, 3, 5, 7, 5, 7, 5, 4, 6], "surf_angst": [6, 4, 6], "surf_animals_ksf": [4], "surf_anomaly": [6, 3, 7], "surf_anoobis": [7, 4, 2, 4, 3, 4, 2, 6, 7, 5], "surf_antagonist": [2, 8], "surf_antagonist2": [4, 7, 5, 6, 3, 8, 7], "surf_anthropomorphic": [3], "surf_antimatter2": [5, 4, 5, 5, 5], "surf_anubis_ksf": [3, 6, 5, 8, 4, 3, 8, 7, 2], "surf_anything": [3, 5], "surf_anzchamps": [2], "surf_aphelion": [5, 6, 4, 5, 6, 6], "surf_apollo": [3, 4, 5, 5, 3, 5], "surf_aqua_fix": [2], "surf_arcade": [4], "surf_ardon_fix": [2, 2, 3, 4, 2, 4], "surf_artifex": [6], "surf_artois": [1, 1, 2, 2, 2], "surf_asrown": [5], "surf_assail": [2, 3, 5, 8], "surf_atonement": [6, 5], "surf_aura": [1, 2, 1, 2, 2, 5, 4, 5], "surf_auroria2": [2], "surf_auroria_ksf": [4], "surf_autonomy": [6], "surf_autosave_fix": [6, 6, 4, 7, 4], "surf_autumn_fix": [3, 4], "surf_aux": [5, 4], "surf_awakening": [5], "surf_axil": [6, 4], "surf_axiom": [4, 4, 6, 7], "surf_banana_fix": [6, 5, 6], "surf_banger": [4], "surf_barbies_malibu_adventure": [3, 4, 4, 5, 6, 5, 3, 6, 3], "surf_bbb": [1, 2], "surf_be_gentle": [4, 5], "surf_beginner2": [3, 3, 1, 4], "surf_beginner_hell": [6], "surf_believe": [3, 4, 3], "surf_ben10": [6, 5, 5, 6, 5, 6, 4, 5, 6, 5], "surf_benevolent_refix": [4], "surf_beverages_remix": [1, 5, 5], "surf_beyer": [3], "surf_beyer2": [6, 3, 3, 3, 3], "surf_beyond": [1, 2], "surf_beyond2": [1, 1], "surf_bikini_bottom": [1, 3, 7, 8, 7, 6, 4], "surf_blackheart": [7, 7, 8], "surf_bluewall_v2": [4, 5, 5], "surf_bluewinter": [3], "surf_bnw_njv": [2], "surf_board_this_fix": [5, 6, 7, 6, 3, 5, 5, 4], "surf_bob": [3], "surf_bonk": [4, 4], "surf_boogie_woogie": [1, 3, 4, 3, 5, 3], "surf_bork_nbv": [2], "surf_bossfight": [2], "surf_botanica": [5, 5, 5, 5, 6, 5], "surf_breach": [6, 4, 7, 9], "surf_brodderlands": [1], "surf_brutalist": [7], "surf_bugs": [5, 6, 6, 8, 7, 9], "surf_bumpybusride": [3], "surf_calibration": [7], "surf_calycate2": [2], "surf_calycate_ksf": [3], "surf_calzone": [2], "surf_cannonball": [6, 8], "surf_cartoon": [4], "surf_castlewalls": [5, 5], "surf_cavemissile_fix": [2, 3, 3, 2], "surf_cavity": [9, 6, 5, 5], "surf_celestial": [2, 7, 5], "surf_cement": [4, 4, 3, 5, 5, 7, 4], "surf_centipedes": [4, 7, 7, 8, 9], "surf_chaos_fix": [1], "surf_chasm": [2, 3, 4, 5], "surf_chateau_fix": [5, 3, 4], "surf_christmas": [4, 3], "surf_christmas2": [4], "surf_christmas3": [7], "surf_chromatic": [3, 2, 5, 6], "surf_chungus_fungus": [5, 4, 8, 7, 7, 6], "surf_cinnamon_fix": [6, 4, 5], "surf_citypop": [5, 7, 2, 4], "surf_color_fix": [4], "surf_commune_too_beta5": [1, 1], "surf_concretejungle_fix": [5, 4, 5, 5, 4], "surf_consistenza_diversa": [6, 6], "surf_constrictor_remix": [5], "surf_construction": [4], "surf_coralis_ksf": [2, 3], "surf_core_refix": [5, 6], "surf_corrosion": [4, 2, 4, 4, 6, 7], "surf_corruption": [7, 5, 2, 3, 6, 6], "surf_cosmo": [3, 6], "surf_crank": [4, 6, 5, 6, 5], "surf_creation": [6], "surf_crimson": [6, 5, 6], "surf_crucible": [8], "surf_crush": [3], "surf_crush2": [5], "surf_crystal": [3, 2], "surf_cyberwave_ksf": [1], "surf_cyka_ksf": [2, 4], "surf_damn": [4, 5], "surf_damnation": [6, 5, 7], "surf_deadline": [4, 4], "surf_deceptive_final": [4], "surf_delight": [4, 2, 3], "surf_delta": [3, 4], "surf_demise": [4], "surf_depths": [5], "surf_desolate": [4, 4, 4], "surf_despair": [2, 5, 5, 8, 4, 4, 5, 2, 3, 3], "surf_devil": [5], "surf_devs_ksf": [6, 5, 6], "surf_dhyana": [4, 2], "surf_diamond_beta1": [5], "surf_diet_mountain_dew": [5, 8], "surf_diminsion": [2, 4], "surf_disappointed_fix": [7], "surf_disaster": [4, 6], "surf_distraction_v2": [4], "surf_diverge": [3], "surf_domain": [2, 4], "surf_doodles_njv": [6], "surf_doomsday": [5, 5], "surf_dova": [4, 3], "surf_dragon": [4], "surf_dragonfall": [2, 3, 5, 8, 3, 6, 7], "surf_dread": [6, 5], "surf_drifting": [3], "surf_driftless": [2], "surf_duggywuggy": [4], "surf_dune": [6, 8, 7, 8, 8, 5, 6, 7, 4, 9], "surf_dusk": [2], "surf_dynamics_fixed": [5], "surf_dynasty": [3], "surf_earthmover": [6, 7, 6, 4, 5, 6], "surf_ebony": [4, 4, 3, 5], "surf_echo": [3, 2, 3], "surf_edge": [3, 5, 2], "surf_efficacy": [3, 4, 3], "surf_eggplant": [2, 4, 5], "surf_egypt2": [1], "surf_elements_beta3": [1], "surf_elites_v2": [3], "surf_elysium": [3], "surf_elysium2": [4], "surf_elysium3": [2, 4], "surf_elysium4": [6, 4, 6], "surf_elysium5": [3, 5, 3, 4], "surf_ember2": [1, 2], "surf_embrace": [4, 3, 4, 6, 7, 5], "surf_emerald": [6], "surf_endeavor": [3, 5], "surf_enigma": [7, 6], "surf_enlightened_ksf": [3, 3, 7], "surf_eon_fix": [5, 5, 6], "surf_epic": [1], "surf_epicube": [6, 5], "surf_epiphany": [6, 6, 3, 2], "surf_epithet": [3, 3], "surf_era": [7, 7, 6], "surf_eryr": [4, 5, 5], "surf_eryr2_fix": [4, 6, 6], "surf_ethereal": [1, 1], "surf_eunoia": [4, 4, 6], "surf_excavation": [3, 4, 2, 3, 4, 6, 6], "surf_excess": [3, 3, 3, 7, 5, 3, 4, 8, 2], "surf_executioner": [9, 5], "surf_exogenesis": [2], "surf_exonic": [7, 7, 9], "surf_expel": [5, 5, 8, 6, 7, 7], "surf_extremex2_5": [6, 5], "surf_exurbia2": [1], "surf_exurbia_v2": [1], "surf_ezclap": [5], "surf_fabas": [2, 6, 3, 7], "surf_facility": [5, 3, 6, 8], "surf_faint_fix": [3, 5], "surf_fairy": [6, 3, 4, 4], "surf_fast": [5, 1, 7], "surf_ferros": [2, 3], "surf_fiellu_ksf": [4, 7, 5, 9], "surf_firedancer": [6, 5, 5, 9, 7, 6, 6], "surf_flatliners": [5], "surf_flow_ksf": [4, 3], "surf_flyin_fortress_fix": [3], "surf_for_shareholder_value": [3], "surf_forbidden_ways_ksf": [3], "surf_forgotten": [1, 4, 2, 3, 3, 2], "surf_fornax": [3, 6, 6, 9, 2, 4, 5], "surf_forsaken": [6, 2], "surf_fortress_ksf": [5, 3, 5, 5, 5, 5], "surf_fortum_fix": [1, 1], "surf_fractal": [5, 4], "surf_frequency_njv": [3, 3], "surf_frey2_ksf": [3, 4], "surf_frey_remake": [2, 3], "surf_friday": [4], "surf_froots2": [5, 6, 3, 4], "surf_froots_ksf": [4, 2, 1, 3, 6, 2, 1, 2], "surf_frost": [3, 4, 4, 5, 6, 5, 4, 2], "surf_fruits": [3], "surf_fruits2": [6], "surf_frus_njv": [5, 7], "surf_fuchnut": [3, 5, 7, 6], "surf_fuckyall": [3], "surf_fungus": [3, 5, 6, 7, 5], "surf_funhouse2": [5, 5, 5, 4, 7, 5, 5], "surf_garden": [2, 1, 1], "surf_garden_h": [4, 2, 5], "surf_gary_barlow": [6, 6], "surf_gekar": [3, 5], "surf_germania": [7, 7], "surf_ghost_busters": [7], "surf_gigapede": [2, 4, 9, 9, 8, 8], "surf_gleam": [2, 3], "surf_gleam2": [4, 5, 5, 3], "surf_globalchaos": [1], "surf_gloomy": [8, 5, 5, 5], "surf_goldarn": [4], "surf_golden_refix": [3, 2, 6], "surf_goliath": [4, 5, 6, 7], "surf_gradient": [5], "surf_graphia": [2], "surf_greek_ksf": [5, 6, 6], "surf_greenhouse": [6], "surf_grid_ksf": [3, 4, 4, 4], "surf_grotto": [5, 5, 4], "surf_guitar_hi": [1], "surf_hades": [2, 4], "surf_hades2": [2, 2, 5, 8, 2], "surf_halloween_fix": [4, 6], "surf_happyhands": [2, 2], "surf_happyhands3": [1, 4, 2], "surf_happyhands4": [4, 3], "surf_happyhug": [7, 4, 6, 2], "surf_hardline": [7, 7, 6, 6], "surf_harmony_fix": [4, 6, 4], "surf_haze": [6, 6, 5, 4, 5, 5], "surf_healthy": [5], "surf_heaven_njv": [2], "surf_hedron": [4, 2], "surf_hektik": [7, 5, 5, 7, 5], "surf_hellenic": [6], "surf_helljumper": [5, 4, 4, 4, 6], "surf_helloworld": [4, 3, 6], "surf_hero": [5, 5, 5, 6, 6], "surf_highlands": [1, 3, 6, 8], "surf_hob": [2, 3], "surf_hollow": [5, 6], "surf_honour": [4, 3, 3], "surf_hope": [4], "surf_hotwheels_fix": [2, 3, 4, 4, 7, 6, 4, 8], "surf_huh": [3, 3, 6, 7, 3, 5], "surf_hyper": [5], "surf_hyper2": [4], "surf_iceworld": [4], "surf_illumination": [3, 2, 4, 4, 1, 4], "surf_illumination2": [4, 4, 5], "surf_illusion": [2, 6, 5], "surf_imaginarium": [2, 3, 3], "surf_in_space": [4], "surf_indecisive": [4], "surf_infamous_ksf": [5], "surf_inferno": [6, 8], "surf_infrared": [5, 6, 6, 6, 7], "surf_ing": [3, 2], "surf_injection_njv": [3], "surf_innokia": [3, 4, 5, 4], "surf_inrage2": [4], "surf_insects": [7, 6, 6, 4], "surf_insomnia": [3, 7, 5, 6, 4, 6], "surf_inspire": [3], "surf_instantdeath": [3, 5, 4, 6], "surf_intense_ksf": [1, 5], "surf_interstellar": [4], "surf_ivory": [4, 1, 3], "surf_ixtab": [5], "surf_izded": [5, 4, 6], "surf_jagerbomb": [5, 6], "surf_jaqen": [4, 4, 6], "surf_jaqen2": [5, 6, 7], "surf_jenocide": [3], "surf_jitterbug": [4, 6, 8], "surf_jive": [5, 6], "surf_joutsenlaulu": [5, 6, 5, 8], "surf_jumble": [5, 7, 6, 4], "surf_juturna": [1], "surf_kaaba": [2], "surf_kairo": [6, 4, 5, 4, 4, 6], "surf_kalium": [4], "surf_kartune": [5, 4, 3, 6, 4, 6], "surf_kepler": [3, 2], "surf_kira": [5], "surf_kismet": [5, 9], "surf_kitsune2": [3, 3, 1, 2], "surf_kloakk": [5, 4, 1, 1], "surf_klue": [4], "surf_koa": [4], "surf_korn": [2, 6, 6], "surf_kraken": [6, 5, 6], "surf_krow10": [2], "surf_kultur": [6, 6, 8, 6, 4, 7], "surf_kvas": [1, 3, 6, 9], "surf_kz_mix_journeys": [3, 5, 4], "surf_kz_protraining": [3, 4, 4, 2], "surf_lab": [5, 5], "surf_lament_ksf": [3], "surf_lax": [6, 5, 4], "surf_leesriize_ksf": [3, 3, 4, 5], "surf_leidenfrost": [2], "surf_lepidus": [4], "surf_lessons": [3, 2, 4], "surf_liberation": [1], "surf_liberation2": [2, 1], "surf_life_of_cow": [6, 4], "surf_like_this": [4, 4, 5, 4], "surf_limbo": [4, 6], "surf_listless_ksf": [3, 2, 6, 6, 4], "surf_lithium": [3], "surf_lockdown": [2, 3], "surf_loentra": [6, 6], "surf_lolrevlis": [4], "surf_lolrevlis2": [3], "surf_lore": [1, 1], "surf_lost": [2, 3, 2, 6], "surf_lost2": [1, 3, 2, 6], "surf_loves_spliff": [5], "surf_low_production": [3, 2], "surf_loweffort": [7], "surf_loweffort2": [2, 3, 4, 5, 4], "surf_lowestbidder": [7], "surf_lt_omnific": [4, 5, 4], "surf_lt_unicorn": [5, 3, 3, 4], "surf_lucid": [3, 3, 2, 3], "surf_luminaris_refix": [3, 4, 5, 5, 4, 5], "surf_map_njv": [5], "surf_marbleblast_intermediate": [5], "surf_mate": [2, 3, 5, 2, 3], "surf_mdrn": [2, 4, 3, 8], "surf_me": [2, 3, 3, 4], "surf_medley_fix": [6, 6, 8, 9], "surf_meme": [1, 4], "surf_memories": [5, 5], "surf_mephobia_final": [5], "surf_mesa_mine": [2], "surf_metalpipes": [4, 7, 7, 5], "surf_methadone": [4], "surf_midnight": [3, 5, 5, 5], "surf_midsommar": [4, 6, 4, 7], "surf_minecraft_fix": [7, 5], "surf_minigolf_ksf": [2, 7], "surf_minimumwage": [4], "surf_mom_fix": [2], "surf_monkeys": [3, 6, 4, 6, 4, 5], "surf_monkeys2": [7, 6, 5, 6], "surf_monolith": [4, 5, 7, 9, 8, 8, 7, 8, 9, 7], "surf_monotony_ksf": [3, 5], "surf_morbid2": [2, 5], "surf_mudkip": [3, 4, 3, 4, 6], "surf_muerto": [7], "surf_mushroom_ksf": [3], "surf_mwag_reloaded": [3, 3, 3, 6, 3], "surf_n_turf": [3, 2, 7, 5, 5, 5, 6, 5, 7, 7], "surf_nac": [5, 3], "surf_nebula": [2, 5, 4], "surf_nemesis": [3, 5], "surf_neoplasma_ksf": [2, 7], "surf_neoteric_retexture": [6, 3, 3, 2], "surf_nesquik": [3, 5, 5, 5, 7, 7], "surf_network2008_final": [1], "surf_nightingale": [3, 3, 3, 7, 8, 5, 4], "surf_nightmare": [8], "surf_noble": [2], "surf_nocturn": [2, 3], "surf_north": [5, 5, 2, 5], "surf_nostromo": [4, 4], "surf_not_so_disaster": [3, 4, 6, 5, 5], "surf_not_so_generated": [6, 4, 6], "surf_not_so_prosurf": [6, 5, 5, 6, 6, 5, 6], "surf_not_so_quick": [6, 5, 4, 6, 5, 6], "surf_not_so_sinister_ksf": [2, 3, 1], "surf_nova": [2, 5, 4], "surf_nsz_fix": [4, 4, 6, 5, 8, 6], "surf_nuclear": [1, 4], "surf_null": [5, 6, 7, 7, 6], "surf_ny_momentum2_ksf": [5], "surf_ny_platinum": [2], "surf_nyx": [2, 3, 5], "surf_nyze": [4, 5], "surf_oasis": [1, 2], "surf_oddworld": [2, 4], "surf_offskill": [6], "surf_ofrenda": [5, 7, 4, 3, 5, 7], "surf_ofsfice": [2], "surf_olivia": [4, 2, 5, 7, 6], "surf_oneiric": [6], "surf_oompa2": [5], "surf_original": [4], "surf_orthodox": [1, 1, 4, 4], "surf_our": [4, 6, 6, 7], "surf_outra": [2, 3, 7], "surf_outside": [2, 4, 4, 6, 3], "surf_overgrowth": [3, 4], "surf_overgrowth2": [6, 5], "surf_pagoda": [2, 2, 5], "surf_palm": [4, 2], "surf_pancake": [5], "surf_pandemonium_njv": [4, 5], "surf_panta_rhei": [6, 7], "surf_pantheon": [2, 5, 5], "surf_papertown": [4, 6, 6, 4, 6], "surf_paradigm": [7, 6, 4], "surf_parc_colore": [2, 4, 4, 3], "surf_perennial": [3, 3, 3], "surf_perihelion": [7, 4, 4, 5], "surf_pipeline": [6, 6, 5, 4, 3], "surf_placid": [4], "surf_plaguelands_beta7a": [5], "surf_pls": [2, 3, 6, 7, 6, 7, 3, 6, 6, 7], "surf_polonia": [7, 6], "surf_polygon": [5, 7, 6, 6], "surf_polytron": [6], "surf_premium": [1, 2], "surf_prevail": [5], "surf_pride": [5, 6, 6, 5, 4, 6, 7, 6], "surf_primero_fix": [5], "surf_prismatic_ksf": [5], "surf_proliferation": [3, 2], "surf_prosurf": [4, 6, 8, 9, 8], "surf_proximity_final": [2], "surf_psychedelia": [3], "surf_psycho": [2, 2], "surf_pyzire_retexture": [4, 3, 3, 7], "surf_quake": [5, 7, 6, 6, 6, 6, 5, 5, 6], "surf_quarantine": [5, 5], "surf_quasar_final": [5], "surf_queen_of_the_ween": [7, 7, 7], "surf_quickie_fix": [2, 2, 2, 3, 4], "surf_quirky": [2, 3, 6, 7, 7, 5, 6, 4, 6], "surf_r-ne": [1, 3, 3], "surf_race_final": [1, 3, 1, 2, 5], "surf_radiant": [5, 5, 7, 7], "surf_rands": [5, 2, 6], "surf_raphaello": [5, 4], "surf_rapid": [3], "surf_raqqit": [5, 2], "surf_rebel_scaz_ksf": [1], "surf_refraxis": [4, 2], "surf_remeanian": [4, 5, 5, 5, 6, 6, 6, 7, 8, 7], "surf_replicant": [4], "surf_reprise": [3, 4], "surf_resource": [5, 4, 4, 4], "surf_revolution_fix": [4, 6], "surf_rewind": [5, 5, 6, 7], "surf_rez": [1, 2], "surf_rez2": [3, 3, 4, 5], "surf_ripper": [1], "surf_rise": [3, 4, 5, 6, 4, 4, 6, 6], "surf_rocco_v2": [3, 7, 3], "surf_roman_v2": [3], "surf_rst": [5], "surf_rubiks_cube": [6, 5], "surf_runewords": [5, 6, 4, 4], "surf_runewords2": [5, 5, 5, 5, 5, 3], "surf_runewords2_lod": [6, 7, 3, 5, 5, 5], "surf_ruse": [4, 5, 6, 7, 5, 2, 6, 6, 9, 6], "surf_rustic_v2": [4], "surf_sacrifice": [4], "surf_salient": [3, 6], "surf_salient2": [4, 6], "surf_salvador_ksf": [2], "surf_salvation": [5, 4], "surf_sanctuary": [3, 2, 8], "surf_sandstorm2": [2], "surf_sandtrap": [1, 2, 6], "surf_sandtrap2": [1, 2, 5, 6], "surf_sanguine": [4], "surf_santorini2": [5], "surf_santorini3": [7, 4, 5, 6, 6], "surf_santorini_ksf": [5, 6, 3, 3, 5], "surf_saturday": [2, 7], "surf_savant_njv": [4], "surf_sc_colours": [3], "surf_sc_essence_v2": [6], "surf_scarlet_ksf": [7, 3, 6, 4], "surf_school_fix": [3], "surf_seaside": [3, 1, 5], "surf_secluded": [3, 5, 3, 4], "surf_second": [4], "surf_sedona": [4, 6, 4, 4, 5, 3, 3, 4, 4, 2], "surf_selenka": [5, 5], "surf_selenka2": [7, 7, 5, 5, 6], "surf_semesterbreak": [2, 3], "surf_sempar_njv": [5], "surf_sentient": [5], "surf_seraph": [5], "surf_serenity": [3, 3, 5], "surf_serenity2": [2, 6, 5, 4, 2], "surf_sexplizooimed": [6], "surf_shade": [5, 7, 4, 6, 5, 6, 6], "surf_shambles": [7, 5, 6], "surf_shape": [9], "surf_shibboleth": [6, 7, 6, 9, 5, 6, 7, 7, 7, 6], "surf_shodan": [1, 4, 4, 3, 4, 6, 4, 7, 6, 8], "surf_shoria": [5], "surf_shy": [2, 3], "surf_sidelines": [2], "surf_silent": [4], "surf_simpsons2": [6, 4, 5, 7], "surf_simpsons_source": [1, 1, 1, 1], "surf_sinister2": [6, 5], "surf_sinister_evil_fix": [6, 6], "surf_sinner_ksf": [3, 5, 5, 7], "surf_sinsane2": [8, 8, 8, 8], "surf_sinsane_ez": [3], "surf_sinsane_ksf": [8], "surf_sippysip": [3, 3], "surf_sirena": [3, 6, 7], "surf_sirius": [6, 6, 7], "surf_sketchy": [4, 5, 4], "surf_skipalot": [5, 7, 2, 6], "surf_sky_city": [7, 4, 5], "surf_slate": [5, 4, 5, 8], "surf_sleeper": [2], "surf_slob": [3], "surf_slobs": [5, 4], "surf_sluice2": [5, 7, 6, 6], "surf_sluice_final": [2, 3, 3, 3, 4], "surf_smart": [3], "surf_smol": [7, 5, 5, 8, 6], "surf_sodacity": [3, 3, 4, 3, 4, 4], "surf_sofia_fix": [1, 4, 4], "surf_solace": [5, 6, 4], "surf_solitude": [2, 1, 4, 5], "surf_spacejam": [1], "surf_spacemonkeys": [5, 7, 7, 6, 4], "surf_spaceship_ksf": [5, 3, 5], "surf_spectra": [4, 4], "surf_squirrelsonvacation": [2], "surf_stagejuan_ksf": [4, 4, 7], "surf_starlight": [0, 0, 0, 0], "surf_starvald": [8, 8, 8, 8], "surf_static": [2], "surf_stickybutt_alpha": [3], "surf_stitched": [8, 5], "surf_stonework2": [1], "surf_stonks": [2, 3], "surf_strike": [8], "surf_suburbia": [4, 6, 6], "surf_subway": [2, 2, 4], "surf_summer_ksf": [4], "surf_summit": [2, 3, 2], "surf_sunday": [4, 5, 1], "surf_sunset": [3], "surf_sunset2_fix": [5], "surf_surreal": [2], "surf_swagtoast": [1], "surf_sylvan": [3], "surf_synada": [4, 3, 5], "surf_sync_njv": [1, 6], "surf_take1": [3], "surf_technical": [6, 8, 6, 8, 4], "surf_technique": [4, 3, 5, 6, 6], "surf_techslop": [7, 6, 5, 2], "surf_techsune_css": [5], "surf_tempest": [1, 3, 1], "surf_tempest2": [3, 2], "surf_tempest4": [1, 3, 4, 5, 3, 2, 3], "surf_tendies": [2, 4, 3], "surf_tensor2": [7, 6, 8, 4, 8, 7], "surf_tequila": [5, 5, 4, 2], "surf_the_distance": [2, 3, 4], "surf_the_internet": [6, 1], "surf_thembrium_njv": [4], "surf_theme": [1, 4, 5], "surf_thesteve": [6, 8, 5], "surf_theunexpected": [6, 4, 6], "surf_threnody": [6, 7], "surf_togo": [2], "surf_tormentor": [5, 5, 7, 7, 5, 7, 5, 4, 6, 9], "surf_torque": [1, 3], "surf_torque2": [1, 2], "surf_torrential": [6], "surf_trance": [1], "surf_tranquil": [2, 2, 3], "surf_transient": [3], "surf_trapped": [3, 5], "surf_trapped2": [2, 1], "surf_trihard": [5, 4], "surf_tronia_refix": [5, 6, 7, 6], "surf_tronic_njv": [4, 3], "surf_tropic_ksf": [3, 3, 4, 6, 6, 4], "surf_tundra_v2": [4], "surf_tuscany": [3, 2, 2, 1], "surf_twilight_njv": [2, 2], "surf_twist": [7, 6], "surf_tycho2": [4, 6, 2, 5], "surf_tycho_fix": [3, 7, 3, 7], "surf_undergrowth": [5, 3, 6], "surf_unraveled": [5], "surf_unreal2": [4, 5], "surf_vacant": [7, 2], "surf_vale": [2], "surf_vale2": [3], "surf_valpect": [7, 3], "surf_vantica": [5, 6, 3, 8, 4, 5], "surf_vast": [4], "surf_vector_final": [4], "surf_vegetables": [4], "surf_velocity": [4], "surf_vertigo": [3, 4, 3, 4], "surf_vestige_fix": [3, 6, 4, 5, 6], "surf_vienna": [5, 5, 4, 6, 6], "surf_vitamin_e": [6, 7, 4, 6, 4, 5, 7, 9, 4], "surf_volcanic": [3], "surf_voteforthisone": [5, 4], "surf_warped": [7, 7, 5], "surf_wasteland": [3, 5, 4], "surf_wasteland2": [3, 6, 3, 4, 6], "surf_water_run_ksf": [4], "surf_weirdcore": [5, 6], "surf_whatever": [5, 5], "surf_whiteout": [2], "surf_whoknows2": [2], "surf_whoknows_ksf": [1], "surf_whynot": [2, 5], "surf_whynot2": [5, 5], "surf_wicked": [5, 6, 7], "surf_wizard": [5, 5, 5], "surf_wood": [5], "surf_y": [6, 3, 1], "surf_yellow": [3, 3, 3, 4], "surf_yolo": [5, 5, 6, 5], "surf_z": [4], "surf_zae": [1, 1, 1], "surf_zbig2": [3, 5], "surf_zbig_ksf": [2, 3], "surf_zealand": [2, 2], "surf_zeitgeist": [5, 6, 6, 4], "surf_zen": [3, 6, 6], "surf_zen2": [4, 5, 4, 4, 7], "surf_zenith": [4], "surf_zeonine": [6, 7], "surf_zoomboys": [5, 2], "surf_zor": [3] };
import { toKsf } from "../public/port/map-names.js";
var TOP10 = [1.1938, 0.8939, 0.7337, 0.6057, 0.5034, 0.4218, 0.3558, 0.3038, 0.2618, 0.2278];
var GROUPS = { g1: 0.0938, g2: 0.06468, g3: 0.03664, g4: 0.0175, g5: 72e-4, g6: 259e-5 };
var FINISH = [11, 30, 38, 70, 110, 120, 500, 3500];
var BONUS_POINTS = { Y: 2e3, X: 700, S: 250, A: 100, B: 50, C: 25, D: 12, E: 5, F: 2, "?": 0 };
var MOMENTUM_LETTER = [null, "F", "E", "D", "C", "B", "A", "S", "X", "Y", "Y"];
var HARD_SURF_LETTER = { Z: "Y", G: "F" };
var byTier = (list, tier) => list[Math.min(list.length, Math.max(1, Number(tier) || 1)) - 1];
var values = Object.values(ksf_wr_points_default).sort((a, b) => a - b);
var MIDDLE = values.length ? values[values.length >> 1] : 2650;
var bonusPoints = (r) => (r.bonuses || []).reduce((s, b) => s + BONUS_POINTS[bonusLetter(r.map, b?.num, b?.tier)], 0);
var oldBonusPoints = (r) => (r.bonuses || []).reduce((s, b) => s + BONUS_POINTS[letterOf(r.map, b?.num, b?.tier)], 0);
var tierNum = (tier) => Math.max(1, Number(tier) || 1);
var bonusTier = (map, num2, tier = null) => ksf_bonus_numbers_default[toKsf(map)]?.[num2 - 1] || tier;
var bonusLetter = (map, num2, tier) => letterOf(ksf_bonus_tiers_default[String(map || "").toLowerCase()]?.[num2] ? map : toKsf(map), num2, bonusTier(map, num2, tier));
function letterOf(map, num2, tier) {
  const listed = ksf_bonus_tiers_default[String(map || "").toLowerCase()]?.[num2];
  if (listed) return HARD_SURF_LETTER[listed] || (listed in BONUS_POINTS ? listed : "?");
  const t = Number(tier);
  return Number.isInteger(t) && t >= 1 ? MOMENTUM_LETTER[Math.min(10, t)] : "?";
}
var SYSTEMS = ["ksf", "ksf1", "mm", "mm2"];
var sysOf = (sys) => SYSTEMS.includes(sys) ? sys : SYSTEMS[0];
var KSF_TOP10 = [1e4, 7e3, 5e3, 3700, 3e3, 2400, 1900, 1500, 1200, 1e3];
var KSF_GROUPS = { g1: 250, g2: 150, g3: 80, g4: 40, g5: 20, g6: 10 };
var KSF_WRCP = 1500;
var KSF_WRB = 2e3;
var MM = { wr: 3e3, top10: [1, 0.75, 0.68, 0.61, 0.57, 0.53, 0.505, 0.48, 0.455, 0.43], a: 5e4, b: 49, scale: [1, 1.5, 2, 2.5], exp: [0.5, 0.56, 0.62, 0.68], min: [10, 45, 125, 250], pct: [0.2, 0.13, 0.07, 0.03] };
function mmRankXp(rank, total) {
  if (!(rank >= 1)) return { formula: 0, place: 0, group: null };
  const formula = Math.ceil(MM.a / (rank + MM.b));
  if (rank <= 10) return { formula, place: Math.ceil(MM.top10[rank - 1] * MM.wr), group: 0 };
  const n = Math.max(Number(total) || rank, rank);
  let offset = 11;
  for (let i = 0; i < MM.scale.length; i++) {
    const size = Math.max(MM.scale[i] * n ** MM.exp[i], MM.min[i]);
    if (rank < offset + size) return { formula, place: Math.ceil(MM.wr * MM.pct[i]), group: i + 1 };
    offset += size;
  }
  return { formula, place: 0, group: null };
}
var MM2 = { b: 1.293, alpha: 0.34, gamma: 0.5, m: 0.1, p: 264.45, stages: 0.5, bonuses: 0.25 };
function mm2Points(rank, total, tier, weight = 1) {
  if (!(rank >= 1)) return 0;
  const n = Math.max(Number(total) || rank, rank);
  const t = MM2.p * MM2.b ** (tierNum(tier) - 1);
  const last = n ** -MM2.gamma;
  const share2 = n <= 1 ? 1 : Math.min(1, Math.max(0, (rank ** -MM2.gamma - last) / (1 - last)));
  return Math.max(1, Math.round(t * n ** MM2.alpha * share2 * weight + MM2.m * t * weight));
}
var mm2Finish = (tier) => Math.round(MM2.m * MM2.p * MM2.b ** (tierNum(tier) - 1));
function mm2Tracks(r) {
  const out = { stages: 0, stageCount: 0, bonuses: 0, bonusCount: 0 };
  for (const b of r.boards || []) {
    if (!(b.rank >= 1)) continue;
    const [k, count] = b.type === 1 ? ["stages", "stageCount"] : ["bonuses", "bonusCount"];
    out[k] += mm2Points(b.rank, b.total, b.type === 1 ? r.tier : b.tier, MM2[k] / Math.max(1, b.of || 1));
    out[count]++;
  }
  return out;
}
function placeOf(map, rank, group, total, sys, tier) {
  if (sys === "mm2") return rank >= 1 ? mm2Points(rank, total, tier) - mm2Finish(tier) : 0;
  if (sys === "mm") {
    const x = mmRankXp(rank, total);
    return x.formula + x.place;
  }
  const top = rank >= 1 && rank <= 10;
  if (sys === "ksf") return top ? KSF_TOP10[rank - 1] : KSF_GROUPS[group] || 0;
  const wr = ksf_wr_points_default[String(map || "").toLowerCase()] || MIDDLE;
  return wr * (top ? TOP10[rank - 1] : GROUPS[group] || 0);
}
function pointsParts(r, sys = SYSTEMS[0]) {
  sys = sysOf(sys);
  if (sys === "mm2") {
    const on = counts(r, sys);
    const none = { stages: 0, stageCount: 0, bonuses: 0, bonusCount: 0 };
    return { system: sys, finish: on ? mm2Finish(r.tier) : 0, place: on ? placeOf(r.map, r.rank, r.group, r.total, sys, r.tier) : 0, ...on ? mm2Tracks(r) : none, wrcp: 0, wrcpCount: 0, wrb: 0, wrbCount: 0 };
  }
  if (sys === "mm") {
    const x = counts(r, sys) ? mmRankXp(r.rank, r.total) : { formula: 0, place: 0, group: null };
    const on = counts(r, sys);
    return { system: sys, finish: 0, formula: x.formula, place: x.place, xpGroup: x.group, stages: 0, stageCount: 0, bonuses: on ? bonusPoints(r) : 0, bonusCount: on ? (r.bonuses || []).length : 0, wrcp: 0, wrcpCount: 0, wrb: 0, wrbCount: 0 };
  }
  const wrs = wrPoints(r, sys);
  return { system: sys, finish: byTier(FINISH, r.tier), place: Math.round(placeOf(r.map, r.rank, r.group, r.total, sys)), stages: (r.stages || 0) * tierNum(r.tier), stageCount: r.stages || 0, bonuses: bonusPoints(r), bonusCount: (r.bonuses || []).length, ...wrs };
}
function wrPoints(r, sys) {
  const on = sys === "ksf";
  const wrcpCount = on ? Number(r.stageWrs) || 0 : 0;
  const wrbCount = on ? Number(r.bonusWrs) || 0 : 0;
  return { wrcp: wrcpCount * KSF_WRCP, wrcpCount, wrb: wrbCount * KSF_WRB, wrbCount };
}
function recordPoints(r, sys = SYSTEMS[0]) {
  sys = sysOf(sys);
  if (sys === "mm2") {
    const p = pointsParts(r, sys);
    return p.finish + p.place + p.stages + p.bonuses;
  }
  if (sys === "mm") {
    if (!counts(r, sys)) return 0;
    const x = mmRankXp(r.rank, r.total);
    return x.formula + x.place + bonusPoints(r);
  }
  const bonuses = bonusPoints(r);
  const wrs = wrPoints(r, sys);
  return byTier(FINISH, r.tier) + (r.stages || 0) * tierNum(r.tier) + bonuses + wrs.wrcp + wrs.wrb + placeOf(r.map, r.rank, r.group, r.total, sys);
}
function placePoints(map, rank, group, sys = SYSTEMS[0], total = null, { tier = null, status = null } = {}) {
  sys = sysOf(sys);
  return sys === "mm2" && status ? 0 : Math.round(placeOf(map, rank, group, total, sys, tier));
}
function finishPoints(tier, sys = SYSTEMS[0], { status = null } = {}) {
  sys = sysOf(sys);
  if (sys === "mm2") return status ? 0 : mm2Finish(tier);
  return sys === "mm" ? 0 : byTier(FINISH, tier);
}
var counts = (r, sys = SYSTEMS[0]) => r.rank != null && !(sys === "mm2" && r.status);
var totalPoints = (records, sys = SYSTEMS[0]) => Math.round(records.filter((r) => counts(r, sys)).reduce((s, r) => s + recordPoints(r, sys), 0));
var bySystem = (fn) => Object.fromEntries(SYSTEMS.map((s) => [s, fn(s)]));
var pointsBy = (r) => Object.fromEntries(SYSTEMS.map((s) => [s, counts(r, s) ? Math.round(recordPoints(r, s)) : null]));
var DAY = 24 * 60 * 60 * 1e3;
var HOUR = 60 * 60 * 1e3;
var PERIODS = { day: 1, week: 7, month: 30, year: 365 };
var dayKey = (t) => new Date(t).toISOString().slice(0, 10);
function pointsGained(records, total, history = {}, now = Date.now(), mapsHistory = {}, sys = SYSTEMS[0], estUntil = null, dayBase = null) {
  const days = Object.keys(history).sort();
  const seen = (d) => mapsHistory[d]?.t || Date.parse(`${d}T00:00:00Z`) + DAY;
  const out = {};
  for (const [name, n] of Object.entries(PERIODS)) {
    const cutoff = now - n * DAY;
    const start = dayKey(cutoff);
    const base = days.filter((d) => mapsHistory[d]?.t ? mapsHistory[d].t <= cutoff : d < start).pop();
    const hourly = name === "day" && dayBase && Number.isFinite(dayBase.total) && (!base || dayBase.t <= cutoff && dayBase.t > seen(base));
    if (hourly || base) {
      const since = hourly ? dayBase.t : seen(base);
      const snap = hourly ? dayBase.snap : mapsHistory[base];
      out[name] = { points: total - (hourly ? dayBase.total : Number(history[base])), estimate: !hourly && !!(estUntil && base <= estUntil), since };
      const early = cutoff - since >= HOUR;
      if (snap?.m) {
        const c = pointsChanges(records, snap, out[name].points, sys, early ? cutoff : null);
        out[name].points -= c.skipped + c.reset;
        if (!c.reset) delete c.reset;
        if (!c.resets.length) delete c.resets;
        if (early) out[name].start = cutoff;
        delete c.skipped;
        Object.assign(out[name], c);
      } else out[name].pbs = pbsSince(records, early ? cutoff : since, sys);
    } else {
      const pts = records.filter((r) => counts(r, sys) && r.date && r.date >= cutoff).reduce((s, r) => s + recordPoints(r, sys), 0);
      out[name] = { points: Math.round(pts), estimate: true, pbs: pbsSince(records, cutoff, sys) };
    }
  }
  return out;
}
var KEPT_PBS = 1e3;
function pbsSince(records, since, sys) {
  const list = records.filter((r) => counts(r, sys) && r.date && r.date >= since).map((r) => ({ map: r.map || `map ${r.mapID}`, to: placeLabel(r), points: Math.round(recordPoints(r, sys)) })).sort((a, b) => b.points - a.points);
  const rest = list.slice(KEPT_PBS);
  return { list: list.slice(0, KEPT_PBS), more: rest.length, morePoints: rest.reduce((s, c) => s + c.points, 0) };
}
function estimateHistory(records, sys = SYSTEMS[0], until, days = 1100, firsts = null) {
  const list = records.filter((r) => counts(r, sys) && r.date).map((r) => [dayKey(Math.min(r.date, firsts?.[r.mapID] || Infinity)), recordPoints(r, sys)]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  const end = Date.parse(`${until}T00:00:00Z`);
  if (!list.length || !Number.isFinite(end)) return {};
  let t = Math.max(Date.parse(`${list[0][0]}T00:00:00Z`), end - days * DAY);
  const out = {};
  let i = 0;
  let sum = 0;
  for (; t < end; t += DAY) {
    const d = dayKey(t);
    while (i < list.length && list[i][0] <= d) sum += list[i++][1];
    out[d] = Math.round(sum);
  }
  return out;
}
var placeLabel = (r) => r.rank === 1 ? "wr" : r.rank >= 2 && r.rank <= 10 ? `rank ${r.rank}` : r.group || "no group";
var trackTime = (r) => Math.round((r.boards || []).reduce((s, b) => s + (b.time || 0), 0) * 1e3);
function pointsSnapshot(records, t = Date.now(), sys = SYSTEMS[0]) {
  const m = {};
  for (const r of records) {
    if (counts(r, sys) && r.mapID != null) m[r.mapID] = [Math.round(recordPoints(r, sys)), placeLabel(r), r.map, r.stages || 0, (r.bonuses || []).length, (r.stageWrs || 0) + (r.bonusWrs || 0), r.status || null, ...sys === "mm2" ? [trackTime(r)] : []];
  }
  return { t, m };
}
var RESET_GUESS = 7 * DAY;
function leaderboardReset(r, was, snapT) {
  if (!r || !was || !(r.date > snapT)) return null;
  if (was.length > 6) return was[6] && was[6] !== (r.status || null) ? was[6] : null;
  return r.approved && r.date > r.approved && snapT < r.approved + RESET_GUESS ? "beta" : null;
}
var KEPT_CHANGES = 30;
function pointsChanges(records, snap, diff, sys = SYSTEMS[0], start = null) {
  const now = pointsSnapshot(records, Date.now(), sys).m;
  const recs = new Map(records.map((r) => [String(r.mapID), r]));
  const dates = new Map(records.map((r) => [String(r.mapID), r.date || 0]));
  const changes = [];
  let skipped = 0;
  let resetOut = 0;
  const resets = [];
  for (const id of /* @__PURE__ */ new Set([...Object.keys(snap.m), ...Object.keys(now)])) {
    const [was = 0, from = null, name, wasStages = 0, wasBonuses = 0, wasWrs, , wasTime] = snap.m[id] || [];
    const [is = 0, to = null, name2, stages = 0, bonuses = 0, wrs = 0, status = null, time] = now[id] || [];
    const at = dates.get(id);
    const reset = now[id] ? leaderboardReset(recs.get(id), snap.m[id], snap.t) : null;
    if (reset) {
      if (start != null && at < start) {
        skipped += is - was;
        continue;
      }
      resetOut -= was;
      if (was) resets.push({ map: name2 || name || `map ${id}`, reset, was });
      if (is) changes.push({ map: name2 || name || `map ${id}`, from: null, to, points: is, mine: true, reset, now: status || "ranked", was });
      continue;
    }
    if (is === was) continue;
    if (start != null && now[id] && at > snap.t && at < start) {
      skipped += is - was;
      continue;
    }
    const mine2 = !!now[id] && (dates.get(id) > snap.t || stages > wasStages || bonuses > wasBonuses || wasWrs != null && wrs > wasWrs || wasTime != null && time !== wasTime);
    changes.push({ map: name2 || name || `map ${id}`, from, to, points: is - was, mine: mine2 });
  }
  const mine = changes.filter((c) => c.mine).reduce((s, c) => s + c.points, 0);
  changes.sort((a, b) => b.mine - a.mine || Math.abs(b.points) - Math.abs(a.points));
  const rest = changes.slice(KEPT_CHANGES);
  const sum = (list) => list.reduce((s, c) => s + c.points, 0);
  return { mine, reset: resetOut, resets: resets.sort((a, b) => b.was - a.was), others: diff - skipped - resetOut - mine, skipped, changes: changes.slice(0, KEPT_CHANGES), more: rest.length, moreUp: sum(rest.filter((c) => c.points > 0)), moreDown: sum(rest.filter((c) => c.points < 0)) };
}
function mmUncounted(records, from) {
  const late = records.filter((r) => r.status && counts(r) && r.mapID != null);
  const now = pointsSnapshot(late, 0, "mm").m;
  const was = (r, t, had) => t < from && (had ? had.has(String(r.mapID)) : !!r.date && r.date <= t);
  return { total: (t, had = null) => late.reduce((s, r) => was(r, t, had) ? s + now[r.mapID][0] : s, 0), snap(s, had = null) {
    if (!s?.m || !(s.t < from)) return s;
    const m = { ...s.m };
    for (const r of late) if (was(r, s.t, had) && !(r.mapID in m)) m[r.mapID] = now[r.mapID];
    return { ...s, m };
  } };
}
var lateMapsIn = (est, from) => !!est && Number.isFinite(from) && est >= dayKey(from - DAY);
function oldBonuses(records, from, { counted = 0, lateFrom = 0 } = {}) {
  const list = records.filter((r) => counts(r) && r.mapID != null).map((r) => ({ r, id: String(r.mapID), all: bonusPoints(r), more: bonusPoints(r) - oldBonusPoints(r), n: (r.bonuses || []).length })).filter((x) => x.n);
  const share2 = (x, t, had, count) => Math.round((t < counted && !had ? x.all : x.more) * Math.min(1, (count || 0) / x.n));
  return { total(t, snaps = [], had = false) {
    if (!(t < from)) return 0;
    const near = snaps.filter((s) => s?.m && s.t <= t).sort((a, b) => b.t - a.t)[0];
    return list.reduce((sum, x) => {
      if (x.r.status && t < lateFrom && !had) return sum;
      const was = near?.m[x.id];
      return sum + (was ? share2(x, t, had, was[4]) : x.r.date && x.r.date <= t ? share2(x, t, had, x.n) : 0);
    }, 0);
  }, snap(s) {
    if (!s?.m || !(s.t < from)) return s;
    const m = { ...s.m };
    for (const x of list) if (m[x.id]) m[x.id] = [m[x.id][0] + share2(x, s.t, false, m[x.id][4]), ...m[x.id].slice(1)];
    return { ...s, m };
  } };
}
function pbGain(mapID, date, current, snaps, r = null) {
  if (!date || mapID == null || current == null) return null;
  const before = snaps.filter((s) => s.t < date).pop();
  if (!before) return null;
  const after = snaps.find((s) => s.t >= date);
  const was = r && leaderboardReset(r, before.m[mapID], before.t) ? 0 : before.m[mapID]?.[0] ?? 0;
  return (after?.m[mapID]?.[0] ?? current) - was;
}
var surf_beta_seed_default = { "scannedTo": 2553, "beta": [2, 11, 35, 95, 99, 130, 131, 147, 152, 222, 232, 239, 247, 308, 350, 418, 428, 430, 432, 465, 522, 553, 564, 566, 571, 647, 648, 653, 659, 663, 664, 666, 667, 672, 682, 720, 759, 764, 781, 793, 815, 840, 844, 903, 905, 908, 912, 928, 945, 953, 956, 959, 1007, 1012, 1030, 1046, 1069, 1075, 1086, 1087, 1091, 1092, 1094, 1099, 1101, 1105, 1112, 1120, 1126, 1128, 1155, 1156, 1157, 1189, 1200, 1202, 1211, 1216, 1218, 1219, 1220, 1223, 1224, 1225, 1228, 1229, 1233, 1259, 1264, 1271, 1288, 1289, 1290, 1293, 1294, 1300, 1301, 1311, 1313, 1322, 1327, 1328, 1360, 1375, 1376, 1379, 1383, 1385, 1388, 1389, 1390, 1392, 1395, 1401, 1402, 1407, 1440, 1470, 1485, 1547, 1548, 1549, 1558, 1565, 1566, 1568, 1571, 1595, 1697, 1709, 1860, 1887, 1908, 1924, 1984, 2005, 2093, 2104, 2122, 2131, 2145, 2158, 2160, 2174, 2177, 2183, 2217, 2225, 2261, 2361, 2369, 2384, 2425, 2429, 2436, 2443, 2448, 2496, 2505, 2510, 2512, 2513, 2516, 2531, 2535, 2540, 2545, 2546], "hidden": [10, 327, 356, 358, 360, 367, 371, 372, 379, 384, 392, 425, 492, 499, 502, 519, 650, 661, 674, 681, 692, 693, 695, 696, 698, 699, 701, 724, 785, 821, 920, 929, 943, 951, 984, 986, 990, 1149, 1193, 1237, 1253, 1302, 1346, 1371, 1381, 1382, 1396, 1437, 1438, 1443, 1444, 1447, 1448, 1452, 1459, 1463, 1466, 1493, 1529, 1530, 1538, 1588, 1600, 1613, 1621, 1627, 1719, 1755, 1850, 1854, 1863, 1942, 1968, 1996, 2003, 2049, 2097, 2119, 2125, 2138, 2151, 2169, 2171, 2200, 2222, 2224, 2233, 2374, 2380, 2383, 2392, 2393, 2394, 2424, 2434, 2451, 2458, 2459, 2460, 2469, 2486, 2492, 2493, 2499, 2500, 2503, 2506, 2534, 2541, 2549, 2550, 2552, 2553] };
import { parseReplay } from "../public/surf-mtv.js";
import { toKsf as toKsf2, toMomentum } from "../public/port/map-names.js";
var KSF = "https://ksf.surf";
var MOMENTUM_API = "https://api.momentum-mod.org/v1";
var MOMENTUM_SITE = "https://dashboard.momentum-mod.org";
var UA = "Mozilla/5.0 (compatible; personal-site-surf-stats)";
var TIMEOUT = 8e3;
var STEAM_COMMUNITY = "https://steamcommunity.com";
var MOMENTUM_APPID = "1802710";
var momentumFetch = null;
var BOARD = /^https:\/\/api\.momentum-mod\.org\/v1\/maps\/[^/?]+\/leaderboard\?/;
var BOARDS_KEEP = 40;
var boards = { left: 0, until: 0 };
function countBoards(res, waitS) {
  const now = Date.now();
  const num2 = (name) => res.headers.get(name) ? Number(res.headers.get(name)) : NaN;
  const left = res.status === 429 && waitS > 5 ? 0 : num2("x-ratelimit-remaining-long");
  const secs = left === 0 && waitS > 5 ? waitS : num2("x-ratelimit-reset-long");
  if (!Number.isFinite(left) || !Number.isFinite(secs)) return;
  if (boards.until > now) boards.left = Math.min(boards.left, left);
  else Object.assign(boards, { left, until: now + secs * 1e3 });
}
var boardRoom = () => boards.until > Date.now() ? boards.left - BOARDS_KEEP : Infinity;
async function get(url, as = "json", tries = 3, low = false) {
  const board = BOARD.test(url);
  if (board && boards.until > Date.now()) boards.left--;
  const res = await (momentumFetch && url.startsWith(MOMENTUM_API) ? momentumFetch : fetch)(url, { ...low && { priority: "low" }, headers: { "User-Agent": UA, Accept: as === "json" ? "application/json" : "text/html" }, signal: AbortSignal.timeout(TIMEOUT) });
  const waitS = res.status === 429 ? Math.max(0, ...["retry-after", "retry-after-short", "retry-after-long"].map((h) => Number(res.headers.get(h)) || 0)) : 0;
  if (board) countBoards(res, waitS);
  if (res.status === 429 && tries > 1 && waitS <= 5) {
    await new Promise((r) => setTimeout(r, (waitS || 1.2) * 1e3));
    return get(url, as, tries - 1, low);
  }
  if (!res.ok) throw Object.assign(new Error(`${new URL(url).hostname} answered ${res.status}`), { status: res.status, waitS });
  return as === "json" ? res.json() : res.text();
}
function nextPayload(html) {
  let out = "";
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)) {
    try {
      out += JSON.parse(`"${m[1]}"`);
    } catch {
    }
  }
  return out;
}
function queryData(payload, name) {
  const keyAt = payload.indexOf(`"queryKey":["${name}"`);
  if (keyAt < 0) return null;
  const start = payload.lastIndexOf('"state":{"data":', keyAt);
  if (start < 0) return null;
  let i = start + '"state":{"data":'.length;
  let depth = 0;
  let inStr = false;
  for (let j = i; j < keyAt; j++) {
    const c = payload[j];
    if (inStr) {
      if (c === "\\") j++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(payload.slice(i, j + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}
function textLeaves(payload) {
  const out = [];
  const leaf = (c) => {
    if (typeof c === "number" || typeof c === "string" && !c.startsWith("$")) out.push(c);
    else walk(c);
  };
  const walk = (n) => {
    if (!Array.isArray(n)) return;
    if (n[0] === "$" && typeof n[1] === "string") {
      const props = n[3];
      if (props && typeof props === "object" && "children" in props) leaf(props.children);
      return;
    }
    n.forEach(leaf);
  };
  for (const line of payload.split("\n")) {
    const m = line.match(/^[0-9a-f]+:(\[.*)$/);
    if (!m) continue;
    try {
      walk(JSON.parse(m[1]));
    } catch {
    }
  }
  return out;
}
var num = (v) => typeof v === "number" ? v : null;
function ksfStats(payload) {
  const t = textLeaves(payload);
  const after = (label, n = 1) => {
    const i = t.indexOf(label);
    return i < 0 ? [] : t.slice(i + 1, i + 1 + n);
  };
  const rank = (label) => {
    const [hash, pos, slash, total] = after(label, 4);
    return hash === "#" && slash === "/" ? { rank: num(pos), of: num(total) } : null;
  };
  const bar = (label) => {
    const i = t.indexOf(label);
    if (i < 1 || t[i + 2] !== "%") return null;
    return { done: num(t[i - 1]), total: num(t[i + 3]), percent: parseFloat(t[i + 1]) || 0 };
  };
  const mapsAt = t.indexOf("maps");
  const title = mapsAt >= 2 && typeof t[mapsAt - 2] === "string" ? t[mapsAt - 2] : null;
  const stats = { title: title && /^[A-Za-z ]{2,24}$/.test(title) ? title.toLowerCase() : null, globalRank: rank("global rank"), countryRank: rank("country rank"), points: num(after("points")[0]), playtime: typeof after("total playtime")[0] === "string" ? after("total playtime")[0] : null, lastOnline: typeof after("last online")[0] === "string" ? after("last online")[0] : null, completion: { maps: bar("maps"), stages: bar("stages"), bonuses: bar("bonuses") }, counts: { wr: num(after("wr")[0]), cp: num(after("cp")[0]), b: num(after("b")[0]), top: num(after("top")[0]) } };
  return stats.globalRank || stats.points != null ? stats : null;
}
var ksfImage = (map) => `${KSF}/images/${encodeURIComponent(map)}.jpg`;
var momentumImage = (m, size = "small") => {
  const img = m?.thumbnail || m?.images?.[0];
  return (size === "medium" ? img?.medium || img?.small : img?.small || img?.medium) || null;
};
var IMAGES_KEY = "surf:momentum:images";
var IMAGES_TTL_S = 24 * 60 * 60;
async function momentumImagesByName(env) {
  const db = redis(env);
  if (!db) return /* @__PURE__ */ new Map();
  const saved = await pipeline(db, [["GET", IMAGES_KEY]]).catch(() => null);
  try {
    if (saved?.[0]) return new Map(Object.entries(JSON.parse(saved[0])));
  } catch {
  }
  const limit = limiter(4);
  const first = await limit(() => get(`${MOMENTUM_API}/maps?take=100`));
  const total = Math.min(first?.totalCount || 0, 5e3);
  const rest = [];
  for (let skip = 100; skip < total; skip += 100) rest.push(limit(() => get(`${MOMENTUM_API}/maps?take=100&skip=${skip}`)));
  const out = {};
  for (const p of [first, ...await Promise.all(rest)]) {
    for (const m of p?.data || []) {
      const img = momentumImage(m);
      if (m?.name && img) out[m.name] = img;
    }
  }
  await pipeline(db, [["SET", IMAGES_KEY, JSON.stringify(out), "EX", String(IMAGES_TTL_S)]]).catch(() => {
  });
  return new Map(Object.entries(out));
}
var altImages = (env) => Promise.race([momentumImagesByName(env), new Promise((r) => setTimeout(r, 4e3, null))]).catch(() => null);
function withAltImages(byName, lists) {
  for (const list of lists) for (const r of list || []) r.altImage = byName?.get(r.map) || null;
}
function recentLabel(r) {
  const type = String(r.recordType || "");
  if (type.toLowerCase() === "top10") return `rank ${r.newRank}`;
  return type.toLowerCase() || "finish";
}
function zoneLabel(zone) {
  if (!zone) return null;
  return zone > 30 ? `bonus ${zone - 30}` : `stage ${zone}`;
}
function ksfRankLabel(rank) {
  if (!rank) return null;
  const g = /^g(\d+)$/i.exec(rank);
  if (g) return Number(g[1]) > 6 ? "no group" : `g${g[1]}`;
  return /^g/i.test(rank) ? rank.toLowerCase() : `rank ${rank}`;
}
var noSecs = ({ secs, ...m }) => m;
var KSF_LAST = "surf:ksf:last";
var KSF_LAST_MAX = 6 * 60 * 60 * 1e3;
var KSF_NOW_MS = 60 * 1e3;
var ksfSecs = (s) => {
  if (typeof s !== "string") return null;
  let t = 0, any = false;
  for (const [, n, u] of s.matchAll(/(\d+)\s*([dhms])\b/g)) {
    t += Number(n) * { d: 86400, h: 3600, m: 60, s: 1 }[u];
    any = true;
  }
  return any ? t : null;
};
var ksfAgo = (secs) => {
  const parts = [[Math.floor(secs / 86400), "d"], [Math.floor(secs / 3600) % 24, "h"], [Math.floor(secs / 60) % 60, "m"], [Math.floor(secs) % 60, "s"]];
  const first = parts.findIndex(([n]) => n);
  return first < 0 ? "0s" : parts.slice(first, first + 3).filter(([n]) => n).map(([n, u]) => `${n}${u}`).join(" ");
};
function ksfMark(out, at) {
  const ago = ksfSecs(out?.stats?.lastOnline);
  return { play: ksfSecs(out?.stats?.playtime), online: ago == null ? null : at - ago * 1e3, newest: Math.max(0, ...(out?.recent || []).map((r) => r.date || 0)) };
}
var ksfBehind = (a, b) => a.play != null && b.play != null && a.play < b.play || a.newest < b.newest || a.online != null && b.online != null && a.online < b.online - 2 * 60 * 1e3;
async function getKsf(env = {}, who = null, records = null, { maxAge = 0 } = {}) {
  if (who) return readKsf(env, who, records);
  const db = redis(env);
  const asKept = (saved2) => {
    const kept = saved2.data;
    if (kept?.stats && saved2.mark?.online != null) kept.stats.lastOnline = ksfAgo((Date.now() - saved2.mark.online) / 1e3);
    return kept;
  };
  if (maxAge && db) {
    const kept = await pipeline(db, [["GET", KSF_LAST]]).then(([raw]) => JSON.parse(raw || "null")).catch(() => null);
    if (kept?.data && Date.now() - kept.at < maxAge) return asKept(kept);
  }
  const savedP = db ? pipeline(db, [["GET", KSF_LAST]]).then(([raw]) => JSON.parse(raw || "null")).catch(() => null) : null;
  let at = Date.now();
  let recs = records || ksfRecords(env);
  recs.catch(() => {
  });
  let out = await readKsf(env, null, recs);
  const saved = await savedP;
  const current = (o, t) => !saved?.mark || !(Date.now() - saved.at < KSF_LAST_MAX) || !ksfBehind(ksfMark(o, t), saved.mark);
  if (!current(out, at)) {
    at = Date.now();
    recs = ksfRecords(env);
    recs.catch(() => {
    });
    const again = await readKsf(env, null, recs).catch(() => null);
    if (!again || !current(again, at)) return asKept(saved);
    out = again;
  }
  out.points = await ksfPoints(env, db, out.stats?.points, (await recs.catch(() => null))?.maps).catch(() => null);
  if (db) await pipeline(db, [["SET", KSF_LAST, JSON.stringify({ at, mark: ksfMark(out, at), data: out }), "EX", String(2 * 24 * 60 * 60)]]).catch(() => {
  });
  return out;
}
var ksfGame = (env) => (env.KSF_GAME || "css").toLowerCase() === "css100t" ? "css100t" : "css";
var ksfMode = (env) => /^[0-3]$/.test(env.KSF_MODE || "") ? env.KSF_MODE : "0";
var ksfScored = (maps) => maps.map((m) => ({ mapID: m.map, map: m.map, tier: m.tier, rank: Number(/^rank (\d+)$/.exec(m.label || "")?.[1]) || 11, group: m.label, date: m.date }));
async function ksfPoints(env, db, total, maps, now = Date.now()) {
  if (!Number.isFinite(total) || !maps?.length) return null;
  const ids = parseSteamID(env.KSF_STEAM_ID || env.STEAM_ID);
  const key = `surf:ksf:points:${ids.steam2}:${ksfGame(env)}:${ksfMode(env)}`;
  const scored = ksfScored(maps);
  const days = pointsMapsDays(now);
  const history = {};
  const mapsHistory = {};
  let dayBase = null;
  if (db) {
    const pairs = (flat) => Array.from({ length: (flat?.length || 0) / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]);
    const [totals2, snaps, hours] = await pipeline(db, [["HGETALL", key], ["HMGET", `${key}:maps`, ...days], ["HGETALL", `${key}:hours`]]);
    for (const [d, v] of pairs(totals2)) history[d] = Number(v);
    (snaps || []).forEach((v, i) => {
      try {
        if (v) mapsHistory[days[i]] = JSON.parse(v);
      } catch {
      }
    });
    dayBase = dayBaseHour(Object.fromEntries(pairs(hours)), now);
    if (dayBase) {
      const [raw] = await pipeline(db, [["HGET", `${key}:hourmaps`, dayBase.hour]]).catch(() => []);
      try {
        dayBase.snap = JSON.parse(raw || "null");
      } catch {
      }
    }
  }
  const gained = pointsGained(scored, total, history, now, mapsHistory, "ksf", null, dayBase);
  for (const [name, n] of Object.entries(PERIODS)) {
    const g = gained[name];
    if (g.estimate) g.points = scored.every((r) => r.date >= now - n * DAY2) ? total : Math.min(total, g.points);
  }
  if (db) {
    const today = dayKey(now);
    const hour = hourKey(now);
    const snap = JSON.stringify(pointsSnapshot(scored, now, "ksf"));
    const oldDays = Array.from({ length: 30 }, (_, k) => dayKey(now - (POINTS_MAPS_KEEP + 1 + k) * DAY2));
    const oldHours = Array.from({ length: 24 }, (_, k) => hourKey(now - (POINTS_HOURS_KEEP + 1 + k) * HOUR2));
    await pipeline(db, [["HSET", key, today, String(total)], ["HSET", `${key}:maps`, today, snap], ["HDEL", `${key}:maps`, ...oldDays], ["HSET", `${key}:hours`, hour, `${now}:${total}`], ["HSET", `${key}:hourmaps`, hour, snap], ["HDEL", `${key}:hours`, ...oldHours], ["HDEL", `${key}:hourmaps`, ...oldHours], ["EXPIRE", `${key}:hours`, String(3 * 24 * 60 * 60)], ["EXPIRE", `${key}:hourmaps`, String(3 * 24 * 60 * 60)], ["SET", KSF_POINTS_SAVED, "1", "EX", String(KSF_POINTS_EVERY_S)]]).catch(() => {
    });
  }
  const totals = { ...history, [dayKey(now)]: total };
  const first = Object.keys(totals).filter((d) => Number.isFinite(totals[d])).sort()[0];
  const guess = estimateHistory(scored, "ksf", dayKey(Date.parse(`${first}T00:00:00Z`) + DAY2), POINTS_CHART_DAYS);
  const size = guess[first] > 0 ? totals[first] / guess[first] : 0;
  const before = size > 0 ? Object.entries(guess).filter(([d]) => d < first) : [];
  for (const [d, v] of before) totals[d] = Math.round(v * size);
  return { total, gained, history: historyList(totals), estUntil: before.length ? before[before.length - 1][0] : null };
}
var KSF_POINTS_SAVED = "surf:ksf:points:saved";
var KSF_POINTS_EVERY_S = 55 * 60;
async function keepKsfPoints(env) {
  const db = redis(env);
  if (!db) return;
  const [ok] = await pipeline(db, [["SET", KSF_POINTS_SAVED, "1", "NX", "EX", String(KSF_POINTS_EVERY_S)]]);
  if (ok === "OK") await getKsf(env);
}
async function readKsf(env, who, records) {
  const ids = who || parseSteamID(env.KSF_STEAM_ID || env.STEAM_ID);
  if (!ids) throw new Error("Set STEAM_ID (or KSF_STEAM_ID) to show ksf.surf stats.");
  const game = ksfGame(env);
  const mode = ksfMode(env);
  const profileUrl = `${KSF}/players/${ids.steam2}`;
  const query = game === "css" && mode === "0" ? "" : `?game=${game}&mode=${mode}`;
  const [html, all, byName] = await Promise.all([get(profileUrl + query, "html"), (records || ksfRecords(env, who)).catch(() => null), altImages(env)]);
  const payload = nextPayload(html);
  const recent = queryData(payload, "recentlyPlayed")?.recentRecords;
  const best = queryData(payload, "bestRecords")?.records;
  if (!Array.isArray(recent) && !Array.isArray(best)) {
    throw new Error(who ? "That Steam account hasn't played on ksf (or ksf.surf couldn't be read right now)." : "Couldn't read the ksf.surf profile (wrong STEAM_ID, or the page changed).");
  }
  const stats = ksfStats(payload);
  if (stats) stats.firstPlayed = all?.first ?? null;
  const out = { stats, recentPbs: !!all?.maps?.length, places: all?.maps?.length ? placeCounts(all.maps.map((m) => {
    const rank = /^rank (\d+)$/.exec(m.label || "");
    return { rank: rank ? Number(rank[1]) : null, group: m.label };
  })) : null, recent: all?.maps?.length ? all.maps.slice(0, KSF_RECENT).map(noSecs) : (recent || []).map((r) => ({ map: r.mapName, image: ksfImage(r.mapName), url: `${KSF}/maps/${encodeURIComponent(r.mapName)}`, label: recentLabel(r), zone: zoneLabel(r.zoneID), time: typeof r.surfTime === "number" ? r.surfTime : null, date: r.date ? r.date * 1e3 : null })), bestPbs: !!all?.maps?.length, best: (best || []).map((r) => {
    const full = all?.maps?.find((m) => m.map === r.mapName);
    if (full) return noSecs(full);
    const rank = String(r.rank ?? "");
    return { map: r.mapName, image: ksfImage(r.mapName), url: `${KSF}/maps/${encodeURIComponent(r.mapName)}`, label: ksfRankLabel(rank), points: typeof r.points === "number" ? r.points : null, time: typeof r.time === "number" ? r.time : null, date: r.date ? r.date * 1e3 : null };
  }) };
  withAltImages(byName, [out.recent, out.best]);
  await withKsfReplays(env, ids.steam2, game, mode, out.best);
  return out;
}
var KSF_REPLAY_TTL_S = 60 * 24 * 60 * 60;
var KSF_NO_REPLAY_TTL_S = 24 * 60 * 60;
var ksfReplayUrl = (map, file) => `${KSF}/replays/${encodeURIComponent(map)}/${encodeURIComponent(file)}`;
async function ksfReplayFile(map, steam2, query) {
  const payload = nextPayload(await get(`${KSF}/maps/${encodeURIComponent(map)}${query}`, "html"));
  let read = false;
  for (const m of payload.matchAll(/\{"rank":\d+,"playerID":\d+,[^{}]*\}/g)) {
    try {
      const r = JSON.parse(m[0]);
      read = true;
      if (r.steamID === steam2) return typeof r.file === "string" && /^[\w.-]+\.rec$/.test(r.file) ? r.file : "";
    } catch {
    }
  }
  return read ? "" : null;
}
function ksfTopRows(html) {
  const out = [];
  for (const m of nextPayload(html).matchAll(/\{"rank":\d+,"playerID":\d+,[^{}]*\}/g)) {
    try {
      const r = JSON.parse(m[0]);
      if (typeof r.time !== "number" || out.some((o) => o.rank === r.rank)) continue;
      out.push({ rank: r.rank, player: String(r.name || "").slice(0, 64), time: r.time, date: r.date ? r.date * 1e3 : null, steam: /^STEAM_[\d:]+$/.test(r.steamID) ? r.steamID : null, file: typeof r.file === "string" && /^[\w.-]{1,120}\.rec$/.test(r.file) ? r.file : null });
    } catch {
    }
  }
  return out.sort((a, b) => a.rank - b.rank);
}
async function getKsfReplay(name, file = "") {
  const map = toKsf2(name);
  file = String(file || "").trim();
  if (!/^[a-z0-9_.-]{1,64}$/.test(map)) throw new Error("Bad map name.");
  if (file && !/^[\w.-]{1,120}\.rec$/.test(file)) throw new Error("Bad replay name.");
  const game = /^replay_([a-z0-9]+)_/.exec(file)?.[1] || "css";
  const query = game === "css" ? "" : `?game=${game}&mode=0`;
  const topP = get(`${KSF}/maps/${encodeURIComponent(map)}${query}`, "html").then(ksfTopRows).then((top2) => top2.length ? top2 : get(`${KSF}/maps/${encodeURIComponent(map)}/records${query}`, "html").then(ksfTopRows)).then((top2) => top2.slice(0, 10));
  if (!file) {
    file = (await topP).find((r) => r.file)?.file;
    if (!file) throw new Error(`ksf has no replays of ${map}.`);
  }
  const [top, page] = await Promise.all([topP.catch(() => []), get(`${ksfReplayUrl(map, file)}`, "html").then(nextPayload)]);
  const at = page.indexOf('{"replayUrl":');
  let depth = 0, end = at;
  for (let quoted = false; at >= 0 && end < page.length; end++) {
    const c = page[end];
    if (quoted) {
      if (c === "\\") end++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "{") depth++;
    else if (c === "}" && !--depth) break;
  }
  let d = null;
  try {
    d = JSON.parse(page.slice(at, end + 1));
  } catch {
  }
  const h = d?.hudContext, speed = /^\/api\/replays\/[\w.-]+\.rec\?game=(\w{1,12})$/.exec(d?.replayUrl || "")?.[1];
  if (!h || !speed || !(d.tickRate >= 30 && d.tickRate <= 200)) throw new Error("ksf doesn't have that replay any more.");
  const rec = (x) => typeof x?.time === "number" && x.time > 0 ? { time: x.time, name: String(x.name || "").slice(0, 64) || null } : null;
  const each = (o) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k]) => /^\d{1,2}$/.test(k)).map(([k, v]) => [k, rec(v)]).filter(([, v]) => v));
  const mine = top.find((r) => r.file === file);
  return { map, file, speed, tickrate: d.tickRate, zone: Number(h.zoneId) || 0, player: mine?.player || String(h.runnerName || "").slice(0, 64), steam: mine?.steam || null, rank: mine?.rank || null, time: mine?.time ?? (Number(h.recordTime) || null), date: mine?.date || Number(/_(\d{9,11})\.rec$/.exec(file)?.[1]) * 1e3 || null, wr: rec(h.wr), wrSplits: Object.fromEntries(Object.entries(h.wrSplits && typeof h.wrSplits === "object" ? h.wrSplits : {}).filter(([k, v]) => /^\d{1,2}$/.test(k) && v > 0)), stages: each(h.stageWrs), theirs: each(h.stagePrs), top };
}
async function withKsfReplays(env, steam2, game, mode, rows) {
  const want = (rows || []).filter((r) => r.date && /^(wr|rank ([1-9]|10))$/.test(r.label || ""));
  if (!want.length) return;
  const query = game === "css" && mode === "0" ? "" : `?game=${game}&mode=${mode}`;
  const key = (r) => `surf:ksf:replay:${game}:${mode}:${steam2}:${r.map}:${Math.round(r.date / 1e3)}`;
  const db = redis(env);
  const saved = db ? await pipeline(db, want.map((r) => ["GET", key(r)])).catch(() => null) : null;
  const save = [];
  const look = Promise.all(want.map(async (r, i) => {
    let file = saved?.[i];
    if (file == null) {
      file = await ksfReplayFile(r.map, steam2, query).catch(() => null);
      if (file == null) return;
      save.push(["SET", key(r), file, "EX", String(file ? KSF_REPLAY_TTL_S : KSF_NO_REPLAY_TTL_S)]);
    }
    if (file) r.replay = ksfReplayUrl(r.map, file);
  }));
  await Promise.race([look, new Promise((ok) => setTimeout(ok, 5e3))]);
  if (db && save.length) await pipeline(db, save).catch(() => {
  });
}
function limiter(max, gap = 60) {
  let active = 0;
  let nextStart = 0;
  const queue = [];
  const next = () => {
    if (active >= max || !queue.length) return;
    const wait = nextStart - Date.now();
    if (wait > 0) return void setTimeout(next, wait);
    active++;
    nextStart = Date.now() + gap;
    const { fn, resolve, reject } = queue.shift();
    fn().then(resolve, reject).finally(() => {
      active--;
      next();
    });
    next();
  };
  return (fn) => new Promise((resolve, reject) => {
    queue.push({ fn, resolve, reject });
    next();
  });
}
async function momentumUser(env, limit) {
  const id = /^\d+$/.test(env.MOMENTUM_USER_ID || "") ? env.MOMENTUM_USER_ID : null;
  if (id) return limit(() => get(`${MOMENTUM_API}/users/${id}?expand=userStats`));
  const ids = parseSteamID(env.STEAM_ID);
  if (!ids) throw new Error("Set STEAM_ID (or MOMENTUM_USER_ID) to show Momentum Mod activity.");
  const res = await limit(() => get(`${MOMENTUM_API}/users?steamID=${ids.steam64}&expand=userStats`));
  const user = res?.data?.[0];
  if (!user) throw new Error("No Momentum Mod account found for that STEAM_ID.");
  return user;
}
function parseSteamRecent(html, appid, now = /* @__PURE__ */ new Date()) {
  const re = new RegExp(`game_info_details">([^<]*(?:<br\\s*/?>[^<]*)*)</div>\\s*<div class="game_name"><a[^>]*/app/${appid}"`);
  const m = html.match(re);
  if (!m) return null;
  const text = m[1].replace(/<br\s*\/?>/g, " ").replace(/\s+/g, " ");
  const hrs = text.match(/([\d,.]+) hrs on record/);
  const last = text.match(/last played on ([A-Z][a-z]{2}) (\d{1,2})(?:, (\d{4}))?/);
  let lastPlayed = null;
  if (last) {
    const month = "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(last[1]) / 3;
    let year = last[3] ? Number(last[3]) : now.getUTCFullYear();
    let t = Date.UTC(year, month, Number(last[2]), 12);
    if (!last[3] && t > now.getTime() + 2 * 864e5) t = Date.UTC(year - 1, month, Number(last[2]), 12);
    if (month >= 0) lastPlayed = t;
  }
  const playingNow = /Currently In-Game/i.test(text);
  if (playingNow) lastPlayed = now.getTime();
  const playtimeHours = hrs ? Number(hrs[1].replace(/,/g, "")) : null;
  const ach = html.match(new RegExp(`/achievements/${appid}">\\s*([\\d,]+) / ([\\d,]+) Achievements`));
  const achievements = ach ? { got: Number(ach[1].replace(/,/g, "")), of: Number(ach[2].replace(/,/g, "")) } : null;
  return playtimeHours == null && lastPlayed == null ? null : { playtimeHours, lastPlayed, achievements, playingNow };
}
function parseSteamAchievements(xml) {
  if (!/<playerstats>/.test(xml || "")) return null;
  const of = (xml.match(/<achievement\b/g) || []).length;
  return of ? { got: (xml.match(/<achievement closed="1"/g) || []).length, of } : null;
}
async function steamPlaytime(env, steam64, db, guest = false) {
  if (!steam64) return null;
  const appid = /^\d+$/.test(env.MOMENTUM_STEAM_APPID || "") ? env.MOMENTUM_STEAM_APPID : MOMENTUM_APPID;
  const key = `surf:steam:${steam64}:${appid}`;
  const html = await get(`${STEAM_COMMUNITY}/profiles/${steam64}/?l=english`, "html").catch(() => null);
  const seen = html ? parseSteamRecent(html, appid) : null;
  let out = seen;
  if (db && seen) await pipeline(db, [["SET", key, JSON.stringify(seen), ...guest ? ["EX", String(GUEST_TTL_S)] : []]]).catch(() => {
  });
  else if (db) {
    const saved = await pipeline(db, [["GET", key]]).catch(() => null);
    try {
      if (saved?.[0]) out = { ...JSON.parse(saved[0]), playingNow: false };
    } catch {
    }
  }
  if (!out?.achievements) {
    const xml = await get(`${STEAM_COMMUNITY}/profiles/${steam64}/stats/${appid}/achievements/?l=english&xml=1`, "html").catch(() => null);
    const achievements = parseSteamAchievements(xml);
    if (achievements) out = { playtimeHours: null, lastPlayed: null, playingNow: false, ...out, achievements };
  }
  return out;
}
var fmtTime = (s) => {
  if (typeof s !== "number") return null;
  const m = Math.floor(s / 60);
  const rest = (s - m * 60).toFixed(3).padStart(6, "0");
  return m ? `${m}:${rest}` : s.toFixed(3);
};
var MOMENTUM_RANKED = 24;
var MOMENTUM_SHOWN = 8;
var STEP_MAPS = 10;
var STEP_NEW_MAPS = 60;
var STEP_AT_ONCE = 8;
var STEP_LOCK_S = 8;
var STEP_BUDGET_MS = 6e3;
var RANK_STALE_MS = 24 * 60 * 60 * 1e3;
var SHOWN_STALE_MS = 2 * 60 * 1e3;
var NEW_MAP_STALE_MS = 30 * 60 * 1e3;
var NEW_MAP_MS = 14 * 24 * 60 * 60 * 1e3;
var isNewMap = (e, now = Date.now()) => !!(e?.beta || e?.approved && now - e.approved < NEW_MAP_MS);
var rankMaxAge = (e, now = Date.now()) => isNewMap(e, now) ? NEW_MAP_STALE_MS : RANK_STALE_MS;
var SURF = 1;
var POINTS_HISTORY = { ksf: "points4", ksf1: "points3", mm: "mmxp1", mm2: "mmrp3" };
var POINTS_MAPS_DAYS = 9;
var POINTS_MAPS_KEEP = 37;
var POINTS_HOURS_KEEP = 48;
var DAY_BASE_BACK_H = 12;
var DAY_BASE_LATE_H = 4;
var HOUR2 = 60 * 60 * 1e3;
var hourKey = (t) => new Date(t).toISOString().slice(0, 13);
function dayBaseHour(hours, now = Date.now()) {
  const at = Object.entries(hours || {}).map(([k, v]) => [k, Number(String(v).split(":")[0]), Number(String(v).split(":")[1])]).filter(([, t, total]) => Number.isFinite(t) && Number.isFinite(total));
  const target = now - DAY2;
  const before = at.filter(([, t]) => t <= target && t >= target - DAY_BASE_BACK_H * HOUR2).sort((a, b) => b[1] - a[1])[0];
  const after = at.filter(([, t]) => t > target && t <= target + DAY_BASE_LATE_H * HOUR2).sort((a, b) => a[1] - b[1])[0];
  const pick = before || after;
  return pick ? { hour: pick[0], t: pick[1], total: pick[2] } : null;
}
var pointsMapsDays = (now = Date.now()) => [...Array.from({ length: POINTS_MAPS_DAYS + 1 }, (_, k) => dayKey(now - k * DAY2)), ...Array.from({ length: POINTS_MAPS_KEEP - 29 }, (_, k) => dayKey(now - (30 + k) * DAY2))];
var POINTS_CHART_DAYS = 1100;
var historyList = (history) => Object.entries(history).filter(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(v)).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).slice(-POINTS_CHART_DAYS);
var isSurfMain = (r) => r.gamemode === SURF && r.trackType === 0 && r.style === 0;
var bonusCount = (tracks) => Object.values(tracks || {}).reduce((s, [, b]) => s + (Array.isArray(b) ? b.length : Number(b) || 0), 0);
var stageCount = (tracks) => Object.values(tracks || {}).reduce((s, [st]) => s + (Number(st) || 0), 0);
function trackCounts(runs) {
  const out = {};
  for (const r of runs) {
    if (r.gamemode !== SURF || r.style !== 0 || r.trackType !== 1 && r.trackType !== 2) continue;
    const t = out[r.mapID] ||= [0, []];
    if (r.trackType === 1) t[0]++;
    else if (!t[1].includes(r.trackNum)) t[1].push(r.trackNum);
  }
  return out;
}
function distinctMaps(runs) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const r of runs) {
    if (!isSurfMain(r) || seen.has(r.mapID)) continue;
    seen.add(r.mapID);
    out.push(r);
  }
  return out;
}
function trackTier(m, gamemode, trackType, trackNum) {
  const same = (x) => x && x.gamemode === gamemode && x.trackType === trackType && x.trackNum === trackNum;
  const board = (m?.leaderboards || []).find((l) => same(l) && l.style === 0 && l.tier != null);
  if (board) return { tier: board.tier, from: "board" };
  const tip = (m?.submission?.suggestions || []).find((x) => same(x) && x.tier != null);
  return tip ? { tier: tip.tier, from: "suggested" } : { tier: null, from: null };
}
function bonusTiers(m, gamemode) {
  const out = {};
  for (const l of m?.leaderboards || []) {
    if (l.gamemode === gamemode && l.trackType === 2) out[l.trackNum] = trackTier(m, gamemode, 2, l.trackNum).tier;
  }
  return out;
}
function approvedAt(m) {
  if (m?.status !== 0) return null;
  const t = (m.submission?.dates || []).filter((d) => d?.status === 0).map((d) => Date.parse(d.date) || 0);
  return t.length ? Math.max(...t) : null;
}
var boardOf = (e) => e?.lbType === 1 ? "unranked" : e?.beta ? "beta" : null;
var leftBoard = (old, e) => !!old && old.rank != null && !!boardOf(old) && boardOf(old) !== boardOf(e) && old.time !== e.time;
async function rankRun(r, userID, limit, old) {
  let info = old && old.name && old.image && "lbType" in old && "tierFrom" in old && "bonusTiers" in old && "approved" in old && !old.beta && old.tier != null ? { name: old.name, image: old.image, tier: old.tier, tierFrom: old.tierFrom, lbType: old.lbType, beta: old.beta, bonusTiers: old.bonusTiers, approved: old.approved } : null;
  const lb = `${MOMENTUM_API}/maps/${r.mapID}/leaderboard?gamemode=${r.gamemode}&trackType=0&trackNum=${r.trackNum}&style=0`;
  const place = async () => {
    const top2 = await limit(() => get(`${lb}&take=1`)).catch(() => null);
    const first = top2?.data?.[0];
    if (first && first.userID === Number(userID) && first.rank === 1) return [top2, top2];
    return [await limit(() => get(`${lb}&userIDs=${userID}`)).catch(() => null), top2];
  };
  const [m, [mine, top]] = await Promise.all([info ? null : limit(() => get(`${MOMENTUM_API}/maps/${r.mapID}?expand=leaderboards,submission`)).catch(() => null), place()]);
  if (m) {
    const lb2 = (m.leaderboards || []).find((l) => l.gamemode === r.gamemode && l.trackType === 0 && l.trackNum === r.trackNum && l.style === 0);
    const tier = trackTier(m, r.gamemode, 0, r.trackNum);
    info = { name: m.name, image: momentumImage(m, "medium"), tier: tier.tier, tierFrom: tier.from, lbType: lb2?.type ?? null, beta: m.status != null && m.status !== 0, bonusTiers: bonusTiers(m, r.gamemode), approved: approvedAt(m) };
  }
  if (!m && !info && old?.name) info = old;
  const kept = old?.rank != null && old.time === r.time ? old : null;
  return { mapID: r.mapID, name: info?.name || null, image: info?.image || null, tier: info?.tier ?? null, tierFrom: info?.tierFrom ?? null, lbType: info?.lbType ?? null, beta: !!(info?.beta ?? r.beta), bonusTiers: info?.bonusTiers ?? null, approved: info?.approved ?? null, time: r.time, date: Date.parse(r.createdAt) || null, rank: (mine ? mine.data?.[0]?.rank : kept?.rank) ?? null, total: (top ? top.totalCount : kept?.total) ?? null, wr: (top ? top.data?.[0]?.time : kept?.wr) ?? null, checked: mine && top ? Date.now() : 0 };
}
async function prevPlace(r, e, userID, limit) {
  if (!e?.rank || !e.total || !e.date || e.time == null) return null;
  const runs = [];
  for (let skip2 = 0; skip2 < 500; skip2 += 100) {
    const page = await limit(() => get(`${MOMENTUM_API}/runs?userID=${userID}&mapID=${r.mapID}&take=100&skip=${skip2}`));
    runs.push(...page?.data || []);
    if ((page?.data || []).length < 100) break;
  }
  const since = e.approved && e.date > e.approved ? e.approved : 0;
  const before = runs.filter((x) => {
    const at2 = Date.parse(x.createdAt) || 0;
    return isSurfMain(x) && x.trackNum === r.trackNum && typeof x.time === "number" && at2 >= since && at2 < e.date;
  }).map((x) => x.time);
  if (!before.length) return { time: e.time, first: true };
  const prev = Math.min(...before);
  const lb = `${MOMENTUM_API}/maps/${r.mapID}/leaderboard?gamemode=${r.gamemode}&trackType=0&trackNum=${r.trackNum}&style=0`;
  const PAGE = 100;
  let at = e.rank;
  let total = e.total;
  let lo = e.rank - 1;
  let hi = null;
  let skip = lo;
  for (; ; ) {
    const page = await limit(() => get(`${lb}&skip=${skip}&take=${PAGE}`));
    const list = page?.data || [];
    total = page?.totalCount || total;
    hi ??= total;
    const me = list.findIndex((x) => x.userID === Number(userID));
    if (me >= 0) at = list[me].rank || skip + me + 1;
    const i = list.findIndex((x) => x.userID !== Number(userID) && x.time >= prev);
    if (i > 0 || skip === lo) {
      lo = skip + (i < 0 ? list.length : i);
      if (i >= 0 || list.length < PAGE) break;
    } else if (i === 0) hi = skip;
    else lo = skip + list.length;
    if (lo >= hi) break;
    skip = hi - lo <= PAGE ? lo : Math.floor((lo + hi) / 2) - PAGE / 2;
  }
  const rank = Math.max(at, lo);
  total = Math.max(total, rank);
  return { time: e.time, at, rank, total, group: groupOf(rank, total) };
}
function groupEnds(total) {
  const x = Math.max(0, Math.floor(total));
  const g1 = Math.max(15, Math.floor(x * 2 / 100) + 10);
  const last = Math.min(x, Math.max(Math.round(x * 67 / 100), 100));
  const ladderEnd = Math.max(g1, Math.min(Math.max(x * 67 / 100, 100), last));
  const ends = [];
  let prev = 10;
  for (let i = 0; i < 6; i++) {
    const ideal = g1 * Math.pow(ladderEnd / g1, i / 5);
    prev = Math.max(prev, Math.min(last, Math.max(Math.round(ideal), prev + 5)));
    ends.push(prev);
  }
  return ends;
}
function groupOf(rank, total) {
  if (!rank || !total) return null;
  if (rank === 1) return "wr";
  if (rank <= 10) return "top 10";
  const g = groupEnds(total).findIndex((end) => rank <= end);
  return g < 0 ? "no group" : `g${g + 1}`;
}
function groupRange(group, total) {
  if (!total || !/^g\d$|^no group$/.test(group || "")) return null;
  const ends = groupEnds(total);
  if (group === "no group") return [ends[5] + 1, total];
  const i = Number(group[1]) - 1;
  return [(i ? ends[i - 1] : 10) + 1, ends[i]];
}
function withTracks(r, store, tracks, wrs = null, boards2 = null) {
  const [stages = 0, bonuses = []] = tracks?.[r.mapID] || [];
  const tiers = store.get(r.mapID)?.bonusTiers || {};
  const list = Array.isArray(bonuses) ? bonuses.map((n) => ({ num: n, tier: tiers[n] ?? null })) : Array.from({ length: Number(bonuses) || 0 }, () => ({ num: null, tier: null }));
  const [stageWrs = 0, bonusWrs = 0] = wrs?.[r.mapID] || [];
  return { ...r, stages, bonuses: list, stageWrs, bonusWrs, boards: boards2?.[r.mapID] || [] };
}
var TRACK_PLACE_STALE_MS = 7 * 24 * 60 * 60 * 1e3;
var TRACK_WR_STEP = 20;
var TRACK_WR_NEW = 80;
var trackField = (r) => `${r.mapID}:${r.trackType}:${r.trackNum}`;
function parseTrackWrs(flat) {
  const out = {};
  for (let i = 0; i + 1 < (flat || []).length; i += 2) {
    try {
      out[flat[i]] = JSON.parse(flat[i + 1]);
    } catch {
    }
  }
  return out;
}
function trackWrCounts(saved) {
  const out = {};
  for (const [f, e] of Object.entries(saved || {})) {
    const [mapID, type] = f.split(":").map(Number);
    if (!e?.wr || !(type === 1 || type === 2)) continue;
    const c = out[mapID] ||= [0, 0];
    c[type - 1]++;
  }
  return out;
}
function trackBoards(saved) {
  const out = {};
  for (const [f, e] of Object.entries(saved || {})) {
    const [mapID, type] = f.split(":").map(Number);
    if (!(e?.r >= 1) || !e.of || !(type === 1 || type === 2)) continue;
    (out[mapID] ||= []).push({ type, rank: e.r, total: e.n, of: e.of, tier: e.tier ?? null, time: e.t });
  }
  return out;
}
var placeless = (saved) => Object.entries(saved || {}).filter(([f, e]) => f !== "_pending" && e && !("r" in e)).length;
function trackScoring(stats, trackType, trackNum) {
  const all = (stats || []).filter((x) => x?.leaderboard?.gamemode === SURF && x.leaderboard.style === 0 && x.leaderboard.trackType === trackType);
  const it = all.find((x) => x.leaderboard.trackNum === trackNum);
  if (!it) return null;
  const ranked = all.filter((x) => x.leaderboard.type === 0);
  return { n: it.totalRuns ?? 0, of: it.leaderboard.type === 0 ? (trackType === 1 ? all : ranked).length : 0, ...trackType === 2 ? { tier: it.leaderboard.tier ?? null } : {} };
}
var trackPBs = (runs) => runs.filter((r) => r.gamemode === SURF && r.style === 0 && (r.trackType === 1 || r.trackType === 2));
async function trackWrStep(db, key, userID, limit, runs, saved, until, ttl, most = TRACK_WR_STEP) {
  const list = trackPBs(runs);
  const now = Date.now();
  const isNew = (r) => saved[trackField(r)]?.t !== r.time;
  const age = (r) => now - (saved[trackField(r)].at || 0);
  const turn = (r) => {
    const e = saved[trackField(r)];
    if (isNew(r)) return 0;
    if (!("r" in e)) return 1;
    return e.wr && age(r) > RANK_STALE_MS || age(r) > TRACK_PLACE_STALE_MS ? 2 : null;
  };
  const turns = list.map((r) => [r, turn(r)]).filter(([, n]) => n != null).sort((a, b) => a[1] - b[1]);
  const news = turns.filter(([, n]) => n < 2).length;
  const due = turns.slice(0, Math.max(TRACK_WR_STEP, Math.min(news, most))).map(([r]) => r);
  const found = [];
  const stats = /* @__PURE__ */ new Map();
  const statsOf = (id) => {
    if (!stats.has(id)) stats.set(id, limit(() => get(`${MOMENTUM_API}/maps/${id}/leaderboardStats`)).then((d) => Array.isArray(d) ? d : null).catch((err) => err?.status === 403 || err?.status === 404 ? [] : null));
    return stats.get(id);
  };
  for (let i = 0; i < due.length && Date.now() < until && boardRoom() > 0; i += STEP_AT_ONCE) {
    await Promise.all(due.slice(i, i + STEP_AT_ONCE).map(async (r) => {
      const [d, all] = await Promise.all([limit(() => get(`${MOMENTUM_API}/maps/${r.mapID}/leaderboard?gamemode=${r.gamemode}&trackType=${r.trackType}&trackNum=${r.trackNum}&style=0&userIDs=${userID}`)).catch(() => null), statsOf(r.mapID)]);
      const mine = d?.data?.[0];
      if (!Array.isArray(d?.data) || mine && typeof mine.rank !== "number") return;
      const board = all && trackScoring(all, r.trackType, r.trackNum);
      const place = all ? { r: board && mine ? mine.rank : null, ...board } : {};
      const e = { t: r.time, wr: mine?.rank === 1 ? 1 : 0, at: Date.now(), ...place };
      saved[trackField(r)] = e;
      found.push([trackField(r), JSON.stringify(e)]);
    }));
  }
  const keep = new Set(list.map(trackField));
  const gone = Object.keys(saved).filter((f) => f !== "_pending" && !keep.has(f));
  gone.forEach((f) => delete saved[f]);
  const pending = list.filter(isNew).length;
  await pipeline(db, [["HSET", `${key}:trackwr`, "_pending", String(pending), ...found.flat()], ...gone.length ? [["HDEL", `${key}:trackwr`, ...gone]] : [], ...ttl.length ? [["EXPIRE", `${key}:trackwr`, ttl[1]]] : []]).catch(() => {
  });
  return pending;
}
function toRecord(e) {
  const top = topShare(e.rank, e.total);
  return { map: e.name || `map ${e.mapID}`, image: e.image || null, url: e.name ? `${MOMENTUM_SITE}/maps/${encodeURIComponent(e.name)}` : null, mapID: e.mapID ?? null, tier: e.tier ?? null, status: e.lbType === 1 ? "unranked" : e.beta ? "beta" : null, time: fmtTime(e.time), rank: e.rank ?? null, total: e.total ?? null, top, group: groupOf(e.rank, e.total), groupRange: groupRange(groupOf(e.rank, e.total), e.total), wrDiff: e.wr != null && e.rank !== 1 ? fmtTime(e.time - e.wr) : null, date: e.date || null, approved: e.approved || null };
}
var KEPT_REPLAYS = "surf:replays:kept";
function keptRecords(kept, store) {
  const out = [];
  for (const [id, e] of kept) {
    if (!e || store.has(id) || e.rank == null) continue;
    const rec = { ...toRecord(e), kept: e.wiped || true };
    const scored = withTracks(rec, kept, { [id]: e.keptTracks || [0, []] }, { [id]: e.keptWrs || [0, 0] });
    out.push({ rec, scored });
  }
  return out;
}
function xpInLevel(level) {
  if (level < 101) return 2e4 + 1e3 * level * Math.ceil(level / 10);
  return 1e6 * (level >= 126 ? 1.5 + Math.floor((level - 101) / 25) * 0.5 : 1.5);
}
function xpProgress(level, total) {
  if (!Number.isInteger(level) || level < 1 || level > 3e3 || typeof total !== "number") return null;
  let start = 0;
  for (let l = 1; l < level; l++) start += xpInLevel(l);
  const need = xpInLevel(level);
  return { into: Math.max(0, Math.min(need, total - start)), need, total };
}
function topShare(rank, total) {
  if (!rank || !total) return null;
  const p = rank / total * 100;
  return p < 1 ? Math.max(0.01, Math.round(p * 100) / 100) : Math.round(p * 10) / 10;
}
var share = (r) => r.rank && r.total ? r.rank / r.total : Infinity;
var wrFirst = (a, b) => (b.rank === 1) - (a.rank === 1) || (a.rank === 1 && b.rank === 1 ? b.total - a.total : 0);
var byTop = (a, b) => wrFirst(a, b) || share(a) - share(b);
var TOP_CUTS = [1, 5, 10, 20];
var inTop = (r, p) => r.rank === 1 || (r.top ?? Infinity) <= p;
var topCount = (records, p) => records.filter((r) => inTop(r, p)).length;
var topMaps = (records) => records.filter((r) => inTop(r, TOP_CUTS.at(-1))).sort(byTop).slice(0, 400);
var groupKey = (g) => g === "wr" ? 0 : g === "top 10" ? 1 : /^g\d$/.test(g || "") ? 1 + Number(g[1]) : g === "no group" ? 8 : 9;
var byGroup = (a, b) => groupKey(a.group) - groupKey(b.group) || byTop(a, b);
function placeCounts(records) {
  const ranks = Array(10).fill(0);
  const groups = Array(6).fill(0);
  for (const r of records) {
    if (r.rank >= 1 && r.rank <= 10) ranks[r.rank - 1]++;
    const g = /^g([1-6])$/.exec(r.group || "");
    if (g) groups[g[1] - 1]++;
  }
  return { ranks, groups };
}
var byRank = (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || byTop(a, b);
var tierOf = (r) => r.tier == null ? null : Number(r.tier);
var byTierHigh = (a, b) => (tierOf(b) ?? -Infinity) - (tierOf(a) ?? -Infinity) || byTop(a, b);
var byTierLow = (a, b) => (tierOf(a) ?? Infinity) - (tierOf(b) ?? Infinity) || byTop(a, b);
var byPointsHigh = (a, b) => (b.points ?? -Infinity) - (a.points ?? -Infinity) || byTop(a, b);
var byPointsLow = (a, b) => (a.points ?? Infinity) - (b.points ?? Infinity) || byTop(a, b);
var fresh = (e, r, maxAge) => e && e.checked && "tierFrom" in e && "approved" in e && e.time === r.time && Date.now() - e.checked < maxAge;
async function allPBs(userID, limit) {
  const page = (skip) => limit(() => get(`${MOMENTUM_API}/runs?userID=${userID}&isPB=true&take=100&skip=${skip}`));
  const first = await page(0);
  const rest = [];
  if (first?.data?.length) for (let skip = 100; skip < Math.min(first.totalCount || 0, 2e3); skip += 100) rest.push(page(skip));
  const pages = [first, ...await Promise.all(rest)];
  const out = pages.flatMap((p) => p?.data || []);
  out.complete = typeof first?.totalCount === "number" && out.length >= first.totalCount;
  return out;
}
var packPBs = (runs, n) => JSON.stringify({ n, r: runs.filter((r) => r.gamemode === SURF && r.style === 0).map((r) => [r.mapID, r.trackType, r.trackNum, r.time, Date.parse(r.createdAt) || 0]) });
function unpackPBs(raw) {
  try {
    const { n, r } = JSON.parse(raw);
    return Object.assign(r.map(([mapID, trackType, trackNum, time, at]) => ({ mapID, gamemode: SURF, trackType, trackNum, style: 0, time, createdAt: new Date(at).toISOString(), isPB: true })), { n });
  } catch {
    return null;
  }
}
function samePBs(kept, page) {
  if (!kept || !page?.data || page.totalCount !== kept.n) return false;
  const at = (r) => `${r.mapID}:${r.trackType}:${r.trackNum}:${r.time}`;
  const had = new Set(kept.map(at));
  return page.data.every((r) => r.gamemode !== SURF || r.style !== 0 || had.has(at(r)));
}
var PBS_RETRY_MS = 2e4;
function pbsOnce(userID, limit) {
  let list = null;
  let asked = 0;
  let left = 2;
  const read = async () => {
    const began = Date.now();
    left--;
    const pbs = await allPBs(userID, limit).catch((err) => ({ err }));
    if (left && !pbs.complete && !(pbs.length >= 2e3)) {
      const again = asked > 1 || pbs.err && !(pbs.err.waitS > 5);
      if (again && Date.now() - began < PBS_RETRY_MS) return pbs.err ? read() : read().catch(() => pbs);
      list = null;
    }
    if (pbs.err) throw pbs.err;
    return pbs;
  };
  return () => {
    asked++;
    return list ||= read();
  };
}
var FIRSTS_PAGES = 40;
async function firstFinishes(userID, limit, env = null) {
  const out = {};
  if (env) {
    const kept = await import("./shared-B4HBEAQW.js").then((m) => m.archivedRuns(env, userID)).catch(() => []);
    for (const r of kept) {
      if (r.gamemode !== SURF || r.style !== 0 || r.trackType !== 0 || r.mapID == null || !r.createdAt) continue;
      if (!(out[r.mapID] <= r.createdAt)) out[r.mapID] = r.createdAt;
    }
  }
  for (let skip = 0; skip < FIRSTS_PAGES * 100; skip += 500) {
    const pages = await Promise.all([0, 100, 200, 300, 400].map((s) => limit(() => get(`${MOMENTUM_API}/runs?userID=${userID}&take=100&skip=${skip + s}&orderBy=createdAt&order=asc`)).catch(() => null)));
    for (const r of pages.flatMap((p) => p?.data || [])) {
      if (r.gamemode !== SURF || r.style !== 0 || r.trackType !== 0 || r.mapID == null) continue;
      const t = Date.parse(r.createdAt);
      if (Number.isFinite(t) && !(out[r.mapID] <= t)) out[r.mapID] = t;
    }
    const total = pages.find((p) => typeof p?.totalCount === "number")?.totalCount ?? 0;
    if (pages.some((p) => !p) || skip + 500 >= total) break;
  }
  return out;
}
var PB_TYPES = [4, 5];
var isPbActivity = (a) => PB_TYPES.includes(a?.type) && typeof a.data === "number";
var pbFeedUrl = (userID, type, skip = 0) => `${MOMENTUM_API}/users/${userID}/activities?type=${type}&take=100&skip=${skip}`;
var BETA_TTL_S = 30 * 60;
var BETA_RETRY_S = 2 * 60;
var BETA_LAST_S = 30 * 24 * 60 * 60;
var betaLooks = /* @__PURE__ */ new Map();
async function betaRuns(userID, limit, db, maxSkip = 5e3, { env = {}, readPBs = () => allPBs(userID, limit), whole = false } = {}) {
  const key = `surf:momentum:${userID}:beta`;
  if (db) {
    const saved = await pipeline(db, [["GET", key]]).catch(() => null);
    try {
      const v = saved?.[0] ? JSON.parse(saved[0]) : null;
      if (Array.isArray(v)) return Object.assign(v, { complete: true });
      if (v && Array.isArray(v.runs)) return Object.assign(v.runs, { complete: v.complete !== false });
    } catch {
    }
  }
  const wait = Number(env.BETA_WAIT_MS) || 0;
  if (!wait) return findBetaRuns(userID, limit, db, maxSkip, { env, readPBs, key });
  const id = `${userID}:${maxSkip}`;
  if (!betaLooks.has(id)) {
    const found2 = [];
    const look2 = findBetaRuns(userID, limiter(5), db, maxSkip, { env, readPBs, key, low: true, found: found2 }).finally(() => betaLooks.delete(id));
    look2.catch(() => {
    });
    betaLooks.set(id, { look: look2, found: found2 });
  }
  const { look, found } = betaLooks.get(id);
  if (whole) return look;
  let timer;
  const runs = await Promise.race([look, new Promise((r) => timer = setTimeout(r, wait, null))]).finally(() => clearTimeout(timer));
  if (runs) return runs;
  const last = db ? await pipeline(db, [["GET", `${key}:last`]]).catch(() => null) : null;
  let had = null;
  try {
    had = last?.[0] ? JSON.parse(last[0]) : null;
  } catch {
  }
  const now = betaRunsOf(found);
  const seen = new Set(now.map((r) => r.mapID));
  const list = [...now, ...Array.isArray(had) ? had.filter((r) => !seen.has(r.mapID)) : []].sort(byNewest);
  return Object.assign(list, { complete: false, late: true, old: Array.isArray(had) });
}
var BETA_SOON = 10;
var betaRunsOf = (entries) => entries.filter((e) => e && typeof e.time === "number").map((e) => ({ mapID: e.mapID, gamemode: SURF, trackType: 0, trackNum: 1, style: 0, time: e.time, createdAt: e.createdAt, beta: true })).sort(byNewest);
async function findBetaRuns(userID, limit, db, maxSkip, { env, readPBs, key, low = false, found: soFar = [] }) {
  let failed = false;
  let hidden = false;
  const feed = async (type) => {
    const page = (skip) => limit(() => get(pbFeedUrl(userID, type, skip)));
    const first = await page(0);
    const total = first?.totalCount;
    const rest = [];
    for (let skip = 100; skip < Math.min(total || 0, maxSkip); skip += 100) rest.push(page(skip));
    const pages = [first, ...await Promise.all(rest)];
    const out = pages.flatMap((p) => p?.data || []);
    if (!Number.isFinite(total) || pages.some((p, i) => !Array.isArray(p?.data) || !p.data.length && i * 100 < total)) failed = true;
    out.complete = !failed && total <= maxSkip;
    return out;
  };
  const [pbs, ...feeds] = await Promise.all([readPBs(), ...PB_TYPES.map(feed)]);
  let complete = feeds.every((f) => f.complete);
  const have = new Set(pbs.filter(isSurfMain).map((r) => r.mapID));
  let missing = [...new Set(feeds.flat().filter(isPbActivity).sort(byNewest).map((a) => a.data))].filter((id) => !have.has(id));
  if (pbs.complete && missing.length > 20) {
    const ranked = new Set((await rankedSurfMaps(env, limit).catch(() => null) || []).map((m) => m.id));
    missing = missing.filter((id) => !ranked.has(id));
  }
  const found = await Promise.all(missing.map((id, i) => limit(() => get(`${MOMENTUM_API}/maps/${id}/leaderboard?gamemode=${SURF}&trackType=0&trackNum=1&style=0&userIDs=${userID}`, "json", 3, low && i >= BETA_SOON)).then((l) => {
    if (!Array.isArray(l?.data)) failed = true;
    if (l?.data?.[0]) soFar.push(l.data[0]);
    return l?.data?.[0] || null;
  }).catch((err) => {
    if (err?.status === 404) hidden = true;
    else failed = true;
    return null;
  })));
  if (failed || hidden) complete = false;
  const runs = betaRunsOf(found);
  if (db) await pipeline(db, [["SET", key, JSON.stringify({ runs, complete }), "EX", String(failed ? BETA_RETRY_S : BETA_TTL_S)], ...low && !failed ? [["SET", `${key}:last`, JSON.stringify(runs), "EX", String(BETA_LAST_S)]] : []]).catch(() => {
  });
  return Object.assign(runs, { complete });
}
var byNewest = (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
var GUEST_TTL_S = 365 * 24 * 60 * 60;
var GUEST_BETA_SKIP = 2e3;
var PLAYER_KEY = /^surf:momentum:(\d+)(?::|$)/;
function playersDb(env, keep = null) {
  const db = redis(env);
  if (!db?.stats) return db;
  db.route = (key) => {
    if (keep == null && key.startsWith("surf:steam:")) return true;
    const m = PLAYER_KEY.exec(key);
    return !!m && (keep == null || Number(m[1]) !== Number(keep));
  };
  return db;
}
var PLAYER_PARTS = [["", "hash"], [":known", "string"], [":tracks", "string"], [":trackwr", "hash"], [":pbprev", "hash"]];
var playerMoves = /* @__PURE__ */ new Map();
function movePlayers(env, ids) {
  const db = redis(env);
  if (!db?.stats) return Promise.resolve();
  const todo = [...new Set(ids.map(Number).filter((id) => id > 0))];
  const fresh2 = todo.filter((id) => !playerMoves.has(id));
  if (fresh2.length) {
    const run = moveFromUpstash(db, fresh2).catch(() => {
      fresh2.forEach((id) => playerMoves.delete(id));
    });
    fresh2.forEach((id) => playerMoves.set(id, run));
  }
  return Promise.all(todo.map((id) => playerMoves.get(id)));
}
async function moveFromUpstash(db, ids) {
  const there = await pipeline(db, ids.map((id) => ["EXISTS", `surf:momentum:${id}`]));
  const found = ids.filter((id, i) => Number(there[i]) > 0);
  if (!found.length) return;
  const keys = found.flatMap((id) => PLAYER_PARTS.map(([end, type]) => [`surf:momentum:${id}${end}`, type]));
  const vals = await pipeline(db, keys.map(([k, type]) => [type === "hash" ? "HGETALL" : "GET", k]));
  const expires = Date.now() + GUEST_TTL_S * 1e3;
  const hash = (flat) => Object.fromEntries(Array.from({ length: Math.floor((flat?.length || 0) / 2) }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]));
  const items = keys.map(([key, type], i) => ({ key, type, value: type === "hash" ? hash(vals[i]) : vals[i], expires, merge: "keep" })).filter((it) => it.type === "hash" ? Object.keys(it.value).length : it.value != null);
  for (let i = 0; i < items.length; i += 500) {
    const res = await fetch(`${db.stats.url}/import`, { method: "POST", headers: { Authorization: `Bearer ${db.stats.token}`, "Content-Type": "application/json" }, body: JSON.stringify({ items: items.slice(i, i + 500) }), signal: AbortSignal.timeout(2e4) });
    if (!res.ok) throw new Error(`the stats database answered ${res.status}`);
    const r = await res.json();
    if (r.failed?.length) throw new Error(`couldn't copy ${r.failed.length} keys`);
  }
  await pipeline(db, [["DEL", ...keys.map(([k]) => k)]]);
}
async function ranksDb(env, limit, ids = []) {
  if (!redis(env)?.stats) return redis(env);
  const owner = await ownerID(env, limit).catch(() => null);
  if (owner == null) return redis(env);
  await movePlayers(env, ids.filter((id) => id != null && Number(id) !== Number(owner)));
  return playersDb(env, owner);
}
var GUEST_LOCK_S = 5;
async function getMomentum(env = {}, { step = false, guest = false, limit = limiter(step ? STEP_AT_ONCE : 5), shared = null, withStore = false, withHistory = false, fill = false } = {}) {
  const user = await momentumUser(env, limit);
  const userID = user.id;
  const db = guest ? playersDb(env) : redis(env);
  const key = `surf:momentum:${userID}`;
  if (guest) await movePlayers(env, [userID]);
  const steam64 = parseSteamID(user.steamID || env.STEAM_ID)?.steam64;
  const readPBs = pbsOnce(userID, limit);
  const mapsDays = pointsMapsDays();
  const [pbs, saved, steam, betas, lastRun, keptRaw] = await Promise.all([limit(() => get(`${MOMENTUM_API}/runs?userID=${userID}&isPB=true&take=100`)).catch(() => null), db ? pipeline(db, [["HGETALL", key], ["GET", `${key}:known`], ["GET", `${key}:tracks`], ["HGETALL", `${key}:pbprev`], ...SYSTEMS.flatMap((x) => [["HGETALL", `${key}:${POINTS_HISTORY[x]}`], ["HMGET", `${key}:${POINTS_HISTORY[x]}:maps`, ...mapsDays]]), ["HGETALL", `${key}:trackwr`], ...guest ? [] : SYSTEMS.map((x) => ["HGETALL", `${key}:${POINTS_HISTORY[x]}:hours`]), ...guest ? [] : [["GET", `${key}:${POINTS_HISTORY.mm}:all`]], ...guest ? [] : [["GET", `${key}:${POINTS_HISTORY.mm}:bonuses`], ["GET", `${key}:${POINTS_HISTORY.mm}:ksftiers`]]]).catch(() => null) : null, steamPlaytime(env, steam64, db, guest).catch(() => null), shared?.betas || betaRuns(userID, limit, db, guest ? GUEST_BETA_SKIP : void 0, { env, readPBs }).catch(() => null), limit(() => get(`${MOMENTUM_API}/runs?userID=${userID}&take=1`)).then((d) => Date.parse(d?.data?.[0]?.createdAt) || null).catch(() => null), db ? pipeline(db, [["HGETALL", `${key}:kept`], ["GET", `${key}:pbs`]]).catch(() => null) : null]);
  const keptPBs = unpackPBs(keptRaw?.[1]);
  let listLate = !!db && !pbs?.data && !keptPBs;
  const kept = savedStore(keptRaw?.[0]);
  const betasOk = !!betas && betas.complete !== false;
  const betaList = betas || [];
  const store = /* @__PURE__ */ new Map();
  const flat = saved?.[0] || [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    try {
      store.set(Number(flat[i]), JSON.parse(flat[i + 1]));
    } catch {
    }
  }
  let known = Number(saved?.[1]) || null;
  let tracks = null;
  try {
    tracks = saved?.[2] ? JSON.parse(saved[2]) : null;
  } catch {
  }
  if (!tracks && (pbs?.data || keptPBs)) tracks = trackCounts(pbs?.data || keptPBs);
  const trackWr = parseTrackWrs(saved?.[4 + SYSTEMS.length * 2]);
  let wrPending = Number(trackWr._pending) || 0;
  delete trackWr._pending;
  let placesPending = placeless(trackWr);
  const newest = distinctMaps([...pbs?.data || keptPBs || [], ...betaList].sort(byNewest));
  const changed = [];
  const keepEntries = async (list, tracksAt, wrsAt) => {
    const keeps = list.map((e) => ({ ...e, wiped: Date.now(), keptTracks: tracksAt?.[e.mapID] || null, keptWrs: wrsAt?.[e.mapID] || null }));
    if (!keeps.length) return;
    const mineFiles = guest ? [] : await Promise.all(keeps.map((e) => runFile(env, { mapID: e.mapID, trackType: 0, trackNum: 1, userID, time: e.time }).catch(() => null)));
    keeps.forEach((e, i) => {
      if (mineFiles[i]) e.replayHash = mineFiles[i];
      kept.set(e.mapID, e);
    });
    const files = !guest ? await pipeline(db, [["HMGET", MAPS, ...keeps.map((e) => String(e.mapID))]]).catch(() => null) : null;
    const replays = keeps.flatMap((e, i) => {
      const hs = [.../* @__PURE__ */ new Set([...parseSaved(files?.[0]?.[i]) || [], ...e.replayHash ? [e.replayHash] : []])].filter((h) => /^[0-9a-f]{40}$/.test(h));
      return hs.length ? [String(e.mapID), JSON.stringify(hs)] : [];
    });
    await pipeline(db, [["HSET", `${key}:kept`, ...keeps.flatMap((e) => [String(e.mapID), JSON.stringify(e)])], ...replays.length ? [["HSET", KEPT_REPLAYS, ...replays]] : []]).catch(() => {
    });
  };
  const leftBeta = [];
  const ranked1 = (old, e) => {
    if (db && leftBoard(old, e) && !(kept.get(e.mapID)?.time === old.time)) leftBeta.push(old);
  };
  const shownAge = step && !guest ? SHOWN_STALE_MS : 6 * 60 * 60 * 1e3;
  const live = newest.slice(0, db ? MOMENTUM_SHOWN : MOMENTUM_RANKED);
  await Promise.all(live.map(async (r) => {
    if (fresh(store.get(r.mapID), r, shownAge)) return;
    const e = await rankRun(r, userID, limit, store.get(r.mapID));
    ranked1(store.get(r.mapID), e);
    store.set(r.mapID, e);
    changed.push(e);
  }));
  if (db) {
    let lock = await pipeline(db, [["SET", `${key}:lock`, "1", "NX", "EX", String(STEP_LOCK_S)]]).catch(() => null);
    if (lock?.[0] === "OK" && guest && step) {
      const g = await pipeline(db, [["SET", "surf:momentum:guest-lock", "1", "NX", "EX", String(GUEST_LOCK_S)]]).catch(() => null);
      if (g?.[0] !== "OK") lock = null;
    }
    if (lock?.[0] === "OK") {
      let full = samePBs(keptPBs, pbs) ? Object.assign(keptPBs, { complete: true }) : await (shared?.allPBs || readPBs()).catch(() => null);
      const isNews = !!full?.complete && full !== keptPBs;
      full ||= keptPBs;
      const every = distinctMaps([...full || pbs?.data || [], ...betaList].sort(byNewest));
      known = full ? every.length : Math.max(known || 0, every.length) || null;
      listLate = !full;
      const tracksBefore = tracks;
      if (full?.complete) tracks = trackCounts(full);
      const ttl = guest ? ["EX", String(GUEST_TTL_S)] : [];
      await pipeline(db, [...full ? [["SET", `${key}:known`, String(known), ...ttl]] : [], ...isNews ? [["SET", `${key}:pbs`, packPBs(full, full.length), ...ttl]] : [], ...full?.complete ? [["SET", `${key}:tracks`, JSON.stringify(tracks), ...ttl]] : []]).catch(() => {
      });
      if (full?.complete && betasOk) {
        const keep = new Set(every.map((r) => r.mapID));
        const gone = [...store.keys()].filter((id) => !keep.has(id));
        if (gone.length) {
          const keeps = gone.map((id) => store.get(id)).filter((e) => e && (e.beta || e.lbType === 1) && e.rank != null);
          await keepEntries(keeps, tracksBefore, trackWrCounts(trackWr));
          gone.forEach((id) => store.delete(id));
          await pipeline(db, [["HDEL", key, ...gone.map(String)]]).catch(() => {
          });
        }
      }
      const looked = (r) => !!store.get(r.mapID)?.checked;
      const todo = every.filter((r) => !fresh(store.get(r.mapID), r, guest ? RANK_STALE_MS : rankMaxAge(store.get(r.mapID)))).sort((a, b) => (looked(a) ? 1 : 0) - (looked(b) ? 1 : 0)).slice(0, guest && !step ? 0 : step ? Math.max(STEP_MAPS, Math.min(every.filter((r) => !looked(r)).length, STEP_NEW_MAPS)) : STEP_MAPS);
      const started = Date.now();
      const checkWrs = full?.complete && !(guest && !step);
      const wrFirst2 = checkWrs && (wrPending > 0 || placesPending > 0) && todo.every(looked);
      const wrMost = step ? TRACK_WR_NEW : TRACK_WR_STEP;
      if (wrFirst2) wrPending = await trackWrStep(db, key, userID, limit, full, trackWr, started + STEP_BUDGET_MS, ttl, wrMost);
      let at = 0;
      const rankSome = async () => {
        while (at < todo.length && Date.now() - started < STEP_BUDGET_MS && boardRoom() > 0) {
          const r = todo[at++];
          const e = await rankRun(r, userID, limit, store.get(r.mapID));
          if (!e.checked && e.rank == null) continue;
          ranked1(store.get(r.mapID), e);
          store.set(r.mapID, e);
          await pipeline(db, [["HSET", key, String(e.mapID), JSON.stringify(e)]]).catch(() => changed.push(e));
        }
      };
      await Promise.all(Array.from({ length: STEP_AT_ONCE }, rankSome));
      if (checkWrs && !wrFirst2) {
        const rest = todo.length ? 0 : 1;
        wrPending = await trackWrStep(db, key, userID, limit, full, trackWr, rest ? started + STEP_BUDGET_MS : 0, ttl, wrMost);
      }
    }
    if (leftBeta.length) await keepEntries(leftBeta, tracks, trackWrCounts(trackWr));
    const cmds = [];
    if (changed.length) cmds.push(["HSET", key, ...changed.flatMap((e) => [String(e.mapID), JSON.stringify(e)])]);
    if (guest) cmds.push(["EXPIRE", key, String(GUEST_TTL_S)], ["EXPIRE", `${key}:known`, String(GUEST_TTL_S)], ["EXPIRE", `${key}:tracks`, String(GUEST_TTL_S)], ["EXPIRE", `${key}:kept`, String(GUEST_TTL_S)]);
    if (cmds.length) await pipeline(db, cmds).catch(() => {
    });
  }
  const ranked = [...store.values()].filter((e) => e.rank != null);
  const keptNow = keptRecords(kept, store);
  const records = [...ranked.map(toRecord), ...keptNow.map((x) => x.rec)];
  const wrs = trackWrCounts(trackWr);
  const boards2 = trackBoards(trackWr);
  placesPending = placeless(trackWr);
  const keptScored = new Map(keptNow.map((x) => [x.rec, x.scored]));
  const scored = records.map((r) => keptScored.get(r) || withTracks(r, store, tracks, wrs, boards2));
  const pointsOf = new Map(scored.map((r) => [r.mapID, Math.round(recordPoints(r))]));
  const partsOf = new Map(scored.map((r) => [r.mapID, pointsParts(r)]));
  const bySysOf = new Map(scored.map((r) => [r.mapID, pointsBy(r)]));
  const mm2Of = new Map(scored.filter((r) => counts(r, "mm2")).map((r) => [r.mapID, pointsParts(r, "mm2")]));
  const withPoints = (rec, id) => {
    rec.points = pointsOf.get(id) ?? null;
    rec.pointsParts = partsOf.get(id) ?? null;
    if (bySysOf.has(id)) rec.pointsBy = bySysOf.get(id);
    if (mm2Of.has(id)) rec.mm2Parts = mm2Of.get(id);
    return rec;
  };
  records.forEach((r) => withPoints(r, r.mapID));
  const recent = newest.slice(0, MOMENTUM_SHOWN).map((r) => withPoints(toRecord(store.get(r.mapID) || { mapID: r.mapID, time: r.time }), r.mapID));
  const pick = (order) => [...records].sort(order).slice(0, MOMENTUM_SHOWN);
  const bestBy = { top: pick(byTop), group: pick(byGroup), rank: pick(byRank), tierHigh: pick(byTierHigh), tierLow: pick(byTierLow), pointsHigh: pick(byPointsHigh), pointsLow: pick(byPointsLow) };
  for (const sys of SYSTEMS.slice(1)) {
    const v = (r) => r.pointsBy?.[sys] ?? null;
    bestBy[`pointsHigh:${sys}`] = pick((a, b) => (v(b) ?? -Infinity) - (v(a) ?? -Infinity) || byTop(a, b));
    bestBy[`pointsLow:${sys}`] = pick((a, b) => (v(a) ?? Infinity) - (v(b) ?? Infinity) || byTop(a, b));
  }
  const best = bestBy.top;
  const places = placeCounts(records);
  const of = db ? Math.max(known || 0, ranked.length, listLate ? user.userStats?.mapsCompleted || 0 : 0) : Math.min(newest.length, MOMENTUM_RANKED);
  const unranked = db && known ? Math.max(0, known - [...store.values()].filter((e) => e.checked).length) : 0;
  const pending = Math.max(unranked, betas?.late && !betas.old || listLate ? 1 : 0);
  const hashOf = (flat2) => {
    const out = {};
    for (let i = 0; i + 1 < (flat2 || []).length; i += 2) out[flat2[i]] = flat2[i + 1];
    return out;
  };
  const tiersKnown = ranked.every((e) => e.bonusTiers);
  const today = dayKey(Date.now());
  const savesToday = !!(db && !guest && keptRaw && known && !pending && !wrPending && records.length && tiersKnown);
  const savesSys = (sys) => savesToday && !(sys === "mm2" && placesPending);
  const saves = [];
  const sysPoints = {};
  const filled = {};
  const dayBases = {};
  if (db && !guest) {
    SYSTEMS.forEach((sys, i) => {
      const b = dayBaseHour(hashOf(saved?.[5 + SYSTEMS.length * 2 + i]));
      if (b) dayBases[sys] = b;
    });
    const want = Object.keys(dayBases);
    if (want.length) {
      const snaps = await pipeline(db, want.map((sys) => ["HGET", `${key}:${POINTS_HISTORY[sys]}:hourmaps`, dayBases[sys].hour])).catch(() => null);
      want.forEach((sys, j) => {
        try {
          const snap = JSON.parse(snaps?.[j] || "null");
          if (snap?.m) dayBases[sys].snap = snap;
        } catch {
        }
      });
    }
  }
  let firsts = null;
  const mmFrom = Number(saved?.[5 + SYSTEMS.length * 3]) || Infinity;
  const mmFix = db && !guest ? mmUncounted(scored, mmFrom) : null;
  const bonusFrom = Number(saved?.[6 + SYSTEMS.length * 3]) || Infinity;
  const tiersFrom = Number(saved?.[7 + SYSTEMS.length * 3]) || Infinity;
  const bonusFix = db && !guest ? Object.fromEntries(SYSTEMS.map((sys) => [sys, oldBonuses(sys === "mm2" ? [] : scored, tiersFrom, sys === "mm" ? { counted: bonusFrom, lateFrom: mmFrom } : {})])) : null;
  if (bonusFix && savesToday && bonusFrom === Infinity) saves.push(["SET", `${key}:${POINTS_HISTORY.mm}:bonuses`, String(Date.now()), "NX"]);
  if (bonusFix && savesToday && tiersFrom === Infinity) saves.push(["SET", `${key}:${POINTS_HISTORY.mm}:ksftiers`, String(Date.now()), "NX"]);
  const ksfHad = {};
  const idsOf = (snap) => snap?.m ? new Set(Object.keys(snap.m)) : null;
  if (mmFix && savesToday && mmFrom === Infinity) saves.push(["SET", `${key}:${POINTS_HISTORY.mm}:all`, String(Date.now()), "NX"]);
  if (bonusFix) for (const [sys, b] of Object.entries(dayBases)) {
    b.total += bonusFix[sys].total(b.t, b.snap ? [b.snap] : []);
    if (b.snap) b.snap = bonusFix[sys].snap(b.snap);
  }
  if (mmFix && dayBases.mm) {
    const b = dayBases.mm;
    const had = dayBases[SYSTEMS[0]]?.hour === b.hour ? idsOf(dayBases[SYSTEMS[0]].snap) : null;
    b.total += mmFix.total(b.t, had);
    if (b.snap) b.snap = mmFix.snap(b.snap, had);
  }
  for (const [i, sys] of SYSTEMS.entries()) {
    const raw = hashOf(saved?.[4 + i * 2]);
    let est = /^\d{4}-\d{2}-\d{2}$/.test(raw.est || "") ? raw.est : null;
    delete raw.est;
    const whole = raw.whole || "";
    delete raw.whole;
    const tiered = raw.tiers || "";
    delete raw.tiers;
    const lateFix = bonusFix && sys === "mm" && !whole && lateMapsIn(est, mmFrom) ? oldBonuses(scored, tiersFrom, { counted: bonusFrom }) : null;
    const history = Object.fromEntries(Object.entries(raw).map(([d, v]) => [d, Number(v)]));
    const mapsHistory = {};
    (saved?.[5 + i * 2] || []).forEach((v, j) => {
      if (!v) return;
      try {
        mapsHistory[mapsDays[j]] = JSON.parse(v);
      } catch {
      }
    });
    if (sys === SYSTEMS[0]) for (const [d, x] of Object.entries(mapsHistory)) ksfHad[d] = idsOf(x);
    if (bonusFix) {
      const snaps = Object.values(mapsHistory);
      for (const d of Object.keys(history)) {
        if (d <= tiered) continue;
        const t = mapsHistory[d]?.t || Date.parse(`${d}T00:00:00Z`) + DAY2 - 1;
        if (lateFix && d <= est) history[d] += lateFix.total(t, snaps);
        else history[d] += bonusFix[sys].total(t, snaps, d <= whole) + (sys === "mm" && d > whole ? mmFix.total(t, ksfHad[d] || null) : 0);
      }
      for (const d of Object.keys(mapsHistory)) {
        mapsHistory[d] = bonusFix[sys].snap(mapsHistory[d]);
        if (sys === "mm") mapsHistory[d] = mmFix.snap(mapsHistory[d], ksfHad[d] || null);
      }
    }
    const total2 = totalPoints(scored, sys);
    const name = POINTS_HISTORY[sys];
    const real = Object.keys(history).filter((d) => !est || d > est);
    if (savesSys(sys) && (fill || !est && !real.some((d) => d !== today))) {
      const until = real.sort()[0] || today;
      firsts ||= await firstFinishes(userID, limit, guest ? null : env);
      const guess = estimateHistory(scored, sys, until, POINTS_CHART_DAYS, firsts);
      const stale = Object.keys(history).filter((d) => d < until && !(d in guess));
      const days = Object.keys(guess);
      for (const d of stale) delete history[d];
      Object.assign(history, guess);
      est = days.length ? days[days.length - 1] : null;
      saves.push(...stale.length ? [["HDEL", `${key}:${name}`, ...stale]] : [], ...days.length ? [["HSET", `${key}:${name}`, ...days.flatMap((d) => [d, String(guess[d])]), "est", est, "tiers", est, ...sys === "mm" ? ["whole", est] : []]] : fill ? [["HDEL", `${key}:${name}`, "est"]] : []);
      filled[sys] = days.length;
    }
    if (savesSys(sys)) {
      const old = Array.from({ length: 30 }, (_, k) => dayKey(Date.now() - (POINTS_MAPS_KEEP + 1 + k) * DAY2));
      const snap = JSON.stringify(pointsSnapshot(scored, Date.now(), sys));
      const hour = hourKey(Date.now());
      const oldHours = Array.from({ length: 24 }, (_, k) => hourKey(Date.now() - (POINTS_HOURS_KEEP + 1 + k) * HOUR2));
      saves.push(["HSET", `${key}:${name}`, today, String(total2)], ["HSET", `${key}:${name}:maps`, today, snap], ["HDEL", `${key}:${name}:maps`, ...old], ["HSET", `${key}:${name}:hours`, hour, `${Date.now()}:${total2}`], ["HSET", `${key}:${name}:hourmaps`, hour, snap], ["HDEL", `${key}:${name}:hours`, ...oldHours], ["HDEL", `${key}:${name}:hourmaps`, ...oldHours], ["EXPIRE", `${key}:${name}:hours`, String(3 * 24 * 60 * 60)], ["EXPIRE", `${key}:${name}:hourmaps`, String(3 * 24 * 60 * 60)]);
    }
    sysPoints[sys] = { total: total2, gained: pointsGained(scored, total2, history, Date.now(), mapsHistory, sys, est, dayBases[sys]), estUntil: est, ...sys === "mm2" && placesPending ? { partial: true } : {}, snaps: Object.entries(mapsHistory).filter(([d, x]) => d >= dayKey(Date.now() - POINTS_MAPS_DAYS * DAY2) && x?.t && x.m).map(([, x]) => x).sort((a, b) => a.t - b.t), ...withHistory && !guest ? { history: historyList(savesSys(sys) ? { ...history, [today]: total2 } : history) } : {} };
  }
  if (pending && !ranked.length) for (const x of Object.values(sysPoints)) Object.assign(x, { total: null, gained: null });
  if (saves.length) await pipeline(db, saves).catch(() => {
  });
  const total = sysPoints[SYSTEMS[0]].total;
  const notReady = () => {
    const fmt = (n) => n.toLocaleString("en-US");
    const mins = (n, aMinute) => Math.max(1, Math.ceil(n / aMinute));
    if (pending > 0) return `${fmt(pending)} of your maps still need their rank (about ${mins(pending, 75)} min with /surf open), then the stage and bonus wr checks`;
    if (wrPending > 0) return `your maps are all ranked, but ${fmt(wrPending)} stage and bonus pbs still need a look at who holds their wr (for ksf v2's wr points), about ${mins(wrPending, 130)} min with /surf open`;
    if (!tiersKnown) return "some bonus tiers aren't known yet (they're looked up with the ranks), try again in a minute";
    if (!known || !records.length) return "momentum didn't send your maps this time, try again in a minute";
    return "try again in a minute";
  };
  recent.forEach((r) => {
    r.pbGainBy = {};
    for (const sys of SYSTEMS) {
      const g = pbGain(r.mapID, r.date, r.pointsBy?.[sys] ?? null, sysPoints[sys].snaps, r);
      if (g != null && g >= 0) r.pbGainBy[sys] = { gain: g, estimate: false };
    }
  });
  if (db && !guest) {
    const cached = {};
    for (const [id, v] of Object.entries(hashOf(saved?.[3]))) {
      try {
        cached[id] = JSON.parse(v);
      } catch {
      }
    }
    const runOf = new Map(newest.map((x) => [x.mapID, x]));
    const scoredOf = new Map(scored.map((x) => [x.mapID, x]));
    const computed = [];
    await Promise.all(recent.map(async (r) => {
      const e = store.get(r.mapID);
      const sr = scoredOf.get(r.mapID);
      const missing = SYSTEMS.filter((sys) => (!r.pbGainBy[sys] || isNewMap(e, r.date)) && r.pointsBy?.[sys] != null);
      if (!missing.length || r.points == null || !e || !sr || !runOf.has(r.mapID)) return;
      let p = cached[r.mapID];
      if (!p || p.time !== e.time || !(p.first || p.at)) {
        p = await prevPlace(runOf.get(r.mapID), e, userID, limit).catch(() => null);
        if (!p) return;
        computed.push([String(r.mapID), JSON.stringify(p)]);
      }
      const at = (rank, sys) => Math.round(recordPoints({ ...sr, rank, total: p.total, group: groupOf(rank, p.total) }, sys));
      for (const sys of missing) r.pbGainBy[sys] = { gain: p.first ? r.pointsBy[sys] : at(p.at, sys) - at(p.rank, sys), estimate: true };
      r.pbFrom = p.first ? null : p.rank === 1 ? "wr" : p.rank <= 10 ? `rank ${p.rank}` : p.group;
    }));
    if (computed.length) await pipeline(db, [["HSET", `${key}:pbprev`, ...computed.flat()]]).catch(() => {
    });
  }
  recent.forEach((r) => {
    const g = r.pbGainBy[SYSTEMS[0]];
    r.pbGain = g?.gain ?? null;
    if (g?.estimate) r.pbGainEstimate = true;
  });
  const s = user.userStats || {};
  return { stats: user.userStats ? { level: s.level ?? null, xp: xpProgress(s.level, s.cosXP), mapsCompleted: listLate ? Math.max(known || 0, s.mapsCompleted || 0) || null : known ?? s.mapsCompleted ?? null, bonusesCompleted: tracks ? bonusCount(tracks) : null, stagesCompleted: tracks ? stageCount(tracks) : null, runsSubmitted: s.runsSubmitted ?? null, totalJumps: s.totalJumps ?? null, totalStrafes: s.totalStrafes ?? null, pbs: pbs?.totalCount ?? keptPBs?.n ?? null, playtimeHours: steam?.playtimeHours ?? null, lastPlayed: Math.max(steam?.lastPlayed || 0, lastRun || 0) || null, firstPlayed: Date.parse(user.createdAt) || null, playingNow: !!steam?.playingNow, achievements: steam?.achievements ?? null, top10: topCount(records, 10), tops: Object.fromEntries(TOP_CUTS.map((p) => [p, topCount(records, p)])) } : null, topMaps: topMaps(records), best, bestBy, places, bestFrom: ranked.length, bestOf: of, saving: !!db, pending, ...listLate ? { late: true } : {}, wrPending, placesPending, points: { total, gained: sysPoints[SYSTEMS[0]].gained, partial: pending > 0 || wrPending > 0 || ranked.length < Math.max(of, newest.length), estUntil: sysPoints[SYSTEMS[0]].estUntil, of: Math.max(of, newest.length), from: ranked.length, ...sysPoints[SYSTEMS[0]].history ? { history: sysPoints[SYSTEMS[0]].history } : {}, by: Object.fromEntries(SYSTEMS.map((sys) => [sys, (({ snaps, ...rest }) => rest)(sysPoints[sys])])) }, recent, ...withStore ? { store } : {}, ...fill ? savesToday ? { filled } : { fillBlocked: guest ? "not for guests" : !db ? "no database" : notReady() } : {} };
}
var RUNS_SHOWN = 10;
var RUNS_MAX_PAGES = 20;
async function mapTracks(env, mapID, userID, limit, mapP = null) {
  const stats = await limit(() => get(`${MOMENTUM_API}/maps/${mapID}/leaderboardStats`));
  const seen = /* @__PURE__ */ new Set();
  const boards2 = (Array.isArray(stats) ? stats : []).filter((x) => x?.leaderboard?.gamemode === SURF && x.leaderboard.style === 0 && x.totalRuns > 0).filter((x) => {
    const k = `${x.leaderboard.trackType}/${x.leaderboard.trackNum}`;
    return !seen.has(k) && seen.add(k);
  }).sort((a, b) => a.leaderboard.trackType - b.leaderboard.trackType || a.leaderboard.trackNum - b.leaderboard.trackNum).slice(0, 60);
  const lb = (b) => `${MOMENTUM_API}/maps/${mapID}/leaderboard?gamemode=${SURF}&trackType=${b.trackType}&trackNum=${b.trackNum}&style=0`;
  const main = boards2.find((x) => x.leaderboard.trackType === 0);
  const needMap = boards2.some((x) => x.leaderboard.tier == null || x.leaderboard.trackType === 2);
  let incomplete = false;
  const failed = () => {
    incomplete = true;
    return null;
  };
  const [mine, wr, mapInfo] = await Promise.all([Promise.all(boards2.map((x) => limit(() => get(`${lb(x.leaderboard)}&userIDs=${userID}`)).then((d) => d?.data?.[0] || null).catch(() => (failed(), { failed: true })))), main ? limit(() => get(`${lb(main.leaderboard)}&take=1`)).then((d) => d?.data?.[0] || null).catch(failed) : null, needMap ? (mapP || limit(() => get(`${MOMENTUM_API}/maps/${mapID}?expand=submission`))).catch(() => null) : null]);
  const runOf = (e, b, uid) => ({ mapID, trackType: b.trackType, trackNum: b.trackNum, userID: uid, time: e.time, url: runDownloadUrl(e) });
  const shown = boards2.map((x, i) => mine[i] && typeof mine[i].time === "number" ? runOf(mine[i], x.leaderboard, userID) : null);
  const hasWr = !!(main && wr && typeof wr.time === "number");
  const links = await replayLinks(env, [...shown.filter(Boolean), ...hasWr ? [runOf(wr, main.leaderboard, wr.userID)] : []]).catch(() => {
    incomplete = true;
    return [];
  });
  let at = 0;
  const tracks = [];
  const missing = [];
  boards2.forEach((x, i) => {
    const e = mine[i];
    const b = x.leaderboard;
    const own = b.tier ?? trackTier(mapInfo, b.gamemode, b.trackType, b.trackNum).tier;
    const tier = b.trackType === 2 ? bonusTier(mapInfo?.name, b.trackNum, own) : own;
    const letter = b.trackType === 2 && mapInfo?.name ? bonusLetter(mapInfo.name, b.trackNum, tier) : null;
    const bonus = letter ? { letter, points: BONUS_POINTS[letter] } : {};
    if (!shown[i]) {
      if (!e && b.trackType) missing.push({ kind: b.trackType === 1 ? "stage" : "bonus", num: b.trackNum, tier, total: x.totalRuns, ...bonus });
      return;
    }
    const replay = links[at++] || null;
    const group = groupOf(e.rank, x.totalRuns);
    tracks.push({ kind: ["main", "stage", "bonus"][b.trackType] || "other", num: b.trackNum, tier, ...bonus, time: fmtTime(e.time), rank: e.rank ?? null, total: x.totalRuns, top: topShare(e.rank, x.totalRuns), group, groupRange: groupRange(group, x.totalRuns), date: Date.parse(e.createdAt) || null, replay });
  });
  return { tracks, missing, incomplete, stageCount: boards2.filter((x) => x.leaderboard.trackType === 1).length, bonusCount: boards2.filter((x) => x.leaderboard.trackType === 2).length, wr: hasWr ? { time: fmtTime(wr.time), by: wr.user?.alias || null, byID: wr.userID ?? wr.user?.id ?? null, mine: wr.userID === Number(userID), replay: links[at] || null } : null };
}
async function getMomentumRuns(env = {}, mapID, { userID: other = null, limit = limiter(4) } = {}) {
  if (!/^\d{1,9}$/.test(String(mapID || ""))) throw new Error("Bad map id.");
  if (other != null && !/^\d{1,9}$/.test(String(other))) throw new Error("Bad user id.");
  if (env.DEMO === "1") return demoRuns();
  const userID = other != null ? String(other) : /^\d+$/.test(env.MOMENTUM_USER_ID || "") ? env.MOMENTUM_USER_ID : (await momentumUser(env, limit)).id;
  const url = (skip) => `${MOMENTUM_API}/runs?userID=${userID}&mapID=${mapID}&take=100&skip=${skip}`;
  const mapP = limit(() => get(`${MOMENTUM_API}/maps/${mapID}?expand=submission`));
  const tracksP = mapTracks(env, mapID, userID, limit, mapP).catch(() => null);
  const keptP = other == null ? keptRun(env, userID, Number(mapID)).catch(() => null) : null;
  const approvedP = mapP.then(approvedAt).catch(() => null);
  const first = await limit(() => get(url(0)));
  const pages = Math.min(RUNS_MAX_PAGES, Math.ceil((first?.totalCount || 0) / 100));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => limit(() => get(url((i + 1) * 100))).catch(() => null)));
  const main = [first, ...rest].flatMap((p) => p?.data || []).filter((r) => isSurfMain(r) && typeof r.time === "number").sort((a, b) => a.time - b.time || (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0));
  const pb = main[0]?.time;
  const dates = main.map((r) => Date.parse(r.createdAt)).filter(Boolean);
  const all = [first, ...rest].flatMap((p) => p?.data || []).filter((r) => r.gamemode === SURF && r.style === 0);
  const approved = await approvedP;
  return { finishes: main.length, firstFinish: dates.length ? Math.min(...dates) : null, lastFinish: dates.length ? Math.max(...dates) : null, stages: all.filter((r) => r.trackType === 1).length, bonuses: all.filter((r) => r.trackType === 2).length, partial: (first?.totalCount || 0) > RUNS_MAX_PAGES * 100, ...await tracksP || { tracks: null, stageCount: null, bonusCount: null, wr: null, incomplete: true }, kept: await keptP, runs: main.slice(0, RUNS_SHOWN).map((r, i) => ({ time: fmtTime(r.time), diff: i ? fmtTime(r.time - pb) : null, pb: i === 0, date: Date.parse(r.createdAt) || null, ...approved && Date.parse(r.createdAt) < approved ? { beta: true } : {} })), approved };
}
async function keptRun(env, userID, mapID) {
  const db = redis(env);
  if (!db) return null;
  const [raw] = await pipeline(db, [["HGET", `surf:momentum:${userID}:kept`, String(mapID)]]);
  const e = parseSaved(raw);
  if (!e || e.rank == null) return null;
  const replay = e.replayHash ? await copyLink(env, e.replayHash).catch(() => null) : (await replayLinks(env, [{ mapID, trackType: 0, trackNum: 1, userID: Number(userID), time: e.time, url: null }], () => false).catch(() => [null]))[0];
  const rec = toRecord(e);
  return { time: rec.time, rank: rec.rank, total: rec.total, top: rec.top, group: rec.group, groupRange: rec.groupRange, date: rec.date, status: rec.status, wiped: e.wiped || null, replay: replay || null };
}
function runDownloadUrl(entry) {
  if (!entry) return null;
  if (typeof entry.downloadURL === "string" && entry.downloadURL) return entry.downloadURL;
  if (typeof entry.replayHash === "string" && /^[0-9a-f]{40}$/i.test(entry.replayHash)) {
    return REPLAY_CDN + entry.replayHash.toLowerCase();
  }
  return null;
}
async function byAnyName(find, name) {
  const full = name.startsWith("surf_") || /^\d+$/.test(name) ? name : `surf_${name}`;
  let m = null;
  for (const n of /* @__PURE__ */ new Set([name, full, toMomentum(full)])) if ((m = await find(n))?.id) break;
  return m;
}
async function getSharedReplay(env = {}, name, track = "pb", user = null) {
  name = String(name || "").trim().toLowerCase();
  track = String(track || "pb").trim().toLowerCase();
  if (!/^[a-z0-9_.-]{1,64}$/.test(name)) throw new Error("Bad map name.");
  const t = /^(?:(pb)|(wr)|([sb])([1-9]\d?)(?:([_/])wr)?)$/.exec(track);
  if (!t) throw new Error("Bad track: use pb, wr, s<number>, b<number>, s<number>/wr or b<number>/wr.");
  const wantWr = !!(t[2] || t[5]);
  const trackType = t[3] === "s" ? 1 : t[3] === "b" ? 2 : 0;
  const trackNum = t[4] ? Number(t[4]) : 1;
  const kind = ["main", "stage", "bonus"][trackType];
  user = /^\d{1,12}$/.test(String(user ?? "")) && !wantWr ? String(user) : null;
  if (env.DEMO === "1") {
    const d = demoRuns();
    const wr = d.wr && d.wr.replay ? d.wr : null;
    if (wantWr) {
      if (!wr) throw new Error(`No world record replay for ${name}.`);
      const label = kind === "main" ? "world record" : `${kind} ${trackNum} wr`;
      return { map: name, title: `${label}${wr.by ? ` by ${wr.by}` : ""}`, time: wr.time, replay: wr.replay, wr: null };
    }
    const x = (d.tracks || []).find((r) => r.kind === kind && r.num === trackNum);
    const what2 = kind === "main" ? "pb" : `${kind} ${trackNum} pb`;
    if (!x) throw new Error(`I don't have a ${what2} on ${name}.`);
    if (!x.replay) throw new Error(`The replay of my ${what2} on ${name} isn't available.`);
    return { map: name, title: `my ${what2}`, time: x.time, replay: x.replay, wr: kind === "main" && wr && !wr.mine ? wr.replay : null };
  }
  const limit = limiter(4);
  const findMap = async (n) => {
    try {
      return await limit(() => get(`${MOMENTUM_API}/maps/${encodeURIComponent(n)}`));
    } catch (err) {
      if (err?.status === 404) return null;
      throw err;
    }
  };
  const m = await byAnyName(findMap, name);
  if (!m?.id) throw new Error(`Momentum has no map called ${name}.`);
  const mapID = m.id;
  const map = m.name || name;
  const lb = `${MOMENTUM_API}/maps/${mapID}/leaderboard?gamemode=${SURF}&trackType=${trackType}&trackNum=${trackNum}&style=0`;
  if (wantWr) {
    const top = await limit(() => get(`${lb}&take=1`));
    const entry2 = top?.data?.[0] || null;
    const scope = kind === "main" ? "" : ` ${kind} ${trackNum}`;
    if (!entry2 || typeof entry2.time !== "number") throw new Error(`No world record found for ${map}${scope}.`);
    const [replay2] = await replayLinks(env, [{ mapID, trackType, trackNum, userID: entry2.userID ?? entry2.user?.id ?? 0, time: entry2.time, url: runDownloadUrl(entry2) }]);
    if (!replay2) throw new Error(`No world record replay file available for ${map}${scope}.`);
    const by = entry2.user?.alias || null;
    const label = kind === "main" ? "world record" : `${kind} ${trackNum} wr`;
    return { map, title: `${label}${by ? ` by ${by}` : ""}`, time: fmtTime(entry2.time), replay: replay2, wr: null, by, byID: entry2.userID ?? entry2.user?.id ?? null };
  }
  const userID = user || (/^\d+$/.test(env.MOMENTUM_USER_ID || "") ? env.MOMENTUM_USER_ID : String((await momentumUser(env, limit)).id));
  const [mineRes, wrRes, userInfo] = await Promise.all([limit(() => get(`${lb}&userIDs=${userID}`)), limit(() => get(`${lb}&take=1`)).catch(() => null), user ? limit(() => get(`${MOMENTUM_API}/users/${user}`)).catch((err) => err?.status === 404 ? { missing: true } : null) : null]);
  const entry = mineRes?.data?.[0] || null;
  const wrEntry = wrRes?.data?.[0] || null;
  let whose = null;
  if (user) {
    if (entry?.user?.alias) whose = entry.user.alias;
    else if (userInfo?.alias) whose = userInfo.alias;
    else if (userInfo?.missing) throw new Error("No Momentum Mod player with that ID.");
    else whose = `player ${user}`;
  }
  const what = kind === "main" ? "pb" : `${kind} ${trackNum} pb`;
  if (!entry || typeof entry.time !== "number") {
    throw new Error(whose ? `${whose} doesn't have a ${what} on ${map}.` : `I don't have a ${what} on ${map}.`);
  }
  const runList = [{ mapID, trackType, trackNum, userID: Number(userID) || userID, time: entry.time, url: runDownloadUrl(entry) }];
  const hasWr = !!(wrEntry && typeof wrEntry.time === "number");
  if (hasWr) {
    runList.push({ mapID, trackType, trackNum, userID: wrEntry.userID ?? wrEntry.user?.id ?? 0, time: wrEntry.time, url: runDownloadUrl(wrEntry) });
  }
  const links = await replayLinks(env, runList, (r, i) => i === 1 || !user);
  const replay = links[0] || null;
  if (!replay) throw new Error(`The replay of ${whose ? `${whose}'s` : "my"} ${what} on ${map} isn't available.`);
  const wrReplay = hasWr && (wrEntry.userID ?? wrEntry.user?.id) !== Number(userID) ? links[1] || null : null;
  return { map, title: `${whose ? `${whose}'s` : "my"} ${what}`, time: fmtTime(entry.time), replay, wr: wrReplay, by: whose, byID: user ? Number(user) : null };
}
async function getCompareReplay(env = {}, name, track = "main", which = "pb") {
  name = String(name || "").trim().toLowerCase();
  track = String(track || "main").trim().toLowerCase();
  which = String(which || "").trim().toLowerCase();
  if (!/^[a-z0-9_.-]{1,64}$/.test(name)) throw new Error("Bad map name.");
  const t = /^(?:main|([sb])([1-9]\d?))$/.exec(track);
  if (!t) throw new Error("Bad track: use main, s<number> or b<number>.");
  const g = /^g([1-6])$/.exec(which);
  const second = which === "r2", times = which === "times";
  if (which !== "pb" && !g && !second && !times) throw new Error("Bad comparison: use pb, r2 or g1 to g6.");
  if (which === "pb") {
    const r = await getSharedReplay(env, name, t[1] ? `${t[1]}${t[2]}` : "pb");
    return { map: r.map, label: "PR", title: r.title, time: r.time, seconds: null, replay: r.replay };
  }
  const n = g ? Number(g[1]) : 0;
  if (env.DEMO === "1") throw new Error("No groups in the demo.");
  const trackType = t[1] === "s" ? 1 : t[1] === "b" ? 2 : 0;
  const trackNum = t[2] ? Number(t[2]) : 1;
  const limit = limiter(4);
  const findMap = (n2) => limit(() => get(`${MOMENTUM_API}/maps/${encodeURIComponent(n2)}`)).catch((err) => {
    if (err?.status === 404) return null;
    throw err;
  });
  const m = await byAnyName(findMap, name);
  if (!m?.id) throw new Error(`Momentum has no map called ${name}.`);
  const lb = `${MOMENTUM_API}/maps/${m.id}/leaderboard?gamemode=${SURF}&trackType=${trackType}&trackNum=${trackNum}&style=0`;
  if (times) {
    const me = /^\d+$/.test(env.MOMENTUM_USER_ID || "") ? env.MOMENTUM_USER_ID : await momentumUser(env, limit).then((u) => String(u.id), () => null);
    const [top, mine] = await Promise.all([limit(() => get(`${lb}&take=1`)), me ? limit(() => get(`${lb}&userIDs=${me}`)).catch(() => null) : null]);
    const a = top?.data?.[0], b = mine?.data?.[0], ok = (e) => typeof e?.time === "number";
    return { map: m.name || name, wr: ok(a) ? `${fmtTime(a.time)}${a.user?.alias ? ` (${a.user.alias})` : ""}` : null, pb: ok(b) ? `${fmtTime(b.time)}${ok(a) && b.time > a.time ? ` (+${fmtTime(b.time - a.time)})` : ""}` : null };
  }
  if (second) {
    const page2 = await limit(() => get(`${lb}&skip=1&take=1`));
    const entry2 = page2?.data?.[0];
    if (typeof entry2?.time !== "number") throw new Error("No 2nd place on this leaderboard yet.");
    const [replay2] = await replayLinks(env, [{ mapID: m.id, trackType, trackNum, userID: entry2.userID ?? entry2.user?.id ?? 0, time: entry2.time, url: runDownloadUrl(entry2) }], () => false);
    if (!replay2) throw new Error("The 2nd place run's replay isn't available.");
    const by2 = entry2.user?.alias || null;
    return { map: m.name || name, label: "R2", title: `2nd place${by2 ? ` by ${by2}` : ""}`, time: fmtTime(entry2.time), seconds: entry2.time, replay: replay2, by: by2, rank: 2 };
  }
  const first = await limit(() => get(`${lb}&take=1`));
  const total = Number(first?.totalCount) || 0;
  const ends = groupEnds(total);
  const rank = ends[n - 1];
  if (!total || !rank || rank <= 10 || n > 1 && rank === ends[n - 2]) throw new Error(`No G${n} on this leaderboard yet.`);
  const page = await limit(() => get(`${lb}&skip=${rank - 1}&take=1`));
  const entry = page?.data?.[0] || null;
  if (!entry || typeof entry.time !== "number") throw new Error(`No G${n} run found.`);
  const [replay] = await replayLinks(env, [{ mapID: m.id, trackType, trackNum, userID: entry.userID ?? entry.user?.id ?? 0, time: entry.time, url: runDownloadUrl(entry) }], () => false);
  if (!replay) throw new Error(`The G${n} run's replay isn't available.`);
  const by = entry.user?.alias || null;
  return { map: m.name || name, label: `G${n}`, title: `G${n} (rank ${entry.rank ?? rank})${by ? ` by ${by}` : ""}`, time: fmtTime(entry.time), seconds: entry.time, replay, by, rank: entry.rank ?? rank };
}
async function getRunReplay(env = {}, rawHash, mapHint = null) {
  const hash = String(rawHash || "").trim().toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(hash)) {
    throw Object.assign(new Error("Bad replay hash: expected 40 hex characters."), { status: 400 });
  }
  const hint = String(mapHint || "").trim().toLowerCase();
  const cleanHint = /^[a-z0-9_.-]{1,64}$/.test(hint) ? hint : null;
  const cdnUrl = REPLAY_CDN + hash;
  if (env.DEMO === "1") {
    const demo2 = demoReplay(hash);
    return { map: cleanHint || demo2.map, title: demo2.player ? `run by ${demo2.player}` : "replay", time: fmtTime(demo2.time), replay: cdnUrl, wr: null };
  }
  const res = await fetch(cdnUrl, { headers: { "User-Agent": UA, Range: `bytes=0-${REPLAY_READ_BYTES - 1}` }, signal: AbortSignal.timeout(TIMEOUT) });
  if (res.url && !res.url.startsWith(REPLAY_CDN)) {
    throw Object.assign(new Error("Only replays served from Momentum's CDN are accepted."), { status: 403 });
  }
  if (!res.ok) {
    throw Object.assign(new Error(res.status === 404 ? "That replay isn't on Momentum's CDN anymore." : `Momentum CDN answered ${res.status}.`), { status: res.status === 404 ? 404 : 502 });
  }
  const parts = [];
  let size = 0;
  const reader = res.body.getReader();
  while (size < REPLAY_READ_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {
  });
  const parsed = parseReplay(Buffer.concat(parts).subarray(0, REPLAY_READ_BYTES));
  const map = (parsed.map || cleanHint || "").trim().toLowerCase() || "replay";
  const trackLabel = parsed.trackType === 1 ? `stage ${parsed.trackNum || 1}` : parsed.trackType === 2 ? `bonus ${parsed.trackNum || 1}` : "";
  const whoLabel = parsed.player ? `run by ${parsed.player}` : "replay";
  const title = [trackLabel, whoLabel].filter(Boolean).join(" · ");
  return { map, title, time: fmtTime(parsed.time), replay: cdnUrl, wr: null };
}
async function getSurfMaps(env = {}) {
  if (env.DEMO === "1") return { maps: [{ id: 1, map: "surf_demo", image: null }] };
  const limit = limiter(4);
  const url = (skip) => `${MOMENTUM_API}/maps?gamemode=${SURF}&take=100&skip=${skip}`;
  const first = await limit(() => get(url(0)));
  const total = Math.min(first?.totalCount || 0, 3e3);
  const rest = [];
  for (let skip = 100; skip < total; skip += 100) rest.push(limit(() => get(url(skip))));
  const betas = betaSurfMaps(env, limiter(5, 80)).catch(() => []);
  const seen = /* @__PURE__ */ new Set();
  const maps = [];
  for (const p of [first, ...await Promise.all(rest)]) {
    for (const m of p?.data || []) {
      if (!m?.id || !m.name || seen.has(m.id)) continue;
      seen.add(m.id);
      maps.push({ id: m.id, map: m.name, image: momentumImage(m) });
    }
  }
  for (const b of await betas) {
    if (!b || seen.has(b.id)) continue;
    seen.add(b.id);
    maps.push({ id: b.id, map: b.map, image: b.image || null, beta: true });
  }
  maps.sort((a, b) => a.map.localeCompare(b.map));
  return { maps };
}
var BOARD_PAGE = 20;
var BOARD_MAX_PAGE = 5e3;
function boardEntry(e) {
  const u = e.user || {};
  const id = e.userID ?? u.id ?? null;
  return { rank: e.rank ?? null, time: fmtTime(e.time), seconds: typeof e.time === "number" ? e.time : null, user: { id, alias: String(u.alias || (id != null ? `player ${id}` : "someone")).slice(0, 64), avatar: typeof u.avatarURL === "string" && /^https:\/\//.test(u.avatarURL) ? u.avatarURL.replace(/_full\.jpg$/, "_medium.jpg") : null, country: typeof u.country === "string" ? u.country : null }, date: Date.parse(e.createdAt) || null, replay: runDownloadUrl(e) };
}
async function getBoard(env = {}, { map: raw, track = "main", page = 1, find = "" } = {}) {
  const name = String(raw || "").trim().toLowerCase();
  if (!/^[a-z0-9_.-]{1,64}$/.test(name)) throw new Error("Bad map name.");
  const t = /^(?:main|pb|wr|([sb])([1-9]\d?))$/.exec(String(track || "main").trim().toLowerCase());
  if (!t) throw new Error("Bad track: use main, s<number> or b<number>.");
  const trackType = t[1] === "s" ? 1 : t[1] === "b" ? 2 : 0;
  const trackNum = t[2] ? Number(t[2]) : 1;
  page = Math.min(BOARD_MAX_PAGE, Math.max(1, Math.floor(Number(page)) || 1));
  find = String(find || "").trim().slice(0, 200);
  if (env.DEMO === "1") return demoBoard(name, find);
  const limit = limiter(4);
  const findMap = async (n) => {
    try {
      return await limit(() => get(`${MOMENTUM_API}/maps/${encodeURIComponent(n)}`));
    } catch (err) {
      if (err?.status === 404) return null;
      throw err;
    }
  };
  const m = await byAnyName(findMap, name);
  if (!m?.id) throw new Error(`Momentum has no map called ${name}.`);
  const mapID = m.id;
  const lb = `${MOMENTUM_API}/maps/${mapID}/leaderboard?gamemode=${SURF}&trackType=${trackType}&trackNum=${trackNum}&style=0`;
  const whoP = find ? findMomentumUser(find, limit).then((f) => f.user ? [publicUser(f.user)] : f.matches || []) : null;
  const [stats, pageRes, who] = await Promise.all([limit(() => get(`${MOMENTUM_API}/maps/${mapID}/leaderboardStats`)).catch(() => null), find ? null : limit(() => get(`${lb}&take=${BOARD_PAGE}&skip=${(page - 1) * BOARD_PAGE}`)), whoP]);
  const seen = /* @__PURE__ */ new Set();
  const tracks = (Array.isArray(stats) ? stats : []).filter((x) => x?.leaderboard?.gamemode === SURF && x.leaderboard.style === 0 && x.totalRuns > 0).map((x) => x.leaderboard && { ...x.leaderboard, total: x.totalRuns }).filter((b) => {
    const k = `${b.trackType}/${b.trackNum}`;
    return !seen.has(k) && seen.add(k);
  }).sort((a, b) => a.trackType - b.trackType || a.trackNum - b.trackNum).slice(0, 80).map((b) => ({ track: b.trackType === 0 ? "main" : `${b.trackType === 1 ? "s" : "b"}${b.trackNum}`, kind: ["main", "stage", "bonus"][b.trackType] || "other", num: b.trackNum, total: b.total, tier: b.tier ?? null }));
  const here = tracks.find((x) => x.track === (trackType === 0 ? "main" : `${t[1]}${trackNum}`));
  let entries = [];
  let total = here?.total ?? null;
  if (find) {
    if (!who?.length) throw new Error("No Momentum Mod player found with that name.");
    const ids = who.map((u) => u.id).filter((id) => /^\d{1,12}$/.test(String(id))).slice(0, 100);
    const res = await limit(() => get(`${lb}&userIDs=${ids.join(",")}&take=${ids.length}`));
    entries = (res?.data || []).filter((e) => typeof e.time === "number").map(boardEntry).sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
  } else {
    entries = (pageRes?.data || []).filter((e) => typeof e.time === "number").map(boardEntry);
    if (typeof pageRes?.totalCount === "number") total = pageRes.totalCount;
  }
  let wr = !find && page === 1 && entries[0]?.rank === 1 ? entries[0] : null;
  if (!wr) {
    const top = await limit(() => get(`${lb}&take=1`)).catch(() => null);
    wr = top?.data?.[0] && typeof top.data[0].time === "number" ? boardEntry(top.data[0]) : null;
  }
  const out = (e) => {
    const gap = wr?.seconds != null && e.seconds != null && e.rank !== 1 ? e.seconds - wr.seconds : null;
    const { seconds, ...rest } = e;
    return { ...rest, gap: gap != null ? `+${fmtTime(gap)}` : null };
  };
  return { map: m.name || name, mapID, image: momentumImage(m, "medium"), beta: m.status != null && m.status !== 0, tracks, track: here?.track || (trackType === 0 ? "main" : `${t[1]}${trackNum}`), tier: here?.tier ?? null, total, page: find ? 1 : page, pages: total ? Math.max(1, Math.ceil(total / BOARD_PAGE)) : 1, find: find || null, players: find ? who.slice(0, 10).map((u) => ({ id: u.id, alias: u.alias })) : null, wr: wr ? out(wr) : null, entries: entries.map(out) };
}
function demoBoard(name, find) {
  const names = ["gash3d", "Damiann", "Dubzz", "Dremora", "Forest", "Lucks", "whz1gud", "Noah", "Nagotian", "F4EPhilosophy"];
  const entries = names.map((alias, i) => ({ rank: i + 1, time: fmtTime(94.229 + i * 0.31), gap: i ? `+${fmtTime(i * 0.31)}` : null, user: { id: 1e3 + i, alias, avatar: null, country: null }, date: Date.now() - i * 864e5, replay: `${REPLAY_CDN}${String(i).repeat(40).slice(0, 40)}` }));
  const list = find ? entries.filter((e) => e.user.alias.toLowerCase().includes(find.toLowerCase())) : entries;
  return { map: name.startsWith("surf_") ? name : `surf_${name}`, mapID: 1, image: null, beta: false, tracks: [{ track: "main", kind: "main", num: 1, total: 1496, tier: 3 }, { track: "s1", kind: "stage", num: 1, total: 900, tier: 3 }, { track: "b1", kind: "bonus", num: 1, total: 300, tier: 2 }], track: "main", tier: 3, total: 1496, page: 1, pages: 75, find: find || null, players: find ? list.map((e) => e.user) : null, wr: entries[0], entries: list };
}
var MAP_TOP = 10;
var timeSecs = (t) => {
  const m = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(String(t ?? ""));
  return m ? Number(m[1] || 0) * 60 + Number(m[2]) : null;
};
var mapMissing = (name) => Object.assign(new Error(`Momentum has no surf map called ${name}.`), { status: 404 });
async function getMapPage(env = {}, raw, { player = null } = {}) {
  const name = String(raw || "").trim().toLowerCase();
  if (!/^[a-z0-9_.-]{1,64}$/.test(name)) throw mapMissing(String(raw || "").slice(0, 64));
  if (player != null && !/^\d{1,9}$/.test(String(player))) throw Object.assign(new Error("Bad player id."), { status: 400 });
  if (env.DEMO === "1") {
    const page2 = await demoMapPage(name);
    return player != null ? { ...page2, player: { id: Number(player), alias: "demo friend", avatar: null, country: null, url: null } } : page2;
  }
  const limit = limiter(4);
  const userP = player == null ? null : limit(() => get(`${MOMENTUM_API}/users/${player}`)).catch(() => null);
  const findMap = async (n) => {
    try {
      return await limit(() => get(`${MOMENTUM_API}/maps/${encodeURIComponent(n)}?expand=leaderboards,submission,credits`));
    } catch (err) {
      if (err?.status === 404) return null;
      throw err;
    }
  };
  const m = await byAnyName(findMap, name);
  if (!m?.id || !m.name || !(m.leaderboards || []).some((l) => l.gamemode === SURF)) throw mapMissing(name);
  const lb = `${MOMENTUM_API}/maps/${m.id}/leaderboard?gamemode=${SURF}&trackType=0&trackNum=1&style=0`;
  const [top, runs, user] = await Promise.all([limit(() => get(`${lb}&take=${MAP_TOP}`)).catch(() => null), getMomentumRuns(env, m.id, { limit, ...player != null ? { userID: player } : {} }).catch(() => null), userP]);
  if (player != null && !user?.id) throw Object.assign(new Error("Momentum has no player with that id."), { status: 404 });
  const page = await mapPageOf(m, top, runs, (rank) => runAtRank(m.id, rank, limit).then((r) => r && { seconds: r.time, by: r.by, byID: r.byID }, () => void 0));
  return player != null ? { ...page, player: publicUser(user) } : page;
}
async function getGroupTimes(env = {}, raw = "") {
  const name = String(raw || "").trim().toLowerCase();
  if (!/^[a-z0-9_.-]{1,64}$/.test(name)) throw mapMissing(String(raw || "").slice(0, 64));
  const full = name.startsWith("surf_") ? name : `surf_${name}`;
  if (env.DEMO === "1") {
    const wr = 60, total = 4224;
    const rows = [["wr", 1], ["top 10", 10], ...groupEnds(total).map((end, i) => [`g${i + 1}`, end])];
    return { map: full, momentum: { map: full, total, rows: rows.map(([label, rank], i) => ({ label, rank, time: wr + i * i * 0.9 })) }, ksf: { map: full, fin: 3e3, wr: 59.5, r10: 60.4 }, incomplete: false };
  }
  let incomplete = false;
  const failed = () => (incomplete = true, null);
  const limit = limiter(4);
  const find = (n) => limit(() => get(`${MOMENTUM_API}/maps/${encodeURIComponent(n)}`)).catch((err) => {
    if (err?.status === 404) return null;
    throw err;
  });
  const onMomentum = async () => {
    const m = await byAnyName(find, full);
    if (!m?.id) return null;
    const top = await limit(() => get(`${MOMENTUM_API}/maps/${m.id}/leaderboard?gamemode=${SURF}&trackType=0&trackNum=1&style=0&take=10`));
    const total = top?.totalCount || 0;
    const places = total ? [["wr", 1]] : [];
    if (total > 1) places.push(["top 10", Math.min(10, total)]);
    groupEnds(total).forEach((end, i) => end <= total && end > places.at(-1)?.[1] && places.push([`g${i + 1}`, end]));
    const rows = await Promise.all(places.map(async ([label, rank]) => {
      const e = rank <= 10 ? top.data?.[rank - 1] : await runAtRank(m.id, rank, limit).catch(() => null);
      return { label, rank, time: typeof e?.time === "number" ? e.time : failed() };
    }));
    return { map: m.name, total, rows };
  };
  const onKsf = async () => {
    const list = await ksfMapList(env);
    const map = [full, toKsf2(full)].find((n) => list.has(n));
    if (!map) return null;
    const { fin, wr, r10 } = list.get(map);
    return { map, fin, wr, r10 };
  };
  const [momentum, ksf] = await Promise.all([onMomentum().catch(failed), onKsf().catch(failed)]);
  if (!momentum && !ksf) throw incomplete ? new Error("Couldn't read the group times right now.") : mapMissing(full);
  return { map: momentum?.map || ksf.map, momentum, ksf, incomplete };
}
async function mapPageOf(m, topRes, runs, at) {
  const name = m.name;
  const boards2 = (m.leaderboards || []).filter((l) => l.gamemode === SURF && l.style === 0 && l.type !== 2);
  const main = boards2.find((l) => l.trackType === 0 && l.trackNum === 1) || null;
  const count = (type) => new Set(boards2.filter((l) => l.trackType === type).map((l) => l.trackNum)).size;
  const stages = count(1);
  const tier = trackTier(m, SURF, 0, 1).tier;
  const beta = m.status != null && m.status !== 0;
  const status = main?.type === 1 ? "unranked" : beta ? "beta" : null;
  let incomplete = !topRes || !runs || !!runs.incomplete;
  const entries = (topRes?.data || []).filter((e) => typeof e.time === "number").slice(0, MAP_TOP).map(boardEntry);
  const wrE = entries[0]?.rank === 1 ? entries[0] : null;
  const pb = (runs?.tracks || []).find((x) => x.kind === "main") || null;
  let me = null;
  if (pb) {
    const pbS = timeSecs(pb.time);
    const wrS = wrE ? wrE.seconds : timeSecs(runs.wr?.time);
    const rec = { map: name, tier, status, rank: pb.rank, total: pb.total, group: pb.group, stages: runs.tracks.filter((x) => x.kind === "stage").length, bonuses: runs.tracks.filter((x) => x.kind === "bonus").map((x) => ({ num: x.num, tier: x.tier })), stageWrs: runs.tracks.filter((x) => x.kind === "stage" && x.rank === 1).length, bonusWrs: runs.tracks.filter((x) => x.kind === "bonus" && x.rank === 1).length, boards: runs.tracks.flatMap((x) => {
      const type = ["main", "stage", "bonus"].indexOf(x.kind);
      const all = type > 0 ? (m.leaderboards || []).filter((l) => l.gamemode === SURF && l.style === 0 && l.trackType === type) : [];
      const board = all.find((l) => l.trackNum === x.num);
      if (board?.type !== 0 || !x.rank) return [];
      return [{ type, rank: x.rank, total: x.total, of: (type === 1 ? all : all.filter((l) => l.type === 0)).length, tier: board.tier ?? null }];
    }) };
    const place = nextPlace(pb.rank, pb.total);
    let next = null;
    if (place) {
      const e = entries.find((x) => x.rank === place.rank);
      const run = e ? { seconds: e.seconds, by: e.user.alias, byID: e.user.id } : await at(place.rank);
      if (run === void 0) incomplete = true;
      const beat = run && pbS != null ? toBeat(pbS, run.seconds) : null;
      next = { rank: place.rank, label: place.label, time: run ? fmtTime(run.seconds) : null, by: run?.by || null, byID: run?.byID ?? null, gap: beat?.gap ?? null, tied: !!beat?.tied, gain: placePoints(name, place.rank, groupOf(place.rank, pb.total)) - placePoints(name, pb.rank, pb.group), gainBy: bySystem((sys) => placePoints(name, place.rank, groupOf(place.rank, pb.total), sys, pb.total, { tier, status }) - placePoints(name, pb.rank, pb.group, sys, pb.total, { tier, status })) };
    }
    me = { ...pb, tier, points: pb.rank != null ? Math.round(recordPoints(rec)) : null, pointsParts: pb.rank != null ? pointsParts(rec) : null, ...pb.rank != null ? { pointsBy: pointsBy(rec) } : {}, ...counts(rec, "mm2") ? { mm2Parts: pointsParts(rec, "mm2") } : {}, wrGap: pb.rank !== 1 && pbS != null && wrS != null && pbS > wrS ? fmtTime(pbS - wrS) : null, next };
  }
  const authors = (m.credits || []).filter((c) => c?.type === 0 && c.user?.alias).slice(0, 6);
  const wr = wrE ? { time: wrE.time, by: wrE.user.alias, byID: wrE.user.id, date: wrE.date, replay: runs?.wr?.time === wrE.time && runs.wr.replay || wrE.replay, mine: pb?.rank === 1 } : runs?.wr ? { time: runs.wr.time, by: runs.wr.by, byID: runs.wr.byID ?? null, date: null, replay: runs.wr.replay, mine: runs.wr.mine } : null;
  return { map: name, mapID: m.id, url: `${MOMENTUM_SITE}/maps/${encodeURIComponent(name)}`, image: momentumImage(m, "medium"), status, tier, type: !main ? null : main.linear ?? !stages ? "linear" : "staged", stages, bonuses: count(2), total: topRes?.totalCount ?? pb?.total ?? null, authors: authors.map((c) => String(c.user.alias).slice(0, 64)), authorIDs: authors.map((c) => c.user.steamID ? c.user.id ?? null : null), wr, top: entries.map(({ seconds, ...e }) => ({ ...e, gap: wrE && e.rank !== 1 ? `+${fmtTime(seconds - wrE.seconds)}` : null, mine: !!pb && e.rank === pb.rank && e.time === pb.time })), me, runs: runs || null, incomplete };
}
function demoDone() {
  const d = demo().momentum;
  const done = /* @__PURE__ */ new Map();
  for (const r of [...Object.values(d.bestBy || {}).flat(), ...d.recent, ...demoRecommend().improve]) if (r.rank && !done.has(r.map)) done.set(r.map, r);
  demoAll().momentum.maps.forEach((r, i) => {
    if (!done.has(r.map)) done.set(r.map, { map: r.map, tier: 1 + i % 3, time: r.time, rank: 40 + i * 17, total: 900 + i * 131, date: r.date });
  });
  return done;
}
function demoMapPage(name) {
  const now = Date.now();
  const map = name.startsWith("surf_") ? name : `surf_${name}`;
  const rec = demoRecommend();
  const done = demoDone();
  const todo = [...rec.next.level, ...rec.next.easier, ...rec.next.harder].find((c) => c.map === map) || (map === "surf_demo" ? { tier: 3, finishers: 1200 } : null) || demoBrowseMaps().find((m2) => m2.map === map);
  const r = done.get(map);
  if (!r && !todo) throw mapMissing(map);
  let h = 0;
  for (const c of map) h = h * 31 + c.charCodeAt(0) >>> 0;
  const tier = r?.tier ?? todo.tier;
  let runs, pbS, wrS, rank, total;
  if (map === "surf_4am") {
    runs = demoRuns();
    const main = runs.tracks.find((x) => x.kind === "main");
    [pbS, wrS, rank, total] = [timeSecs(main.time), timeSecs(runs.wr.time), main.rank, main.total];
  } else if (r) {
    [pbS, rank, total] = [timeSecs(r.time), r.rank, r.total];
    wrS = Math.max(1, pbS - (timeSecs(r.wrDiff) ?? Math.min(3, pbS * 0.05)));
    const group = groupOf(rank, total);
    runs = { finishes: 3 + h % 9, firstFinish: now - 40 * DAY2, lastFinish: r.date || now - 4 * DAY2, stages: 0, bonuses: 0, partial: false, stageCount: 0, bonusCount: 0, incomplete: false, wr: { time: fmtTime(wrS), by: "someone fast", mine: rank === 1, replay: `${REPLAY_CDN}${"b".repeat(40)}` }, tracks: [{ kind: "main", num: 1, tier, time: fmtTime(pbS), rank, total, top: topShare(rank, total), group, groupRange: groupRange(group, total), date: r.date || now - 4 * DAY2, replay: `${REPLAY_CDN}${"a".repeat(40)}` }], runs: [0, 0.412, 1.13, 2.6].map((x, i) => ({ time: fmtTime(pbS + x), diff: i ? fmtTime(x) : null, pb: !i, date: (r.date || now - 4 * DAY2) - i * 6 * DAY2 })) };
  } else {
    [wrS, total] = [40 + h % 60 + h % 1e3 / 1e3, todo.finishers ?? 500];
    runs = { finishes: 0, firstFinish: null, lastFinish: null, stages: 0, bonuses: 0, partial: false, stageCount: todo.stages || 0, bonusCount: todo.bonuses || 0, incomplete: false, wr: { time: fmtTime(wrS), by: "someone fast", mine: false, replay: `${REPLAY_CDN}${"b".repeat(40)}` }, tracks: [], runs: [] };
  }
  const timeAt = (k) => pbS != null ? wrS + (pbS - wrS) * (k - 1) / Math.max(1, rank - 1) : wrS + 0.37 * (k - 1);
  const names = ["someone fast", "gash3d", "Damiann", "Dubzz", "Dremora", "Forest", "Lucks", "whz1gud", "Noah", "Nagotian", "F4EPhilosophy"];
  const runAt = (k) => {
    const id = k === rank ? 1 : 1e3 + k;
    return { rank: k, time: k === rank ? pbS : timeAt(k), userID: id, user: { id, alias: k === rank ? "demo surfer" : names[(k - 1) % names.length], avatarURL: null, country: null }, createdAt: new Date(now - k * 3 * DAY2).toISOString(), replayHash: k === 1 ? "b".repeat(40) : k === rank ? "a".repeat(40) : (k % 16).toString(16).repeat(40) };
  };
  const board = (trackType, trackNum, t) => ({ gamemode: SURF, trackType, trackNum, style: 0, tier: t, type: 0, linear: trackType ? null : !runs.stageCount });
  const m = { id: 1e3 + h % 1e3, name: map, status: 0, thumbnail: null, credits: [{ type: 0, user: { id: 1001, steamID: "1", alias: "demo mapper" } }], leaderboards: [board(0, 1, tier), ...Array.from({ length: runs.stageCount || 0 }, (_, i) => board(1, i + 1, null)), ...Array.from({ length: runs.bonusCount || 0 }, (_, i) => board(2, i + 1, runs.tracks.find((x) => x.kind === "bonus" && x.num === i + 1)?.tier ?? 3))] };
  const topRes = { totalCount: total, data: Array.from({ length: Math.min(MAP_TOP, total) }, (_, i) => runAt(i + 1)) };
  return mapPageOf(m, topRes, runs, async (k) => ({ seconds: timeAt(k), by: names[k % names.length], byID: 1e3 + k }));
}
function browseEntry(m, beta = false) {
  if (!m?.id || !m.name || !beta && m.status != null && m.status !== 0) return null;
  const boards2 = (m.leaderboards || []).filter((l) => l.gamemode === SURF && l.style === 0 && l.type !== 2);
  const main = boards2.find((l) => l.trackType === 0 && l.trackNum === 1);
  if (!main) return null;
  const count = (type) => new Set(boards2.filter((l) => l.trackType === type).map((l) => l.trackNum)).size;
  const stages = count(1);
  return { id: m.id, map: m.name, image: momentumImage(m), tier: main.tier ?? (beta ? trackTier(m, SURF, 0, 1).tier : null), ranked: main.type === 0, ...beta ? { beta: true } : {}, type: main.linear ?? !stages ? "linear" : "staged", stages, bonuses: count(2), finishers: m.stats?.uniqueCompletions ?? null, added: Date.parse(m.info?.approvedDate || m.createdAt) || null };
}
var BROWSE_KEY = "surf:browse:maps1";
var BROWSE_TTL_S = 6 * 60 * 60;
var browseMem = null;
async function browseMaps(env, limit) {
  if (browseMem && browseMem.until > Date.now()) return browseMem.maps;
  const db = redis(env);
  const kept = db ? await pipeline(db, [["GET", BROWSE_KEY]]).catch(() => null) : null;
  let maps = null;
  let partial = false;
  try {
    maps = kept?.[0] ? JSON.parse(kept[0]) : null;
  } catch {
  }
  if (!Array.isArray(maps)) {
    const url = (skip) => `${MOMENTUM_API}/maps?gamemode=${SURF}&take=50&skip=${skip}&expand=leaderboards,stats,info`;
    const page = (skip) => limit(() => get(url(skip))).catch(() => limit(() => get(url(skip))));
    const first = await page(0);
    const total = Math.min(first?.totalCount || 0, 3e3);
    const rest = [];
    for (let skip = 50; skip < total; skip += 50) rest.push(page(skip).catch(() => null));
    const pages = [first, ...await Promise.all(rest)];
    partial = pages.some((p) => !p);
    const seen = /* @__PURE__ */ new Set();
    maps = [];
    for (const p of pages) {
      for (const m of p?.data || []) {
        const e = !seen.has(m?.id) && browseEntry(m);
        if (!e) continue;
        seen.add(e.id);
        maps.push(e);
      }
    }
    if (!maps.length) throw new Error("Couldn't load Momentum's map list.");
    maps.sort((a, b) => (b.added || 0) - (a.added || 0));
    if (db && !partial) await pipeline(db, [["SET", BROWSE_KEY, JSON.stringify(maps), "EX", String(BROWSE_TTL_S)]]).catch(() => {
    });
  }
  browseMem = { maps, until: Date.now() + (partial ? 60 : 10 * 60) * 1e3 };
  return maps;
}
async function myFinishedMaps(env, limit) {
  const meID = /^\d+$/.test(env.MOMENTUM_USER_ID || "") ? Number(env.MOMENTUM_USER_ID) : (await momentumUser(env, limit)).id;
  const url = (skip) => `${MOMENTUM_API}/runs?userID=${meID}&isPB=true&gamemode=${SURF}&trackType=0&style=0&take=100&skip=${skip}`;
  const db = redis(env);
  const [first, saved] = await Promise.all([limit(() => get(url(0))), db ? pipeline(db, [["HGETALL", `surf:momentum:${meID}`]]).catch(() => null) : null]);
  const total = Math.min(first?.totalCount || 0, 3e3);
  const rest = [];
  for (let skip = 100; skip < total; skip += 100) rest.push(limit(() => get(url(skip))));
  const runs = [first, ...await Promise.all(rest)].flatMap((p) => p?.data || []);
  const store = savedStore(saved?.[0]);
  const out = /* @__PURE__ */ new Map();
  for (const r of runs) {
    if (!isSurfMain(r) || typeof r.time !== "number" || out.has(r.mapID)) continue;
    const e = store.get(r.mapID);
    const known = e && e.rank && e.total && e.time === r.time;
    out.set(r.mapID, { group: known ? groupOf(e.rank, e.total) : null, share: known ? e.rank / e.total : null });
  }
  for (const [id, e] of store) {
    if (out.has(id) || !e) continue;
    const known = e.rank && e.total;
    out.set(id, { group: known ? groupOf(e.rank, e.total) : null, share: known ? e.rank / e.total : null });
  }
  return out;
}
var BROWSE_BETA_KEY = "surf:browse:beta1";
async function browseBetaMaps(env, limit, ids) {
  if (!ids.length) return [];
  const db = redis(env);
  const kept = db ? await pipeline(db, [["HMGET", BROWSE_BETA_KEY, ...ids.map(String)]]).catch(() => null) : null;
  const out = [];
  const look = [];
  ids.forEach((id, i) => {
    let e = null;
    try {
      e = kept?.[0]?.[i] ? JSON.parse(kept[0][i]) : null;
    } catch {
    }
    if (e) out.push(e);
    else look.push(id);
  });
  const found = (await Promise.all(look.map((id) => limit(() => get(`${MOMENTUM_API}/maps/${id}?expand=leaderboards,stats,info,submission`)).catch(() => null)))).map((m) => browseEntry(m, true)).filter(Boolean);
  if (db && found.length) {
    const fields = found.flatMap((e) => [String(e.id), JSON.stringify(e)]);
    await pipeline(db, [["HSET", BROWSE_BETA_KEY, ...fields], ["EXPIRE", BROWSE_BETA_KEY, String(BROWSE_TTL_S)]]).catch(() => {
    });
  }
  return [...out, ...found];
}
async function getMapBrowser(env = {}) {
  if (env.DEMO === "1") return browserOf(demoBrowseMaps(), demoBrowseMine());
  const limit = limiter(5);
  const [maps, mine] = await Promise.all([browseMaps(env, limit), myFinishedMaps(env, limit).catch((err) => err)]);
  if (!(mine instanceof Map)) return browserOf(maps, mine);
  const listed = new Set(maps.map((m) => m.id));
  const beta = await browseBetaMaps(env, limit, [...mine.keys()].filter((id) => !listed.has(id))).catch(() => []);
  const all = beta.length ? [...maps, ...beta].sort((a, b) => (b.added || 0) - (a.added || 0)) : maps;
  return browserOf(all, mine);
}
function browserOf(maps, mine) {
  const failed = !(mine instanceof Map);
  const done = [];
  const out = maps.map((m) => {
    const f = !failed && mine.get(m.id);
    if (!f) return m;
    done.push({ tier: m.tier, share: f.share });
    return { ...m, done: true, ...f.group ? { group: f.group } : {} };
  });
  if (failed) return { maps: out, mineError: String(mine?.message || mine || "").slice(0, 200) };
  return { maps: out, done: done.length, level: skillOf(done.filter((d) => d.tier != null)).level };
}
var DEMO_MAPS = "kraken emerald aspect sync_h midnight frequency solitude innokia liminal listless chromatic seaside blink skyhaven pools doodles palm embrace neoplasma seaworld wasteland interloper earthmover phantasia believe castle diverge chateau antagonist dhyana secluded sunday tequila chasm sandstorm2 eon heaven abstinens hope autonomy roman caged gloomy volcanic shoria hydroponics memories royal vast slate excess imaginarium hedron reverie wizard flyin_fortress hades treefort fantasy twilight sedona elysium5 overgrowth efficacy colors psychedelia".split(" ");
function demoBrowseMaps() {
  const now = Date.now();
  const done = demoDone();
  const rec = demoRecommend();
  const next = [...rec.next.level, ...rec.next.easier, ...rec.next.harder];
  const names = [.../* @__PURE__ */ new Set([...DEMO_MAPS.map((n) => `surf_${n}`), ...next.map((c) => c.map), ...done.keys()])];
  return names.map((map, i) => {
    let h = 0;
    for (const c of map) h = h * 31 + c.charCodeAt(0) >>> 0;
    const r = done.get(map) || next.find((c) => c.map === map);
    const tier = r?.tier ?? 1 + (h % 10 < 4 ? h % 4 : h % 8);
    const [stages, bonuses] = map === "surf_4am" ? [6, 3] : done.has(map) ? [0, 0] : [h % 3 === 0 ? 3 + h % 6 : 0, h % 4];
    return { id: 3e3 + i, map, image: null, tier, ranked: !!r || h % 17 !== 5, type: stages ? "staged" : "linear", stages, bonuses, finishers: r?.total ?? r?.finishers ?? Math.round(15 + h % 4e3 / tier), added: now - (i < 9 ? 1 + i * 3 : 32 + i * 4) * DAY2 - h % 20 * 36e5, ...done.has(map) && h % 7 === 3 ? { beta: true, ranked: false } : {} };
  });
}
function demoBrowseMine() {
  const done = demoDone();
  const mine = /* @__PURE__ */ new Map();
  for (const m of demoBrowseMaps()) {
    const r = done.get(m.map);
    if (r) mine.set(m.id, { group: r.group || groupOf(r.rank, r.total), share: r.rank && r.total ? r.rank / r.total : null });
  }
  return mine;
}
var SWEEP_REST_MS = 20 * 60 * 60 * 1e3;
var REPLAY_READ_BYTES = 256 * 1024;
var round = (n, d = 1) => typeof n === "number" && isFinite(n) ? Math.round(n * 10 ** d) / 10 ** d : null;
async function getReplay(env = {}, hash) {
  if (!/^[0-9a-f]{40}$/.test(String(hash || ""))) throw new Error("Bad replay.");
  if (env.DEMO === "1") return demoReplay(hash);
  const res = await fetchReplay(env, hash, { headers: { "User-Agent": UA, Range: `bytes=0-${REPLAY_READ_BYTES - 1}` }, signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(res.status === 404 ? "That replay isn't on Momentum's servers anymore." : `Momentum answered ${res.status}.`);
  const parts = [];
  let size = 0;
  const reader = res.body.getReader();
  while (size < REPLAY_READ_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {
  });
  return parseReplay(Buffer.concat(parts).subarray(0, REPLAY_READ_BYTES));
}
function demoReplay(hash) {
  const now = Date.now();
  const wr = hash[0] === "b";
  const stages = 6;
  const points = [{ stage: 1, cp: 1, label: "start", time: 0, speed: 352, stats: { jumps: 2, strafes: 14, maxSpeed: 1630, distance: 7410 } }];
  let t = 0;
  for (let i = 2; i <= stages; i++) {
    t += (15 + i % 3 * 3.3) * (wr ? 0.88 + i % 2 * 0.05 : 1);
    points.push({ stage: i, cp: 1, label: `stage ${i}`, time: round(t, 3), speed: (wr ? 120 : 0) + 900 + i * 397 % 900, stats: { jumps: 1 + i % 3, strafes: 10 + i * 3, maxSpeed: 1500 + i * 90, distance: 6e3 + i * 800 } });
  }
  return { version: 2, date: now - 3 * DAY2, map: "surf_4am", player: wr ? "someone fast" : "demo player", gamemode: 1, tickrate: 100, trackType: 0, trackNum: 1, time: wr ? 101.2 : 114.09, style: 0, stages, stats: { jumps: 14, strafes: 160, maxSpeed: 2410, distance: 61e3 }, stageStats: Array.from({ length: stages }, (_, i) => ({ jumps: 2 + i, strafes: 20 + i * 4, maxSpeed: 1600 + i * 120, distance: 8e3 + i * 900 })), points };
}
function demoRuns() {
  const now = Date.now();
  const times = [114.09, 115.725, 119.265, 122.265, 123.465, 124.02, 126.9, 128.415, 131.37, 140.2];
  return { finishes: 23, firstFinish: now - 60 * DAY2, lastFinish: now - 3 * DAY2, stages: 41, bonuses: 2, partial: false, stageCount: 6, bonusCount: 3, wr: { time: fmtTime(101.2), by: "someone fast", mine: false, replay: `${REPLAY_CDN}${"b".repeat(40)}` }, tracks: [["main", 1, 114.09, 81, 3792, 2], ["stage", 1, 18.4, 412, 7209, null], ["stage", 2, 21.95, 990, 6282, null], ["stage", 3, 25.62, 1070, 5977, null], ["stage", 5, 19.03, 133, 5070, null], ["bonus", 1, 12.7, 41, 303, 3], ["bonus", 3, 30.11, 9, 90, 4]].map(([kind, num2, t, rank, total, tier], i) => {
    const group = groupOf(rank, total);
    const letter = kind === "bonus" ? bonusLetter("", num2, tier) : null;
    return { kind, num: num2, tier, ...letter ? { letter, points: BONUS_POINTS[letter] } : {}, time: fmtTime(t), rank, total, top: topShare(rank, total), group, groupRange: groupRange(group, total), date: now - (i + 2) * DAY2, replay: i < 2 ? `${REPLAY_CDN}${(i ? "c" : "a").repeat(40)}` : null };
  }), missing: [{ kind: "stage", num: 4, tier: null, total: 5410 }, { kind: "stage", num: 6, tier: null, total: 4988 }, { kind: "bonus", num: 2, tier: 7, total: 21, letter: "S", points: BONUS_POINTS.S }], runs: times.map((t, i) => ({ time: fmtTime(t), diff: i ? fmtTime(t - times[0]) : null, pb: i === 0, date: now - (i * 5 + 3) * DAY2 })) };
}
var ALL_LIMIT = 100;
var MOMENTUM_ALL_LIMIT = 2e3;
var KSF_RECENT = 5;
var ksfQuery = (env) => ksfGame(env) === "css" && ksfMode(env) === "0" ? "" : `?game=${ksfGame(env)}&mode=${ksfMode(env)}`;
var ksfRecordsPage = (env, ids) => `${KSF}/players/${ids.steam2}/records${ksfQuery(env)}`;
async function ksfRecordRows(env, who = null) {
  const ids = who || parseSteamID(env.KSF_STEAM_ID || env.STEAM_ID);
  if (!ids) throw new Error("Set STEAM_ID (or KSF_STEAM_ID) to show ksf.surf stats.");
  const payload = nextPayload(await get(ksfRecordsPage(env, ids), "html"));
  let list = null;
  for (const line of payload.split("\n")) {
    if (!line.includes('"mapName"')) continue;
    const m = line.match(/^[0-9a-f]+:(\[.*)$/);
    if (!m) continue;
    try {
      const data = JSON.parse(m[1])?.[3]?.data;
      if (Array.isArray(data) && data[0]?.mapName) {
        list = data;
        break;
      }
    } catch {
    }
  }
  if (!list) throw new Error("Couldn't read the ksf.surf records page.");
  return list;
}
var ksfZones = (r) => ({ stages: (r.stages || []).map((z) => z.complete ? 1 : 0), bonus: (r.bonuses || []).map((b) => [b.zoneID - 30, b.tier ?? null, b.complete ? 1 : 0, letterOf(r.mapName, b.zoneID - 30, b.tier)]) });
async function ksfRecords(env, who = null, rows = null) {
  const list = await (rows || ksfRecordRows(env, who));
  const done = list.filter((r) => r.time != null);
  const maps = done.sort((a, b) => (b.date || 0) - (a.date || 0)).map((r) => {
    const rank = String(r.rank ?? "");
    return { map: r.mapName, image: ksfImage(r.mapName), url: `${KSF}/maps/${encodeURIComponent(r.mapName)}`, tier: r.tier ?? null, time: fmtTime(r.time), wrDiff: typeof r.wrDiff === "number" && r.wrDiff > 0 ? fmtTime(r.wrDiff) : null, label: ksfRankLabel(rank), points: typeof r.points === "number" ? Math.round(r.points) : null, finishes: r.count ?? null, date: r.date ? r.date * 1e3 : null, ...ksfZones(r), secs: r.time };
  });
  const dates = done.map((r) => r.date).filter((d) => d > 0);
  const first = dates.length ? Math.min(...dates) * 1e3 : null;
  return { total: done.length, of: list.length, maps, first };
}
async function getKsfAll(env = {}) {
  const [r, byName] = await Promise.all([ksfRecords(env), altImages(env)]);
  const maps = r.maps.slice(0, ALL_LIMIT).map(({ secs, ...m }) => m);
  withAltImages(byName, [maps]);
  return { ...r, maps };
}
var KSF_VS_MAX = 600;
async function steamName(steam64) {
  const xml = await get(`${STEAM_COMMUNITY}/profiles/${steam64}/?xml=1`, "html").catch(() => "");
  const tag = (t) => String(xml).match(new RegExp(`<${t}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${t}>`))?.[1]?.trim() || null;
  const avatar = tag("avatarMedium");
  return { name: tag("steamID")?.slice(0, 64) || null, avatar: avatar && /^https:\/\//.test(avatar) ? avatar : null };
}
async function ksfWho(raw, limit) {
  const s = String(raw || "").trim().slice(0, 200);
  if (!s) throw new Error("Type a Steam ID, a profile link or a name.");
  const fromMomentum = (u) => {
    const ids = parseSteamID(u?.steamID);
    if (!ids) throw new Error("Couldn't find that player's Steam account.");
    return { steam: ids };
  };
  let m = s.match(/^momentum:(\d{1,9})$/i);
  if (m) return fromMomentum(await limit(() => get(`${MOMENTUM_API}/users/${m[1]}`)).catch(() => null));
  m = s.match(/ksf\.surf\/players\/([^/?#\s]+)/i);
  const direct = parseSteamID(m ? decodeURIComponent(m[1]) : s) || parseSteamID(s.match(/steamcommunity\.com\/profiles\/(7656\d{13})/i)?.[1]);
  if (direct) return { steam: direct };
  if (/^\d{1,10}$/.test(s) && Number(s) > 0 && Number(s) < 2 ** 32) return { steam: parseSteamID(String(BigInt(s) + STEAM64_BASE)) };
  const vanity = s.match(/steamcommunity\.com\/id\/([\w-]{2,32})/i)?.[1] || (/^[\w-]{2,32}$/.test(s) ? s : null);
  if (vanity) {
    const xml = await get(`${STEAM_COMMUNITY}/id/${encodeURIComponent(vanity)}/?xml=1`, "html").catch(() => "");
    const id = String(xml).match(/<steamID64>(7656\d{13})<\/steamID64>/)?.[1];
    if (id) return { steam: parseSteamID(id), via: `steamcommunity.com/id/${vanity}` };
    if (/steamcommunity\.com\/id\//i.test(s)) throw new Error("Couldn't find that Steam profile.");
  }
  const r = await findMomentumUser(s, limit).catch((err) => {
    throw new Error(/momentum/i.test(err.message) && !/isn't answering/.test(err.message) ? "No Steam custom URL or Momentum Mod player with that name. Try a Steam profile link or Steam ID." : err.message);
  });
  if (r.matches) return { matches: r.matches, total: r.total };
  return fromMomentum(r.user);
}
async function getKsfPlayer(env = {}, raw = "", { vs = false } = {}) {
  if (env.DEMO === "1") return demoKsfPlayer(raw, vs);
  const limit = limiter(4);
  const who = await ksfWho(raw, limit);
  if (who.matches) return { matches: who.matches, total: who.total };
  const ids = who.steam;
  const mine = parseSteamID(env.KSF_STEAM_ID || env.STEAM_ID);
  const self = !!mine && mine.steam64 === ids.steam64;
  const records = ksfRecords(env, ids);
  const [k, name, myRecords] = await Promise.all([getKsf(env, ids, records).catch((err) => {
    throw who.via && /hasn't played/.test(err.message) ? new Error(`${who.via} hasn't played on ksf.`) : err;
  }), steamName(ids.steam64), vs && !self ? ksfRecords(env).catch(() => null) : null]);
  const theirs = await records.catch(() => null);
  if (!k.stats && !theirs?.total) throw new Error(`${who.via || "That Steam account"} hasn't played on ksf.`);
  const out = { player: { name: name.name || ids.steam2, avatar: name.avatar, url: self ? null : `${KSF}/players/${ids.steam2}`, steam: self ? null : ids.steam2 }, self, ...k, maps: theirs ? { total: theirs.total, of: theirs.of, list: theirs.maps.map(({ map, tier, time, wrDiff, label, points, finishes, date, stages, bonus }) => ({ map, tier, time, wrDiff, label, points, finishes, date, stages, bonus })) } : null };
  if (vs && !self) {
    if (!myRecords || !theirs) out.vs = { error: "couldn't read both records pages right now" };
    else {
      const me = new Map(myRecords.maps.map((r) => [r.map, r]));
      const both = [];
      for (const t of theirs.maps) {
        const m = me.get(t.map);
        if (!m || typeof m.secs !== "number" || typeof t.secs !== "number") continue;
        both.push({ map: t.map, tier: t.tier ?? m.tier ?? null, them: { time: t.time, label: t.label, date: t.date }, me: { time: m.time, label: m.label, date: m.date }, diff: Math.round((m.secs - t.secs) * 1e3) / 1e3 });
      }
      const names = new Set(theirs.maps.map((r) => r.map));
      out.vs = { both: both.length, theyWin: both.filter((x) => x.diff > 0).length, iWin: both.filter((x) => x.diff < 0).length, onlyThem: theirs.maps.filter((r) => !me.has(r.map)).length, onlyMe: myRecords.maps.filter((r) => !names.has(r.map)).length, maps: both.sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff)).slice(0, KSF_VS_MAX) };
    }
  }
  return out;
}
async function getKsfBoard(env, name) {
  let map = String(name || "").trim().toLowerCase();
  if (map && !map.startsWith("surf_")) map = `surf_${map}`;
  map = toKsf2(map);
  if (!/^surf_[a-z0-9_.-]{1,59}$/.test(map)) throw new Error("Bad map name.");
  const page = `${KSF}/maps/${encodeURIComponent(map)}`;
  const [rows, about] = await Promise.all([get(`${page}/records`, "html").then(ksfTopRows), get(page, "html").then(nextPayload)]);
  if (!rows.length) throw new Error(`ksf has no times on ${map}.`);
  const mine = parseSteamID(env.KSF_STEAM_ID || env.STEAM_ID)?.steam2;
  const found = (re) => Number(about.match(re)?.[1]) || null;
  const cps = found(/"children":\[(\d+)," ","cps?"\]/), stages = found(/"children":\[(\d+)," ","stages?"\]/);
  return { map, tier: found(/"children":\["tier ",(\d+)\]/), linear: !stages, parts: stages || cps, finishers: found(/"children":"completions"\}\],\["\$","span",null,\{[^{}]*"children":(\d+)\}/), speed: "66t", tickrate: 200 / 3, rows: rows.map((r) => r.steam && r.steam === mine ? { ...r, steam: null, me: true } : r) };
}
async function getKsfParses(env = {}, raw = "") {
  const row = (r) => ({ map: r.map, tier: r.tier, linear: r.linear, time: r.time, label: r.label, date: r.date });
  if (env.DEMO === "1") {
    const d = demoKsfPlayer(raw || "me", false);
    return d.matches ? d : { player: d.player, self: !raw, maps: d.maps.list.map((r, i) => row({ ...r, linear: i % 3 > 0 })) };
  }
  const mine = parseSteamID(env.KSF_STEAM_ID || env.STEAM_ID);
  const who = raw ? await ksfWho(raw, limiter(4)) : { steam: mine };
  if (who.matches) return { matches: who.matches, total: who.total };
  const ids = who.steam;
  if (!ids) throw new Error("Set STEAM_ID (or KSF_STEAM_ID) to show ksf.surf stats.");
  const self = mine?.steam64 === ids.steam64;
  const [list, name] = await Promise.all([ksfRecordRows(env, ids).catch((err) => {
    throw self ? err : new Error(`${who.via || "That Steam account"} hasn't played on ksf (or ksf.surf couldn't be read right now).`);
  }), steamName(ids.steam64)]);
  const maps = list.filter((r) => r.time != null).sort((a, b) => (b.date || 0) - (a.date || 0)).map((r) => row({ map: r.mapName, tier: r.tier ?? null, linear: !!r.isLinear, time: fmtTime(r.time), label: ksfRankLabel(String(r.rank ?? "")), date: r.date ? r.date * 1e3 : null }));
  if (!maps.length) throw new Error(`${who.via || "That Steam account"} hasn't played on ksf.`);
  return { player: { name: name.name || ids.steam2, avatar: name.avatar, url: self ? null : `${KSF}/players/${ids.steam2}`, steam: self ? null : ids.steam2 }, self, maps };
}
var KSF_MAPS_KEY = "surf:ksf:maps2";
var KSF_MAPS_TTL_S = 6 * 60 * 60;
var ksfMapsKept = null;
function ksfMapRows(payload) {
  const find = (n) => {
    if (!n || typeof n !== "object") return null;
    if (Array.isArray(n.maps) && n.maps[0]?.name && "wrTime" in n.maps[0]) return n.maps;
    for (const v of Object.values(n)) {
      const got = find(v);
      if (got) return got;
    }
    return null;
  };
  for (const line of payload.split("\n")) {
    if (!line.includes('"wrTime"')) continue;
    try {
      const got = find(JSON.parse(line.replace(/^[0-9a-f]+:/, "")));
      if (got) return got;
    } catch {
    }
  }
  return [];
}
async function ksfMapList(env) {
  const query = ksfQuery(env);
  const key = `${KSF_MAPS_KEY}${query}`;
  if (ksfMapsKept?.key === key && ksfMapsKept.until > Date.now()) return ksfMapsKept.maps;
  const db = redis(env);
  let rows = null;
  try {
    rows = JSON.parse((db && await pipeline(db, [["GET", key]]))?.[0] || "null");
  } catch {
  }
  if (!Array.isArray(rows)) {
    const round2 = (n) => Math.round(n * 1e3) / 1e3;
    rows = ksfMapRows(nextPayload(await get(`${KSF}/maps${query}`, "html"))).filter((m) => m.name && m.wrTime > 0).map((m) => [m.name, m.tier ?? null, m.completions || 0, round2(m.wrTime), m.leniency > 0 ? round2(m.wrTime * (1 + m.leniency)) : null, m.averageRating > 0 ? Math.round(m.averageRating * 10) / 10 : null, m.created > 0 ? m.created * 1e3 : null, m.isLinear ? 0 : m.cp_count || 0, m.b_count || 0]);
    if (!rows.length) throw new Error("Couldn't read ksf's map list.");
    if (db) await pipeline(db, [["SET", key, JSON.stringify(rows), "EX", String(KSF_MAPS_TTL_S)]]).catch(() => {
    });
  }
  const maps = new Map(rows.map(([name, tier, fin, wr, r10, rating, added, stages, bonuses]) => [name, { tier, fin, wr, r10, rating, added, stages, bonuses }]));
  ksfMapsKept = { key, maps, until: Date.now() + 10 * 60 * 1e3 };
  return maps;
}
async function getKsfRecords(env = {}, raw = "") {
  const finish = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, finishPoints(i + 1, "ksf")]));
  if (env.DEMO === "1") return { ...demoKsfRecords(raw), finish };
  const mine = parseSteamID(env.KSF_STEAM_ID || env.STEAM_ID);
  const who = raw ? await ksfWho(raw, limiter(4)) : { steam: mine };
  if (who.matches) return { matches: who.matches, total: who.total };
  const ids = who.steam;
  if (!ids) throw new Error("Set STEAM_ID (or KSF_STEAM_ID) to show ksf.surf stats.");
  const self = mine?.steam64 === ids.steam64;
  const [list, name, all] = await Promise.all([ksfRecordRows(env, ids).catch((err) => {
    throw self ? err : new Error(`${who.via || "That Steam account"} hasn't played on ksf (or ksf.surf couldn't be read right now).`);
  }), steamName(ids.steam64), ksfMapList(env).catch(() => /* @__PURE__ */ new Map())]);
  const flag = (z) => z.complete ? 1 : 0;
  const maps = list.map((r) => {
    const about = all.get(r.mapName);
    const done = r.time != null;
    return { map: r.mapName, tier: r.tier ?? about?.tier ?? null, linear: !!r.isLinear, time: done ? fmtTime(r.time) : null, label: done ? ksfRankLabel(String(r.rank ?? "")) : null, points: done && typeof r.points === "number" ? Math.round(r.points) : null, runs: r.count ?? null, date: r.date ? r.date * 1e3 : null, stages: (r.stages || []).map(flag), bonus: (r.bonuses || []).map((b) => [b.zoneID - 30, b.tier ?? null, flag(b), letterOf(r.mapName, b.zoneID - 30, b.tier)]), fin: about?.fin ?? null, wr: about?.wr ?? null, r10: about?.r10 ?? null, rating: about?.rating ?? null };
  });
  if (!maps.some((m) => m.time || m.stages.includes(1) || m.bonus.some((b) => b[2]))) throw new Error(`${self ? "I" : who.via || "That Steam account"} ${self ? "haven't" : "hasn't"} played on ksf.`);
  return { player: { name: name.name || ids.steam2, avatar: name.avatar, url: self ? null : `${KSF}/players/${ids.steam2}`, steam: self ? null : ids.steam2 }, self, finish, maps };
}
function ksfZoneRows(payload) {
  const maps = {};
  for (const r of zoneRecords(payload)) (maps[r.mapName] ||= []).push([r.zoneID, fmtTime(r.time), r.wrDiff > 0 ? fmtTime(r.wrDiff) : null, Number(r.rank) || null, r.completions || null, r.date ? r.date * 1e3 : null]);
  return maps;
}
function zoneRecords(payload) {
  const out = [];
  for (const m of payload.matchAll(/\{"mapName":"[^"]+","zoneID":\d+,"time":\d[^{}]*\}/g)) {
    try {
      out.push(JSON.parse(m[0]));
    } catch {
    }
  }
  return out;
}
var ksfZonePages = (env, steam) => ["stages", "bonuses"].map((zone) => `${ksfRecordsPage(env, steam)}${ksfQuery(env) ? "&" : "?"}zone=${zone}`);
async function ksfZonePage(url) {
  const payload = nextPayload(await get(url, "html"));
  if (!/"zoneID":\d+,"time":/.test(payload)) throw new Error("Couldn't read ksf's stage and bonus times.");
  return payload;
}
async function getKsfZones(env = {}, raw = "") {
  if (env.DEMO === "1") return { maps: { surf_fornax: [[1, "9.120", "1.204", 812, 6021, Date.now() - 3 * DAY2], [2, "12.480", "2.310", 1204, 5530, Date.now() - 3 * DAY2], [4, "8.015", null, 1, 5102, Date.now() - 2 * DAY2], [31, "14.200", "3.018", 402, 1893, Date.now() - 2 * DAY2]] } };
  const who = raw ? await ksfWho(raw, limiter(4)) : { steam: parseSteamID(env.KSF_STEAM_ID || env.STEAM_ID) };
  if (who.matches) return { matches: who.matches, total: who.total };
  if (!who.steam) throw new Error("Set STEAM_ID (or KSF_STEAM_ID) to show ksf.surf stats.");
  const [stages, bonuses] = await Promise.all(ksfZonePages(env, who.steam).map(async (url) => ksfZoneRows(await ksfZonePage(url))));
  for (const [map, list] of Object.entries(bonuses)) stages[map] = [...stages[map] || [], ...list];
  return { maps: stages };
}
function demoKsfRecords(raw) {
  const s = String(raw || "").trim();
  if (/^(nobody|many)$/i.test(s)) return demoKsfPlayer(s, false);
  const labels = ["rank 1", "rank 2", "rank 7", "g1", "g1", "g2", "g3", "g4", "g5", "g6", "no group"];
  const maps = Array.from({ length: 160 }, (_, i) => {
    const tier = 1 + (i % 10 < 5 ? i % 3 : i % 8);
    const done = i * 7 % 10 < 9 - tier;
    const wr = 30 + i * 13 % 90;
    const label = done ? labels[i * 5 % labels.length] : null;
    const place = labels.indexOf(label);
    const linear = i % 3 === 0;
    return { map: `surf_demo_${String(i + 1).padStart(3, "0")}${i % 7 === 0 ? "_a_much_longer_name" : ""}`, tier, linear, time: done ? fmtTime(wr * (1 + [0, 4e-3, 9e-3, 0.016, 0.02, 0.04, 0.06, 0.1, 0.25, 0.8, 2.5][place])) : null, label, points: done ? [1e4, 7e3, 1900, 250, 250, 150, 80, 40, 20, 10, 0][place] : null, runs: done ? 1 + i % 9 : null, date: done ? Date.now() - i * 3 * DAY2 : null, stages: linear ? [] : Array.from({ length: 2 + i % 6 }, (_2, k) => done || i % 4 === 1 && k > 0 ? 1 : 0), bonus: Array.from({ length: i % 4 }, (_2, k) => [k + 1, 1 + (i + k) % 7, done && k === 0 ? 1 : 0, letterOf("", k + 1, 1 + (i + k) % 7)]), fin: 60 + i * 97 % 4e3, wr, r10: Math.round(wr * 1010) / 1e3, rating: 2.5 + i % 25 / 10 };
  });
  return { player: { name: s || "demo surfer", avatar: null, url: s ? `${KSF}/players/STEAM_0:1:12345` : null, steam: s ? "STEAM_0:1:12345" : null }, self: !s, maps };
}
async function getKsfMapBrowser(env = {}) {
  const demo2 = env.DEMO === "1";
  const [all, mine] = demo2 ? [new Map(demoKsfRecords("").maps.map((m, i) => [m.map, { ...m, stages: m.stages.length, bonuses: m.bonus.length, added: Date.now() - i * 9 * DAY2 }])), { maps: demoKsfRecords("").maps.filter((m) => m.time) }] : await Promise.all([ksfMapList(env), parseSteamID(env.KSF_STEAM_ID || env.STEAM_ID) ? ksfRecords(env).catch((err) => err) : { maps: [] }]);
  const rows = new Map((mine.maps || []).map((r) => [r.map, r]));
  const maps = [...all].filter(([map]) => /^surf_[\w.-]+$/i.test(map)).map(([map, m]) => {
    const r = rows.get(map);
    return { map, tier: m.tier, type: m.stages ? "staged" : "linear", stages: m.stages, bonuses: m.bonuses, finishers: m.fin, added: m.added, wr: fmtTime(m.wr), ...r && { done: true, mine: { map, tier: r.tier, time: r.time, wrDiff: r.wrDiff, label: r.label, points: r.points, finishes: r.finishes ?? r.runs, date: r.date, stages: r.stages, bonus: r.bonus } } };
  }).sort((a, b) => (b.added || 0) - (a.added || 0));
  return mine.maps ? { maps, done: maps.filter((m) => m.done).length } : { maps, mineError: String(mine?.message || mine || "").slice(0, 200) };
}
async function getKsfMaps(env = {}) {
  if (env.DEMO === "1") return { maps: demoKsfPlayer("me", false).maps.list.map((r) => r.map) };
  return { maps: (await ksfRecordRows(env)).map((r) => r.mapName).filter((n) => /^surf_[\w.-]+$/.test(n)).sort() };
}
function demoKsfPlayer(raw, vs) {
  const now = Date.now();
  const s = String(raw || "").trim().toLowerCase();
  if (!s) throw new Error("Type a Steam ID, a profile link or a name.");
  if (s === "nobody") throw new Error("That Steam account hasn't played on ksf.");
  if (s === "many") {
    return { matches: ["surfer", "surfer2", "surfer_irl"].map((a, i) => ({ id: 500 + i, alias: a, avatar: null, country: null, url: null, how: i ? "name has it" : "name", joined: null })), total: 3 };
  }
  const names = ["utopia", "mesa", "kitsune", "beginner", "4am", "hourglass", "sofia", "fornax", "calycate2", "ferros", "pantheon", "boreas", "kepler", "rookie", "wood"];
  const list = names.map((n, i) => ({ map: `surf_${n}`, tier: 1 + i % 5, time: fmtTime(30 + i * 4.3), wrDiff: fmtTime(1 + i / 2), label: i === 2 ? "rank 4" : `g${1 + i % 6}`, points: 40 - i * 2, finishes: 1 + i % 6, date: now - (i * 2 + 1) * DAY2 }));
  const row = (r) => ({ ...r, image: ksfImage(r.map), url: `${KSF}/maps/${r.map}` });
  const out = { player: { name: raw.startsWith("momentum:") ? "demo surfer" : String(raw).slice(0, 32), avatar: null, url: `${KSF}/players/STEAM_0:1:12345`, steam: "STEAM_0:1:12345" }, self: false, stats: { title: "skilled", globalRank: { rank: 4120, of: 271024 }, countryRank: { rank: 1302, of: 83871 }, points: 18240, playtime: "9d 4h 12m", lastOnline: "dec 12, 2026", firstPlayed: now - 700 * DAY2, completion: { maps: { done: 215, total: 960, percent: 22.4 }, stages: { done: 640, total: 3197, percent: 20.02 }, bonuses: { done: 74, total: 1968, percent: 3.76 } }, counts: { wr: 0, cp: 2, b: 1, top: 6 } }, recentPbs: true, places: placeCounts(list.map((m) => ({ rank: /^rank (\d+)$/.exec(m.label)?.[1] * 1 || null, group: m.label }))), recent: list.slice(0, 5).map(row), bestPbs: true, best: [...list].sort((a, b) => b.points - a.points).slice(0, 5).map(row), maps: { total: list.length, of: 960, list } };
  if (vs) {
    const both = list.slice(0, 11).map((m, i) => {
      const diff = Math.round((i % 3 === 0 ? -1 : 1) * (0.2 + i * 0.91) * 1e3) / 1e3;
      return { map: m.map, tier: m.tier, them: { time: m.time, label: m.label, date: m.date }, me: { time: fmtTime(30 + i * 4.3 + diff), label: `g${2 + i % 5}`, date: now - i * 9 * DAY2 }, diff };
    });
    out.vs = { both: both.length, theyWin: both.filter((x) => x.diff > 0).length, iWin: both.filter((x) => x.diff < 0).length, onlyThem: 4, onlyMe: 64, maps: both.sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff)) };
  }
  return out;
}
async function getMomentumAll(env = {}, { guest = false } = {}) {
  const limit = limiter(4);
  const user = await momentumUser(env, limit);
  const seen = /* @__PURE__ */ new Set();
  const runs = [];
  const bonusRuns = /* @__PURE__ */ new Map();
  for (let skip = 0; skip < 5e3 && runs.length < MOMENTUM_ALL_LIMIT; skip += 100) {
    const page = await limit(() => get(`${MOMENTUM_API}/runs?userID=${user.id}&isPB=true&take=100&skip=${skip}`));
    for (const r of page?.data || []) {
      if (r.gamemode === SURF && r.trackType === 2 && r.style === 0 && !bonusRuns.has(`${r.mapID}/${r.trackNum}`)) bonusRuns.set(`${r.mapID}/${r.trackNum}`, r);
      if (r.gamemode !== SURF || r.trackType !== 0 || r.style !== 0 || seen.has(`${r.mapID}/${r.gamemode}`)) continue;
      seen.add(`${r.mapID}/${r.gamemode}`);
      runs.push(r);
    }
    if (!page?.data?.length || skip + 100 >= (page.totalCount || 0)) break;
  }
  const betas = await betaRuns(user.id, limit, redis(env), guest ? GUEST_BETA_SKIP : void 0, { env, whole: true }).catch(() => null) || [];
  for (const r of betas) {
    if (seen.has(`${r.mapID}/${r.gamemode}`)) continue;
    seen.add(`${r.mapID}/${r.gamemode}`);
    runs.push(r);
  }
  runs.sort(byNewest);
  const picked = runs.slice(0, MOMENTUM_ALL_LIMIT);
  const db = guest ? playersDb(env) : redis(env);
  if (guest) await movePlayers(env, [user.id]);
  const kept = db ? await pipeline(db, [["HGETALL", `surf:momentum:${user.id}`], ["GET", `surf:momentum:${user.id}:tracks`], ["HGETALL", `surf:momentum:${user.id}:trackwr`], ["HGETALL", `surf:momentum:${user.id}:kept`]]).catch(() => null) : null;
  const flat = kept?.[0] || [];
  const store = /* @__PURE__ */ new Map();
  for (let i = 0; i + 1 < flat.length; i += 2) {
    try {
      store.set(Number(flat[i]), JSON.parse(flat[i + 1]));
    } catch {
    }
  }
  let tracks = null;
  try {
    tracks = kept?.[1] ? JSON.parse(kept[1]) : null;
  } catch {
  }
  tracks ||= trackCounts(runs);
  const trackWr = parseTrackWrs(kept?.[2]);
  const wrs = trackWrCounts(trackWr);
  const boards2 = trackBoards(trackWr);
  const names = /* @__PURE__ */ new Map();
  const tierless = (r) => store.get(r.mapID)?.bonusTiers?.[r.trackNum] === void 0;
  const needTiers = [...bonusRuns.values()].some(tierless);
  if (needTiers || [...picked, ...bonusRuns.values()].some((r) => !store.get(r.mapID)?.name || !store.get(r.mapID)?.image)) {
    const list = `${MOMENTUM_API}/maps?gamemode=${SURF}&take=100${needTiers ? "&expand=leaderboards" : ""}`;
    const first = await limit(() => get(list));
    const pages = [first];
    const total = Math.min(first?.totalCount || 0, 5e3);
    const rest = [];
    for (let skip = 100; skip < total; skip += 100) {
      rest.push(limit(() => get(`${list}&skip=${skip}`)).catch(() => null));
    }
    pages.push(...await Promise.all(rest));
    for (const p of pages) {
      for (const m of p?.data || []) {
        names.set(m.id, { name: m.name, image: momentumImage(m), ...needTiers ? { bonusTiers: bonusTiers(m, SURF) } : {} });
      }
    }
  }
  const missing = [...new Set([...bonusRuns.values()].filter((r) => tierless(r) && !names.get(r.mapID)?.bonusTiers).map((r) => r.mapID))];
  await Promise.all(missing.slice(0, 40).map((id) => limit(() => get(`${MOMENTUM_API}/maps/${id}?expand=leaderboards,submission`)).then((m) => {
    if (m?.name) names.set(id, { name: m.name, image: momentumImage(m), bonusTiers: bonusTiers(m, SURF) });
  }).catch(() => {
  })));
  await Promise.all(picked.filter((r) => r.beta && !names.get(r.mapID)?.image && !store.get(r.mapID)?.image).map((r) => limit(() => get(`${MOMENTUM_API}/maps/${r.mapID}`)).then((m) => {
    if (m?.name) names.set(r.mapID, { name: m.name, image: momentumImage(m) });
  }).catch(() => {
  })));
  const maps = picked.map((r) => {
    const saved = store.get(r.mapID);
    if (saved && saved.time === r.time) {
      const rec = toRecord(saved.image ? saved : { ...saved, image: names.get(r.mapID)?.image });
      const scored = withTracks(rec, store, tracks, wrs, boards2);
      rec.points = counts(rec) ? Math.round(recordPoints(scored)) : null;
      rec.pointsParts = counts(rec) ? pointsParts(scored) : null;
      if (counts(rec)) rec.pointsBy = pointsBy(scored);
      if (counts(rec, "mm2")) rec.mm2Parts = pointsParts(scored, "mm2");
      return rec;
    }
    const n = names.get(r.mapID) || (saved?.name ? saved : null);
    return toRecord({ mapID: r.mapID, name: n?.name, image: n?.image, time: r.time, beta: r.beta, date: Date.parse(r.createdAt) || null });
  });
  const keptNow = keptRecords(savedStore(kept?.[3]), new Set(runs.map((r) => r.mapID)));
  for (const { rec, scored } of keptNow.sort((a, b) => (b.rec.date || 0) - (a.rec.date || 0))) {
    rec.points = Math.round(recordPoints(scored));
    rec.pointsParts = pointsParts(scored);
    rec.pointsBy = pointsBy(scored);
    maps.push(rec);
  }
  return { total: runs.length < MOMENTUM_ALL_LIMIT ? runs.length + keptNow.length : null, maps, bonuses: bonusList(bonusRuns.values(), store, names) };
}
function bonusList(runs, store, names) {
  return [...runs].sort(byNewest).map((r) => {
    const saved = store.get(r.mapID);
    const n = saved?.name ? saved : names.get(r.mapID) || {};
    const tier = bonusTier(n.name, r.trackNum, saved?.bonusTiers?.[r.trackNum] ?? names.get(r.mapID)?.bonusTiers?.[r.trackNum] ?? null);
    const letter = n.name ? bonusLetter(n.name, r.trackNum, tier) : null;
    return { map: n.name || `map ${r.mapID}`, mapID: r.mapID, image: n.image || names.get(r.mapID)?.image || null, url: n.name ? `${MOMENTUM_SITE}/maps/${encodeURIComponent(n.name)}` : null, num: r.trackNum, time: fmtTime(r.time), date: Date.parse(r.createdAt) || null, tier, letter, points: letter ? BONUS_POINTS[letter] : null };
  });
}
var publicUser = (u) => ({ id: u.id, alias: String(u.alias || `player ${u.id}`).slice(0, 64), avatar: typeof u.avatarURL === "string" && /^https:\/\//.test(u.avatarURL) ? u.avatarURL : null, country: typeof u.country === "string" ? u.country : null, url: `${MOMENTUM_SITE}/profile/${u.id}` });
var NAME_MATCHES = 200;
var STEAM_FRIEND_CHARS = "bcdfghjkmnpqrtvw";
async function findMomentumUser(raw, limit) {
  const s = String(raw || "").trim().slice(0, 200);
  if (!s) throw new Error("Type a Steam ID, a profile link or a Momentum Mod name.");
  const none = (err) => {
    if (err?.status >= 400 && err.status < 500 && err.status !== 429) return null;
    throw new Error("Momentum Mod isn't answering right now, try again in a bit.");
  };
  const byId = (id) => limit(() => get(`${MOMENTUM_API}/users/${id}`)).then((u) => u?.id ? u : null, none);
  const bySteam = (steam64) => limit(() => get(`${MOMENTUM_API}/users?steamID=${steam64}`)).then((r) => r?.data?.[0] || null, none);
  const byVanity = async (name) => {
    const xml = await get(`${STEAM_COMMUNITY}/id/${encodeURIComponent(name)}/?xml=1`, "html").catch(() => "");
    const id = String(xml).match(/<steamID64>(7656\d{13})<\/steamID64>/)?.[1];
    return id ? { steam64: id, user: await bySteam(id) } : null;
  };
  const one = (u, none2) => {
    if (!u) throw new Error(none2);
    return { user: u };
  };
  const NOT_PLAYED = "That Steam account hasn't played Momentum Mod.";
  let m = s.match(/momentum-mod\.org\/(?:profile|users?|u|players?)\/(\d{1,9})(?:[/?#]|$)/i);
  if (m) return one(await byId(m[1]), "No Momentum Mod player with that ID.");
  if (/momentum-mod\.org/i.test(s)) throw new Error("That Momentum Mod link isn't a player's profile (like dashboard.momentum-mod.org/profile/123).");
  m = s.match(/steamcommunity\.com\/profiles\/(\[?U:1:\d+\]?|7656\d{13})(?:[/?#]|$)/i);
  if (m) return one(await bySteam(parseSteamID(m[1]).steam64), NOT_PLAYED);
  m = s.match(/steamcommunity\.com\/id\/([\w.-]{2,64})(?:[/?#]|$)/i);
  if (m) {
    const v2 = await byVanity(m[1]);
    if (!v2) throw new Error("Couldn't find that Steam profile.");
    return one(v2.user, NOT_PLAYED);
  }
  m = s.match(/s\.team\/p\/([a-z-]{3,20})(?:[/?#]|$)/i);
  if (m) {
    const hex = [...m[1].toLowerCase().replace(/-/g, "")].map((c) => STEAM_FRIEND_CHARS.indexOf(c).toString(16)).join("");
    if (hex.includes("-1") || !hex) throw new Error("Couldn't read that s.team link.");
    return one(await bySteam(String(BigInt("0x" + hex) + STEAM64_BASE)), NOT_PLAYED);
  }
  if (/^(https?:\/\/|www\.)/i.test(s)) throw new Error("That link isn't a Steam or Momentum Mod profile.");
  const steam = parseSteamID(s);
  if (steam) return one(await bySteam(steam.steam64), NOT_PLAYED);
  const tag = (u, how) => ({ ...publicUser(u), how, joined: u.createdAt || null });
  if (/^\d{1,10}$/.test(s)) {
    const n = Number(s);
    const [mm, st] = await Promise.all([n < 1e9 ? byId(s) : null, n > 0 && n < 2 ** 32 ? bySteam(String(BigInt(s) + STEAM64_BASE)) : null]);
    if (mm && st && mm.id !== st.id) return { matches: [tag(mm, `momentum id ${s}`), tag(st, `steam id32 ${s}`)], total: 2 };
    if (mm || st) return { user: mm || st };
    throw new Error("No Momentum Mod player with that ID, and no Steam account with that SteamID32 that has played it.");
  }
  const vanityOk = /^[\w-]{2,32}$/.test(s);
  const q = encodeURIComponent(s.slice(0, 32));
  const [v, first] = await Promise.all([vanityOk ? byVanity(s).catch(() => null) : null, limit(() => get(`${MOMENTUM_API}/users?search=${q}&take=100`)).catch(none)]);
  const more = first?.totalCount > 100 ? await limit(() => get(`${MOMENTUM_API}/users?search=${q}&take=100&skip=100`)).catch(() => null) : null;
  const named = [...first?.data || [], ...more?.data || []].filter((u) => u?.id);
  const total = first?.totalCount || named.length;
  const low = s.toLowerCase();
  const isExact = (u) => String(u.alias || "").toLowerCase() === low;
  const exact = named.filter(isExact);
  const vu = v?.user || null;
  if (vu && (!exact.length || exact.length === 1 && exact[0].id === vu.id)) return { user: vu };
  if (!vu && exact.length === 1) return { user: exact[0] };
  if (!vu && named.length === 1) return { user: named[0] };
  if (!vu && !named.length) {
    throw new Error(v ? `steamcommunity.com/id/${s} hasn't played Momentum Mod, and no Momentum Mod player has that name.` : "No Momentum Mod player found with that name or Steam custom URL.");
  }
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  const add = (u, how) => {
    if (seen.has(u.id) || out.length >= NAME_MATCHES) return;
    seen.add(u.id);
    out.push(tag(u, how));
  };
  if (vu) add(vu, `steamcommunity.com/id/${s}`);
  for (const u of exact) add(u, "name");
  for (const u of named) add(u, "name has it");
  return { matches: out, total: total + (vu && !named.some((u) => u.id === vu.id) ? 1 : 0) };
}
function pbByMap(runs) {
  const out = /* @__PURE__ */ new Map();
  for (const r of runs) if (isSurfMain(r) && typeof r.time === "number" && !out.has(r.mapID)) out.set(r.mapID, r);
  return out;
}
var VS_KINDS = { main: 0, stage: 1, bonus: 2 };
function pbByTrack(runs, trackType) {
  const out = /* @__PURE__ */ new Map();
  for (const r of runs) {
    if (r.gamemode !== SURF || r.style !== 0 || r.trackType !== trackType || typeof r.time !== "number") continue;
    const k = `${r.mapID}/${r.trackNum}`;
    if (!out.has(k)) out.set(k, r);
  }
  return out;
}
function kindCounts(mine, theirs) {
  const out = {};
  for (const kind of ["bonus", "stage"]) {
    const a = pbByTrack(mine, VS_KINDS[kind]);
    const b = pbByTrack(theirs, VS_KINDS[kind]);
    out[kind] = { shared: [...a.keys()].filter((k) => b.has(k)).length, mine: a.size, theirs: b.size };
  }
  return out;
}
async function keptTrackTiers(env) {
  let maps = compMaps && compMaps.until > Date.now() ? compMaps.maps : null;
  if (!maps) {
    const db = redis(env);
    const kept = db ? await pipeline(db, [["GET", COMP_MAPS_KEY]]).catch(() => null) : null;
    try {
      maps = kept?.[0] ? JSON.parse(kept[0]) : null;
    } catch {
    }
  }
  return Array.isArray(maps) ? new Map(maps.map((m) => [m.id, m])) : null;
}
async function mapNames(ids, limit) {
  const names = /* @__PURE__ */ new Map();
  if (!ids.length) return names;
  const add = (m) => {
    if (m?.id && m.name) names.set(m.id, { name: m.name, image: momentumImage(m) });
  };
  if (ids.length <= 12) {
    await Promise.all(ids.map((id) => limit(() => get(`${MOMENTUM_API}/maps/${id}`)).then(add).catch(() => {
    })));
    return names;
  }
  const first = await limit(() => get(`${MOMENTUM_API}/maps?take=100`)).catch(() => null);
  const total = Math.min(first?.totalCount || 0, 5e3);
  const rest = [];
  for (let skip = 100; skip < total; skip += 100) rest.push(limit(() => get(`${MOMENTUM_API}/maps?take=100&skip=${skip}`)).catch(() => null));
  for (const p of [first, ...await Promise.all(rest)]) (p?.data || []).forEach(add);
  return names;
}
function savedStore(flat) {
  const m = /* @__PURE__ */ new Map();
  for (let i = 0; i + 1 < (flat || []).length; i += 2) {
    try {
      m.set(Number(flat[i]), JSON.parse(flat[i + 1]));
    } catch {
    }
  }
  return m;
}
var mySavedRead = (db, meID) => db ? pipeline(db, [["HGETALL", `surf:momentum:${meID}`], ["GET", `surf:momentum:${meID}:known`], ["GET", `surf:momentum:${meID}:tracks`], ["HGETALL", `surf:momentum:${meID}:trackwr`]]).catch(() => null) : Promise.resolve(null);
function mySummary(user, saved, runs = null) {
  const s = user?.userStats || {};
  const store = savedStore(saved?.[0]);
  let tracks = null;
  try {
    tracks = saved?.[2] ? JSON.parse(saved[2]) : null;
  } catch {
  }
  if (!tracks && runs?.complete) tracks = trackCounts(runs);
  const known = Number(saved?.[1]) || (runs?.complete ? distinctMaps(runs).length : null);
  const records = [...store.values()].filter((e) => e.rank != null).map(toRecord);
  const ranked = records.length > 0;
  const checked = [...store.values()].filter((e) => e.checked).length;
  return { stats: { level: s.level ?? null, mapsCompleted: known ?? s.mapsCompleted ?? null, bonusesCompleted: tracks ? bonusCount(tracks) : null, stagesCompleted: tracks ? stageCount(tracks) : null, tops: ranked ? Object.fromEntries(TOP_CUTS.map((p) => [p, topCount(records, p)])) : null }, places: ranked ? placeCounts(records) : null, points: ranked ? (() => {
    const trackWr = parseTrackWrs(saved?.[3]);
    const wrs = trackWrCounts(trackWr);
    const boards2 = trackBoards(trackWr);
    const scored = records.map((r) => withTracks(r, store, tracks, wrs, boards2));
    const by = Object.fromEntries(SYSTEMS.map((sys) => [sys, { total: totalPoints(scored, sys) }]));
    return { total: by[SYSTEMS[0]].total, partial: !!known && checked < known, by };
  })() : null };
}
var VS_ONLY_MAX = 500;
async function versus(env, meID, themID, limit, theirs0 = {}, mySaved = null, { kind = "main", meGuest = false, mine0 = {} } = {}) {
  const db = playersDb(env, meGuest ? null : meID);
  const main = kind === "main";
  const [mine, theirs, myBetas, theirBetas, saved, mySavedNow, trackTiers] = await Promise.all([mine0.allPBs || allPBs(meID, limit), theirs0.allPBs || allPBs(themID, limit), main ? mine0.betas || betaRuns(meID, limit, db, meGuest ? GUEST_BETA_SKIP : void 0, { env }).catch(() => null) : null, main ? theirs0.betas || betaRuns(themID, limit, db, GUEST_BETA_SKIP, { env }).catch(() => null) : null, db ? pipeline(db, [["HGETALL", `surf:momentum:${themID}`]]).catch(() => null) : null, mySaved || mySavedRead(db, meID), main ? null : keptTrackTiers(env).catch(() => null)]);
  const myStore = savedStore(mySavedNow?.[0]);
  const theirStore = savedStore(saved?.[0]);
  const a = main ? pbByMap([...mine, ...myBetas || []]) : pbByTrack(mine, VS_KINDS[kind]);
  const b = main ? pbByMap([...theirs, ...theirBetas || []]) : pbByTrack(theirs, VS_KINDS[kind]);
  const idOf = (k) => main ? k : Number(String(k).split("/")[0]);
  const numOf = (k) => main ? 1 : Number(String(k).split("/")[1]);
  const shared = [...a.keys()].filter((k) => b.has(k));
  const byNewestPB = (m) => (x, y) => (Date.parse(m.get(y).createdAt) || 0) - (Date.parse(m.get(x).createdAt) || 0);
  const onlyA = [...a.keys()].filter((k) => !b.has(k)).sort(byNewestPB(a)).slice(0, VS_ONLY_MAX);
  const onlyB = [...b.keys()].filter((k) => !a.has(k)).sort(byNewestPB(b)).slice(0, VS_ONLY_MAX);
  const saved1 = (id) => myStore.get(id) || theirStore.get(id);
  const ids = (keys) => [...new Set(keys.map(idOf))];
  const unsaved = ids([...main ? [] : shared, ...onlyA, ...onlyB]).filter((id) => !saved1(id)?.name || saved1(id)?.tier == null);
  const listed = /* @__PURE__ */ new Map();
  if (unsaved.length) for (const m of await rankedSurfMaps(env, limit).catch(() => null) || []) listed.set(m.id, m);
  const pictured = (id) => myStore.get(id)?.image || theirStore.get(id)?.image || listed.get(id)?.image;
  const named = (id) => saved1(id)?.name || listed.get(id)?.map || trackTiers?.get(id)?.map;
  const names = await mapNames([.../* @__PURE__ */ new Set([...ids(shared).filter((id) => !pictured(id)), ...ids([...onlyA, ...onlyB]).filter((id) => !named(id))])], limit);
  const nameOf = (id) => named(id) || names.get(id)?.name || null;
  const imageOf = (id) => pictured(id) || names.get(id)?.image || null;
  const lbTier = (id, type, num2) => trackTiers?.get(id)?.lb?.find((l) => l[0] === type && l[1] === num2)?.[3] ?? null;
  const mapTier = (id) => saved1(id)?.tier ?? listed.get(id)?.tier ?? lbTier(id, 0, 1);
  const tierOf2 = (k) => {
    const id = idOf(k);
    if (main) return mapTier(id);
    const n = numOf(k);
    if (kind === "bonus") return bonusTier(nameOf(id), n, myStore.get(id)?.bonusTiers?.[n] ?? theirStore.get(id)?.bonusTiers?.[n] ?? lbTier(id, 2, n));
    return lbTier(id, 1, n) ?? mapTier(id);
  };
  const trackOf = (k) => main ? {} : { track: `${kind === "bonus" ? "b" : "s"}${numOf(k)}` };
  const runFor = (k, r, uid) => ({ mapID: idOf(k), trackType: r.trackType ?? 0, trackNum: r.trackNum ?? 1, userID: uid, time: r.time, url: runDownloadUrl(r) });
  const links = await replayLinks(env, shared.flatMap((k) => [runFor(k, a.get(k), meID), runFor(k, b.get(k), themID)]), (r, i) => !meGuest && i % 2 === 0).catch(() => []);
  const replayOf = new Map(shared.map((k, i) => [k, [links[i * 2] || null, links[i * 2 + 1] || null]]));
  const side = (r, e, replay) => ({ time: fmtTime(r.time), rank: main && e && e.time === r.time ? e.rank ?? null : null, total: main && e && e.time === r.time ? e.total ?? null : null, date: Date.parse(r.createdAt) || null, replay });
  let ahead = 0;
  let behind = 0;
  let tied = 0;
  const maps = shared.map((k) => {
    const id = idOf(k);
    const me = a.get(k);
    const them = b.get(k);
    const name = nameOf(id);
    const d = me.time - them.time;
    const who = Math.abs(d) < 5e-4 ? "tie" : d < 0 ? "me" : "them";
    if (who === "me") ahead++;
    else if (who === "them") behind++;
    else tied++;
    return { mapID: id, ...trackOf(k), map: name || `map ${id}`, image: imageOf(id), url: name ? `${MOMENTUM_SITE}/maps/${encodeURIComponent(name)}` : null, tier: tierOf2(k), me: side(me, myStore.get(id), replayOf.get(k)[0]), them: side(them, theirStore.get(id), replayOf.get(k)[1]), diff: Math.round(d * 1e3) / 1e3, pct: Math.round(Math.abs(d) / Math.max(me.time, them.time) * 1e3) / 10, ahead: who };
  });
  const solo = (k, r) => {
    const id = idOf(k);
    return { mapID: id, ...trackOf(k), map: nameOf(id) || `map ${id}`, image: imageOf(id), tier: tierOf2(k), time: fmtTime(r.time), date: Date.parse(r.createdAt) || null };
  };
  return { ...main ? {} : { kind }, shared: shared.length, mine: a.size, theirs: b.size, ahead, behind, tied, maps, onlyMine: onlyA.map((k) => solo(k, a.get(k))), onlyTheirs: onlyB.map((k) => solo(k, b.get(k))), ...main ? { kinds: kindCounts(mine, theirs) } : {} };
}
async function getCompare(env = {}, raw, { step = false, all = false, solo = false, other = "", kind = "main" } = {}) {
  other = step || all || solo ? "" : String(other || "").trim().slice(0, 200);
  kind = VS_KINDS[kind] != null && !step && !all && !solo ? kind : "main";
  if (env.DEMO === "1") return all ? { user: demoCompare(true).user, momentum: demoAll().momentum } : demoCompare(step, { other, kind });
  const limit = limiter(5);
  const [found, found2] = await Promise.all([findMomentumUser(raw, limit), other ? findMomentumUser(other, limit).catch((err) => ({ error: err })) : null]);
  if (found.matches) return { matches: found.matches, total: found.total };
  if (found2?.error) throw new Error(`Second player: ${String(found2.error?.message || found2.error)}`);
  if (found2?.matches) return { matches: found2.matches, total: found2.total, which: "with" };
  let them = found.user;
  const meUser = /^\d+$/.test(env.MOMENTUM_USER_ID || "") ? null : await momentumUser(env, limit);
  const ownerID2 = meUser ? meUser.id : Number(env.MOMENTUM_USER_ID);
  let vsUser = found2?.user || null;
  let swapped = false;
  if (vsUser?.id === ownerID2) vsUser = null;
  else if (vsUser && them.id === ownerID2) {
    them = vsUser;
    vsUser = null;
    swapped = true;
  }
  if (vsUser && vsUser.id === them.id) throw new Error("That's the same player twice: put in two different players.");
  const meID = vsUser ? vsUser.id : ownerID2;
  const meGuest = !!vsUser;
  const self = them.id === meID;
  const themOwner = them.id === ownerID2;
  const genv = { ...env, MOMENTUM_USER_ID: String(them.id), STEAM_ID: "", KSF_STEAM_ID: "" };
  const wrap = (p) => p.catch((err) => ({ error: String(err.message || err).slice(0, 200) }));
  if (all) return { user: publicUser(them), momentum: await wrap(getMomentumAll(genv, { guest: !themOwner })) };
  if (step) return { user: publicUser(them), momentum: await wrap(getMomentum(genv, { step: true, guest: !themOwner, limit })) };
  const two = { ...vsUser ? { vs: publicUser(vsUser) } : {}, ...swapped ? { swapped } : {} };
  if (kind !== "main") {
    const vs2 = self ? null : await wrap(versus(env, meID, them.id, limit, {}, null, { kind, meGuest }));
    return { user: publicUser(them), self, kind, versus: vs2, ...two };
  }
  const db = playersDb(env, ownerID2);
  await movePlayers(env, [them.id, ...meGuest ? [meID] : []].filter((id) => id !== ownerID2));
  const theirPBs = pbsOnce(them.id, limit);
  const shared = { allPBs: theirPBs(), betas: betaRuns(them.id, limit, db, themOwner ? void 0 : GUEST_BETA_SKIP, { env, readPBs: theirPBs }).catch(() => null) };
  shared.allPBs.catch(() => {
  });
  const vsMe = !self && !solo;
  const mySaved = vsMe ? mySavedRead(db, meID) : null;
  const myPBs = pbsOnce(meID, limit);
  const mine0 = vsMe ? { allPBs: myPBs(), betas: betaRuns(meID, limit, db, meGuest ? GUEST_BETA_SKIP : void 0, { env, readPBs: myPBs }).catch(() => null) } : null;
  mine0?.allPBs.catch(() => {
  });
  const meProfile = !vsMe ? null : meGuest ? limit(() => get(`${MOMENTUM_API}/users/${meID}?expand=userStats`)).catch(() => null) : meUser || momentumUser(env, limit).catch(() => null);
  const [momentum, vs, mine] = await Promise.all([wrap(getMomentum(genv, { guest: !themOwner, limit, shared })), vsMe ? wrap(versus(env, meID, them.id, limit, shared, mySaved, { meGuest, mine0 })) : null, vsMe ? Promise.all([meProfile, mySaved, mine0.allPBs.catch(() => null), mine0.betas]).then(([u, saved, pbs, betas]) => mySummary(u, saved, pbs && Object.assign([...pbs, ...betas || []], { complete: !!pbs.complete && !!betas && betas.complete !== false }))).catch(() => null) : null]);
  const late = (await Promise.all([shared.betas, mine0?.betas])).some((b) => b?.late);
  return { user: publicUser(them), self, momentum, versus: vs, ...mine ? { mine } : {}, ...two, ...late ? { late } : {} };
}
var REC_MAPS_KEY = "surf:recommend:maps1";
var REC_MAPS_TTL_S = 6 * 60 * 60;
var recMaps = null;
async function rankedSurfMaps(env, limit) {
  if (recMaps && recMaps.until > Date.now()) return recMaps.maps;
  const db = redis(env);
  const kept = db ? await pipeline(db, [["GET", REC_MAPS_KEY]]).catch(() => null) : null;
  let maps = null;
  let partial = false;
  try {
    maps = kept?.[0] ? JSON.parse(kept[0]) : null;
  } catch {
  }
  if (!Array.isArray(maps)) {
    const url = (skip) => `${MOMENTUM_API}/maps?gamemode=${SURF}&take=50&skip=${skip}&expand=leaderboards,stats`;
    const page = (skip) => limit(() => get(url(skip))).catch(() => limit(() => get(url(skip))));
    const first = await page(0);
    const total = Math.min(first?.totalCount || 0, 3e3);
    const rest = [];
    for (let skip = 50; skip < total; skip += 50) rest.push(page(skip).catch(() => null));
    const pages = [first, ...await Promise.all(rest)];
    partial = pages.some((p) => !p);
    maps = [];
    for (const p of pages) {
      for (const m of p?.data || []) {
        if (!m?.id || !m.name || m.status != null && m.status !== 0) continue;
        const lb = (m.leaderboards || []).find((l) => l.gamemode === SURF && l.trackType === 0 && l.trackNum === 1 && l.style === 0);
        if (!lb || lb.type !== 0 || lb.tier == null) continue;
        maps.push({ id: m.id, map: m.name, image: momentumImage(m, "medium"), url: `${MOMENTUM_SITE}/maps/${encodeURIComponent(m.name)}`, tier: lb.tier, finishers: m.stats?.uniqueCompletions ?? null });
      }
    }
    if (!maps.length) throw new Error("Couldn't load Momentum's map list.");
    if (db && !partial) await pipeline(db, [["SET", REC_MAPS_KEY, JSON.stringify(maps), "EX", String(REC_MAPS_TTL_S)]]).catch(() => {
    });
  }
  recMaps = { maps, until: Date.now() + (partial ? 60 : 10 * 60) * 1e3 };
  return maps;
}
function nextPlace(rank, total) {
  if (!rank || !total || rank <= 1) return null;
  if (rank <= 10) return { rank: rank - 1, label: rank - 1 === 1 ? "wr" : `rank ${rank - 1}` };
  const ends = [10, ...groupEnds(total)];
  const i = ends.findIndex((end) => rank <= end);
  const target = i < 0 ? ends[ends.length - 1] : ends[i - 1];
  if (!target || target >= rank) return null;
  const g = groupOf(target, total);
  return { rank: target, label: target <= 10 ? "top 10" : g };
}
var median = (xs) => {
  const s = xs.filter((x) => typeof x === "number" && isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
function skillOf(done) {
  const n = done.length;
  const byTier2 = {};
  for (const d of done) if (d.tier != null) byTier2[d.tier] = (byTier2[d.tier] || 0) + 1;
  const tiers = Object.keys(byTier2).map(Number);
  if (!tiers.length) return { level: null, hardest: null, completed: n, byTier: byTier2, form: null, strong: false };
  const need = Math.max(Math.min(2, n), Math.ceil(n * 0.05));
  let level = Math.min(...tiers);
  for (let t = Math.max(...tiers); t >= 1; t--) {
    if (done.filter((d) => d.tier >= t).length >= need) {
      level = t;
      break;
    }
  }
  const near = done.filter((d) => d.tier >= level - 1 && d.share != null).map((d) => d.share);
  const form = median(near);
  return { level, hardest: Math.max(...tiers), completed: n, byTier: byTier2, form, strong: form != null && near.length >= 3 && form <= 0.2 };
}
function likelyShare(done, tier) {
  for (const spread of [0, 1, 2]) {
    const xs = done.filter((d) => d.share != null && Math.abs(d.tier - tier) <= spread).map((d) => d.share);
    if (xs.length >= (spread ? 3 : 2)) return median(xs);
  }
  return 0.5;
}
function unfinishedCard(m, done) {
  const share2 = likelyShare(done, m.tier);
  const board = Math.max(1, (m.finishers ?? 0) + 1);
  const rank = Math.min(board, Math.max(11, Math.round(share2 * board)));
  const group = groupOf(rank, board);
  const place = placePoints(m.map, rank, group);
  const status = m.beta ? "beta" : null;
  const placeBy = bySystem((sys) => placePoints(m.map, rank, group, sys, board, { tier: m.tier, status }));
  const finishBy = bySystem((sys) => finishPoints(m.tier, sys, { status }));
  return { mapID: m.id, map: m.map, image: m.image, url: m.url, tier: m.tier, finishers: m.finishers, finish: finishPoints(m.tier), finishBy, likely: { group, rank, total: board, top: Math.round(share2 * 1e3) / 10, points: place, pointsBy: placeBy }, points: finishPoints(m.tier) + place, pointsBy: bySystem((sys) => finishBy[sys] + placeBy[sys]) };
}
var REC_SHOWN = 8;
var levelLow = (level) => level >= 3 ? level - 1 : level;
function pickUnfinished(maps, doneIDs, done, skill) {
  const open = maps.filter((m) => !doneIDs.has(m.id));
  const level = skill.level ?? 1;
  const low = levelLow(level);
  const pop = (a, b) => (b.finishers ?? 0) - (a.finishers ?? 0);
  const card = (m) => unfinishedCard(m, done);
  const pick = (test, order) => open.filter(test).sort(order).slice(0, REC_SHOWN).map(card);
  const up = skill.strong ? 2 : 1;
  return { level: pick((m) => m.tier >= low && m.tier <= level, (a, b) => pop(a, b) || b.tier - a.tier), easier: pick((m) => m.tier < low, (a, b) => b.tier - a.tier || pop(a, b)), harder: pick((m) => m.tier > level && m.tier <= level + up, (a, b) => a.tier - b.tier || pop(a, b)), left: open.length };
}
var placeRuns = /* @__PURE__ */ new Map();
async function runAtRank(mapID, rank, limit) {
  const k = `${mapID}:${rank}`;
  const hit = placeRuns.get(k);
  if (hit && hit.until > Date.now()) return hit.run;
  const d = await limit(() => get(`${MOMENTUM_API}/maps/${mapID}/leaderboard?gamemode=${SURF}&trackType=0&trackNum=1&style=0&take=1&skip=${rank - 1}`));
  const e = d?.data?.[0];
  const run = e && typeof e.time === "number" ? { time: e.time, by: String(e.user?.alias || "").slice(0, 64) || null, byID: e.userID ?? e.user?.id ?? null, rank: e.rank ?? rank } : null;
  if (placeRuns.size > 2e3) placeRuns.clear();
  placeRuns.set(k, { run, until: Date.now() + 10 * 60 * 1e3 });
  return run;
}
var IMPROVE_LOOKED = 24;
async function improvements(store, pbs, limit, max = IMPROVE_LOOKED) {
  const cands = [];
  for (const e of store.values()) {
    const pb = pbs.get(e.mapID);
    if (!pb || !e.rank || !e.total || e.rank === 1 || e.beta || e.lbType === 1 || e.time !== pb.time) continue;
    const next = nextPlace(e.rank, e.total);
    if (!next) continue;
    const name = e.name || `map ${e.mapID}`;
    const gain = placePoints(name, next.rank, groupOf(next.rank, e.total)) - placePoints(name, e.rank, groupOf(e.rank, e.total));
    const gainBy = bySystem((sys) => placePoints(name, next.rank, groupOf(next.rank, e.total), sys, e.total, { tier: e.tier }) - placePoints(name, e.rank, groupOf(e.rank, e.total), sys, e.total, { tier: e.tier }));
    cands.push({ e, next, gain, gainBy, climb: (e.rank - next.rank) / e.rank });
  }
  const seen = /* @__PURE__ */ new Set();
  const take = (list) => list.filter((c) => !seen.has(c.e.mapID) && seen.add(c.e.mapID));
  const picked = [...take([...cands].sort((a, b) => a.climb - b.climb || b.gain - a.gain).slice(0, max / 2)), ...take([...cands].sort((a, b) => b.gain - a.gain || a.climb - b.climb).slice(0, max))].slice(0, max);
  const runs = await Promise.all(picked.map((c) => runAtRank(c.e.mapID, c.next.rank, limit).catch(() => null)));
  const out = [];
  picked.forEach((c, i) => {
    const run = runs[i];
    const e = c.e;
    const beat = run ? toBeat(e.time, run.time) : null;
    if (run && !beat) return;
    const gap = beat?.gap ?? null;
    const group = groupOf(e.rank, e.total);
    out.push({ mapID: e.mapID, map: e.name || `map ${e.mapID}`, image: e.image || null, url: e.name ? `${MOMENTUM_SITE}/maps/${encodeURIComponent(e.name)}` : null, tier: e.tier ?? null, time: fmtTime(e.time), rank: e.rank, total: e.total, top: topShare(e.rank, e.total), group, groupRange: groupRange(group, e.total), target: { rank: c.next.rank, label: c.next.label, time: run ? fmtTime(run.time) : null, by: run?.by || null, byID: run?.byID ?? null }, gap, tied: !!beat?.tied, gapPct: gap != null ? Math.round(gap / e.time * 1e4) / 100 : null, ease: gap != null && e.wr != null && e.time > e.wr ? Math.round(gap / (e.time - e.wr) * 1e3) / 1e3 : null, effort: effortOf(gap, e.time, e.rank, e.total), gain: c.gain, gainBy: c.gainBy });
  });
  const effort = (x) => x.effort == null ? Infinity : x.effort;
  return out.sort((a, b) => effort(a) - effort(b) || b.gain - a.gain);
}
function effortOf(gap, time, rank, total) {
  if (gap == null || !(time > 0) || !rank || !total) return null;
  const top = Math.max(0.5, 100 * rank / total);
  return Math.round(100 * gap / time / Math.sqrt(top) * 1e4) / 1e4;
}
async function recommendBase(env, raw, { step = false, limit }) {
  const found = String(raw || "").trim() ? await findMomentumUser(raw, limit) : { user: await momentumUser(env, limit) };
  if (found.matches) return { matches: found.matches, total: found.total };
  const them = found.user;
  const meID = /^\d+$/.test(env.MOMENTUM_USER_ID || "") ? Number(env.MOMENTUM_USER_ID) : (await momentumUser(env, limit).catch(() => null))?.id;
  const self = meID != null && them.id === meID;
  const genv = { ...env, MOMENTUM_USER_ID: String(them.id), STEAM_ID: "", KSF_STEAM_ID: "" };
  const db = redis(env);
  const readPBs = pbsOnce(them.id, limit);
  const shared = { allPBs: readPBs(), betas: betaRuns(them.id, limit, db, self ? void 0 : GUEST_BETA_SKIP, { env, readPBs }).catch(() => null) };
  shared.allPBs.catch(() => {
  });
  const [m, maps, full] = await Promise.all([getMomentum(genv, { step, guest: !self, limit, shared, withStore: true }), rankedSurfMaps(env, limit), shared.allPBs]);
  const store = m.store || /* @__PURE__ */ new Map();
  const pbs = pbByMap([...full || [], ...await shared.betas || []]);
  const tierOfMap = new Map(maps.map((x) => [x.id, x.tier]));
  const done = [...pbs.keys()].map((id) => {
    const e = store.get(id);
    const tier = e?.tier ?? tierOfMap.get(id) ?? null;
    const share2 = e && e.rank && e.total && e.time === pbs.get(id).time ? e.rank / e.total : null;
    return { tier: tier == null ? null : Number(tier), share: share2 };
  });
  const skill = skillOf(done.filter((d) => d.tier != null));
  skill.completed = pbs.size;
  if (skill.form != null) skill.form = Math.round(skill.form * 1e3) / 10;
  return { them, self, m, maps, store, pbs, done: done.filter((d) => d.tier != null), skill };
}
async function getRecommend(env = {}, raw, { step = false } = {}) {
  if (env.DEMO === "1") return demoRecommend();
  const limit = limiter(5);
  const b = await recommendBase(env, raw, { step, limit });
  if (b.matches) return b;
  const { them, self, m, maps, store, pbs, done, skill } = b;
  const [improve, betas] = await Promise.all([improvements(store, pbs, limit, m.pending > 0 ? 12 : IMPROVE_LOOKED), betaSurfMaps(env, limit).catch(() => [])]);
  const doneIDs = new Set(pbs.keys());
  const mmNew = mmUnfinished(maps, doneIDs, done, skill);
  const betaMaps = betaRecMaps(betas);
  mmNew.beta = mmBeta(await countedNow(betaMaps, mmBeta(betaMaps, doneIDs, done, skill), limit), doneIDs, done, skill);
  const mm2New = mmUnfinished(maps, doneIDs, done, skill, "mm2");
  return { user: publicUser(them), self, skill, improve: improve.slice(0, 12), next: pickUnfinished(maps, new Set(pbs.keys()), done, skill), mmNew, mm2New, pending: m.pending || 0, ranked: m.bestFrom ?? null, of: m.bestOf ?? null };
}
var mmAt = (map, rank, total, sys = "mm", of = {}) => placePoints(map, rank, groupOf(rank, total), sys, total, of);
var MM_NEW_KEPT = 30;
function mmUnfinished(maps, doneIDs, done, skill, sys = "mm") {
  const level = skill.level ?? 1;
  const up = level + (skill.strong ? 2 : 1);
  const pick = (test) => maps.filter((m) => !doneIDs.has(m.id) && test(m.tier)).map((m) => unfinishedCard(m, done)).sort((a, b) => b.pointsBy[sys] - a.pointsBy[sys] || a.tier - b.tier).slice(0, MM_NEW_KEPT);
  return { level: pick((t) => t <= level), harder: pick((t) => t > level && t <= up) };
}
function betaRecMaps(betas) {
  const out = [];
  for (const x of betas || []) {
    const main = (x?.lb || []).find(([type, num2]) => type === 0 && num2 === 1);
    if (!main || main[3] == null || x.finishers == null || !x.map) continue;
    out.push({ id: x.id, map: x.map, image: x.image || null, url: `${MOMENTUM_SITE}/maps/${encodeURIComponent(x.map)}`, tier: main[3], finishers: x.finishers, beta: true });
  }
  return out;
}
function mmBeta(betaMaps, doneIDs, done, skill) {
  const up = (skill.level ?? 1) + (skill.strong ? 2 : 1);
  return betaMaps.filter((m) => !doneIDs.has(m.id) && m.tier <= up).map((m) => ({ ...unfinishedCard(m, done), status: "beta" })).sort((a, b) => b.pointsBy.mm - a.pointsBy.mm || a.tier - b.tier || (b.finishers ?? 0) - (a.finishers ?? 0)).slice(0, MM_NEW_KEPT);
}
var BETA_COUNTED = 12;
var betaCounts = /* @__PURE__ */ new Map();
async function countedNow(maps, picked, limit) {
  const now = Date.now();
  await Promise.all(picked.slice(0, BETA_COUNTED).map(async ({ mapID }) => {
    if (betaCounts.get(mapID)?.until > now) return;
    const d = await limit(() => get(`${MOMENTUM_API}/maps/${mapID}/leaderboard?gamemode=${SURF}&trackType=0&trackNum=1&style=0&take=1`)).catch(() => null);
    if (Number.isInteger(d?.totalCount)) betaCounts.set(mapID, { n: d.totalCount, until: now + 10 * 60 * 1e3 });
  }));
  return maps.map((m) => betaCounts.has(m.id) ? { ...m, finishers: betaCounts.get(m.id).n } : m);
}
var CLIMB_WINDOW = 100;
var aboveRuns = /* @__PURE__ */ new Map();
async function runsAbove(mapID, rank, limit) {
  const k = `${mapID}:${rank}`;
  const hit = aboveRuns.get(k);
  if (hit && hit.until > Date.now()) return hit.runs;
  const take = Math.min(CLIMB_WINDOW, rank - 1);
  const skip = rank - 1 - take;
  const d = await limit(() => get(`${MOMENTUM_API}/maps/${mapID}/leaderboard?gamemode=${SURF}&trackType=0&trackNum=1&style=0&take=${take}&skip=${skip}`));
  if (!Array.isArray(d?.data)) throw new Error("no leaderboard");
  const runs = d.data.filter((e) => typeof e?.time === "number").map((e, i) => ({ rank: e.rank ?? skip + i + 1, time: e.time, by: String(e.user?.alias || "").slice(0, 64) || null, byID: e.userID ?? e.user?.id ?? null })).sort((a, b) => a.rank - b.rank);
  if (aboveRuns.size > 500) aboveRuns.clear();
  aboveRuns.set(k, { runs, until: Date.now() + 10 * 60 * 1e3 });
  return runs;
}
var CLIMB_CUTS = [0.5, 1, 2, 5];
function climbSteps(map, time, rank, total, runs, sys = "mm", of = {}) {
  const now = mmAt(map, rank, total, sys, of);
  return CLIMB_CUTS.map((cut) => {
    const most = time * cut / 100;
    const run = runs.find((r) => r.rank < rank && toBeat(time, r.time) && toBeat(time, r.time).gap <= most);
    if (!run) return null;
    const beat = toBeat(time, run.time);
    const more = run === runs[0] && run.rank > 1;
    return { cut, rank: run.rank, gap: beat.gap, gain: mmAt(map, run.rank, total, sys, of) - now, more, time: fmtTime(run.time), by: run.by, byID: run.byID };
  });
}
var CLIMB_LOOKED = 30;
var climbMem = /* @__PURE__ */ new Map();
async function getMomentumClimb(env = {}, raw, sys = "mm") {
  if (env.DEMO === "1") return demoClimb(sys);
  const limit = limiter(5);
  const b = await recommendBase(env, raw, { limit });
  if (b.matches) return b;
  const { them, m, store, pbs } = b;
  const hit = climbMem.get(`${sys}:${them.id}`);
  if (hit && hit.until > Date.now() && !(m.pending > 0)) return hit.out;
  const cands = [];
  for (const e of store.values()) {
    const pb = pbs.get(e.mapID);
    if (!pb || !e.rank || !e.total || e.rank === 1 || e.time !== pb.time) continue;
    const name = e.name || `map ${e.mapID}`;
    const of = { tier: e.tier ?? null, status: boardOf(e) };
    const reach = Math.max(1, Math.min(e.rank - 10, Math.floor(e.rank * 0.7)));
    cands.push({ e, name, of, potential: mmAt(name, reach, e.total, sys, of) - mmAt(name, e.rank, e.total, sys, of) });
  }
  const picked = cands.filter((c) => c.potential > 0).sort((a, b2) => b2.potential - a.potential).slice(0, CLIMB_LOOKED);
  const windows = await Promise.all(picked.map((c) => runsAbove(c.e.mapID, c.e.rank, limit).catch(() => null)));
  const climb = [];
  picked.forEach(({ e, name, of }, i) => {
    if (!windows[i]) return;
    const steps = climbSteps(name, e.time, e.rank, e.total, windows[i], sys, of);
    if (!steps.some((x) => x && x.gain > 0)) return;
    climb.push({ mapID: e.mapID, map: name, image: e.image || null, url: e.name ? `${MOMENTUM_SITE}/maps/${encodeURIComponent(e.name)}` : null, tier: e.tier ?? null, status: e.lbType === 1 ? "unranked" : e.beta ? "beta" : null, time: fmtTime(e.time), rank: e.rank, total: e.total, points: mmAt(name, e.rank, e.total, sys, of), steps });
  });
  const out = { user: publicUser(them), cuts: CLIMB_CUTS, climb, looked: picked.length, pending: m.pending || 0 };
  if (!(m.pending > 0)) {
    if (climbMem.size > 200) climbMem.clear();
    climbMem.set(`${sys}:${them.id}`, { out, until: Date.now() + 10 * 60 * 1e3 });
  }
  return out;
}
var ownerMem = null;
async function ownerID(env, limit) {
  if (/^\d+$/.test(env.MOMENTUM_USER_ID || "")) return Number(env.MOMENTUM_USER_ID);
  if (ownerMem && ownerMem.steam === env.STEAM_ID) return ownerMem.id;
  const { id } = await momentumUser(env, limit);
  ownerMem = { steam: env.STEAM_ID, id };
  return id;
}
var parseSaved = (v) => {
  try {
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
};
var RECENT_MAX = 10;
var RECENT_PBS = 5;
var RECENT_RANK_DAYS = 30;
var RECENT_RANKS = 12;
var recentMem = /* @__PURE__ */ new Map();
var recentRanks = /* @__PURE__ */ new Map();
var recentRank = (k) => {
  const hit = recentRanks.get(k);
  return hit && hit.until > Date.now() ? hit.rank : null;
};
async function newestPBs(id, limit) {
  const hit = recentMem.get(id);
  if (hit && hit.until > Date.now()) return hit.runs;
  const d = await limit(() => get(`${MOMENTUM_API}/runs?userID=${id}&isPB=true&gamemode=${SURF}&trackType=0&style=0&take=${RECENT_PBS}&expand=map`));
  const runs = (d?.data || []).filter((r) => isSurfMain(r) && typeof r.time === "number" && r.map?.name).map((r) => ({ mapID: r.mapID, map: String(r.map.name).slice(0, 64), image: momentumImage(r.map, "medium"), beta: r.map.status != null && r.map.status !== 0, time: r.time, date: Date.parse(r.createdAt) || null })).sort((a, b) => (b.date || 0) - (a.date || 0));
  if (recentMem.size > 500) recentMem.clear();
  recentMem.set(id, { runs, until: Date.now() + 5 * 60 * 1e3 });
  return runs;
}
async function getRecent(env = {}, raw, { vs = null } = {}) {
  const ids = [...new Set(String(raw || "").split(",").map((s) => s.trim()).filter((s) => /^\d{1,9}$/.test(s)).map(Number))].slice(0, RECENT_MAX);
  const vsID = /^\d{1,9}$/.test(String(vs ?? "")) ? Number(vs) : null;
  if (!ids.length) return { players: [], vs: null };
  if (env.DEMO === "1") return demoRecent(ids, vsID);
  const limit = limiter(5);
  const db = await ranksDb(env, limit, [...ids, vsID]);
  const [lists, against] = await Promise.all([Promise.all(ids.map((id) => newestPBs(id, limit).catch(() => null))), vsID ?? (db ? ownerID(env, limit).catch(() => null) : null)]);
  const maps = [...new Set(lists.flatMap((l) => (l || []).map((r) => String(r.mapID))))];
  const asks = ids.map((id, i) => lists[i]?.length ? ["HMGET", `surf:momentum:${id}`, ...lists[i].map((r) => String(r.mapID))] : null);
  const vsAsk = against != null && maps.length ? ["HMGET", `surf:momentum:${against}`, ...maps] : null;
  const cmds = [...asks.filter(Boolean), ...vsAsk ? [vsAsk] : []];
  const res = db && cmds.length ? await pipeline(db, cmds).catch(() => null) : null;
  let at = 0;
  const savedOf = asks.map((c) => c ? (res?.[at++] || []).map(parseSaved) : []);
  const theirs = new Map(vsAsk ? maps.map((m, i) => [Number(m), parseSaved(res?.[at]?.[i])]) : []);
  const rows = ids.map((id, i) => (lists[i] || []).map((r, k) => {
    const e = savedOf[i][k];
    const same = e && e.time === r.time && e.rank != null;
    const b = theirs.get(r.mapID);
    const diff = id !== against && typeof b?.time === "number" ? Math.round((b.time - r.time) * 1e3) / 1e3 : null;
    return { mapID: r.mapID, map: r.map, image: r.image, status: r.beta ? "beta" : null, tier: e?.tier ?? null, time: fmtTime(r.time), date: r.date, rank: same ? e.rank : recentRank(`${id}:${r.mapID}:${r.time}`), total: same ? e.total ?? null : null, vs: diff != null ? { time: fmtTime(b.time), diff } : null, _who: id, _time: r.time };
  }));
  const since = Date.now() - RECENT_RANK_DAYS * DAY2;
  const todo = rows.flat().filter((x) => x.rank == null && x.date >= since).sort((a, b) => b.date - a.date).slice(0, RECENT_RANKS);
  await Promise.all(todo.map((x) => limit(() => get(`${MOMENTUM_API}/maps/${x.mapID}/leaderboard?gamemode=${SURF}&trackType=0&trackNum=1&style=0&userIDs=${x._who}`)).then((d) => {
    const e = d?.data?.[0];
    if (!e || typeof e.rank !== "number" || Math.abs(e.time - x._time) > 5e-4) return;
    x.rank = e.rank;
    if (recentRanks.size > 2e3) recentRanks.clear();
    recentRanks.set(`${x._who}:${x.mapID}:${x._time}`, { rank: e.rank, until: Date.now() + 30 * 60 * 1e3 });
  }).catch(() => {
  })));
  return { players: ids.map((id, i) => ({ id, pbs: lists[i] ? rows[i].map(({ _who, _time, ...x }) => x) : null })), vs: against == null ? null : vsID != null ? "you" : "me" };
}
function toBeat(mine, theirs) {
  const d = mine - theirs;
  if (!(d > -5e-4)) return null;
  return { gap: Math.max(1e-3, Math.round(d * 1e3) / 1e3), tied: d < 5e-4 };
}
var CLOSE_LOOKED = 12;
var CLOSE_SHOWN = 5;
async function getCloseCalls(env = {}, { user = null } = {}) {
  if (user != null && !/^\d{1,9}$/.test(String(user))) throw new Error("Bad user id.");
  if (env.DEMO === "1") return { maps: demoRecommend().improve.slice(0, CLOSE_SHOWN), saving: true };
  const limit = limiter(4);
  const db = await ranksDb(env, limit, [user]);
  if (!db) return { maps: [], saving: false };
  const saved = await pipeline(db, [["HGETALL", `surf:momentum:${user != null ? Number(user) : await ownerID(env, limit)}`]]);
  const store = savedStore(saved?.[0]);
  const pbs = new Map([...store.values()].filter((e) => typeof e.time === "number").map((e) => [e.mapID, e]));
  const maps = await improvements(store, pbs, limit, CLOSE_LOOKED);
  return { maps: maps.slice(0, CLOSE_SHOWN), saving: true };
}
var GOALS_MAX = 6;
var GOAL_PLACES = ["wr", "top10", "g1", "g2", "g3", "g4", "g5", "g6"];
var goalLabel = (place) => place === "top10" ? "top 10" : place;
function goalRank(place, total) {
  if (place === "wr") return 1;
  if (place === "top10") return Math.min(10, total);
  return groupEnds(total)[Number(place.slice(1)) - 1];
}
async function goalOf(place, info, pb, total, wrS, at) {
  const out = { mapID: info.id, map: info.name, tier: info.tier ?? null, total: total ?? null, wr: wrS != null ? fmtTime(wrS) : null, pb: pb ? { time: fmtTime(pb.secs), secs: round(pb.secs, 3), rank: pb.rank, group: groupOf(pb.rank, total) } : null };
  if (!place || !total) return out;
  const rank = goalRank(place, total);
  const done = !!pb && pb.rank <= rank;
  const run = done ? null : rank === 1 && wrS != null ? { time: wrS, by: null } : await at(rank);
  const now = pb ? placePoints(info.name, pb.rank, groupOf(pb.rank, total)) : -finishPoints(info.tier);
  const nowBy = bySystem((sys) => pb ? placePoints(info.name, pb.rank, groupOf(pb.rank, total), sys, total, info) : -finishPoints(info.tier, sys, info));
  return { ...out, target: { place, label: goalLabel(place), rank, time: run ? fmtTime(run.time) : null, secs: run ? round(run.time, 3) : null, by: run?.by || null }, done, gain: Math.max(0, placePoints(info.name, rank, groupOf(rank, total)) - now), gainBy: bySystem((sys) => Math.max(0, placePoints(info.name, rank, groupOf(rank, total), sys, total, info) - nowBy[sys])) };
}
async function getGoals(env = {}, raw, { user = null } = {}) {
  if (user && !/^\d{1,9}$/.test(String(user))) throw new Error("Bad user id.");
  const items = [...new Set(String(raw || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean))].map((key) => {
    const [map, place = ""] = key.split(":");
    return { key, map, place };
  }).filter((x) => /^[a-z0-9_.-]{1,64}$/.test(x.map) && (!x.place || GOAL_PLACES.includes(x.place))).slice(0, GOALS_MAX);
  if (!items.length) return { goals: {} };
  if (env.DEMO === "1") return demoGoals(items);
  const limit = limiter(4);
  const db = await ranksDb(env, limit, [user ? Number(user) : null]);
  const uid = user ? Number(user) : await ownerID(env, limit);
  const listed = recMaps && recMaps.until > Date.now() ? recMaps.maps : [];
  const findMap = async (n) => {
    try {
      const m = await limit(() => get(`${MOMENTUM_API}/maps/${encodeURIComponent(n)}?expand=leaderboards`));
      return m?.id && m.name && (m.leaderboards || []).some((l) => l.gamemode === SURF) ? { id: m.id, name: m.name, tier: trackTier(m, SURF, 0, 1).tier, status: boardOf({ beta: m.status != null && m.status !== 0, lbType: m.leaderboards.find((l) => l.gamemode === SURF && l.trackType === 0 && l.trackNum === 1 && l.style === 0)?.type }) } : null;
    } catch (err) {
      if (err?.status === 404) return null;
      throw err;
    }
  };
  const names = [...new Set(items.map((x) => x.map))];
  const known = /* @__PURE__ */ new Map();
  await Promise.all(names.map(async (n) => {
    const id = /^\d+$/.test(n) ? Number(n) : null;
    const hit = listed.find((m) => id != null ? m.id === id : m.map.toLowerCase() === n || m.map.toLowerCase() === toMomentum(n.startsWith("surf_") ? n : `surf_${n}`));
    if (hit) return known.set(n, { id: hit.id, name: hit.map, tier: hit.tier });
    if (id != null) return known.set(n, { id, name: null, tier: null });
    known.set(n, await byAnyName(findMap, n));
  }));
  const ids = [...new Set([...known.values()].filter(Boolean).map((m) => m.id))];
  const res = db && ids.length ? await pipeline(db, [["HMGET", `surf:momentum:${uid}`, ...ids.map(String)]]).catch(() => null) : null;
  const saved = new Map(ids.map((id, i) => [id, parseSaved(res?.[0]?.[i])]));
  const lb = (id) => `${MOMENTUM_API}/maps/${id}/leaderboard?gamemode=${SURF}&trackType=0&trackNum=1&style=0`;
  const perMap = /* @__PURE__ */ new Map();
  const mapState = (info) => {
    if (!perMap.has(info.id)) {
      perMap.set(info.id, (async () => {
        const e = saved.get(info.id);
        const board = e && e.total && e.checked && Date.now() - e.checked < RANK_STALE_MS ? { total: e.total, wr: e.wr ?? null } : null;
        const [m, mine, top] = await Promise.all([info.name ? info : e?.name ? { id: info.id, name: e.name, tier: e.tier ?? null, status: boardOf(e) } : findMap(String(info.id)), limit(() => get(`${lb(info.id)}&userIDs=${uid}`)).then((d) => d?.data?.[0] || null), board || limit(() => get(`${lb(info.id)}&take=1`)).then((d) => ({ total: d?.totalCount ?? null, wr: d?.data?.[0]?.time ?? null }))]);
        if (!m) return null;
        const pb = mine && typeof mine.time === "number" && mine.rank ? { secs: mine.time, rank: mine.rank } : null;
        return { info: m, pb, total: Math.max(top.total || 0, pb?.rank || 0) || null, wr: top.wr };
      })());
    }
    return perMap.get(info.id);
  };
  const goals = {};
  await Promise.all(items.map(async (x) => {
    const info = known.get(x.map);
    if (!info) return void (goals[x.key] = { missing: true });
    try {
      const s = await mapState(info);
      if (!s) return void (goals[x.key] = { missing: true });
      goals[x.key] = await goalOf(x.place, s.info, s.pb, s.total, s.wr, (rank) => runAtRank(s.info.id, rank, limit));
    } catch {
      goals[x.key] = { error: true };
    }
  }));
  return { goals };
}
var COMP_MAPS_KEY = "surf:completion:maps1";
var COMP_MAPS_TTL_S = 6 * 60 * 60;
var compMaps = null;
async function completionMaps(env, limit) {
  if (compMaps && compMaps.until > Date.now()) return compMaps.maps;
  const db = redis(env);
  const kept = db ? await pipeline(db, [["GET", COMP_MAPS_KEY]]).catch(() => null) : null;
  let maps = null;
  try {
    maps = kept?.[0] ? JSON.parse(kept[0]) : null;
  } catch {
  }
  let partial = false;
  if (!Array.isArray(maps)) {
    const url = (skip) => `${MOMENTUM_API}/maps?gamemode=${SURF}&take=50&skip=${skip}&expand=leaderboards`;
    const page = (skip) => limit(() => get(url(skip))).catch(() => limit(() => get(url(skip))));
    const first = await page(0);
    const total = Math.min(first?.totalCount || 0, 3e3);
    const rest = [];
    for (let skip = 50; skip < total; skip += 50) rest.push(page(skip).catch(() => null));
    const pages = [first, ...await Promise.all(rest)];
    partial = pages.some((p) => !p);
    const seen = /* @__PURE__ */ new Set();
    maps = [];
    for (const p of pages) {
      for (const m of p?.data || []) {
        if (!m?.id || !m.name || seen.has(m.id) || m.status != null && m.status !== 0) continue;
        seen.add(m.id);
        const lb = [];
        for (const l of m.leaderboards || []) {
          if (l.gamemode !== SURF || l.style !== 0 || l.type !== 0 && l.type !== 1) continue;
          if (![0, 1, 2].includes(l.trackType)) continue;
          lb.push([l.trackType, l.trackNum, l.type, typeof l.tier === "number" ? l.tier : null]);
        }
        if (lb.length) maps.push({ id: m.id, map: m.name, lb });
      }
    }
    if (!maps.length) throw new Error("Couldn't load Momentum's map list.");
    maps.sort((a, b) => a.map.localeCompare(b.map));
    if (db && !partial) await pipeline(db, [["SET", COMP_MAPS_KEY, JSON.stringify(maps), "EX", String(COMP_MAPS_TTL_S)]]).catch(() => {
    });
  }
  compMaps = { maps, until: Date.now() + (partial ? 60 : 10 * 60) * 1e3 };
  return maps;
}
var BETA_KEY = "surf:completion:beta1";
var BETA_TTL_MS = 6 * 60 * 60 * 1e3;
var BETA_HIDDEN_LOOKS = 30;
var BETA_KNOWN_LOOKS = 40;
var BETA_NEW_GAP = 30;
var betaMem = null;
var isSurfSubmission = (m) => (m?.submission?.suggestions || []).some((x) => x.gamemode === SURF && x.trackType === 0) || /^surf_/i.test(m?.name || "");
function betaEntry(m) {
  const lb = [];
  for (const l of m.leaderboards || []) {
    if (l.gamemode !== SURF || l.style !== 0 || ![0, 1, 2].includes(l.trackType) || l.type === 2) continue;
    lb.push([l.trackType, l.trackNum, 3, trackTier(m, SURF, l.trackType, l.trackNum).tier]);
  }
  return lb.length ? { id: m.id, map: m.name, lb, finishers: m.stats?.uniqueCompletions ?? null, image: momentumImage(m, "medium") } : null;
}
var betaOld = (x) => !x || !("finishers" in x);
async function betaSurfMaps(env, limit) {
  if (betaMem && betaMem.until > Date.now()) return betaMem.maps;
  const db = redis(env);
  const kept = db ? await pipeline(db, [["GET", BETA_KEY]]).catch(() => null) : null;
  let state = null;
  try {
    state = kept?.[0] ? JSON.parse(kept[0]) : null;
  } catch {
  }
  if (state?.maps && state.until > Date.now() && !state.maps.some(betaOld)) {
    betaMem = { maps: state.maps, until: Math.min(state.until, Date.now() + 10 * 60 * 1e3) };
    return state.maps;
  }
  const from = state && state.scannedTo >= surf_beta_seed_default.scannedTo ? state : { ...surf_beta_seed_default, maps: [], cursor: 0 };
  const known = new Set(from.beta);
  const hidden = [...from.hidden];
  const cursor = (from.cursor || 0) % Math.max(1, hidden.length);
  const turn = hidden.slice(cursor, cursor + BETA_HIDDEN_LOOKS);
  const before = new Map((state?.maps || []).map((x) => [x.id, x]));
  const betaList = [...known];
  const betaCursor = (from.betaCursor || 0) % Math.max(1, betaList.length);
  const again = /* @__PURE__ */ new Set([...betaList.filter((id) => betaOld(before.get(id))), ...[...betaList, ...betaList].slice(betaCursor, betaCursor + Math.min(BETA_KNOWN_LOOKS, betaList.length))]);
  const look = (id) => limit(() => get(`${MOMENTUM_API}/maps/${id}?expand=leaderboards,submission,stats`)).then((m) => ({ id, m }), (err) => ({ id, status: err?.status || 0 }));
  const results = await Promise.all([.../* @__PURE__ */ new Set([...again, ...turn])].map(look));
  let scannedTo = from.scannedTo;
  let missing = 0;
  for (let id = scannedTo + 1; missing < BETA_NEW_GAP && id <= from.scannedTo + 300; id += 10) {
    const batch = await Promise.all(Array.from({ length: 10 }, (_, i) => look(id + i)));
    results.push(...batch);
    for (const r of batch) {
      if (r.m || r.status === 403) {
        scannedTo = r.id;
        missing = 0;
      } else if (r.status === 404) missing++;
      else {
        missing = BETA_NEW_GAP;
        break;
      }
    }
  }
  const beta = /* @__PURE__ */ new Set();
  const hid = new Set(hidden);
  const maps = [];
  let partial = false;
  for (const id of known) {
    if (again.has(id)) continue;
    beta.add(id);
    maps.push(before.get(id));
  }
  const looked = /* @__PURE__ */ new Map();
  for (const r of results) if (!looked.get(r.id)?.m) looked.set(r.id, r);
  for (const r of looked.values()) {
    if (r.m) {
      hid.delete(r.id);
      if (r.m.status !== 0 && isSurfSubmission(r.m)) {
        beta.add(r.id);
        const e = betaEntry(r.m);
        if (e) maps.push(e);
      }
    } else if (r.status === 403) hid.add(r.id);
    else if (r.status === 404) hid.delete(r.id);
    else if (known.has(r.id)) {
      partial = true;
      beta.add(r.id);
      if (before.has(r.id)) maps.push(before.get(r.id));
    }
  }
  const until = Date.now() + (partial ? 10 * 60 * 1e3 : BETA_TTL_MS);
  const next = { maps, beta: [...beta], hidden: [...hid], scannedTo, cursor: cursor + turn.length, betaCursor: betaCursor + BETA_KNOWN_LOOKS, until };
  if (db) await pipeline(db, [["SET", BETA_KEY, JSON.stringify(next), "EX", String(30 * 24 * 60 * 60)]]).catch(() => {
  });
  betaMem = { maps, until: Math.min(until, Date.now() + 10 * 60 * 1e3) };
  return maps;
}
var COMP_MAX_RUNS = 6e3;
async function surfPBKeys(userID, limit) {
  const url = (skip) => `${MOMENTUM_API}/runs?userID=${userID}&isPB=true&gamemode=${SURF}&style=0&take=100&skip=${skip}`;
  const first = await limit(() => get(url(0)));
  const total = Math.min(first?.totalCount || 0, COMP_MAX_RUNS);
  const rest = [];
  for (let skip = 100; skip < total; skip += 100) rest.push(limit(() => get(url(skip))));
  const out = /* @__PURE__ */ new Set();
  for (const p of [first, ...await Promise.all(rest)]) {
    for (const r of p?.data || []) {
      if (r.gamemode === SURF && r.style === 0) out.add(`${r.mapID}:${r.trackType}:${r.trackNum}`);
    }
  }
  out.complete = (first?.totalCount || 0) <= COMP_MAX_RUNS;
  return out;
}
var COMP_BETA_SKIP = 3e3;
var COMP_BETA_TTL_S = 30 * 60;
async function betaPBKeys(env, userID, betaIDs, limit) {
  const out = /* @__PURE__ */ new Set();
  if (!betaIDs.size) return out;
  const db = redis(env);
  const key = `surf:completion:betapbs:${userID}`;
  if (db) {
    const kept = await pipeline(db, [["GET", key]]).catch(() => null);
    try {
      const v = kept?.[0] ? JSON.parse(kept[0]) : null;
      if (Array.isArray(v)) return new Set(v);
    } catch {
    }
  }
  const played = /* @__PURE__ */ new Set();
  let partial = false;
  const failed = () => {
    partial = true;
    return null;
  };
  const feeds = await Promise.all(PB_TYPES.map(async (type) => {
    const first = await limit(() => get(pbFeedUrl(userID, type)));
    const total = Math.min(first?.totalCount || 0, COMP_BETA_SKIP);
    const rest = [];
    for (let skip = 100; skip < total; skip += 100) rest.push(limit(() => get(pbFeedUrl(userID, type, skip))).catch(failed));
    return [first, ...await Promise.all(rest)];
  }));
  for (const p of feeds.flat()) {
    for (const a of p?.data || []) if (isPbActivity(a) && betaIDs.has(a.data)) played.add(a.data);
  }
  await Promise.all([...played].map((mapID) => limit(() => get(`${MOMENTUM_API}/runs?userID=${userID}&mapID=${mapID}&isPB=true&gamemode=${SURF}&style=0&take=100`)).then((p) => {
    for (const r of p?.data || []) if (r.gamemode === SURF && r.style === 0) out.add(`${r.mapID}:${r.trackType}:${r.trackNum}`);
  }, failed)));
  if (db && !partial) await pipeline(db, [["SET", key, JSON.stringify([...out]), "EX", String(COMP_BETA_TTL_S)]]).catch(() => {
  });
  return out;
}
async function getCompletion(env = {}, raw = "") {
  if (env.DEMO === "1") return demoCompletion(String(raw || "").trim());
  const limit = limiter(5, 80);
  const mine = !String(raw || "").trim();
  let them;
  if (mine) them = await momentumUser(env, limit);
  else {
    const found = await findMomentumUser(raw, limit);
    if (found.matches) return { matches: found.matches, total: found.total };
    them = found.user;
  }
  const meID = /^\d+$/.test(env.MOMENTUM_USER_ID || "") ? Number(env.MOMENTUM_USER_ID) : mine ? them.id : (await momentumUser(env, limit).catch(() => null))?.id;
  const [approved, beta, done] = await Promise.all([completionMaps(env, limit), betaSurfMaps(env, limit).catch(() => []), surfPBKeys(them.id, limit)]);
  const ids = new Set(approved.map((m) => m.id));
  const betaIDs = new Set(beta.map((m) => m.id).filter((id) => !ids.has(id)));
  for (const k of await betaPBKeys(env, them.id, betaIDs, limit).catch(() => [])) done.add(k);
  const maps = [...approved, ...beta.filter((m) => !ids.has(m.id))].sort((a, b) => a.map.localeCompare(b.map));
  const flag = (b) => b ? 1 : 0;
  const kind = (type) => type === 3 ? 2 : type === 1 ? 1 : 0;
  return { user: publicUser(them), self: meID != null && them.id === meID, complete: done.complete, maps: maps.map((m) => {
    const has = (t, n) => flag(done.has(`${m.id}:${t}:${n}`));
    const main = m.lb.find((l) => l[0] === 0 && l[1] === 1);
    const of = (type) => main ? kind(main[2]) : kind(type);
    return { map: m.map, main: main ? [main[3], kind(main[2]), has(0, 1)] : null, stages: m.lb.filter((l) => l[0] === 1).sort((a, b) => a[1] - b[1]).map((l) => [of(l[2]), has(1, l[1])]), bonus: m.lb.filter((l) => l[0] === 2).sort((a, b) => a[1] - b[1]).map((l) => [l[1], bonusTier(m.map, l[1], l[3]), of(l[2]), has(2, l[1]), bonusLetter(m.map, l[1], l[3])]) };
  }) };
}
function demoCompletion(raw = "") {
  const maps = [];
  for (let i = 0; i < 120; i++) {
    const tier = 1 + (i % 10 < 4 ? i % 3 : i % 10);
    const done = i * 7 % 10 < 10 - tier;
    const kind = i % 40 === 7 ? 1 : i % 15 === 4 ? 2 : 0;
    maps.push({ map: `surf_demo_${String(i + 1).padStart(3, "0")}_${["long_map_name_here", "x", "classic"][i % 3]}`, main: [tier, kind, flag(done)], stages: Array.from({ length: i % 4 === 0 ? 0 : 2 + i % 5 }, (_, k) => [kind, flag(done && k < 3)]), bonus: Array.from({ length: i % 3 }, (_, k) => [k + 1, i % 9 === 0 ? null : Math.min(10, tier + k), i % 5 === 0 ? 1 : kind, flag(done && k === 0 && i % 2 === 0), letterOf("", k + 1, i % 9 === 0 ? null : tier + k)]) });
  }
  return { user: { id: 0, alias: raw ? "demo friend" : "demo surfer", avatar: null, country: null, url: null }, self: !raw, complete: true, maps };
  function flag(b) {
    return b ? 1 : 0;
  }
}
function demoRecommend() {
  const pic = null;
  const u = (n) => `${MOMENTUM_SITE}/maps/${n}`;
  const imp = (map, tier, rank, total, gap) => {
    const range = groupRange(groupOf(rank, total), total);
    const trank = range ? range[0] - 1 : rank - 1;
    const label = groupOf(trank, total);
    const gainBy = bySystem((sys) => Math.max(0, placePoints(map, trank, groupOf(trank, total), sys, total, { tier }) - placePoints(map, rank, groupOf(rank, total), sys, total, { tier })));
    return { mapID: map.length, map, image: pic, url: u(map), tier, time: "1:02.345", rank, total, top: topShare(rank, total), group: groupOf(rank, total), groupRange: groupRange(groupOf(rank, total), total), target: { rank: trank, label, time: "1:01.900", by: "someone", byID: 1 }, gap, gapPct: Math.round(gap / 62.345 * 1e4) / 100, ease: Math.round(gap * 100) / 1e3, effort: effortOf(gap, 62.345, rank, total), gain: gainBy[SYSTEMS[0]], gainBy };
  };
  const card = (map, tier, finishers, group, top, status = null) => {
    const board = finishers + 1;
    const rank = Math.max(11, Math.round(top / 100 * board));
    const placeBy = bySystem((sys) => placePoints(map, rank, group, sys, board, { tier, status }));
    const finishBy = bySystem((sys) => finishPoints(tier, sys, { status }));
    const pointsBy2 = bySystem((sys) => finishBy[sys] + placeBy[sys]);
    return { mapID: map.length + 100, map, image: pic, url: u(map), tier, finishers, finish: finishBy[SYSTEMS[0]], finishBy, likely: { group, rank, total: board, top, points: placeBy[SYSTEMS[0]], pointsBy: placeBy }, points: pointsBy2[SYSTEMS[0]], pointsBy: pointsBy2 };
  };
  return { user: { id: 0, alias: "demo friend", avatar: null, country: null, url: null }, self: false, skill: { level: 4, hardest: 6, completed: 148, byTier: { 1: 30, 2: 52, 3: 40, 4: 18, 5: 6, 6: 2 }, form: 31.5, strong: false }, improve: [imp("surf_utopia", 1, 412, 3100, 0.012), imp("surf_mesa_revo", 2, 150, 1200, 0.081), imp("surf_kitsune", 3, 23, 610, 0.214), imp("surf_aircontrol_nbv", 4, 11, 300, 0.41)], next: { level: [card("surf_ethereal", 4, 820, "g4", 30), card("surf_classics", 3, 1530, "g4", 28)], easier: [card("surf_beginner", 1, 4200, "g5", 40)], harder: [card("surf_sandtrap", 5, 260, "g3", 33)], left: 210 }, mmNew: { level: [card("surf_tiny_board", 3, 24, "g1", 45), card("surf_ethereal", 4, 820, "g4", 30), card("surf_beginner", 1, 4200, "g5", 40)], harder: [card("surf_sandtrap", 5, 260, "g3", 33)], beta: [card("surf_prism", 2, 31, "g2", 45, "beta"), card("surf_lantern", 3, 58, "g3", 40, "beta"), card("surf_tidepool", 4, 120, "g4", 35, "beta")].map((c) => ({ ...c, status: "beta" })) }, mm2New: { level: [card("surf_ethereal", 4, 820, "g4", 30), card("surf_classics", 3, 1530, "g4", 28), card("surf_beginner", 1, 4200, "g5", 40)], harder: [card("surf_sandtrap", 5, 260, "g3", 33)] }, pending: 0, ranked: 148, of: 148 };
}
function demoClimb(sys = "mm") {
  const map = (name, tier, rank, total, secs) => {
    const runs = Array.from({ length: Math.min(100, rank - 1) }, (_, i) => ({ rank: rank - 1 - i, time: secs - 0.04 * (i + 1), by: `player ${rank - 1 - i}`, byID: 1 }));
    return { mapID: name.length, map: name, image: null, url: `${MOMENTUM_SITE}/maps/${name}`, tier, status: null, time: fmtTime(secs), rank, total, points: mmAt(name, rank, total, sys, { tier }), steps: climbSteps(name, secs, rank, total, runs.reverse(), sys, { tier }) };
  };
  return { user: { id: 0, alias: "demo friend", avatar: null, country: null, url: null }, cuts: CLIMB_CUTS, climb: [map("surf_rainbow", 2, 16, 35, 98.565), map("surf_pique", 2, 60, 92, 54.825), map("surf_kitsune", 3, 23, 610, 41.2), map("surf_utopia", 1, 412, 3100, 62.345)], looked: 4, pending: 0 };
}
function demoRecent(ids, vsID) {
  const now = Date.now();
  const H = 36e5;
  const pb = (map, mapID, secs, ago, rank, total, mine) => ({ mapID, map, image: null, status: null, tier: 1 + mapID % 4, time: fmtTime(secs), date: now - ago, rank, total, vs: mine != null ? { time: fmtTime(mine), diff: Math.round((mine - secs) * 1e3) / 1e3 } : null });
  return { players: ids.map((id) => id === 0 ? { id, pbs: [pb("surf_utopia", 6, 62.3, 3 * H, 45, 16751, 62.7), pb("surf_mesa", 9, 51.9, 26 * H, 201, 2118, 52.785), pb("surf_kitsune", 12, 74.215, 6 * DAY2, 23, 610, null), pb("surf_beginner", 20, 33.48, 21 * DAY2, 1580, 4200, 31.2), pb("surf_4am", 0, 117.31, 40 * DAY2, 160, 3792, 114.09)] } : id === 404 ? { id, pbs: null } : { id, pbs: [pb("surf_sofia", 4, 44.1 + id % 7, 2 * DAY2, 700 + id % 90, 8880, 42.525), pb("surf_hourglass", 3, 41.5, 30 * DAY2, 300, 5271, 40.8)] }), vs: vsID != null ? "you" : "me" };
}
function demoGoals(items) {
  const goals = {};
  return Promise.all(items.map(async (x) => {
    try {
      const d = await demoMapPage(/^\d+$/.test(x.map) ? `surf_demo` : x.map);
      const pbS = d.me ? timeSecs(d.me.time) : null;
      const wrS = timeSecs(d.wr?.time);
      const at = async (k) => ({ time: pbS != null && d.me.rank > 1 ? wrS + (pbS - wrS) * (k - 1) / (d.me.rank - 1) : wrS + 0.37 * (k - 1), by: "someone" });
      goals[x.key] = await goalOf(x.place, { id: d.mapID, name: d.map, tier: d.tier }, d.me ? { secs: pbS, rank: d.me.rank } : null, d.total, wrS, at);
    } catch {
      goals[x.key] = { missing: true };
    }
  })).then(() => ({ goals }));
}
function demoCompare(step, { other = "", kind = "main" } = {}) {
  const now = Date.now();
  const m0 = demo().momentum;
  delete m0.points.history;
  for (const b of Object.values(m0.points.by || {})) delete b.history;
  const user = { id: 0, alias: "demo friend", avatar: null, country: null, url: null };
  const only = (names, from, mine2) => names.map((name, i) => {
    const tier = 1 + (i * 5 + from * 2) % 6;
    return { mapID: 500 + from * 100 + i, map: `surf_${name}`, image: null, tier, time: fmtTime(28 + tier * 9 + i * 1.7), date: now - (i * 4 + (mine2 ? 1 : 2)) * DAY2 };
  });
  const onlyMine = only(["kitsune", "beginner", "rookie", "ski_2", "lux", "akai", "eclipse", "classics", "lessons", "fruits", "whiteout", "nova", "zenith", "oasis", "aura", "ferros", "liminal", "midnight"], 0, true);
  const onlyTheirs = only(["fornax", "satellite_fix", "pantheon", "demise", "boreas", "kepler", "sandtrap", "amplitude", "aircontrol_ksf", "leet_xl_beta7z", "forbidden_ways", "cyberwave"], 1, false);
  const theirMaps = (m0.best || []).length + onlyTheirs.length;
  const m = { ...m0, stats: { ...m0.stats, mapsCompleted: theirMaps }, bestFrom: theirMaps, bestOf: theirMaps };
  if (step) return { user, momentum: m };
  const vs = other ? { id: 1, alias: "demo pal", avatar: null, country: null, url: null } : null;
  const two = vs ? { vs } : {};
  const vsRow = (r, i, mine2, track = null) => {
    const theirs = mine2 + (i % 3 === 0 ? -1.2 - i % 8 / 4 : 0.8 + i % 8 / 5);
    const d = Math.round((mine2 - theirs) * 1e3) / 1e3;
    const rank = (n) => track ? { rank: null, total: null } : { rank: n, total: 900 };
    return { mapID: r.mapID, ...track ? { track } : {}, map: r.map, image: r.image, url: r.url, tier: r.tier, me: { time: fmtTime(mine2), ...rank(40 + i), date: now - (i * 6 + 2) * DAY2 }, them: { time: fmtTime(theirs), ...rank(60 - i), date: now - (i % 3 === 0 ? i * 2 + 1 : i * 9 + 5) * DAY2 }, diff: d, pct: Math.round(Math.abs(d) / Math.max(mine2, theirs) * 1e3) / 10, ahead: d < 0 ? "me" : "them" };
  };
  const score = (rows) => {
    const ahead = rows.filter((x) => x.ahead === "me").length;
    return { ahead, behind: rows.length - ahead, tied: 0 };
  };
  const best = m.best || [];
  const kindRows = { bonus: [...best.slice(0, 5).map((r) => [r, "b1"]), ...[best[0], best[2]].filter(Boolean).map((r) => [r, "b2"])].map(([r, t], i) => vsRow({ ...r, tier: 1 + i * 2 % 5 }, i, 14 + i * 3.1, t)), stage: best.slice(0, 6).flatMap((r, j) => [1, 2, 3, 4].map((s) => [r, `s${s}`, j * 4 + s - 1])).map(([r, t, i]) => vsRow(r, i, 9 + i % 7 * 2.3, t)) };
  const kindOnly = (kind2, list, from, mine2) => list.slice(0, mine2 ? 4 : 3).map((x) => ({ ...x, track: kind2 === "bonus" ? `b${from + 1}` : `s${from + 2}`, time: fmtTime(12 + from * 3 + x.tier * 2.5) }));
  if (kind !== "main") {
    const rows = kindRows[kind];
    const onlyA = kindOnly(kind, onlyMine, 0, true);
    const onlyB = kindOnly(kind, onlyTheirs, 1, false);
    return { user, self: false, kind, versus: { kind, shared: rows.length, mine: rows.length + onlyA.length, theirs: rows.length + onlyB.length, ...score(rows), maps: rows, onlyMine: onlyA, onlyTheirs: onlyB }, ...two };
  }
  const maps = best.map((r, i) => vsRow(r, i, 40 + i * 7.3));
  const kinds = Object.fromEntries(Object.entries(kindRows).map(([k, rows]) => [k, { shared: rows.length, mine: rows.length + 4, theirs: rows.length + 3 }]));
  const mine = vs ? { stats: { level: 64, mapsCompleted: maps.length + onlyMine.length, bonusesCompleted: 18, stagesCompleted: 133, tops: null }, places: null, points: null } : { stats: { level: 81, mapsCompleted: maps.length + onlyMine.length, bonusesCompleted: 29, stagesCompleted: 241, tops: { 1: 1, 5: 4, 10: 9, 20: 17 } }, places: { ranks: [0, 0, 1, 0, 0, 2, 0, 0, 1, 0], groups: [2, 1, 5, 6, 4, 3] }, points: { total: (m.points?.total || 0) + 412, partial: false, by: Object.fromEntries(Object.entries(m.points?.by || {}).map(([sys, b], i) => [sys, { total: (b.total || 0) + [412, -95, 1310][i] }])) } };
  return { user, self: false, momentum: m, mine, versus: { shared: maps.length, mine: maps.length + onlyMine.length, theirs: theirMaps, ...score(maps), maps, onlyMine, onlyTheirs, kinds }, ...two };
}
var DAY2 = 864e5;
function demoBest(now) {
  const rows = [["surf_4am", 81, 3792, 114.09], ["surf_surreal", 185, 3634, 58.14], ["surf_mesa_revo", 686, 12024, 51.465], ["surf_hourglass", 315, 5271, 40.8], ["surf_sofia", 549, 8880, 42.525], ["surf_hotwheels", 22, 342, 60.285], ["surf_utopia", 1120, 16751, 56.61], ["surf_spaceracer", 252, 3772, 74.46], ["surf_aweles", 65, 262, 53.895], ["surf_mesa", 196, 2118, 52.785], ["surf_derpis", 211, 1048, 83.115], ["surf_minimal", 7, 401, 31.2], ["surf_trance", 496, 2693, 52.59], ["surf_calycate2", 1109, 3578, 56.895], ["surf_colin_blaster_69000", 303, 5074, 100.485]];
  const records = rows.map(([name, rank, total2, time], i) => {
    const r = toRecord({ mapID: i, name, tier: 1 + i % 5, time, rank, total: total2, wr: time - 3, date: now - (i + 2) * DAY2 });
    if (name === "surf_minimal") Object.assign(r, { stages: 4, stageWrs: 2, boards: [1, 1, 9, 30].map((rank2) => ({ type: 1, rank: rank2, total: 620, of: 4 })) });
    if (name === "surf_hotwheels") Object.assign(r, { bonuses: [{ num: 1, tier: 3 }], bonusWrs: 1, boards: [{ type: 2, rank: 1, total: 140, of: 2, tier: 3 }] });
    r.points = Math.round(recordPoints(r));
    r.pointsParts = pointsParts(r);
    r.pointsBy = pointsBy(r);
    r.mm2Parts = pointsParts(r, "mm2");
    return r;
  });
  const pick = (order) => [...records].sort(order).slice(0, MOMENTUM_SHOWN);
  const bestBy = { top: pick(byTop), group: pick(byGroup), rank: pick(byRank), tierHigh: pick(byTierHigh), tierLow: pick(byTierLow), pointsHigh: pick(byPointsHigh), pointsLow: pick(byPointsLow) };
  const snap = pointsSnapshot(records, now - DAY2 - 36e5);
  records[5].date = now - 3 * 36e5;
  snap.m[5][0] -= 35;
  snap.m[5][1] = "g3";
  records[7].date = now - 5 * 36e5;
  delete snap.m[7];
  snap.m[2][0] += 12;
  snap.m[2][1] = "g2";
  snap.m[3][0] += 21;
  for (const id of [1, 4, 6, 8, 9, 10, 11, 12, 13]) snap.m[id][0] += id === 4 ? 2 : 1;
  const mapsHistory = { [dayKey(now - DAY2)]: snap };
  const total = totalPoints(records);
  const today = pointsSnapshot(records, now).m;
  const dayChange = Object.keys(today).reduce((s, id) => s + today[id][0] - (snap.m[id]?.[0] || 0), 0);
  const history = { [dayKey(now)]: total };
  const rnd = (i, k) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
  for (let i = 1, p = total - dayChange; i < 150; i++) {
    if (i > 7 && (i % 23 === 9 || i % 37 === 20)) continue;
    history[dayKey(now - i * DAY2)] = p;
    const r = rnd(i, 1);
    p -= r < 0.3 ? 0 : r < 0.45 ? -Math.round(3 + rnd(i, 2) * 12) : r < 0.92 ? Math.round(6 + rnd(i, 2) * 26) : Math.round(45 + rnd(i, 2) * 60);
  }
  const tops = Object.fromEntries(TOP_CUTS.map((p) => [p, topCount(records, p)]));
  for (const sys of SYSTEMS.slice(1)) {
    const v = (r) => r.pointsBy?.[sys] ?? null;
    bestBy[`pointsHigh:${sys}`] = pick((a, b) => (v(b) ?? -Infinity) - (v(a) ?? -Infinity) || byTop(a, b));
    bestBy[`pointsLow:${sys}`] = pick((a, b) => (v(a) ?? Infinity) - (v(b) ?? Infinity) || byTop(a, b));
  }
  const gained = pointsGained(records, total, history, now, mapsHistory);
  const by = Object.fromEntries(SYSTEMS.map((sys, i) => {
    if (!i) return [sys, { total, gained, history: historyList(history), estUntil: null }];
    const t = totalPoints(records, sys);
    const h = { ...estimateHistory(records, sys, dayKey(now)), [dayKey(now)]: t };
    const estUntil = dayKey(now - DAY2);
    return [sys, { total: t, gained: pointsGained(records, t, h, now, {}, sys, estUntil), history: historyList(h), estUntil }];
  }));
  return { tops, best: bestBy.top, bestBy, topMaps: topMaps(records), places: placeCounts(records), points: { total, gained, partial: false, history: historyList(history), by } };
}
function demo() {
  const now = Date.now();
  const { tops, ...demo2 } = demoBest(now);
  const k = (map, label, d, extra = {}) => ({ map, image: ksfImage(map), url: `${KSF}/maps/${map}`, label, date: now - d * DAY2, ...extra });
  return { ksf: { stats: { title: "advanced", globalRank: { rank: 12842, of: 270525 }, countryRank: { rank: 3801, of: 83687 }, points: 1994, playtime: "2d 3h 3m", lastOnline: "oct 16, 2026", firstPlayed: Date.parse("2022-07-12T19:30:37Z"), completion: { maps: { done: 75, total: 957, percent: 7.84 }, stages: { done: 284, total: 3197, percent: 8.88 }, bonuses: { done: 8, total: 1959, percent: 0.41 } }, counts: { wr: 0, cp: 0, b: 0, top: 0 } }, places: { ranks: Array(10).fill(0), groups: [0, 0, 0, 1, 12, 29] }, points: { total: 1994, history: Array.from({ length: 120 }, (_, i) => [dayKey(now - (119 - i) * DAY2), Math.round(1994 * (0.35 + 0.65 * (Math.floor(i / 4) / 29)))]), estUntil: dayKey(now - 12 * DAY2), gained: { day: { points: 0, estimate: false, since: now - DAY2, mine: 0, others: 0, changes: [], more: 0, moreUp: 0, moreDown: 0 }, week: { points: 143, estimate: false, since: now - 7 * DAY2, mine: 125, others: 18, more: 0, moreUp: 0, moreDown: 0, changes: [{ map: "surf_satellite_fix", from: null, to: "g5", points: 50, mine: true }, { map: "surf_pantheon", from: null, to: "g6", points: 48, mine: true }, { map: "surf_calycate2", from: null, to: "g6", points: 21, mine: true }, { map: "surf_fornax", from: "no group", to: "g6", points: 6, mine: true }, { map: "surf_boreas", from: "g5", to: "g6", points: -10, mine: false }] }, month: { points: 610, estimate: true, pbs: { list: [{ map: "surf_pantheon", to: "g5", points: 58 }, { map: "surf_satellite_fix", to: "g5", points: 50 }], more: 0, morePoints: 0 } }, year: { points: 1994, estimate: true, pbs: { list: [{ map: "surf_pantheon", to: "g5", points: 58 }, { map: "surf_leet_xl_beta7z", to: "g4", points: 51 }], more: 0, morePoints: 0 } } } }, recentPbs: true, recent: [k("surf_fornax", "g6", 2, { stages: [1, 1, 0, 1, 0], bonus: [[1, 2, 1, "E"], [2, 7, 0, "S"]], tier: 1, time: "50.663", wrDiff: "6.722", points: 7, finishes: 10 }), k("surf_calycate2", "g6", 4, { tier: 1, time: "56.967", wrDiff: "9.112", points: 7, finishes: 4 }), k("surf_satellite_fix", "g5", 4, { tier: 2, time: "1:17.900", wrDiff: "11.040", points: 18, finishes: 2 }), k("surf_colin_blaster_69000", "g6", 14, { tier: 1, time: "1:40.485", wrDiff: "8.220", points: 6, finishes: 3 }), k("surf_pantheon", "g5", 15, { tier: 3, time: "1:06.200", wrDiff: "5.402", points: 21, finishes: 6 })], bestPbs: true, best: [k("surf_leet_xl_beta7z", "g4", 84, { tier: 1, time: "20.527", wrDiff: "2.379", points: 57, finishes: 15 }), k("surf_demise", "g5", 84, { tier: 1, time: "39.428", wrDiff: "2.314", points: 24, finishes: 35 }), k("surf_boreas", "g5", 78, { tier: 1, time: "42.405", wrDiff: "2.963", points: 23, finishes: 8 }), k("surf_hourglass", "g5", 86, { tier: 1, time: "42.024", wrDiff: "3.121", points: 22, finishes: 12 }), k("surf_aircontrol_ksf", "g5", 97, { tier: 1, time: "41.109", wrDiff: "5.620", points: 21, finishes: 9 })] }, momentum: { stats: { level: 76, xp: { into: 559006, need: 628e3, total: 17719006 }, mapsCompleted: 148, runsSubmitted: 7364, totalJumps: 8145, totalStrafes: 174895, pbs: 432, playtimeHours: 267, lastPlayed: now - DAY2, firstPlayed: Date.parse("2024-09-28T18:24:11Z"), achievements: { got: 15, of: 20 }, top10: tops[10], tops, bonusesCompleted: 37, stagesCompleted: 212 }, ...demo2, bestFrom: 148, bestOf: 148, saving: true, pending: 0, recent: [[{ map: "surf_mesa", mapID: 1, image: null, url: null, mode: null, tier: 1, time: "53.175", rank: 225, total: 1968, top: 11.4, group: "g4", wrDiff: "4.305", date: now - 7 * DAY2 }, null], [{ map: "surf_4am", mapID: 1274, image: null, url: null, mode: null, tier: 1, time: "1:54.090", rank: 80, total: 3775, top: 2.1, group: "g2", wrDiff: "14.565", pbFrom: "g3", date: now - 11 * DAY2 }, { rank: 120, group: "g3" }]].map(([r, prev]) => {
    r.pointsBy = pointsBy(r);
    r.points = r.pointsBy[SYSTEMS[0]];
    r.pointsParts = pointsParts(r);
    r.mm2Parts = pointsParts(r, "mm2");
    r.pbGainBy = Object.fromEntries(SYSTEMS.map((sys) => [sys, { gain: prev ? r.pointsBy[sys] - Math.round(recordPoints({ ...r, ...prev }, sys)) : 0, estimate: !!prev }]));
    r.pbGain = r.pbGainBy[SYSTEMS[0]].gain;
    if (prev) r.pbGainEstimate = true;
    return r;
  }) } };
}
function demoAll() {
  const now = Date.now();
  const names = ["fornax", "calycate2", "satellite_fix", "ferros", "pantheon", "demise", "boreas", "hourglass", "mesa", "4am", "kepler", "utopia"];
  const maps = Array.from({ length: 30 }, (_, i) => {
    const map = `surf_${names[i % names.length]}`;
    return { map, image: ksfImage(map), url: `${KSF}/maps/${map}`, tier: 1 + i % 3, time: fmtTime(30 + i * 3.7), wrDiff: fmtTime(2 + i / 3), label: `g${5 + i % 3}`, points: 7 + i % 5, finishes: 1 + i % 4, date: now - i * DAY2 };
  });
  return { ksf: { total: 75, of: 957, maps }, momentum: { total: null, maps: maps.map((m, i) => ({ map: m.map, mapID: 100 + i, image: null, url: null, mode: null, time: m.time, date: m.date })), bonuses: maps.slice(0, 9).map((m, i) => {
    const tier = [1, 3, 7, 2, 5, 9, 4, 6, 8][i];
    const letter = bonusLetter(m.map, 1 + i % 2, tier);
    return { map: m.map, mapID: 100 + i, image: null, url: null, num: 1 + i % 2, time: fmtTime(9 + i * 2.3), date: m.date - DAY2, tier, letter, points: BONUS_POINTS[letter] };
  }) } };
}
async function getSurf(env = {}, { all = false, step = false, both = false } = {}) {
  const wrap = (p) => p.catch((err) => ({ error: String(err.message || err).slice(0, 200) }));
  if (step) {
    if (env.DEMO === "1") return both ? demo() : { momentum: demo().momentum };
    if (both) {
      const [ksf2, momentum3] = await Promise.all([wrap(getKsf(env, null, null, { maxAge: KSF_NOW_MS })), wrap(getMomentum(env, { step: true, withHistory: true }))]);
      return { ksf: ksf2, momentum: momentum3 };
    }
    const [momentum2] = await Promise.all([wrap(getMomentum(env, { step: true, withHistory: true })), keepKsfPoints(env).catch(() => {
    })]);
    return { momentum: momentum2 };
  }
  if (all) {
    if (env.DEMO === "1") return demoAll();
    const [ksf2, momentum2] = await Promise.all([wrap(getKsfAll(env)), wrap(getMomentumAll(env))]);
    return { ksf: ksf2, momentum: momentum2 };
  }
  if (env.DEMO === "1") return demo();
  const [ksf, momentum] = await Promise.all([wrap(getKsf(env)), wrap(getMomentum(env, { withHistory: true }))]);
  return { ksf, momentum };
}
var PB_MAX_AGE = 2 * DAY2;
export { siteEnv, parseSteamID, getKsf, getKsfReplay, getMomentumRuns, getSharedReplay, getCompareReplay, getRunReplay, getSurfMaps, getBoard, getMapPage, getGroupTimes, getMapBrowser, getReplay, getKsfPlayer, getKsfBoard, getKsfParses, getKsfRecords, getKsfZones, getKsfMapBrowser, getKsfMaps, getCompare, getRecommend, getMomentumClimb, getRecent, getCloseCalls, getGoals, getCompletion, getSurf };
