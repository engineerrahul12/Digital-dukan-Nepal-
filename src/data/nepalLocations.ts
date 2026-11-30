export interface NepalProvinceData {
  name: string;
  districts: Record<string, string[]>;
}

export const NEPAL_LOCATIONS: NepalProvinceData[] = [
  {
    name: 'Bagmati Province',
    districts: {
      Kathmandu: ['Kathmandu Metropolitan', 'Kirtipur Municipality', 'Budhanilkantha', 'Tokha', 'Chandragiri', 'Nagarjun', 'Gokarneshwor'],
      Lalitpur: ['Lalitpur Metropolitan', 'Mahalaxmi Municipality', 'Godawari Municipality'],
      Bhaktapur: ['Bhaktapur Municipality', 'Madhyapur Thimi', 'Suryabinayak', 'Changunarayan'],
      Chitwan: ['Bharatpur Metropolitan', 'Ratnanagar Municipality', 'Khairahani'],
      Kavrepalanchok: ['Dhulikhel Municipality', 'Banepa Municipality', 'Panauti'],
      Makwanpur: ['Hetauda Sub-Metropolitan', 'Thaha Municipality'],
    },
  },
  {
    name: 'Koshi Province',
    districts: {
      Morang: ['Biratnagar Metropolitan', 'Sundarharaicha', 'Urlabari', 'Belbari'],
      Sunsari: ['Dharan Sub-Metropolitan', 'Itahari Sub-Metropolitan', 'Inaruwa'],
      Jhapa: ['Mechinagar', 'Birtamode', 'Damak', 'Bhadrapur'],
      Ilam: ['Ilam Municipality', 'Suryodaya', 'Deumai'],
      Dhankuta: ['Dhankuta Municipality', 'Pakhribas'],
    },
  },
  {
    name: 'Madhesh Province',
    districts: {
      Parsa: ['Birgunj Metropolitan', 'Pokhariya', 'Bahudarmai'],
      Dhanusha: ['Janakpurdham Sub-Metropolitan', 'Chhireshwarnath', 'Mithila'],
      Bara: ['Kalaiya Sub-Metropolitan', 'Jitpur Simara Sub-Metropolitan'],
      Saptari: ['Rajbiraj Municipality', 'Kanchanrup'],
      Siraha: ['Lahan Municipality', 'Siraha Municipality'],
    },
  },
  {
    name: 'Gandaki Province',
    districts: {
      Kaski: ['Pokhara Metropolitan', 'Annapurna Rural Municipality', 'Machhapuchchhre'],
      Tanahun: ['Vyas Municipality', 'Shuklagandaki'],
      Gorkha: ['Gorkha Municipality', 'Palungtar'],
      Syangja: ['Putalibazar', 'Waling'],
      Nawalpur: ['Kawasoti', 'Gaindakot', 'Devchuli'],
    },
  },
  {
    name: 'Lumbini Province',
    districts: {
      Rupandehi: ['Butwal Sub-Metropolitan', 'Siddharthanagar', 'Tilottama', 'Sainamaina'],
      Banke: ['Nepalgunj Sub-Metropolitan', 'Kohalpur'],
      Dang: ['Ghorahi Sub-Metropolitan', 'Tulsipur Sub-Metropolitan'],
      Palpa: ['Tansen Municipality', 'Rampur'],
      Kapilvastu: ['Kapilvastu Municipality', 'Banganga'],
    },
  },
  {
    name: 'Karnali Province',
    districts: {
      Surkhet: ['Birendranagar Municipality', 'Bheriganga'],
      Jumla: ['Chandannath Municipality', 'Tatopani'],
      Dailekh: ['Narayan Municipality', 'Dullu'],
    },
  },
  {
    name: 'Sudurpashchim Province',
    districts: {
      Kailali: ['Dhangadhi Sub-Metropolitan', 'Tikapur', 'Godawari', 'Lamkichuha'],
      Kanchanpur: ['Bhimdatta Municipality', 'Bedkot'],
      Dadeldhura: ['Amargadhi Municipality', 'Parashuram'],
    },
  },
];

export const ALL_DISTRICTS: string[] = NEPAL_LOCATIONS.flatMap((p) => Object.keys(p.districts)).sort();
