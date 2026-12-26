import type { PhysicalRoom, RoomCategory, RoomId } from '../types/booking';

export const HERO_IMAGE = '/assets/aistudio/wide_parking_space_9425c1fa.jpg';
export const AMENITY_IMAGE = '/src/assets/images/amenity_billiards_kitchen_1798254967235.jpg';

export const BILLIARDS_HOURLY_RATE = 100;

export const ROOM_CATEGORIES: RoomCategory[] = [
  {
    id: 'big-family',
    name: 'Big Family Room',
    shortName: 'Big Family',
    roomIds: ['room-0', 'room-1', 'room-12'],
    roomsSummary: 'Room 0, 1, and 12',
    capacityLabel: 'Good for 8 pax',
    maxPax: 8,
    pricedMaxPax: 8,
    description: 'Generous family suites sized for barkadas and extended families, equipped with air-conditioning, private CR, and double-lock wooden doors.',
    image: '/assets/aistudio/Messenger_creation_D647E319-10F9-41CB-9C4E-208876EEFAAB_75e10691.jpeg',
    imageAlt: 'Big Family Room interior with four double beds and spacious tiled floor',
    gallery: [
      '/assets/aistudio/Messenger_creation_D647E319-10F9-41CB-9C4E-208876EEFAAB_75e10691.jpeg',
      '/assets/aistudio/room_0__2__b75577b0.jpeg',
      '/assets/aistudio/Messenger_creation_41DE17F2-87F0-49DE-9D4E-09A116159F14_7e2be510.jpeg',
      '/assets/aistudio/Messenger_creation_FAAB5C73-A4F4-407B-9667-F9E13E1968F4_e5af5979.jpeg',
    ],
    galleryAlts: [
      'Big Family Room interior with four double beds and spacious tiled floor',
      'Room 0 and Room 1 daytime exterior with palm trees',
      'Room 0 entrance illuminated at night',
      'Private mosaic-tiled bathroom inside Big Family Room',
    ],
    startingWeekday: 2000,
    startingWeekend: 2200,
    rates: [
      { label: '1–5 pax', minPax: 1, maxPax: 5, weekday: 2000, weekend: 2200 },
      { label: '6 pax', minPax: 6, maxPax: 6, weekday: 2400, weekend: 2550 },
      { label: '7 pax', minPax: 7, maxPax: 7, weekday: 2550, weekend: 2750 },
      { label: '8 pax', minPax: 8, maxPax: 8, weekday: 2700, weekend: 3000 },
    ],
  },
  {
    id: 'loft-family-wing',
    name: 'Loft Type Family Room',
    shortName: 'Loft Family',
    roomIds: ['room-2', 'room-3', 'room-7'],
    roomsSummary: 'Room 2, Room 3, and Room 7',
    capacityLabel: 'Up to 10 pax',
    maxPax: 10,
    pricedMaxPax: 10,
    description: 'Two-level mezzanine loft family suites with extra headroom and comfortable sleeping space for groups up to 10 guests.',
    image: '/assets/aistudio/room_3_dbf98851.jpg',
    imageAlt: 'Loft Type Family Room lower level interior with two wooden double beds',
    gallery: [
      '/assets/aistudio/room_3_dbf98851.jpg',
      '/assets/aistudio/room_2__2__2964c042.jpg',
      '/assets/aistudio/room_3__3__d4221d4c.jpg',
    ],
    galleryAlts: [
      'Loft Type Family Room lower level interior with two wooden double beds',
      'Loft Type Family Room upper mezzanine sleeping area with mattresses and air conditioning',
      'Room 2 and Room 3 two-story exterior illuminated at night',
    ],
    startingWeekday: 2000,
    startingWeekend: 2200,
    rates: [
      { label: '1–5 pax', minPax: 1, maxPax: 5, weekday: 2000, weekend: 2200 },
      { label: '6 pax', minPax: 6, maxPax: 6, weekday: 2400, weekend: 2550 },
      { label: '7 pax', minPax: 7, maxPax: 7, weekday: 2550, weekend: 2750 },
      { label: '8 pax', minPax: 8, maxPax: 8, weekday: 2700, weekend: 3000 },
      { label: '9 pax', minPax: 9, maxPax: 9, weekday: 2750, weekend: 3150 },
      { label: '10 pax', minPax: 10, maxPax: 10, weekday: 3000, weekend: 3500 },
    ],
  },
  {
    id: 'standard',
    name: 'Standard Room',
    shortName: 'Standard',
    roomIds: ['room-8', 'room-9', 'room-10', 'room-11'],
    roomsSummary: 'Room 8, 9, 10, and 11',
    capacityLabel: 'Good for 3 pax',
    maxPax: 3,
    pricedMaxPax: 3,
    description: 'Calm, spotless private rooms tailored for couples, solo travelers, and small trios looking for restful air-conditioned comfort.',
    image: '/assets/aistudio/room_9_0219e992.jpg',
    imageAlt: 'Standard Room interior with bed, teal accent wall, wooden slat feature, and private bathroom doorway',
    gallery: [
      '/assets/aistudio/room_9_0219e992.jpg',
      '/assets/aistudio/6672b923-2524-4dcb-a2e4-a5ff333ffea8_770e41d7.jpg',
    ],
    galleryAlts: [
      'Standard Room interior with bed, teal accent wall, wooden slat feature, and private bathroom doorway',
      'Standard Room exterior at dusk showing doors for Rooms 8, 9, and 10',
    ],
    startingWeekday: 900,
    startingWeekend: 1000,
    rates: [
      { label: '1–2 pax', minPax: 1, maxPax: 2, weekday: 900, weekend: 1000 },
      { label: '3 pax', minPax: 3, maxPax: 3, weekday: 1200, weekend: 1300 },
    ],
  },
  {
    id: 'family',
    name: 'Family Room',
    shortName: 'Family',
    roomIds: ['room-14', 'room-15', 'room-16'],
    roomsSummary: 'Room 14, 15, and 16',
    capacityLabel: 'Up to 6 pax',
    maxPax: 6,
    pricedMaxPax: 5,
    description: 'Bright mid-size rooms built for families and small groups up to 6 guests, with easy access to the wide parking area and common kitchen.',
    image: '/assets/aistudio/room_15_c0fa87d1.jpg',
    imageAlt: 'Family Room interior with two wooden double beds, air conditioning, marble-look tiled floor, and private CR door',
    gallery: [
      '/assets/aistudio/room_15_c0fa87d1.jpg',
      '/assets/aistudio/room_14__2__c17c324a.jpg',
    ],
    galleryAlts: [
      'Family Room interior with two wooden double beds, air conditioning, marble-look tiled floor, and private CR door',
      'Family Room daytime exterior showing doors for Rooms 14, 15, and 16',
    ],
    startingWeekday: 1000,
    startingWeekend: 1200,
    rates: [
      { label: '1–2 pax', minPax: 1, maxPax: 2, weekday: 1000, weekend: 1200 },
      { label: '3 pax', minPax: 3, maxPax: 3, weekday: 1200, weekend: 1300 },
      { label: '4 pax', minPax: 4, maxPax: 4, weekday: 1400, weekend: 1600 },
      { label: '5 pax', minPax: 5, maxPax: 5, weekday: 1500, weekend: 1800 },
      { label: '6 pax', minPax: 6, maxPax: 6, weekday: null, weekend: null },
    ],
    note: 'Rates are listed for 1–5 pax. For a 6th guest, the final adjustment is confirmed directly by the host.',
  },
  {
    id: 'private-villa',
    name: 'Private Villa',
    shortName: 'Private Villa',
    roomIds: ['villa-1'],
    roomsSummary: 'Exclusive villa with private pool',
    capacityLabel: 'Up to 20 pax',
    maxPax: 20,
    pricedMaxPax: 10,
    description: 'Whole private villa featuring a swimming pool with fountain jets, dining and lounge hall, kitchen area, multiple air-conditioned bedrooms, and private bathrooms.',
    image: '/assets/aistudio/villa_1_cacab67f.jpg',
    imageAlt: 'Private Villa courtyard at dusk with illuminated swimming pool, fountain jets, and glass sliding doors',
    gallery: [
      '/assets/aistudio/villa_1_cacab67f.jpg',
      '/assets/aistudio/villa_1__6__d012aa45.jpg',
      '/assets/aistudio/villa_1__5__a555bfda.jpg',
      '/assets/aistudio/villa_1__2__5e376eb3.jpg',
      '/assets/aistudio/6b8474bc-2fc9-45f3-990f-f2c316cd4ebc_de2c359c.jpg',
      '/assets/aistudio/ffd96a92-2546-44ef-a147-3b9e6a5bc6e8_c64c78a4.jpg',
    ],
    galleryAlts: [
      'Private Villa courtyard at dusk with illuminated swimming pool and fountain jets',
      'Private Villa daytime pool area with pergola seating',
      'Spacious wood-ceiling dining, kitchen, and lounge area opening to the pool',
      'Private Villa bedroom with two double beds and pull-out mattress',
      'Air-conditioned villa bedroom with bunk bed and double beds',
      'Private Villa bedroom with beds, AC unit, and ensuite bathroom doorway',
    ],
    startingWeekday: 8000,
    startingWeekend: 10000,
    rates: [
      { label: '1–10 pax', minPax: 1, maxPax: 10, weekday: 8000, weekend: 10000 },
      { label: '11–20 pax', minPax: 11, maxPax: 20, weekday: null, weekend: null },
    ],
    note: 'Rates are listed for 1–10 pax. For 11–20 pax, the final group rate is confirmed directly by the host.',
  },
];

