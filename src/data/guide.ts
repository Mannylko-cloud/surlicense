export interface OrgProfile {
  id: 'novex' | 'ppl' | 'iprs' | 'rmpl';
  name: string;
  fullName: string;
  accent: 'amber' | 'sky' | 'emerald' | 'purple';
  taglineEn: string;
  taglineHi: string;
  typeEn: string;
  typeHi: string;
  rightsEn: string;
  rightsHi: string;
  catalogSizeEn: string;
  catalogSizeHi: string;
  majorLabels: string[];
  whereNeededEn: string[];
  whereNeededHi: string[];
  officialUrl: string;
  searchUrl: string;
  searchLabelEn: string;
  searchLabelHi: string;
}

export const ORG_PROFILES: OrgProfile[] = [
  {
    id: 'novex',
    name: 'Novex',
    fullName: 'Novex Communications Pvt. Ltd.',
    accent: 'amber',
    taglineEn: 'Private music licensing agency holding direct mandates for major Bollywood & regional labels.',
    taglineHi: 'Private music licensing company jo bade Bollywood aur regional labels ke public performance rights sambhalti hai.',
    typeEn: 'Private Assignee / Authorized Agent (NOT a registered copyright society)',
    typeHi: 'Private Assignee / Agent (Registered Copyright Society NAHI hai)',
    rightsEn: 'Sound Recording — On-ground Public Performance (events, hotels, clubs, restaurants, pubs)',
    rightsHi: 'Sound Recording — Public Performance (events, hotels, clubs, restaurants, banquet halls)',
    catalogSizeEn: 'Focused high-demand Indian film & retro repertoire',
    catalogSizeHi: 'Sabse popular Bollywood, retro aur regional labels ka catalog',
    majorLabels: ['Saregama India (HMV/Carvaan)', 'Zee Music Company (ZMC)', 'Yash Raj Films (YRF)', 'Tips Music', 'Shemaroo Entertainment', 'Red Ribbon', 'D Records', 'Veena Music', 'MS Music & Sound', 'Sai Productions'],
    whereNeededEn: ['Corporate events & brand launches', 'Hotels, resorts, pubs, lounges & cafes', 'New Year / festive ticketed parties', 'Commercial wedding venues insisting on NOC'],
    whereNeededHi: ['Corporate events aur product launches', 'Hotels, resorts, pubs, lounges aur cafes', 'New Year / ticketed DJ parties', 'Commercial venues jo NOC maangte hain'],
    officialUrl: 'https://www.novex.in',
    searchUrl: 'https://www.novex.in',
    searchLabelEn: 'Verify on Novex Portal',
    searchLabelHi: 'Novex Portal pe check karein',
  },
  {
    id: 'ppl',
    name: 'PPL India',
    fullName: 'Phonographic Performance Limited (PPL India)',
    accent: 'sky',
    taglineEn: 'India’s largest collective rights management body for sound recordings across 540+ music labels.',
    taglineHi: 'India ki sabse badi collective music licensing organization — 540+ labels aur 1 crore+ gaane.',
    typeEn: 'Collective Rights Management Organization (CMO)',
    typeHi: 'Collective Rights Management Organization (CMO)',
    rightsEn: 'Sound Recording — Public Performance (PP), Private FM Radio (RDO), All India / Community Radio',
    rightsHi: 'Sound Recording — Public Performance (PP) aur Radio Broadcast rights',
    catalogSizeEn: '1.04+ Crore (10.4M+) songs across 540+ labels',
    catalogSizeHi: '1.04+ Crore gaane, 540+ Indian & International labels',
    majorLabels: ['T-Series (Super Cassettes)', 'Sony Music India', 'Universal Music (UMG)', 'Warner Music (WMG)', 'Times Music / Junglee', 'Speed Records', 'Aditya Music', 'Lahari Music', 'SIMCA Member Labels'],
    whereNeededEn: ['Cafes, malls, gyms, salons & retail stores', 'Hotels, bars, clubs & commercial venues', 'Concerts, DJ nights & corporate galas', 'Private FM / community radio broadcast'],
    whereNeededHi: ['Cafes, malls, gyms, salons aur showrooms', 'Hotels, bars, clubs aur restaurants', 'Concerts, DJ nights aur corporate parties', 'Private FM aur radio broadcast'],
    officialUrl: 'https://www.pplindia.org',
    searchUrl: 'https://www.pplindia.org/songs',
    searchLabelEn: 'Search PPL Song Library',
    searchLabelHi: 'PPL Song Library me khojein',
  },
  {
    id: 'iprs',
    name: 'IPRS',
    fullName: 'Indian Performing Right Society Limited',
    accent: 'emerald',
    taglineEn: 'Separate mandatory right covering lyrics & musical compositions — NOT covered by PPL or Novex.',
    taglineHi: 'Alag zaroori license jo Lyrics (geet) aur Music Composition (dhun) cover karta hai — PPL/Novex isse cover NAHI karte.',
    typeEn: 'Registered Copyright Society (under Copyright Act, 1957)',
    typeHi: 'Registered Copyright Society (Copyright Act, 1957 ke under)',
    rightsEn: 'Underlying Literary & Musical Works (Songwriters, Lyricists, Composers, Publishers)',
    rightsHi: 'Lyrics aur Musical Composition rights (Writers, Composers, Publishers)',
    catalogSizeEn: 'Millions of Indian & international compositions (via reciprocal deals)',
    catalogSizeHi: 'Lakho-crore Indian aur global compositions',
    majorLabels: ['Authors / Lyricists', 'Music Composers', 'Music Publishers', 'Live bands & recorded events'],
    whereNeededEn: ['Live performances (bands, singers, DJs)', 'Recorded music played in public venues alongside PPL/Novex', 'TV / Radio / Digital streaming platforms'],
    whereNeededHi: ['Live band, singer ya DJ events', 'Public venues me recorded music (PPL/Novex ke saath)', 'TV, Radio aur streaming platforms'],
    officialUrl: 'https://www.iprs.org',
    searchUrl: 'https://www.iprs.org',
    searchLabelEn: 'Visit IPRS Official Site',
    searchLabelHi: 'IPRS Website dekhein',
  },
  {
    id: 'rmpl',
    name: 'RMPL',
    fullName: 'Recorded Music Performance Limited',
    accent: 'purple',
    taglineEn: 'Another registered copyright society representing specific sound recording members in India.',
    taglineHi: 'Ek aur registered copyright society jo kuch specific sound recording labels represent karti hai.',
    typeEn: 'Registered Copyright Society (Sound Recordings)',
    typeHi: 'Registered Copyright Society (Sound Recordings)',
    rightsEn: 'Public Performance & Radio Broadcasting for its member labels only',
    rightsHi: 'Sirf apne member labels ke sound recordings ke liye public performance rights',
    catalogSizeEn: 'Smaller specialized catalog alongside PPL & Novex',
    catalogSizeHi: 'PPL aur Novex ke alawa kuch member labels ka catalog',
    majorLabels: ['Check official RMPL member list for current updates'],
    whereNeededEn: ['Only if your playlist contains RMPL-represented member tracks'],
    whereNeededHi: ['Sirf tab jab playlist me RMPL member labels ke gaane hon'],
    officialUrl: 'https://www.rmplindia.org',
    searchUrl: 'https://www.rmplindia.org',
    searchLabelEn: 'Check RMPL Info',
    searchLabelHi: 'RMPL Info dekhein',
  },
];

