/* ═══════════════════════════════════════════════════════
   data.js — Données statiques YGO Deck Manager
   (banlists rétro, constantes, etc.)
   ═══════════════════════════════════════════════════════ */

/* ─── GOAT FORMAT BANLIST (Avril 2005) ─── */
window._goatBan = {
  forbidden: new Set([
    'Chaos Emperor Dragon - Envoy of the End','Fiber Jar','Magical Scientist',
    'Makyura the Destructor','Witch of the Black Forest','Yata-Garasu',
    'Butterfly Dagger - Elma','Change of Heart','Confiscation','Dark Hole',
    "Harpie's Feather Duster",'Mirage of Nightmare','Monster Reborn',
    'Painful Choice','Raigeki','The Forceful Sentry','Imperial Order'
  ]),
  limited: new Set([
    'Black Luster Soldier - Envoy of the Beginning','Breaker the Magical Warrior',
    'Cyber Jar','Dark Magician of Chaos','D.D. Warrior Lady',
    'Exodia the Forbidden One','Exiled Force','Injection Fairy Lily','Jinzo',
    'Left Arm of the Forbidden One','Left Leg of the Forbidden One',
    'Morphing Jar','Protector of the Sanctuary','Reflect Bounder',
    'Right Arm of the Forbidden One','Right Leg of the Forbidden One',
    'Sacred Phoenix of Nephthys','Sangan','Sinister Serpent',
    'Tribe-Infecting Virus','Twin-Headed Behemoth','Card Destruction',
    'Delinquent Duo','Graceful Charity','Heavy Storm','Lightning Vortex',
    'Mage Power','Mystical Space Typhoon','Pot of Greed','Premature Burial',
    'Snatch Steal','Swords of Revealing Light','United We Stand',
    'Call of the Haunted','Ceasefire','Deck Devastation Virus',
    'Magic Cylinder','Mirror Force','Reckless Greed','Ring of Destruction',
    'Torrential Tribute'
  ]),
  semiLimited: new Set([
    'Abyss Soldier','Dark Scorpion - Chick the Yellow','Manticore of Darkness',
    'Marauding Captain','Night Assailant','Vampire Lord','Creature Swap',
    'Emergency Provisions','Level Limit - Area B','Nobleman of Crossout',
    'Reinforcement of the Army','Upstart Goblin','Good Goblin Housekeeping',
    'Gravity Bind','Last Turn'
  ])
};

