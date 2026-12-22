// PASAR SUBUH GP — the cast, the three heats, the items and the draft.
// Balance rationale: a heat is 3 laps of a ~430 m market loop. Top speed
// 30 m/s makes a clean lap ~16 s, so a heat runs ~55 s and the whole
// morning (3 heats + 2 drafts + debrief) fits in about four minutes.
// AI top speeds sit 92-99% of the player's so items, drift boosts and
// the gang-tikus shortcut — not raw pace — decide the order. Rubber-band
// is capped at +-6%: enough to keep the pack in frame, never enough to
// erase a mistake. Points 10-7-5-4-3-2-1-0 keep heat 3 live unless one
// racer sweeps the first two heats.

export const RACERS = [
  { id: 'raka',  name: 'RAKA (YOU)', short: 'RAKA',  job: 'kurir sayur',      color: 0x1f9d63, hat: 0xffd166, cargo: 'sayur',   skill: 1.00, skin: 0xc68642 },
  { id: 'tini',  name: 'BU TINI',    short: 'TINI',  job: 'tukang cabai',     color: 0xd7263d, hat: 0xfff3d6, cargo: 'cabai',   skill: 0.99, skin: 0xa9744f },
  { id: 'dullah',name: 'PAK DULLAH', short: 'DULLAH',job: 'juragan ikan',     color: 0x2471a3, hat: 0xf4f6f7, cargo: 'ikan',    skill: 0.98, skin: 0x8d5524 },
  { id: 'sari',  name: 'NENG SARI',  short: 'SARI',  job: 'penjual bunga',    color: 0xe84393, hat: 0xffeaa7, cargo: 'bunga',   skill: 0.97, skin: 0xe0ac69 },
  { id: 'bambang',name:'BAMBANG',    short: 'BAMBANG',job:'tukang kerupuk',   color: 0xf39c12, hat: 0x7d3c0a, cargo: 'kerupuk', skill: 0.96, skin: 0xc68642 },
  { id: 'yuni',  name: 'BU YUNI',    short: 'YUNI',  job: 'rempah & jamu',    color: 0x8e44ad, hat: 0xf9e79f, cargo: 'rempah',  skill: 0.95, skin: 0xa9744f },
  { id: 'joko',  name: 'JOKO',       short: 'JOKO',  job: 'es balok keliling',color: 0x17a2b8, hat: 0xd6eaf8, cargo: 'es',      skill: 0.94, skin: 0x8d5524 },
  { id: 'wati',  name: 'MBAK WATI',  short: 'WATI',  job: 'buah potong',      color: 0xe67e22, hat: 0xabebc6, cargo: 'buah',    skill: 0.93, skin: 0xe0ac69 },
];

export const HEATS = [
  {
    n: 1, zone: 'LOS IKAN', laps: 3, sky: 0xf6c177, fog: 0xf2c48d, sun: 0xffdfae,
    route: 'Lantai los ikan masih basah: grip turun 15%, drift lebih panjang. Es balok Joko licinnya dobel di sini.',
    grip: 0.85, shortcut: false,
  },
  {
    n: 2, zone: 'LOS SAYUR', laps: 3, sky: 0x9fd8ef, fog: 0xcdeac0, sun: 0xfff3d6,
    route: 'Peti sayur berserakan. Gang tikus di sisi dalam (lajur kiri, papan GANG TIKUS): +18% speed, tapi peti jatuh acak.',
    grip: 1.0, shortcut: true,
  },
  {
    n: 3, zone: 'LOS REMPAH', laps: 3, sky: 0xf9d976, fog: 0xf6d58a, sun: 0xffe9a8,
    route: 'Kabut kunyit di los rempah + tanjakan karung beras. Pembeli pertama datang jam 06:00 — siapa kalah, traktir kopi.',
    grip: 0.95, shortcut: true,
  },
];

export const ITEMS = {
  cabai:   { icon: '🌶️', name: 'CABAI RAWIT', sub: 'SPACE = BOOST API',    blurb: 'Boost api 2,2 detik' },
  es:      { icon: '🧊', name: 'ES BALOK',    sub: 'SPACE = SLICK DI BELAKANG', blurb: 'Slick es: rival tergelincir' },
  kerupuk: { icon: '🛡️', name: 'KERUPUK KALENG', sub: 'SPACE = SHIELD',    blurb: 'Shield: kebal 1 slick/terasi' },
  terasi:  { icon: '💨', name: 'TERASI',      sub: 'SPACE = AWAN BAU',     blurb: 'Awan bau: rival terdekat melambat' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Draft between heats: pick 1 of 3. Each is a real stat lever, and the
// pick is written into the buku utang debrief.
export const UPGRADES = [
  { id: 'ban-besi',   icon: '🛞', name: 'BAN GEROBAK BESI',  text: 'Grip +25%. Drift pendek, tikungan los ikan tidak lagi membuangmu ke peti.' },
  { id: 'pompa',      icon: '⛽', name: 'MESIN POMPA AIR',   text: 'Top speed +8% dan boost cabai 1 detik lebih lama. Berisik, tapi kencang.' },
  { id: 'rotan',      icon: '🧺', name: 'KERANJANG ROTAN',   text: 'Slot item kedua. Simpan es balok sambil tetap memegang cabai.' },
  { id: 'klakson',    icon: '📣', name: 'KLAKSON TELOLET',   text: 'Rival dalam 12 m di depanmu minggir 1,5 detik. Sekali per lap.' },
  { id: 'rantai',     icon: '⛓️', name: 'RANTAI BARU',       text: 'Akselerasi +20%. Keluar tikungan dan habis tergelincir langsung ngegas lagi.' },
  { id: 'payung',     icon: '☂️', name: 'PAYUNG WARUNG',     text: 'Awan terasi dan slick es tidak memperlambatmu. Hujan kabut kunyit lewat saja.' },
];

export const POINTS = [10, 7, 5, 4, 3, 2, 1, 0];

export const STALLS = [
  ['CABAI RAWIT', '38rb/kg', 0xd7263d], ['IKAN SEGAR', 'baru turun!', 0x2471a3],
  ['SAYUR MAYUR', '3 ikat 5rb', 0x1f9d63], ['BUNGA MELATI', 'wangi subuh', 0xe84393],
  ['KERUPUK KALENG', 'renyah!', 0xf39c12], ['REMPAH & JAMU', 'kunyit asli', 0x8e44ad],
  ['ES BALOK', 'dingin pol', 0x17a2b8], ['BUAH POTONG', 'manis garansi', 0xe67e22],
  ['TELUR AYAM', '1 kg 27rb', 0xb7950b], ['BAWANG MERAH', 'kering!', 0x922b21],
  ['KOPI TUBRUK', 'pahit mantap', 0x6e2c00], ['TAHU TEMPE', 'baru goreng', 0xca6f1e],
];

export const DEBTS = [
  'traktir kopi tubruk', 'utang cabai 2 ons', 'bayar es balok kemarin',
  'traktir bubur ayam', 'utang kerupuk 1 kaleng', 'bayar parkir gerobak',
  'traktir teh manis', 'utang bawang 1/2 kg',
];
