const paths = {
  flask: '<path d="M9 3h6M10 3v6l-6 10a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3L14 9V3M7 15h10"/><path d="M10 18h.01M14 19h.01"/>',
  home: '<path d="m3 10 9-7 9 7v10H15v-7H9v7H3z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 4.2 2c-1.2 1-1.7 1.4-1.7 3M12 17h.01"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  book: '<path d="M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v13"/>',
  flag: '<path d="M5 21V4m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  bulb: '<path d="M9 18h6m-5 3h4M8 14a7 7 0 1 1 8 0c-1 .8-1 2-1 2H9s0-1.2-1-2z"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  play: '<path d="m8 5 12 7-12 7z"/>',
  grid: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="14" y="3" width="7" height="8" rx="2"/><rect x="3" y="14" width="8" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  spark: '<path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  game: '<path d="M8 7h8c3 0 4 2 5 6l1 4c.4 3-2 4-4 2l-3-3H9l-3 3c-2 2-4.4 1-4-2l1-4c1-4 2-6 5-6zM7 10v5m-2.5-2.5h5m7-1h.1m2 3h.1"/>'
};
export function icon(name, size = 20) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(paths[name] || '')+'</svg>';
}

export function circuitFigure() {
  return `<svg viewBox="0 0 380 180" role="img" aria-label="Circuit diagram with a cell, a closed switch and a lamp connected by wires">
    <g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M54 75V43h87m44 0h132v47m0 34v25H54v-42"/>
      <path d="M39 75h30M46 107h16M141 43h44"/>
      <circle cx="141" cy="43" r="3" fill="currentColor"/><circle cx="185" cy="43" r="3" fill="currentColor"/>
      <circle cx="317" cy="107" r="17"/><path d="m305 95 24 24m0-24-24 24"/>
    </g>
    <g fill="currentColor" font-family="system-ui,sans-serif" font-size="13">
      <text x="163" y="27" text-anchor="middle">Switch</text><text x="77" y="95">Cell</text><text x="317" y="139" text-anchor="middle">Lamp</text>
      <text x="30" y="72">+</text><text x="30" y="114">−</text>
    </g>
  </svg>`;
}