/* ─── EDISON FORMAT BANLIST (Septembre 2010) ─── */
window._edisonBan = {
  forbidden: new Set([
    'Black Luster Soldier - Envoy of the Beginning','Chaos Emperor Dragon - Envoy of the End',
    'Cyber Jar','Cyber-Stein','Dark Magician of Chaos','Destiny HERO - Disk Commander',
    'Fiber Jar','Magical Scientist','Magician of Faith','Makyura the Destructor',
    'Sinister Serpent','Tribe-Infecting Virus','Tsukuyomi','Victory Dragon',
    'Witch of the Black Forest','Yata-Garasu','Thousand-Eyes Restrict',
    'Dark Strike Fighter','Butterfly Dagger - Elma','Card of Safe Return',
    'Change of Heart','Confiscation','Dark Hole','Delinquent Duo','Dimension Fusion',
    'Graceful Charity',"Harpie's Feather Duster",'Last Will','Monster Reborn',
    'Metamorphosis','Mirage of Nightmare','Painful Choice','Pot of Greed',
    'Premature Burial','Raigeki','Snatch Steal','The Forceful Sentry',
    'Crush Card Virus','Exchange of the Spirit','Imperial Order','Last Turn',
    'Ring of Destruction','Time Seal'
  ]),
  limited: new Set([
    'Left Arm of the Forbidden One','Left Leg of the Forbidden One',
    'Right Arm of the Forbidden One','Right Leg of the Forbidden One',
    'Blackwing - Gale the Whirlwind','Card Trooper','Chaos Sorcerer',
    'Dark Armed Dragon','Elemental HERO Stratos','Exodia the Forbidden One',
    'Gladiator Beast Bestiari','Lumina, Lightsworn Summoner','Marshmallon',
    'Mezuki','Mind Master','Morphing Jar','Necroface','Necro Gardna',
    'Neo-Spacian Grand Mole','Night Assailant','Plaguespreader Zombie',
    'Rescue Cat','Gorz the Emissary of Darkness','Sangan','Snipe Hunter',
    'Spirit Reaper','Summoner Monk','Tragoedia','Black Rose Dragon',
    'Brionac, Dragon of the Ice Barrier','Goyo Guardian',
    'Advanced Ritual Art','Allure of Darkness','Brain Control',
    'Burial from a Different Dimension','Card Destruction',
    'Charge of the Light Brigade','Cold Wave','Destiny Draw',
    'Emergency Teleport','Foolish Burial','Future Fusion','Giant Trunade',
    'Heavy Storm','Level Limit - Area B','Limiter Removal','Megamorph',
    'Mind Control','Monster Gate','Mystical Space Typhoon','One for One',
    'Overload Fusion','Reasoning','Reinforcement of the Army','Scapegoat',
    'Swords of Revealing Light','Call of the Haunted','Ceasefire',
    'Gravity Bind','Magic Cylinder','Magical Explosion','Mind Crush',
    'Mirror Force','Ojama Trio','Return from the Different Dimension',
    'Solemn Judgment','The Transmigration Prophecy','Torrential Tribute',
    'Trap Dustshoot','Wall of Revealing Light'
  ]),
  semiLimited: new Set([
    'Cyber Dragon','Dandylion','Destiny HERO - Malicious','Goblin Zombie',
    'Honest','Judgment Dragon','Lonefire Blossom','Treeborn Frog',
    'Demise, King of Armageddon','Black Whirlwind','Chain Strike',
    'Gold Sarcophagus','Magical Stone Excavation','United We Stand',
    'Bottomless Trap Hole','Royal Decree','Royal Oppression',
    'Skill Drain','Ultimate Offering'
  ])
};

/* ─── CONSTANTES VISUELLES ─── */

// Ratio carte YGO (utilisé pour la grille adaptative)
const CARD_RATIO = 421 / 614;

// Types Extra Deck
const XTRA = ['fusion monster', 'synchro monster', 'xyz monster', 'link monster'];
const isX = c => {
  const t = (c.type || '').toLowerCase();
  return t.includes('fusion') || t.includes('synchro') || t.includes('xyz') || t.includes('link');
};

// Couleur par type de carte (barre colorée)
function tc(t = '') {
  const l = t.toLowerCase();
  if (l.includes('fusion'))  return '#9333ea';
  if (l.includes('synchro')) return '#6b7280';
  if (l.includes('xyz'))     return '#2563eb';
  if (l.includes('link'))    return '#0ea5e9';
  if (l.includes('ritual'))  return '#0d9488';
  if (l.includes('spell'))   return '#16a34a';
  if (l.includes('trap'))    return '#dc2626';
  return '#b8860b';
}

// Couleur par attribut (stats)
window.ATTR_COLORS = {
  DARK: '#8b2fc9', LIGHT: '#fbbf24', WATER: '#3b82f6',
  FIRE: '#ef4444', EARTH: '#92400e', WIND: '#34d399',
  DIVINE: '#f59e0b', '—': '#6b7280'
};

// Couleur par type (barres stats — palette légèrement différente)
window.typeColor = t => {
  const l = (t || '').toLowerCase();
  if (l.includes('fusion'))  return '#9333ea';
  if (l.includes('synchro')) return '#9ca3af';
  if (l.includes('xyz'))     return '#4b5563';
  if (l.includes('link'))    return '#3b82f6';
  if (l.includes('ritual'))  return '#0d9488';
  if (l.includes('spell'))   return '#16a34a';
  if (l.includes('trap'))    return '#dc2626';
  return '#b45309';
};