export const PHYSICAL_ROOMS: PhysicalRoom[] = [
  { id: 'room-0', label: 'Room 0', number: 0, primaryTypeId: 'big-family', categoryIds: ['big-family'], maxPax: 8 },
  { id: 'room-1', label: 'Room 1', number: 1, primaryTypeId: 'big-family', categoryIds: ['big-family'], maxPax: 8 },
  { id: 'room-12', label: 'Room 12', number: 12, primaryTypeId: 'big-family', categoryIds: ['big-family'], maxPax: 8 },
  { id: 'room-2', label: 'Room 2', number: 2, primaryTypeId: 'loft-family-wing', categoryIds: ['loft-family-wing'], maxPax: 10 },
  { id: 'room-3', label: 'Room 3', number: 3, primaryTypeId: 'loft-family-wing', categoryIds: ['loft-family-wing'], maxPax: 10 },
  { id: 'room-7', label: 'Room 7', number: 7, primaryTypeId: 'loft-family-wing', categoryIds: ['loft-family-wing'], maxPax: 10 },
  { id: 'room-8', label: 'Room 8', number: 8, primaryTypeId: 'standard', categoryIds: ['standard'], maxPax: 3 },
  { id: 'room-9', label: 'Room 9', number: 9, primaryTypeId: 'standard', categoryIds: ['standard'], maxPax: 3 },
  { id: 'room-10', label: 'Room 10', number: 10, primaryTypeId: 'standard', categoryIds: ['standard'], maxPax: 3 },
  { id: 'room-11', label: 'Room 11', number: 11, primaryTypeId: 'standard', categoryIds: ['standard'], maxPax: 3 },
  { id: 'room-14', label: 'Room 14', number: 14, primaryTypeId: 'family', categoryIds: ['family'], maxPax: 6 },
  { id: 'room-15', label: 'Room 15', number: 15, primaryTypeId: 'family', categoryIds: ['family'], maxPax: 6 },
  { id: 'room-16', label: 'Room 16', number: 16, primaryTypeId: 'family', categoryIds: ['family'], maxPax: 6 },
  { id: 'villa-1', label: 'Private Villa', number: 100, primaryTypeId: 'private-villa', categoryIds: ['private-villa'], maxPax: 20 },
];

export const ALL_ROOM_IDS: RoomId[] = PHYSICAL_ROOMS.map((r) => r.id);

export const AMENITIES = [
  { name: 'Aircon room', detail: 'Split-type cooling in every unit' },
  { name: 'Private CR', detail: 'Dedicated ensuite bathroom' },
  { name: 'Free Wi-Fi', detail: 'Complimentary high-speed access throughout' },
  { name: 'Wide parking area', detail: 'Spacious on-site parking for cars and vans' },
  { name: 'Common kitchen', detail: 'Shared prep area for light cooking and dining' },
  { name: '24-hour CCTV', detail: 'Continuous monitoring across common areas' },
  { name: 'Pet allowed', detail: 'Bring your well-behaved pets along' },
  { name: 'Double-lock doors', detail: 'Reinforced door locks on every room' },
];

export function getRoomCategoryById(id: string): RoomCategory | undefined {
  return ROOM_CATEGORIES.find((c) => c.id === id);
}

export function getPhysicalRoomById(id: string): PhysicalRoom | undefined {
  return PHYSICAL_ROOMS.find((r) => r.id === id);
}
