# Supabase browser client

- Version: 2.118.0 (the same version returned by the site's existing `@supabase/supabase-js@2` CDN URL during investigation on 21 October 2026).
- Source: https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js
- License: MIT, adjacent `supabase-2.118.0.LICENSE`.
- SHA-256 of the copied browser bundle: `bee24fc29228ed5a370f76a2ba1ca3c399549edad2fef23453c80148856a49af`.

The aquarium loads this local copy before `user-auth.js`, avoiding a blocking dependency on an external CDN during sign-in. Session persistence, access rules, endpoints and storage keys are unchanged. Updating this file is explicit; the versioned filename prevents accidental mixed caches.

# Three.js r128 and OrbitControls

- `three-r128.min.js`: three@0.128.0 `build/three.min.js` (npm package, MIT). Same release the 3D tools previously loaded from cdnjs (`three.js/r128`).
- `OrbitControls-r128.js`: three@0.128.0 `examples/js/controls/OrbitControls.js`.
- SHA-256 of `three-r128.min.js`: `9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2`.

Since 17 December 2026 every page loads Supabase and Three.js from these local copies instead of jsDelivr/cdnjs, so a CDN outage or a new `@2` release cannot break sign-in, the panels or the 3D tools.