// Tags — labels pour le simulateur de main
window.TAG_LABELS = {
  starter:  '🟢 Starters',
  brick:    '🔴 Bricks',
  handtrap:   '🔵 Hand Traps',
  breakboard: '💥 Break Boards',
  extender:   '🟡 Extenders',
  staple:       '⭐ Staples génériques',
  consistance:  '🔵 Consistance'
};

// Tags — couleurs CSS (pour probabilités)
window.TAG_COLORS = {
  starter:  'var(--green)',
  brick:    'var(--red)',
  handtrap:   'var(--blue)',
  breakboard: '#f97316',
  extender:   'var(--gold)',
  staple:      '#a855f7',
  consistance: '#06b6d4'
};

// Tags — couleurs hex (pour badges sur cartes du deck)
window.TAG_COLORS_HEX = {
  starter:  '#16a34a',
  brick:    '#dc2626',
  handtrap:   '#2563eb',
  breakboard: '#f97316',
  extender:   '#ca8a04',
  staple:      '#a855f7',
  consistance: '#06b6d4',
  favorite:    '#ec4899'
};

// Tags — icônes
window.TAG_ICONS = {
  starter:  '🟢',
  brick:    '🔴',
  handtrap:   '🔵',
  breakboard: '💥',
  extender:   '🟡',
  staple:      '⭐',
  consistance: '🔵',
  favorite:    '❤️'
};

// Sections du deck
window.DECK_SECS = [
  { key: 'main',  label: 'MAIN DECK',  icon: '⚔',  color: 'var(--blue)',   lim: '60' },
  { key: 'extra', label: 'EXTRA DECK', icon: '🌟', color: 'var(--purple)', lim: '15'  },
  { key: 'side',  label: 'SIDE DECK',  icon: '🔄', color: 'var(--tx3)',    lim: '15'  },
];

