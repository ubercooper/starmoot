/* Starmoot: original art, all drawn in code. Portraits are SVG, planets and ships are canvas. */
(function (H) {
  const D = H.data;

  // ---------- Portraits ----------
  let uid = 0;
  const P = {
    human: () => `
      <path d="M38 200c2-34 26-46 62-46s60 12 62 46z" fill="#28406b"/><path d="M100 154c36 0 60 12 62 46h-46z" fill="#1c2f54"/>
      <path d="M72 156l28 22 28-22 8 8-36 32-36-32z" fill="#e9eef8"/><path d="M100 178l7 22H93z" fill="#4c9bff"/>
      <path d="M82 132h36v30l-18 15-18-15z" fill="#8a5638"/>
      <path d="M62 84c-3-40 18-58 40-58s42 20 38 60c-2 30-20 60-39 60s-37-32-39-62z" fill="#a86c48"/>
      <path d="M104 26c20 2 40 20 36 60-2 30-20 60-39 60 14-14 22-32 20-62-1-24-6-44-17-58z" fill="#8a5638"/>
      <path d="M58 92C48 40 74 12 104 14c32 2 48 30 38 78-4-24-16-40-34-46-18 10-40 8-50 46z" fill="#251d22"/>
      <path d="M96 14c36-6 58 30 46 78-3-22-12-36-26-42z" fill="#37292e"/><circle cx="104" cy="13" r="15" fill="#251d22"/>
      <path d="M72 82q10-7 20 0M110 82q10-7 20 0" stroke="#251d22" stroke-width="4" fill="none" stroke-linecap="round"/>
      <ellipse cx="83" cy="93" rx="8" ry="5" fill="#fff"/><ellipse cx="120" cy="93" rx="8" ry="5" fill="#f4eee8"/><circle cx="84" cy="93" r="4.4" fill="#2a1a14"/><circle cx="119" cy="93" r="4.4" fill="#2a1a14"/>
      <path d="M100 94l-5 19q6 4 12 0" stroke="#74452c" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M87 126q14 9 28 0-14-6-28 0z" fill="#6d2f2b"/>
      <circle cx="60" cy="106" r="4" fill="#ffd76b"/><circle cx="142" cy="106" r="4" fill="#ffd76b"/>`,
    thessk: () => `
      <path d="M30 200c6-40 30-52 70-52s64 12 70 52z" fill="#7a3f1c"/><path d="M54 200c4-26 20-36 46-36s42 10 46 36z" fill="#e8c27a"/>
      <path d="M72 180h56M66 190h68" stroke="#c4964d" stroke-width="4"/>
      <path d="M100 18c44 0 74 34 70 66-3 22-14 28-24 40-10 14-24 34-46 34s-36-20-46-34C44 112 33 106 30 84c-4-32 26-66 70-66z" fill="#c9782f"/>
      <path d="M100 18c44 0 74 34 70 66-3 22-14 28-24 40-10 14-24 34-46 34 18-20 34-50 30-90-2-22-14-40-30-50z" fill="#a3561f"/>
      <path d="M100 6l12 34-12 26-12-26zM68 14l12 30-14 18-10-24zM132 14l-12 30 14 18 10-24zM38 36l22 20-8 20-18-18zM162 36l-22 20 8 20 18-18z" fill="#f2b24c"/>
      <path d="M100 6l12 34-12 26zM132 14l12 24-10 24-14-18zM162 36l4 22-18 18-8-20z" fill="#d38a2d"/>
      <path d="M44 82q18-14 34 8-20 14-34-8zM156 82q-18-14-34 8 20 14 34-8z" fill="#ffe36e"/><path d="M61 76q4 9 1 19-5-9-1-19zM139 76q-4 9-1 19 5-9 1-19z" fill="#1d0f08"/>
      <path d="M40 74q22-14 42 10M160 74q-22-14-42 10" stroke="#6b3412" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M90 112l3 7M110 112l-3 7" stroke="#4b230c" stroke-width="5" stroke-linecap="round"/><path d="M62 124q38 24 76 0" stroke="#4b230c" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M76 130l4 9 5-6zM124 130l-4 9-5-6z" fill="#fff4dc"/>`,
    ombrel: () => `
      <g fill="none" stroke-linecap="round"><path d="M56 118c-16 24 10 36-8 78M76 124c-8 26 12 40 0 76M100 126c6 26-10 44 0 74M124 124c12 26-10 40 2 76M144 118c18 24-8 40 10 78" stroke="#c95aa0" stroke-width="9"/><path d="M66 122c-10 26 10 36-6 72M88 126c-6 24 8 40 0 70M112 126c8 24-6 42 2 70M134 122c12 24-8 38 6 72" stroke="#f7b6dd" stroke-width="4"/></g>
      <path d="M22 106C18 46 56 14 100 14s82 32 78 92c-10 20-20 8-30 20-10-10-18 4-28 8-8-8-12-6-20 0-8-6-12-8-20 0-10-4-18-18-28-8-10-12-20 0-30-20z" fill="#e66bb4"/>
      <path d="M110 15c42 4 72 36 68 91-10 20-20 8-30 20-8-8-14-2-20 2 20-40 14-84-18-113z" fill="#bd4590"/>
      <path d="M40 78c2-32 26-50 52-52-22 12-36 30-38 56-4 8-14 6-14-4z" fill="#fbd0ea" opacity=".75"/>
      <ellipse cx="100" cy="56" rx="26" ry="20" fill="#ffd8f0" opacity=".55"/><ellipse cx="100" cy="56" rx="13" ry="10" fill="#fff" opacity=".85"/>
      <ellipse cx="72" cy="94" rx="13" ry="16" fill="#2b0f33"/><ellipse cx="128" cy="94" rx="13" ry="16" fill="#2b0f33"/><circle cx="68" cy="88" r="5" fill="#8ff2ff"/><circle cx="124" cy="88" r="5" fill="#8ff2ff"/><circle cx="76" cy="101" r="2.5" fill="#8ff2ff"/><circle cx="132" cy="101" r="2.5" fill="#8ff2ff"/>`,
    karnoth: () => `
      <path d="M14 200l12-38 44-22h60l44 22 12 38z" fill="#5d4437"/><path d="M130 140l44 22 12 38h-60z" fill="#453129"/><path d="M26 162l44-22 10 26-30 14z" fill="#846352"/>
      <path d="M52 40l34-22 38 4 28 28 6 48-20 48-44 14-40-18-14-46z" fill="#8c6a57"/><path d="M124 22l28 28 6 48-20 48-44 14 22-58z" fill="#674a3c"/><path d="M52 40l34-22 10 26-28 24-24 10z" fill="#ad8871"/><path d="M96 44l28-22 28 28-30 18z" fill="#9b7662"/>
      <path d="M46 74l52-6 56 4-4 16-44 6-10 0-46-4z" fill="#4a332a"/>
      <path d="M56 80l28 0-6 11-18-2zM116 80l30-1-6 11-20 1z" fill="#ff8a3a"/><path d="M62 82l12 0-3 6-7-1zM124 82l12 0-3 6-7 0z" fill="#ffe08a"/>
      <path d="M90 94l20 0 8 24-18 6-18-6z" fill="#77584a"/><path d="M100 94h10l8 24-18 6z" fill="#5a4035"/><path d="M68 132l66 0-8 10-50 2z" fill="#38251e"/>
      <path d="M70 22l-6 24 10 16M136 104l-12 14 4 10M54 112l12 8" stroke="#ff8a3a" stroke-width="3" fill="none"/><path d="M86 18l8-14 12 4 6 13zM128 24l12-10 10 12 0 22z" fill="#c79f86"/>`,
    vireth: () => `
      <path d="M46 200c0-30 18-44 54-44s54 14 54 44z" fill="#4a3324"/><path d="M60 170q20 14 12 30M100 160q-6 20 4 40M138 170q-18 12-8 30" stroke="#6c4c34" stroke-width="5" fill="none"/>
      <path d="M100 70C70 72 22 58 14 22c34-4 66 10 86 48zM100 70c30 2 78-12 86-48-34-4-66 10-86 48z" fill="#2f7f3d"/><path d="M100 72C92 44 88 20 100 0c12 20 8 44 0 72z" fill="#8fd668"/><path d="M100 72C80 54 52 40 48 8c28 8 48 30 52 64zM100 72c20-18 48-32 52-64-28 8-48 30-52 64z" fill="#4fae4c"/><path d="M100 72c20-18 48-32 52-64-18 14-40 34-52 64z" fill="#3a9040"/>
      <path d="M58 88c2-24 20-34 42-34s40 10 42 34c2 34-14 72-42 72S56 122 58 88z" fill="#a8cf77"/><path d="M104 54c20 1 36 11 38 34 2 34-14 72-42 72 20-24 26-70 4-106z" fill="#7fae55"/>
      <path d="M66 96c10-14 24-8 28 6-12 8-24 6-28-6zM134 96c-10-14-24-8-28 6 12 8 24 6 28-6z" fill="#23381b"/><circle cx="80" cy="98" r="5" fill="#ffd84f"/><circle cx="120" cy="98" r="5" fill="#ffd84f"/>
      <path d="M86 134q14 8 28 0" stroke="#3d5a2a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M100 62v26M78 68q4 10 0 18M122 68q-4 10 0 18" stroke="#6d9a48" stroke-width="3" fill="none"/>
      <circle cx="58" cy="66" r="8" fill="#ff8fa8"/><circle cx="58" cy="66" r="3" fill="#ffe28a"/><circle cx="146" cy="72" r="6" fill="#ff8fa8"/><circle cx="146" cy="72" r="2.4" fill="#ffe28a"/>`,
    quillin: () => `
      <path d="M32 200c2-36 26-54 68-54s66 18 68 54z" fill="#1f7f86"/><path d="M58 200l12-38 14 38zM88 200l12-42 12 42zM118 200l12-38 14 38z" fill="#7fe0d6"/>
      <path d="M96 40C70 28 44 30 18 14c10 24 26 34 44 40-18 2-32-2-46-10 12 24 34 32 56 32zM104 34c18-18 20-24 26-34 6 18 2 32-6 42 14-8 20-16 26-28 6 24-6 42-26 54z" fill="#2aa7a6"/>
      <path d="M100 32c36 0 56 26 54 60-2 36-24 64-54 64s-52-28-54-64c-2-34 18-60 54-60z" fill="#e9f4ee"/><path d="M104 32c34 2 52 27 50 60-2 36-24 64-54 64 26-30 32-88 4-124z" fill="#c3dcd6"/>
      <path d="M46 84c4-34 26-52 54-52s50 18 54 52c-16-18-34-18-54 2-20-20-38-20-54-2z" fill="#46c9c4"/><path d="M104 32c26 2 46 20 50 52-16-18-34-18-54 2 14-14 14-36 4-54z" fill="#2b9e9d"/>
      <circle cx="74" cy="92" r="15" fill="#10363b"/><circle cx="126" cy="92" r="15" fill="#10363b"/><circle cx="74" cy="92" r="11" fill="#ffc53a"/><circle cx="126" cy="92" r="11" fill="#ffc53a"/><circle cx="75" cy="92" r="6" fill="#111"/><circle cx="125" cy="92" r="6" fill="#111"/><circle cx="72" cy="88" r="2.4" fill="#fff"/><circle cx="122" cy="88" r="2.4" fill="#fff"/>
      <path d="M82 102q18-12 36 0l-10 28q-8 22-10 22t-6-20z" fill="#f59a2f"/><path d="M100 97q10 0 18 5l-10 28q-8 22-10 22 6-26 2-55z" fill="#cc7417"/><path d="M56 78l30 6M144 78l-30 6" stroke="#10363b" stroke-width="5" stroke-linecap="round"/>`,
    fennari: () => `
      <path d="M36 200c4-34 26-48 64-48s60 14 64 48z" fill="#3b4a63"/><path d="M58 164q42 34 84 0l12 14q-54 38-108 0z" fill="#f3f0ec"/>
      <path d="M46 92L34 8l52 40zM154 92l12-84-52 40z" fill="#d95a30"/><path d="M54 70L46 28l28 24zM146 70l8-42-28 24z" fill="#3a1d1d"/>
      <path d="M100 38c36 0 62 24 62 54-8 22-34 32-42 50-6 12-12 20-20 20s-14-8-20-20c-8-18-34-28-42-50 0-30 26-54 62-54z" fill="#ff7547"/><path d="M102 38c36 0 60 24 60 54-8 22-34 32-42 50-6 12-12 20-20 20 10-36 16-84 2-124z" fill="#dd5426"/>
      <path d="M38 92c18-4 40 6 54 34l8 8 8-8c14-28 36-38 54-34-8 22-34 32-42 50-6 12-12 20-20 20s-14-8-20-20c-8-18-34-28-42-50z" fill="#fff6ee"/><path d="M108 126c14-28 36-38 54-34-8 22-34 32-42 50-6 12-12 20-20 20 4-12 6-24 8-36z" fill="#ead9cc"/>
      <path d="M60 86q16-8 26 10-18 4-26-10zM140 86q-16-8-26 10 18 4 26-10z" fill="#bdf0ff"/><ellipse cx="75" cy="90" rx="3" ry="6" fill="#14202b"/><ellipse cx="125" cy="90" rx="3" ry="6" fill="#14202b"/>
      <path d="M90 140q10-6 20 0-2 10-10 12-8-2-10-12z" fill="#241519"/><path d="M52 74l32 10M148 74l-32 10" stroke="#8a2f14" stroke-width="5" stroke-linecap="round"/><path d="M118 50l14 44" stroke="#fff6ee" stroke-width="3" stroke-linecap="round"/>`,
    axiom: () => `
      <path d="M30 200l10-34 34-12h52l34 12 10 34z" fill="#5c6675"/><path d="M126 154l34 12 10 34h-48z" fill="#434c5a"/><rect x="84" y="138" width="32" height="26" fill="#2c323d"/><path d="M84 146h32M84 154h32" stroke="#8c97a8" stroke-width="3"/>
      <rect x="44" y="34" width="112" height="108" rx="30" fill="#ccd4df"/><path d="M106 34h20a30 30 0 0130 30v48a30 30 0 01-30 30h-20z" fill="#a1abba"/><rect x="54" y="42" width="60" height="8" rx="4" fill="#f5f8fc"/>
      <rect x="56" y="66" width="88" height="42" rx="21" fill="#171b24"/><circle cx="82" cy="87" r="13" fill="#e2443a"/><circle cx="82" cy="87" r="6" fill="#ffd0c4"/><circle cx="118" cy="87" r="7" fill="#e2443a"/><circle cx="118" cy="87" r="3" fill="#ffd0c4"/>
      <path d="M78 122h44" stroke="#171b24" stroke-width="5" stroke-dasharray="4 4"/><rect x="32" y="70" width="14" height="36" rx="6" fill="#7b8697"/><rect x="154" y="70" width="14" height="36" rx="6" fill="#626c7c"/>
      <path d="M100 34V14M132 36l10-18" stroke="#8c97a8" stroke-width="5"/><circle cx="100" cy="11" r="7" fill="#e2443a"/><circle cx="144" cy="15" r="5" fill="#ccd4df"/><path d="M48 176h26M126 176h26" stroke="#e2443a" stroke-width="4"/>`,
    zhikt: () => `
      <path d="M26 200c6-34 32-48 74-48s68 14 74 48z" fill="#6b6417"/><path d="M60 162q40 22 80 0M46 182q54 24 108 0" stroke="#3e3a0d" stroke-width="5" fill="none"/>
      <path d="M78 48C66 20 40 10 18 18M122 48c12-28 38-38 60-30" stroke="#8f871f" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="18" cy="18" r="8" fill="#e9e157"/><circle cx="182" cy="18" r="8" fill="#e9e157"/>
      <path d="M100 36c34 0 52 20 50 48-2 30-20 44-28 62-4 10-12 16-22 16s-18-6-22-16c-8-18-26-32-28-62-2-28 16-48 50-48z" fill="#d8d043"/><path d="M102 36c32 0 50 20 48 48-2 30-20 44-28 62-4 10-12 16-22 16 14-30 20-90 2-126z" fill="#a59d28"/><path d="M100 36v46M84 40l10 38M116 40l-10 38" stroke="#837b1b" stroke-width="3"/>
      <path d="M40 78c0-20 22-26 36-8 12 16 14 36 6 44-18 4-42-12-42-36zM160 78c0-20-22-26-36-8-12 16-14 36-6 44 18 4 42-12 42-36z" fill="#5a1f3d"/><path d="M48 76c2-10 14-10 20-2-6 2-14 6-16 14-4-4-4-8-4-12zM132 74c6-8 16-6 19 2-8 0-14 4-17 10-3-4-3-8-2-12z" fill="#e67aa4"/>
      <circle cx="90" cy="60" r="4" fill="#5a1f3d"/><circle cx="110" cy="60" r="4" fill="#5a1f3d"/><path d="M84 132c-14 8-14 28-2 34 0-12 6-18 14-22zM116 132c14 8 14 28 2 34 0-12-6-18-14-22z" fill="#5f5812"/><path d="M90 126h20l-10 14z" fill="#3e3a0d"/>`,
    nulth: () => `
      <path d="M20 200c0-90 24-178 80-184 56 6 80 94 80 184z" fill="#2f2357"/><path d="M104 16c54 8 76 96 76 184h-50c10-70 6-140-26-184z" fill="#221843"/><path d="M34 160c6-70 24-126 58-138-22 34-32 82-34 140z" fill="#4c3b86"/>
      <path d="M100 42c30 4 42 38 42 78 0 30-18 54-42 54s-42-24-42-54c0-40 12-74 42-78z" fill="#0c0818"/>
      <g fill="#b79bff"><ellipse cx="82" cy="96" rx="11" ry="7" transform="rotate(18 82 96)"/><ellipse cx="118" cy="96" rx="11" ry="7" transform="rotate(-18 118 96)"/></g><g fill="#fff"><ellipse cx="83" cy="96" rx="5" ry="3.4" transform="rotate(18 83 96)"/><ellipse cx="117" cy="96" rx="5" ry="3.4" transform="rotate(-18 117 96)"/></g>
      <ellipse cx="100" cy="74" rx="6" ry="9" fill="#b79bff"/><ellipse cx="100" cy="74" rx="2.6" ry="4.6" fill="#fff"/>
      <path d="M82 134c4 16-6 26 0 44M94 138c2 16-4 24 0 44M108 138c-2 16 6 26 0 44M119 134c-2 16 6 24 0 42" stroke="#6a53b8" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M60 196c10-14 24-18 40-18s30 4 40 18" stroke="#8a70e0" stroke-width="4" fill="none"/>`,
    snorrin: () => `
      <path d="M22 200c4-34 30-50 78-50s74 16 78 50z" fill="#8f1f38"/><path d="M100 150c48 0 74 16 78 50h-60c4-20-2-38-18-50z" fill="#6d1529"/>
      <path d="M40 166c30 24 90 24 120 0l8 16c-40 30-96 30-136 0z" fill="#f6efe6"/><path d="M52 176l6 12M72 183l3 12M128 183l-3 12M148 176l-6 12" stroke="#d3c4b4" stroke-width="4" stroke-linecap="round"/>
      <circle cx="100" cy="187" r="12" fill="#ffc94d"/><path d="M100 175a12 12 0 010 24z" fill="#dc9a25"/>
      <path d="M100 24c44 0 74 28 76 72 2 42-30 72-76 72s-78-30-76-72c2-44 32-72 76-72z" fill="#e9c48f"/><path d="M106 24c42 2 68 30 70 72 2 42-30 72-76 72 40-26 46-92 6-144z" fill="#d1a56c"/>
      <path d="M46 40C28 40 12 58 10 92c-1 12 10 16 18 8 10-10 24-24 38-44zM154 40c18 0 34 18 36 52 1 12-10 16-18 8-10-10-24-24-38-44z" fill="#33262a"/><path d="M46 40c8 2 14 8 20 16-14 20-28 34-38 44 2-24 8-44 18-60zM154 40c-8 2-14 8-20 16 14 20 28 34 38 44-2-24-8-44-18-60z" fill="#4b393c"/>
      <path d="M78 48q22 13 44 0M72 61q28 15 56 0" stroke="#a87b48" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M100 40v14" stroke="#a87b48" stroke-width="5" stroke-linecap="round"/>
      <path d="M100 84c20 0 28 10 40 24 12 16 4 40-14 46-8 3-18 4-26 4s-18-1-26-4c-18-6-26-30-14-46 12-14 20-24 40-24z" fill="#40302f"/><path d="M104 84c18 1 25 11 36 24 12 16 4 40-14 46-8 3-18 4-26 4 22-16 24-48 4-74z" fill="#2c2023"/>
      <ellipse cx="62" cy="93" rx="22" ry="21" fill="#33262a"/><ellipse cx="138" cy="93" rx="22" ry="21" fill="#2c2023"/><circle cx="62" cy="93" r="17" fill="#fff"/><circle cx="138" cy="93" r="17" fill="#f3ece4"/><circle cx="65" cy="94" r="13" fill="#6b3a1c"/><circle cx="135" cy="94" r="13" fill="#6b3a1c"/><circle cx="65" cy="94" r="8" fill="#150c0a"/><circle cx="135" cy="94" r="8" fill="#150c0a"/><circle cx="60" cy="87" r="4.5" fill="#fff"/><circle cx="130" cy="87" r="4.5" fill="#fff"/>
      <path d="M44 68q12-9 26-3M156 68q-12-9-26-3" stroke="#a87b48" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M78 98q22-20 44 0" stroke="#6b5150" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M87 104q13-8 26 0c2 8-6 14-13 15-7-1-15-7-13-15z" fill="#120b0d"/><path d="M92 105q8-4 14 0" stroke="#6b5b60" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M91 131h18v12c0 13-18 13-18 0z" fill="#f2728c"/><path d="M100 132v14" stroke="#c94a68" stroke-width="3" stroke-linecap="round"/><path d="M100 118v9q-10 13-28 6M100 127q10 13 28 6" stroke="#0f090b" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
  };
  const BG = { human: ['#9cc3f2', '#3a5f9e'], thessk: ['#ffe0a0', '#d06a35'], ombrel: ['#2c9bb3', '#123a69'], karnoth: ['#f0733a', '#641f1f'], vireth: ['#f4e7a4', '#74a95b'], quillin: ['#fff0cd', '#e8a978'],
    fennari: ['#dceef6', '#7da4bd'], axiom: ['#d58fd2', '#573a7c'], zhikt: ['#a3c26a', '#3d5a37'], nulth: ['#8f87a8', '#3b3550'], snorrin: ['#bfe3dc', '#4f8f94'] };
  function portrait(sp, cls) {
    const id = 'pg' + (++uid), b = BG[sp];
    return `<svg class="portrait ${cls || ''}" viewBox="0 0 200 200" role="img" aria-label="${D.SPECIES[sp].adj} leader"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="${b[0]}"/><stop offset="1" stop-color="${b[1]}"/></linearGradient></defs>
      <rect width="200" height="200" fill="url(#${id})"/><circle cx="46" cy="44" r="30" fill="#fff" opacity=".22"/><path d="M0 150q50-26 100-10t100-14v74H0z" fill="${b[1]}" opacity=".5"/>${P[sp]()}</svg>`;
  }

  // ---------- Planets ----------
  function hash(x, y, z, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  const sm = t => t * t * (3 - 2 * t);
  function noise(x, y, z, s) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = sm(x - xi), v = sm(y - yi), w = sm(z - zi), L = (a, b, t) => a + (b - a) * t;
    const c = (i, j, k) => hash(xi + i, yi + j, zi + k, s);
    return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
  }
  function fbm(x, y, z, s, o) { let a = .5, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * noise(x, y, z, s + i); n += a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return t / n; }
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const ATMO = { ocean: '#8fd6ff', terran: '#8fc4ff', jungle: '#b8f0a8', steppe: '#f0e2a0', arid: '#ffcfa0', desert: '#ffdca0', tundra: '#dff3ff', barren: '#8a8488', inferno: '#ff7a3a', toxic: '#e6ec70', irradiated: '#e79bff' };
  const cache = new Map();
  // Draws a lit planet with terrain that matches its biome. Returns a canvas.
  function planet(biome, look, px, lights) {
    const k = [biome, look, px, lights | 0].join();
    if (cache.has(k)) return cache.get(k);
    const c = document.createElement('canvas'); c.width = c.height = px;
    const g = c.getContext('2d'), im = g.createImageData(px, px), d = im.data;
    const [lo, mid, hi] = D.BIOMES[biome].colors.map(rgb), at = rgb(ATMO[biome]);
    const R = px * .43, C = px / 2, oct = px > 120 ? 5 : 3, s = look % 9973;
    const wet = { ocean: .62, terran: .52, jungle: .4, steppe: .3, tundra: .34 }[biome] || 0;
    const cloud = { ocean: .56, terran: .55, jungle: .54, steppe: .62, toxic: .5, tundra: .6 }[biome] || 9;
    const lx = -.55, ly = -.5, lz = .67;
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
      const nx = (x + .5 - C) / R, ny = (y + .5 - C) / R, r2 = nx * nx + ny * ny, i = (y * px + x) * 4;
      if (r2 > 1) {
        const r = Math.sqrt(r2), halo = Math.max(0, 1 - (r - 1) / .15), lit = Math.max(0, (-nx * .74 - ny * .67) / r * .6 + .4);
        if (halo > 0) { d[i] = at[0]; d[i + 1] = at[1]; d[i + 2] = at[2]; d[i + 3] = 150 * halo * halo * lit; }
        continue;
      }
      const nz = Math.sqrt(1 - r2), tx = nx * .94 + ny * .34, ty = ny * .94 - nx * .34;
      let h = fbm(tx * 1.9 + 7, ty * 1.9 + 3, nz * 1.9 + 11, s, oct), col, glow = 0;
      h = Math.min(1, Math.max(0, (h - .5) * 1.9 + .5));
      if (biome === 'inferno') {
        const v = Math.abs(fbm(tx * 3 + 1, ty * 3, nz * 3, s + 40, oct) - .5) * 9;
        col = mix(lo, mid, h * .7); glow = Math.max(0, 1 - v) * (.4 + h * .8); col = mix(col, hi, Math.min(1, glow));
      } else if (biome === 'barren') {
        const cr = fbm(tx * 6, ty * 6, nz * 6, s + 9, 2); col = mix(lo, hi, h * .7 + (cr > .6 ? .3 : cr < .38 ? -.12 : 0));
      } else if (biome === 'desert' || biome === 'arid') {
        const band = Math.sin(ty * 9 + h * 7) * .5 + .5; col = mix(mix(lo, mid, h * 1.2 > 1 ? 1 : h * 1.2), hi, band * .5);
      } else if (biome === 'irradiated') {
        const band = Math.sin(ty * 5 + h * 9) * .5 + .5; col = mix(mix(lo, mid, band), hi, Math.max(0, h - .55) * 2);
      } else if (h < wet) col = mix(biome === 'terran' || biome === 'steppe' ? [22, 74, 120] : lo, biome === 'jungle' ? [28, 110, 100] : biome === 'tundra' ? [120, 160, 185] : biome === 'ocean' ? mid : [52, 128, 170], h / wet);
      else { const q = (h - wet) / (1 - wet); col = biome === 'ocean' ? mix([70, 140, 96], [214, 202, 150], q * 2 > 1 ? 1 : q * 2) : mix(mid, hi, q * .85); }
      if ((biome === 'terran' || biome === 'steppe') && Math.abs(ty) + h * .16 > .97) col = [244, 248, 252];
      if (cloud < 1) { const q = fbm(tx * 2.4 + 30, ty * 4.4, nz * 2.4, s + 77, oct); if (q > cloud) col = mix(col, biome === 'toxic' ? [238, 238, 160] : [255, 255, 255], Math.min(.85, (q - cloud) * 7)); }
      const lit0 = nx * lx + ny * ly + nz * lz, lit = Math.max(0, lit0), sh = .07 + 1.05 * Math.pow(lit, .8), rim = Math.pow(1 - nz, 3) * Math.max(0, lit0 + .35);
      let o = [col[0] * sh, col[1] * sh, col[2] * sh];
      if (glow > 0) o = mix(o, hi, Math.min(1, glow) * (1 - lit) * .8);
      if (lights && lit0 < .12 && nz > .2) { const q = noise(tx * 22, ty * 22, nz * 22, s + 5), b = noise(tx * 5, ty * 5, nz * 5, s + 6); if (q > .72 && b > .5) o = mix(o, [255, 214, 140], Math.min(1, (q - .72) * 7) * Math.min(1, lights / 60 + .3)); }
      o = mix(o, at, Math.min(.75, rim));
      const edge = Math.min(1, (1 - Math.sqrt(r2)) * R);
      d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = 255 * Math.max(edge, .35);
    }
    g.putImageData(im, 0, 0);
    if (cache.size > 160) cache.delete(cache.keys().next().value);
    cache.set(k, c);
    return c;
  }

  // ---------- Ships ----------
  const STYLE = { human: 0, thessk: 0, fennari: 0, quillin: 1, ombrel: 1, vireth: 1, nulth: 1, axiom: 2, karnoth: 2, zhikt: 2, snorrin: 2 };
  // Outlines for half a hull, nose to the right, in units of ship length. Mirrored to make the other half.
  const HULL = [
    [[[.5, 0], [.1, .12], [-.2, .34], [-.45, .38], [-.3, .1], [-.4, 0]], [[.5, 0], [.2, .1], [.1, .12], [-.1, .16], [-.3, .3], [-.48, .1], [-.42, 0]], [[.46, 0], [.4, .13], [-.1, .13], [-.16, .3], [-.44, .3], [-.44, 0]]],
    [[[.5, 0], [.3, .09], [-.05, .14], [-.2, .36], [-.48, .42], [-.38, .14], [-.46, 0]], [[.5, 0], [.34, .13], [.05, .2], [-.1, .4], [-.34, .44], [-.28, .2], [-.5, .1], [-.45, 0]], [[.48, 0], [.42, .15], [.05, .15], [0, .28], [-.3, .28], [-.34, .17], [-.48, .17], [-.48, 0]]],
    [[[.5, 0], [.4, .08], [.1, .12], [.02, .24], [-.16, .26], [-.24, .4], [-.46, .42], [-.4, .16], [-.48, .1], [-.48, 0]], [[.5, 0], [.4, .14], [.16, .24], [.02, .3], [-.12, .22], [-.24, .42], [-.44, .4], [-.4, .2], [-.5, .12], [-.46, 0]], [[.5, 0], [.5, .08], [.3, .18], [.04, .18], [.04, .32], [-.22, .32], [-.22, .2], [-.4, .2], [-.4, .3], [-.5, .3], [-.5, 0]]],
    [[[.5, 0], [.46, .06], [.2, .12], [.16, .22], [0, .2], [-.06, .34], [-.3, .36], [-.36, .46], [-.5, .44], [-.44, .18], [-.5, .14], [-.5, 0]], [[.5, 0], [.44, .12], [.26, .2], [.12, .34], [0, .3], [-.08, .2], [-.18, .42], [-.36, .46], [-.34, .26], [-.5, .24], [-.46, 0]], [[.5, 0], [.5, .12], [.34, .12], [.28, .26], [.08, .26], [.08, .38], [-.18, .38], [-.18, .24], [-.3, .24], [-.3, .4], [-.5, .4], [-.5, 0]]]
  ];
  function shade(hex, k) { const c = rgb(hex); const t = k > 0 ? [255, 255, 255] : [16, 12, 24]; const m = mix(c, t, Math.abs(k)); return `rgb(${m.map(Math.round).join()})`; }
  // Draw a ship centred on x,y. dir 1 faces right, -1 faces left.
  function ship(g, sp, hull, x, y, len, dir, opt) {
    opt = opt || {};
    const pts = HULL[hull][STYLE[sp] || 0], col = opt.color || D.SPECIES[sp].color;
    g.save(); g.translate(x, y); if (opt.rot) g.rotate(opt.rot); g.scale(len * dir, len);
    if (opt.engine !== false) {
      const fl = opt.flick || 0; g.fillStyle = '#ffd9b0'; g.beginPath(); g.moveTo(-.44, -.07); g.lineTo(-.68 - fl * .12, 0); g.lineTo(-.44, .07); g.fill();
      g.fillStyle = '#ff7a4d'; g.globalAlpha = .6; g.beginPath(); g.moveTo(-.44, -.1); g.lineTo(-.84 - fl * .2, 0); g.lineTo(-.44, .1); g.fill(); g.globalAlpha = 1;
    }
    const half = s => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1] * s) : g.moveTo(p[0], p[1] * s))); g.closePath(); g.fill(); };
    g.fillStyle = '#dfe2ea'; half(-1); g.fillStyle = '#a6a9ba'; half(1);
    g.fillStyle = col; g.beginPath(); g.moveTo(-.2, -.02); g.lineTo(-.4, -.24); g.lineTo(-.44, -.05); g.closePath(); g.fill();
    g.fillStyle = shade(col, -.35); g.beginPath(); g.moveTo(-.2, .02); g.lineTo(-.4, .24); g.lineTo(-.44, .05); g.closePath(); g.fill();
    g.fillStyle = shade(col, -.55); g.beginPath(); g.ellipse(.2, 0, .12, .035, 0, 0, 7); g.fill();
    if (hull >= 2) { g.fillStyle = '#767a90'; for (let i = 0; i < hull + 1; i++) g.fillRect(-.3 + i * .14, -.13, .06, .035), g.fillRect(-.3 + i * .14, .095, .06, .035); }
    g.restore();
  }
  function warden(g, x, y, r, t) {
    g.save(); g.translate(x, y);
    g.strokeStyle = '#cdb98a'; g.lineWidth = r * .1;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, 0, r, r * .32, t * .3 + i * 1.05, 0, 7); g.stroke(); }
    g.fillStyle = '#5b4a35'; g.beginPath(); g.arc(0, 0, r * .52, 0, 7); g.fill(); g.fillStyle = '#87704f'; g.beginPath(); g.arc(-r * .08, -r * .08, r * .42, 0, 7); g.fill();
    g.fillStyle = '#ff5a3c'; g.beginPath(); g.arc(-r * .12, 0, r * .2, 0, 7); g.fill(); g.fillStyle = '#ffe3c0'; g.beginPath(); g.arc(-r * .12, 0, r * .09, 0, 7); g.fill();
    g.restore();
  }

  H.art = { HULL, STYLE, portrait, planet, ship, warden, shade, rgb, noise, fbm };
})(globalThis.H);
