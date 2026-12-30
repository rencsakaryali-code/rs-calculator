/* Elements: symbol, name, standard atomic weight (mass number of the longest-lived isotope when none is defined) */
const ELEMENTS = `H Hydrogen 1.008|He Helium 4.0026|Li Lithium 6.94|Be Beryllium 9.0122|B Boron 10.81|C Carbon 12.011|N Nitrogen 14.007|O Oxygen 15.999|F Fluorine 18.998|Ne Neon 20.180|Na Sodium 22.990|Mg Magnesium 24.305|Al Aluminium 26.982|Si Silicon 28.085|P Phosphorus 30.974|S Sulfur 32.06|Cl Chlorine 35.45|Ar Argon 39.95|K Potassium 39.098|Ca Calcium 40.078|Sc Scandium 44.956|Ti Titanium 47.867|V Vanadium 50.942|Cr Chromium 51.996|Mn Manganese 54.938|Fe Iron 55.845|Co Cobalt 58.933|Ni Nickel 58.693|Cu Copper 63.546|Zn Zinc 65.38|Ga Gallium 69.723|Ge Germanium 72.630|As Arsenic 74.922|Se Selenium 78.971|Br Bromine 79.904|Kr Krypton 83.798|Rb Rubidium 85.468|Sr Strontium 87.62|Y Yttrium 88.906|Zr Zirconium 91.224|Nb Niobium 92.906|Mo Molybdenum 95.95|Tc Technetium 97|Ru Ruthenium 101.07|Rh Rhodium 102.91|Pd Palladium 106.42|Ag Silver 107.87|Cd Cadmium 112.41|In Indium 114.82|Sn Tin 118.71|Sb Antimony 121.76|Te Tellurium 127.60|I Iodine 126.90|Xe Xenon 131.29|Cs Caesium 132.91|Ba Barium 137.33|La Lanthanum 138.91|Ce Cerium 140.12|Pr Praseodymium 140.91|Nd Neodymium 144.24|Pm Promethium 145|Sm Samarium 150.36|Eu Europium 151.96|Gd Gadolinium 157.25|Tb Terbium 158.93|Dy Dysprosium 162.50|Ho Holmium 164.93|Er Erbium 167.26|Tm Thulium 168.93|Yb Ytterbium 173.05|Lu Lutetium 174.97|Hf Hafnium 178.49|Ta Tantalum 180.95|W Tungsten 183.84|Re Rhenium 186.21|Os Osmium 190.23|Ir Iridium 192.22|Pt Platinum 195.08|Au Gold 196.97|Hg Mercury 200.59|Tl Thallium 204.38|Pb Lead 207.2|Bi Bismuth 208.98|Po Polonium 209|At Astatine 210|Rn Radon 222|Fr Francium 223|Ra Radium 226|Ac Actinium 227|Th Thorium 232.04|Pa Protactinium 231.04|U Uranium 238.03|Np Neptunium 237|Pu Plutonium 244|Am Americium 243|Cm Curium 247|Bk Berkelium 247|Cf Californium 251|Es Einsteinium 252|Fm Fermium 257|Md Mendelevium 258|No Nobelium 259|Lr Lawrencium 266|Rf Rutherfordium 267|Db Dubnium 268|Sg Seaborgium 269|Bh Bohrium 270|Hs Hassium 277|Mt Meitnerium 278|Ds Darmstadtium 281|Rg Roentgenium 282|Cn Copernicium 285|Nh Nihonium 286|Fl Flerovium 289|Mc Moscovium 290|Lv Livermorium 293|Ts Tennessine 294|Og Oganesson 294`.split('|').map((s, i) => { const [sym, name, mass] = s.split(' '); return { z: i + 1, sym, name, mass }; });
/* grid position [row, column] */
const elementAt = z => {
  if (z >= 57 && z <= 71) return [8, z - 57 + 3]; if (z >= 89 && z <= 103) return [9, z - 89 + 3];
  if (z === 1) return [1, 1]; if (z === 2) return [1, 18];
  for (const [r, s, e] of [[2, 3, 10], [3, 11, 18]]) if (z >= s && z <= e) return [r, z - s < 2 ? z - s + 1 : z - s + 11];
  for (const [r, s] of [[4, 19], [5, 37]]) if (z >= s && z < s + 18) return [r, z - s + 1];
  const s = z < 87 ? 55 : 87, r = z < 87 ? 6 : 7; return [r, z - s < 2 ? z - s + 1 : z - s - 14 + 1];
};
const elementKind = z => {
  if (z >= 57 && z <= 71) return ['Lanthanide', '#f5b8d0']; if (z >= 89 && z <= 103) return ['Actinide', '#e3b5ec'];
  if ([3, 11, 19, 37, 55, 87].includes(z)) return ['Alkali metal', '#f79a8d']; if ([4, 12, 20, 38, 56, 88].includes(z)) return ['Alkaline earth metal', '#fbc98a'];
  if ([2, 10, 18, 36, 54, 86, 118].includes(z)) return [z === 118 ? 'Noble gas (predicted)' : 'Noble gas', '#b9c4f7']; if ([9, 17, 35, 53, 85, 117].includes(z)) return ['Halogen', '#a5dcf5'];
  if ([5, 14, 32, 33, 51, 52].includes(z)) return ['Metalloid', '#a9dec0']; if ([1, 6, 7, 8, 15, 16, 34].includes(z)) return ['Nonmetal', '#c9ec9a'];
  if ([13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116].includes(z)) return ['Post-transition metal', '#cfd3da']; return ['Transition metal', '#f6e48a'];
};
/* CODATA 2018 / SI 2019 */
const CONSTANTS = [
  ['Speed of light', 'c', '299792458', 'm/s'], ['Planck constant', 'h', '6.62607015ᴇ⁻34', 'J s'], ['Reduced Planck', 'h/2π', '1.054571817ᴇ⁻34', 'J s'], ['Gravitation', 'G', '6.6743ᴇ⁻11', 'N m²/kg²'], ['Standard gravity', 'g', '9.80665', 'm/s²'],
  ['Elementary charge', 'e', '1.602176634ᴇ⁻19', 'C'], ['Electron mass', 'me', '9.1093837015ᴇ⁻31', 'kg'], ['Proton mass', 'mp', '1.67262192369ᴇ⁻27', 'kg'], ['Neutron mass', 'mn', '1.67492749804ᴇ⁻27', 'kg'], ['Atomic mass unit', 'u', '1.6605390666ᴇ⁻27', 'kg'],
  ['Avogadro constant', 'NA', '6.02214076ᴇ23', '1/mol'], ['Boltzmann constant', 'k', '1.380649ᴇ⁻23', 'J/K'], ['Gas constant', 'R', '8.314462618', 'J/(mol K)'], ['Faraday constant', 'F', '96485.33212', 'C/mol'], ['Molar volume, 0 °C, 1 atm', 'Vm', '22.41396954', 'L/mol'],
  ['Coulomb constant', 'ke', '8.9875517923ᴇ9', 'N m²/C²'], ['Vacuum permittivity', 'ε0', '8.8541878128ᴇ⁻12', 'F/m'], ['Vacuum permeability', 'μ0', '1.25663706212ᴇ⁻6', 'N/A²'], ['Stefan-Boltzmann', 'σ', '5.670374419ᴇ⁻8', 'W/(m²K⁴)'], ['Rydberg constant', 'R∞', '10973731.56816', '1/m'], ['Bohr radius', 'a0', '5.29177210903ᴇ⁻11', 'm'],
];
/* factor to the first unit of each group; temperature is handled separately */
const UNITS = {
  Length: { m: 1, km: 1e3, cm: .01, mm: .001, µm: 1e-6, nm: 1e-9, in: .0254, ft: .3048, yd: .9144, mi: 1609.344, 'naut mi': 1852, ly: 9.4607304725808e15, au: 149597870700 },
  Area: { 'm²': 1, 'km²': 1e6, 'cm²': 1e-4, ha: 1e4, 'in²': 6.4516e-4, 'ft²': .09290304, 'yd²': .83612736, acre: 4046.8564224, 'mi²': 2589988.110336 },
  Volume: { L: 1, mL: .001, 'm³': 1000, 'cm³': .001, 'in³': .016387064, 'ft³': 28.316846592, 'US tsp': .00492892159375, 'US tbsp': .01478676478125, 'US fl oz': .0295735295625, 'US cup': .2365882365, 'US pt': .473176473, 'US qt': .946352946, 'US gal': 3.785411784, 'UK pt': .56826125, 'UK gal': 4.54609 },
  Mass: { kg: 1, g: .001, mg: 1e-6, µg: 1e-9, t: 1000, lb: .45359237, oz: .028349523125, stone: 6.35029318, 'US ton': 907.18474, u: 1.6605390666e-27 },
  Temp: { '°C': 0, '°F': 0, K: 0 },
  Time: { s: 1, ms: .001, µs: 1e-6, min: 60, h: 3600, day: 86400, week: 604800, year: 31557600 },
  Speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: .44704, 'ft/s': .3048, knot: 1852 / 3600 },
  Pressure: { Pa: 1, kPa: 1e3, bar: 1e5, atm: 101325, psi: 6894.757293168, mmHg: 133.322387415, inHg: 3386.389 },
  Energy: { J: 1, kJ: 1e3, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3.6e6, BTU: 1055.05585262, eV: 1.602176634e-19, 'ft lb': 1.3558179483314 },
  Power: { W: 1, kW: 1e3, MW: 1e6, hp: 745.6998715823, 'BTU/h': .29307107017 },
  Force: { N: 1, kN: 1e3, lbf: 4.4482216152605, kgf: 9.80665, dyn: 1e-5 },
  Data: { B: 1, bit: .125, kB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776 },
  Angle: { '°': 1, rad: 180 / Math.PI, grad: .9, arcmin: 1 / 60, arcsec: 1 / 3600, turn: 360 },
};
const convertUnit = (g, v, a, b) => {
  if (g !== 'Temp') return v * UNITS[g][a] / UNITS[g][b];
  const c = a === '°C' ? v : a === 'K' ? v - 273.15 : (v - 32) * 5 / 9; return b === '°C' ? c : b === 'K' ? c + 273.15 : c * 9 / 5 + 32;
};
const SAMPLES = {
  QUADRAT: 'Disp "AX²+BX+C=0"\nPrompt A,B,C\nB²−4AC→D\nDisp "DISCRIMINANT",D\nIf D<0\nThen\nDisp "NO REAL ROOTS"\nElse\nDisp "ROOTS"\nDisp (⁻B+√(D))÷(2A)\nDisp (⁻B−√(D))÷(2A)\nEnd',
  FIBONACI: 'Input "HOW MANY? ",N\n0→A\n1→B\nFor(I,1,N)\nDisp A\nA+B→C\nB→A\nC→B\nEnd',
  GUESS: 'randInt(1,100)→N\n0→T\nDisp "I PICKED 1 TO 100"\nRepeat G=N\nInput "GUESS? ",G\nT+1→T\nIf G<N:Disp "HIGHER"\nIf G>N:Disp "LOWER"\nEnd\nDisp "GOT IT! TRIES:",T',
};
if (typeof module !== 'undefined') module.exports = { ELEMENTS, elementAt, elementKind, CONSTANTS, UNITS, convertUnit, SAMPLES };