export const COMPARISON_ROWS: Array<{
  featureEn: string;
  featureHi: string;
  novexEn: string;
  novexHi: string;
  pplEn: string;
  pplHi: string;
  iprsEn: string;
  iprsHi: string;
}> = [
  {
    featureEn: 'What it covers',
    featureHi: 'Kya cover karta hai',
    novexEn: 'Sound recording (master audio) of partner labels',
    novexHi: 'Partner labels ka recorded gaana (master audio)',
    pplEn: 'Sound recording (master audio) of 540+ member labels',
    pplHi: '540+ member labels ka recorded gaana (master audio)',
    iprsEn: 'Underlying lyrics & musical composition',
    iprsHi: 'Gaane ke lyrics aur music composition (dhun)',
  },
  {
    featureEn: 'Covers the other?',
    featureHi: 'Doosre ko cover karta hai?',
    novexEn: 'No — mutually exclusive from PPL',
    novexHi: 'Nahi — PPL se bilkul alag hai',
    pplEn: 'No — mutually exclusive from Novex',
    pplHi: 'Nahi — Novex se bilkul alag hai',
    iprsEn: 'No — required in addition to master license',
    iprsHi: 'Nahi — master license ke alawa alag se',
  },
  {
    featureEn: 'Flagship Labels',
    featureHi: 'Bade Music Labels',
    novexEn: 'Saregama, Zee Music, YRF, Tips, Shemaroo',
    novexHi: 'Saregama, Zee Music, YRF, Tips, Shemaroo',
    pplEn: 'T-Series, Sony, Universal, Warner, Times',
    pplHi: 'T-Series, Sony, Universal, Warner, Times',
    iprsEn: 'All member lyricists, composers & publishers',
    iprsHi: 'Member geetkar, composer aur publishers',
  },
  {
    featureEn: 'Legal Type',
    featureHi: 'Organization Type',
    novexEn: 'Private company / Assignee',
    novexHi: 'Private company / Assignee',
    pplEn: 'Collective Rights Organization (CMO)',
    pplHi: 'Collective Rights Organization (CMO)',
    iprsEn: 'Registered Copyright Society',
    iprsHi: 'Registered Copyright Society',
  },
  {
    featureEn: 'How to verify tracks',
    featureHi: 'Gaana kaise verify karein',
    novexEn: 'Official Novex portal / label list',
    novexHi: 'Novex official portal / label list',
    pplEn: 'pplindia.org/songs searchable library',
    pplHi: 'pplindia.org/songs search library',
    iprsEn: 'iprs.org repertoire inquiry',
    iprsHi: 'iprs.org website',
  },
];

