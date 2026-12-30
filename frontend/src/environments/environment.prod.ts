export const environment = {
  production: true,
   _url: '', //production
  // _url: 'https://localhost:5086', //test

  // Reverse geocoding for the My Events screens (check-in / check-out,
  // equipment punches, photo uploads): turns GPS coordinates into the
  // "area, city" sent as geo_location / city. OpenStreetMap Nominatim is
  // free but rate-limited (1 request/s) — replace with your own geocoder
  // (e.g. a backend proxy or Google Geocoding) if usage grows.
  reverseGeocodeUrl:
    'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&addressdetails=1&lat={lat}&lon={lng}',

  // Value for the X-Client-Platform header (the mobile app sends 'android' /
  // 'ios'). Leave empty until the backend confirms it accepts 'web' and
  // allows this header in CORS; see auth.interceptor.ts.
  clientPlatformHeader: '',
};
