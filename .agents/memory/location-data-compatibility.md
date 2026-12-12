---
name: BloodIn location data compatibility
description: Existing saved user coordinates and compatibility requirements for nearby discovery.
---

BloodIn has established users with previously saved geographical locations. Some older location records may lack newer accuracy or timestamp metadata.

**Why:** the user reported that members disappeared after recent location changes and explicitly requires valid saved locations to remain usable and protected from inaccurate browser readings.

**How to apply:** treat non-null saved coordinates as usable fallback data for Discover and Orbit even without freshness metadata; indicate when a saved point may be old; do not replace existing coordinates with coarse browser readings; never invent coordinates or hard-code fallback cities.