export const VENUE_SCENARIOS = [
  {
    id: 'wedding',
    titleEn: 'Family Wedding / Baraat / Sangeet',
    titleHi: 'Shaadi / Baraat / Sangeet (Family)',
    needsNovex: 'check' as const,
    needsPpl: 'check' as const,
    needsIprs: 'check' as const,
    summaryEn: 'Section 52(1)(za) of the Copyright Act exempts bona fide marriage festivities. HOWEVER, luxury hotels & banquet halls often still demand NOC/licenses in their contract due to court nuances around commercial DJs.',
    summaryHi: 'Copyright Act Section 52(1)(za) ke hisaab se genuine shaadi aur marriage functions exempt hain. LEKIN bahut se 5-star hotels aur banquet halls commercial DJ ke case me contract me license/NOC maangte hain — venue policy pehle confirm karein.',
  },
  {
    id: 'corporate',
    titleEn: 'Corporate Event / Brand Launch / Conference',
    titleHi: 'Corporate Event / Launch / Conference',
    needsNovex: 'yes' as const,
    needsPpl: 'yes' as const,
    needsIprs: 'yes' as const,
    summaryEn: 'Commercial events are NOT exempt. If playing mixed Bollywood/English playlists, you generally need Novex + PPL (or restrict playlist strictly to one license or Royalty-Free music) + IPRS.',
    summaryHi: 'Corporate events exempt NAHI hote. Mixed Bollywood/English gaane bajane par aam taur par Novex + PPL + IPRS teeno zaroori hote hain (ya sirf 1 license / Royalty-Free playlist bajayein).',
  },
  {
    id: 'club',
    titleEn: 'Club / Pub / Lounge / Restaurant / Cafe',
    titleHi: 'Club / Pub / Lounge / Cafe / Restaurant',
    needsNovex: 'yes' as const,
    needsPpl: 'yes' as const,
    needsIprs: 'yes' as const,
    summaryEn: 'Requires annual public performance licenses matching the labels played. Tip: Many cafes cut licensing costs by playing strictly Royalty-Free music or only one catalog.',
    summaryHi: 'Saal bhar chalne wale venues ke liye annual license lagta hai. Tip: Bahut se cafes sirf Royalty-Free playlist ya ek hi license catalog chala kar cost bachate hain.',
  },
  {
    id: 'budget_dj',
    titleEn: 'Single-License Event (Cost Saving Mode)',
    titleHi: 'Single-License Mode (Kharcha Bachayein)',
    needsNovex: 'yes' as const,
    needsPpl: 'no' as const,
    needsIprs: 'yes' as const,
    summaryEn: 'Use SurLicense Drive Sorter! Separate your songs into Novex_Music and PPL_Music folders. If you only hold a Novex license, play ONLY from the Novex_Music folder (plus Royalty_Free).',
    summaryHi: 'SurLicense Sorter ka asli fayda! Apne gaano ko alag folders me baat lo. Agar sirf Novex license hai, to sirf Novex_Music + Royalty_Free folder se play karo (ya sirf PPL license hone par PPL_Music se).',
  },
  {
    id: 'gym_retail',
    titleEn: 'Gym / Salon / Mall / Showroom',
    titleHi: 'Gym / Salon / Mall / Showroom',
    needsNovex: 'yes' as const,
    needsPpl: 'yes' as const,
    needsIprs: 'yes' as const,
    summaryEn: 'Background music in retail/fitness spaces counts as communication to the public. Use Royalty-Free music subscriptions with commercial certificates if you want hassle-free audio.',
    summaryHi: 'Gym, salon ya showroom me background music public performance maana jaata hai. Bina jhanjhat ke chalane ke liye licensed Royalty-Free subscription ek badhiya option hai.',
  },
];

