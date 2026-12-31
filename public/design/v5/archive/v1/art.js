// 하이빔 그림. 전부 새로 그린 것: 잉크 선 + 강조색 한두 곳 + 점 무늬(스캔 점군).
const DOTS='<defs><pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#111110"/></pattern><pattern id="dotsw" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#fff"/></pattern></defs>'
const ART={
mark:`<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="2" y="2" width="36" height="36" rx="9" fill="#111110"/><polygon points="9,18 31,11 31,29 9,22" fill="#FFC400"/><circle cx="9.5" cy="20" r="3.2" fill="#fff"/></svg>`,
hero:`<svg class="art" viewBox="0 0 560 420" role="img" aria-label="안전모를 쓴 사람이 비추는 빛 안에 숙소, 식사, 항공, 급여 표지가 떠 있다">
<polygon class="fy" points="212,196 560,70 560,330 212,222"/>
<g transform="translate(330 150)"><rect class="pf" x="0" y="20" width="62" height="34" rx="6"/><path class="ink" d="M0 34h62M10 20v-8h18v8"/><circle class="fb" cx="46" cy="10" r="9"/></g>
<g transform="translate(430 96)"><path class="pf" d="M0 22h58c0 18-12 30-29 30S0 40 0 22z"/><path class="ink" d="M14 12c0-6 6-6 6-12M30 12c0-6 6-6 6-12"/></g>
<g transform="translate(446 214)"><path class="pf" d="M0 26l64-22-10 20 10 20z" transform="rotate(-8 30 24)"/><circle class="fr" cx="74" cy="6" r="8"/></g>
<g transform="translate(346 252)"><rect class="pf" x="0" y="0" width="70" height="44" rx="8"/><path class="ink" d="M12 16h30M12 28h46"/><rect class="fi" x="50" y="10" width="12" height="12" rx="3"/></g>
<path class="pf" d="M70 232c0-52 38-90 86-90s84 34 88 80l20 6c6 2 6 11-1 12l-190 6c-8 0-9-12-3-14z"/>
<path class="ink" d="M156 142v-14M130 148c4-38 50-38 54 0"/>
<path class="ink" d="M92 250c-4 38 6 70 24 92M226 246c10 14 20 28 18 42l-22 8c4 18 0 32-18 38-18 6-38 4-56-4"/>
<path class="ink" d="M200 272c5-4 11-4 15 0"/><circle class="fi" cx="208" cy="282" r="4"/>
<path class="ink" d="M106 342c-26 10-48 26-62 56M170 338c22 14 54 26 78 60"/>
</svg>`,
scan:`<svg class="art" viewBox="0 0 520 340" role="img" aria-label="핸드 스캐너를 든 손이 공장을 비추고, 공장이 점으로 바뀐다">${DOTS}
<path class="inkw" d="M30 300c16-30 40-50 72-58l34-10"/>
<path d="M146 198l56-16c8-2 15 3 17 11l6 26c2 8-3 15-11 17l-56 16c-8 2-15-3-17-11l-6-26c-2-8 3-15 11-17z" fill="#111110" stroke="#fff" stroke-width="2.6"/>
<circle class="fy" cx="186" cy="218" r="13"/>
<path class="inkw" d="M160 254l-10 32c-2 8-10 12-16 10"/>
<path class="inkw" d="M228 196l66-50M232 216l76-10M232 236l66 36" stroke-dasharray="2 9"/>
<path d="M318 296V134l56-36v66l50-30v60l56-26v128z" fill="url(#dotsw)"/>
<path class="inkw" d="M318 296V134l56-36v66l50-30v60"/>
<rect class="fb" x="336" y="230" width="30" height="66"/><rect class="fr" x="440" y="250" width="22" height="22"/>
</svg>`,
pick:`<svg class="art" viewBox="0 0 520 340" role="img" aria-label="현장 카드 세 장 가운데 한 장을 집는 손">
<rect class="pf" x="66" y="92" width="126" height="168" rx="12" transform="rotate(-8 129 176)"/>
<rect class="pf" x="330" y="88" width="126" height="168" rx="12" transform="rotate(7 393 172)"/>
<rect class="pf" x="196" y="50" width="132" height="178" rx="12"/>
<rect class="fy" x="196" y="50" width="132" height="54" rx="12"/>
<rect class="ink" x="196" y="50" width="132" height="178" rx="12"/>
<path class="ink" d="M196 104h132M216 130h88M216 152h64M216 174h78"/>
<circle class="fb" cx="300" cy="78" r="10"/>
<path class="pf" d="M242 340c-6-28-4-54 12-74l-16-28c-5-10 8-18 15-10l19 22 6-48c2-11 18-11 19 0l4 38c12-6 28 0 32 16 10 0 19 10 17 22l-6 62z"/>
</svg>`,
board:`<svg class="art" viewBox="0 0 520 340" role="img" aria-label="지원자 카드를 옆 칸으로 옮기는 손">
<rect class="pf" x="20" y="30" width="150" height="280" rx="14"/><rect class="pf" x="186" y="30" width="150" height="280" rx="14"/><rect class="pf" x="352" y="30" width="150" height="280" rx="14"/>
<path class="ink" d="M36 58h60M202 58h60M368 58h60"/>
<rect class="pf" x="34" y="78" width="122" height="52" rx="8"/><rect class="pf" x="34" y="140" width="122" height="52" rx="8"/>
<rect class="pf" x="200" y="78" width="122" height="52" rx="8"/>
<rect class="fy" x="286" y="150" width="130" height="58" rx="8" transform="rotate(-6 351 179)"/><rect class="ink" x="286" y="150" width="130" height="58" rx="8" transform="rotate(-6 351 179)"/>
<circle class="fr" cx="310" cy="176" r="9"/><path class="ink" d="M328 168l56-6M328 184l40-4"/>
<path class="pf" d="M400 340c-4-22 0-40 12-54l-10-30c-3-10 11-15 15-6l12 26 30-10c12-3 22 6 22 18l-2 56z"/>
</svg>`,
face:`<svg class="art" viewBox="0 0 200 200" role="img" aria-label="안전모를 쓴 사람 얼굴">
<circle class="fy" cx="100" cy="100" r="92"/>
<path class="pf" d="M46 96c0-30 24-52 54-52s52 20 54 46l10 4c4 1 4 7-1 8l-118 3c-5 0-5-7 0-8z"/>
<path class="ink" d="M100 44v-9M62 108c-2 24 6 44 20 56 12 10 30 10 42 0 10-8 16-22 18-38"/>
<circle class="fi" cx="88" cy="126" r="3.4"/><circle class="fi" cx="120" cy="126" r="3.4"/><path class="ink" d="M94 146c6 5 14 5 20 0"/>
</svg>`,
}
document.querySelectorAll('[data-art]').forEach(e=>{e.innerHTML=ART[e.dataset.art]||''})