/* ─── MASTER DUEL BANLIST (Mars 2026) ─── */
window._mdBan = {
  forbidden: new Set([
    // Monsters
    'Agido the Ancient Sentinel','Amazoness Archer','Archlord Kristya',
    'Artifact Mjollnir','Artifact Scythe','Barrier Statue of the Stormwinds',
    'Blackwing - Gofu the Vague Shadow','Cannon Soldier','Cannon Soldier MK-2',
    'Catapult Turtle','Cyber-Stein','Dandylion','Djinn Releaser of Rituals',
    'Eclipse Wyvern','Fiber Jar','Fishborg Blaster','Gimmick Puppet Nightmare',
    'Grinder Golem','Ido the Supreme Magical Force','Jowgen the Spiritualist',
    'Kelbek the Ancient Vanguard','Knightmare Corruptor Iblee','Level Eater',
    'Magical Scientist','Mind Master','Phoenixian Cluster Amaryllis','Substitoad',
    'Superheavy Samurai Soulbreaker Armor','Tearlaments Merrli','The Tyrant Neptune',
    'Toon Cannon Soldier','Wind-Up Hunter','Snake-Eye Oak',
    // Extra Deck
    'Elder Entity Norden','Apollousa, Bow of the Goddess','Crystron Halqifibrax',
    'Guardragon Agarpain','Guardragon Elpy','Linkross','Topologic Gumblar Dragon',
    'Union Carrier','Chaos Ruler, the Chaotic Magical Dragon',
    'Hot Red Dragon Archfiend King Calamity','Phantasmal Lord Ultimitl Bishbaalkin',
    'Tempest Magician','Abyss Dweller','Beatrice, Lady of the Eternal',
    'Evilswarm Ouroboros','Lavalval Chain','Number 16: Shock Master',
    'Number 41: Bagooska the Terribly Tired Tapir','Number 67: Pair-a-Dice Smasher',
    'Number 86: Heroic Champion - Rhongomyniad','Number 89: Diablosis the Mind Hacker',
    'Number 95: Galaxy-Eyes Dark Matter Dragon','Number S0: Utopic ZEXAL',
    'Outer Entity Azathot','Toadally Awesome','True King of All Calamities',
    'Zoodiac Broadbull',
    // Spells
    'Butterfly Dagger - Elma','Card of Demise','Card of Safe Return','Cold Wave',
    'Confiscation','Delinquent Duo','Dimension Fusion','Divine Sword - Phoenix Blade',
    'Giant Trunade','Graceful Charity','Instant Fusion','Kaiser Colosseum','Last Will',
    'Mass Driver','Metamorphosis','Mirage of Nightmare','Mystic Mine','Obedience Schooled',
    'Painful Choice','Pot of Greed','Pot of Prosperity','Premature Burial',
    'Primeval Planet Perlereino','Secret Village of the Spellcasters',
    'Set Rotation','Smoke Grenade of the Thief','Soul Charge','Terraforming',
    'The Forceful Sentry','Ryzeal Cross',
    // Traps
    'Anti-Spell Fragrance','Appointer of the Red Lotus','Branded Expulsion',
    'Imperial Order','Last Turn','Life Equalizer','Magical Explosion',
    'Return from the Different Dimension','Royal Oppression','Self-Destruct Button',
    'Sixth Sense','Summon Limit','Trap Dustshoot','Ultimate Offering',"Vanity's Emptiness",
  ]),
  limited: new Set([
    // Monsters
    'Left Arm of the Forbidden One','Left Leg of the Forbidden One',
    'Right Arm of the Forbidden One','Right Leg of the Forbidden One',
    'Amano-Iwato','Bystial Magnamhut','Dimension Shifter',
    'Exodia the Forbidden One','Ext Ryzeal','Fairy Tail - Snow',
    'Fossil Dyna Pachycephalo','Golem that Guards the Millennium Treasures',
    'Inspector Boarder','Kashtira Fenrir','Keldo the Sacred Protector',
    'Maliss<P> Chessy Cat','Maliss<P> Dormouse','Maliss<P> White Rabbit',
    'Maxx "C"','Mudora the Sword Oracle','Performapal Five-Rainbow Magician',
    'PSY-Framegear Gamma','Snake-Eye Ash','Superheavy Samurai Soulpiercer',
    'Sword Ryzeal','Tearlaments Havnis','Tearlaments Kashtira',
    'Tenpai Dragon Chundra','Zoodiac Ratpier',
    // Extra Deck
    'Blaze Fenix, the Burning Bombardment Bird','Tearlaments Kitkallos',
    'Predaplant Verte Anaconda','PSY-Framelord Omega','T.G. Hyper Librarian',
    'Herald of the Arc Light',
    // Spells
    'Allure of Darkness','Bonfire','Called by the Grave','Card Destruction',
    'Crossout Designator','Floowandereeze and the Magnificent Map',
    'Foolish Burial','Foolish Burial Goods','Gold Sarcophagus',
    "Harpie's Feather Duster",'Heavy Storm','Maliss in Underground',
    'Monster Reborn','One Day of Peace','One for One',
    'Original Sinful Spoils - Snake-Eye','Pot of Duality','Pot of Extravagance',
    'Pressured Planet Wraitsoth','Reinforcement of the Army','Runick Destruction',
    'Runick Fountain','Sangen Kaimen','Sky Striker Mecha - Hornet Drones',
    'Sungen Summoning','That Grass Looks Greener','WANTED: Seeker of Sinful Spoils',
    // Traps
    'Gozen Match','Rivalry of Warlords','Skill Drain','Synchro Zone',
    'Tearlaments Sulliek','There Can Only Be One',
  ]),
  semiLimited: new Set([
    'Ame No Habakiri',
    'Droll & Lock Bird','Fiendsmith Engraver','Kashtira Unicorn','Necroface',
    'Parallel eXceed','Tearlaments Scheiren','Vanquish Soul Jiaolong',
    'Vanquish Soul Razen',
    'Branded Fusion','Runick Freezing Curses','Runick Slumber','Runick Tip',
    'Stake Your Soul!',
    'D.D. Dynamite','Red Reboot','Solemn Judgment',
  ])
};