export const FAQ_ITEMS = [
  {
    qEn: 'If I have a PPL license, can I play Saregama, Zee Music, or YRF songs?',
    qHi: 'Agar mere paas PPL license hai, kya main Saregama, Zee Music ya YRF ke gaane baja sakta hoon?',
    aEn: 'No! Saregama (shifted from PPL to Novex), Zee Music Company, YRF, Tips, and Shemaroo are licensed through Novex Communications. A PPL license does NOT cover Novex tracks.',
    aHi: 'Nahi! Saregama (jo PPL se Novex me shift hua hai), Zee Music, YRF, Tips aur Shemaroo Novex Communications ke under hain. PPL license Novex ke gaano ko cover NAHI karta.',
  },
  {
    qEn: 'Does buying a song on iTunes/Spotify/YouTube Premium allow public DJ play?',
    qHi: 'Kya Spotify, YouTube Premium ya iTunes se gaana kharidne par public me DJ baja sakte hain?',
    aEn: 'No. Streaming apps and MP3 downloads are strictly for personal, non-commercial listening. Playing them at events, clubs, cafes, or public spaces still requires public performance licensing.',
    aHi: 'Nahi. Streaming apps aur MP3 downloads sirf personal sunne ke liye hote hain. Public event, cafe ya club me bajane ke liye public performance license zaroori hai.',
  },
  {
    qEn: 'What happened with Saregama (PPL vs Novex)?',
    qHi: 'Saregama PPL me hai ya Novex me?',
    aEn: 'Saregama exited PPL and assigned its public performance rights to Novex Communications. Because music labels occasionally switch licensing agents, always verify important tracks on both official portals right before your event.',
    aHi: 'Saregama ne PPL chhod kar apne public performance rights Novex Communications ko diye hain. Kyunki labels ke agreements badalte rehte hain, event se pehle official portals par zaroor double-check karein.',
  },
  {
    qEn: 'How does SurLicense identify songs in my Drive or folder?',
    qHi: 'SurLicense mere Drive ya folder ke gaano ka licence kaise pehchanta hai?',
    aEn: 'SurLicense checks: (1) Your custom rules & imported CSV/JSON lists, (2) Embedded audio ID3/M4A metadata (Publisher/TPUB, Copyright/TCOP, Album, Title, Artist), (3) Built-in Novex & PPL label/song database, and (4) File & folder names.',
    aHi: 'SurLicense 4 layers check karta hai: (1) Aapke custom rules / uploaded CSV list, (2) Audio file ke andar ke ID3/M4A tags (Publisher, Copyright, Artist, Album), (3) Built-in Novex & PPL database, aur (4) File aur folder ka naam.',
  },
  {
    qEn: 'Is SurLicense’s auto-sort 100% legally binding?',
    qHi: 'Kya SurLicense ki categorization 100% legal proof hai?',
    aEn: 'No. Neither Novex nor PPL provides a free public API for automated bulk track lookup. SurLicense is a smart organization & compliance helper. Always confirm disputed, remix, mashup, or "Verify" songs on official Novex/PPL portals.',
    aHi: 'Nahi. Novex ya PPL koi free public API nahi dete. SurLicense ek smart helper tool hai jo aapka kaam 10x fast karta hai — "Verify", "Unknown" aur "Mashup" gaano ko official portal par confirm zaroor karein.',
  },
];
