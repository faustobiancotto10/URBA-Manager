// Adult club identities only, from the URBA directory and research PR #10.
export const directorySource = "https://urba.org.ar/clubes";
export const fixtureSource = "https://weburba48bc11f634.blob.core.windows.net/blobweburba48bc11f634/wp-content/uploads/2026/12/fixture-division-superior-2027-8df8f000f3b1.pdf";
export const realClubs = [
  {
    "name": "La Plata Rugby Club",
    "url": "https://urba.org.ar/clubes/la-plata"
  },
  {
    "name": "Belgrano Athletic Club",
    "url": "https://urba.org.ar/clubes/belgrano-athletic"
  },
  {
    "name": "Hindú Club",
    "url": "https://urba.org.ar/clubes/hindu-club"
  },
  {
    "name": "Club de Regatas Bella Vista",
    "url": "https://urba.org.ar/clubes/regatas-bella-vista"
  },
  {
    "name": "Club de Rugby Los Tilos",
    "url": "https://urba.org.ar/clubes/los-tilos"
  },
  {
    "name": "Club Newman",
    "url": "https://urba.org.ar/clubes/newman"
  },
  {
    "name": "Club San Luis",
    "url": "https://urba.org.ar/clubes/san-luis-2"
  },
  {
    "name": "San Isidro Club",
    "url": "https://urba.org.ar/clubes/sic"
  },
  {
    "name": "Buenos Aires Cricket & Rugby Club",
    "url": "https://urba.org.ar/clubes/buenos-aires-crc"
  },
  {
    "name": "Club Universitario de Buenos Aires",
    "url": "https://urba.org.ar/clubes/cuba"
  },
  {
    "name": "Club San Cirano",
    "url": "https://urba.org.ar/clubes/san-cirano"
  },
  {
    "name": "Club Atlético del Rosario",
    "url": "https://urba.org.ar/clubes/atletico-del-rosario"
  },
  {
    "name": "Asociación Alumni",
    "url": "https://urba.org.ar/clubes/alumni"
  },
  {
    "name": "Club Atlético de San Isidro",
    "url": "https://urba.org.ar/clubes/casi"
  }
];

// Orden y localías del cuadro «Fecha 1», página 1 del fixture.
export const openingDate = '2027-03-13';
export const openingFixtures = [[0,11],[1,10],[2,9],[3,8],[4,7],[5,6],[13,12]]
  .map(([home,away])=>[realClubs[home].name,realClubs[away].name]);
