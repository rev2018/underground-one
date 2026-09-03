export interface CityMeta {
  id: string;
  name: string;
  lat: number;
  lng: number;
  zoom: number;
}

// Representative city centers — approximate, for demo map placement only.
export const CITIES: CityMeta[] = [
  { id: 'jaipur', name: 'Jaipur', lat: 26.9124, lng: 75.7873, zoom: 13 },
  { id: 'jodhpur', name: 'Jodhpur', lat: 26.2389, lng: 73.0243, zoom: 13 },
  { id: 'udaipur', name: 'Udaipur', lat: 24.5854, lng: 73.7125, zoom: 13 },
  { id: 'kota', name: 'Kota', lat: 25.2138, lng: 75.8648, zoom: 13 },
  { id: 'ajmer', name: 'Ajmer', lat: 26.4499, lng: 74.6399, zoom: 13 },
  { id: 'bikaner', name: 'Bikaner', lat: 28.0229, lng: 73.3119, zoom: 13 },
  { id: 'alwar', name: 'Alwar', lat: 27.5530, lng: 76.6346, zoom: 13 },
  { id: 'bharatpur', name: 'Bharatpur', lat: 27.2173, lng: 77.4901, zoom: 13 },
  { id: 'bhilwara', name: 'Bhilwara', lat: 25.3407, lng: 74.6313, zoom: 13 },
  { id: 'sikar', name: 'Sikar', lat: 27.6094, lng: 75.1399, zoom: 13 },
  { id: 'sri-ganganagar', name: 'Sri Ganganagar', lat: 29.9038, lng: 73.8772, zoom: 13 },
  { id: 'pali', name: 'Pali', lat: 25.7711, lng: 73.3234, zoom: 13 },
  { id: 'tonk', name: 'Tonk', lat: 26.1667, lng: 75.7833, zoom: 13 },
  { id: 'kishangarh', name: 'Kishangarh', lat: 26.5900, lng: 74.8500, zoom: 13 },
  { id: 'hanumangarh', name: 'Hanumangarh', lat: 29.5814, lng: 74.3298, zoom: 13 },
];

export const DEFAULT_CITY_ID = 'jaipur';

export function getCity(id: string): CityMeta {
  return CITIES.find((c) => c.id === id) ?? CITIES[0];
}
