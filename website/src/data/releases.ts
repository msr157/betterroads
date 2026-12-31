export type ReleaseItem = {
  version: string;
  tag: string;
  date: string;
  isLatest?: boolean;
  title: string;
  summary: string;
  sections: {
    category: string;
    items: {
      title: string;
      description: string;
    }[];
  }[];
  apkUrl?: string;
  apkSize?: string;
};

export const RELEASES: ReleaseItem[] = [
  {
    version: '1.6.2',
    tag: 'v1.6.2',
    date: '31 December 2026',
    isLatest: true,
    title: 'Android Status Bar Clearance & Friendly Sign-In Error Handling',
    summary:
      'Fixes Android edge-to-edge status bar overlap on Profile and Dashboard screens, adds bottom navigation clearance, masks raw Google Sign-In SDK diagnostics with clear fallback guidance, and enables automated Google Play publishing.',
    apkUrl: '/downloads/BetterRoads.apk',
    apkSize: '37.8 MB',
    sections: [
      {
        category: 'UI & Reliability',
        items: [
          {
            title: 'Android status bar and navigation clearance',
            description:
              'Moves top status bar padding to the root container with an opaque dark status bar so scrolling content never slides behind clock or battery icons.',
          },
          {
            title: 'User-friendly sign-in error messages',
            description:
              'Replaces raw Google Sign-In SDK diagnostics with clear guidance to continue via Email OTP or guest mode when unavailable.',
          },
        ],
      },
    ],
  },
  {
    version: '1.6.1',
    tag: 'v1.6.1',
    date: '29 December 2026',
    isLatest: false,
    title: 'Google Play Background Location Disclosure & Explicit Autopilot Consent',
    summary:
      'Adds a standalone prominent disclosure modal before requesting background location permission, switches Autopilot to explicit opt-in, and keeps manual Start Journey strictly on foreground location + foreground service.',
    apkUrl: '/downloads/BetterRoads.apk',
    apkSize: '37.8 MB',
    sections: [
      {
        category: 'Permissions & Privacy',
        items: [
          {
            title: 'Standalone Prominent Disclosure for Autopilot',
            description:
              'Turning on Autopilot now presents a clear in-app disclosure modal with Continue and Not Now options before triggering the Android background location prompt.',
          },
          {
            title: 'Opt-in Autopilot & Foreground-Only Manual Mode',
            description:
              'Autopilot starts off by default so no background location dialog fires on launch. Manual Start Journey uses foreground location and notification permissions only.',
          },
        ],
      },
    ],
  },
  {
    version: '1.6.0',
    tag: 'v1.6.0',
    date: '30 October 2026',
    isLatest: false,
    title: 'Visual Rider Guide, Multi-Device Responsive Layouts & Anti-Leak Gates',
    summary:
      'Interactive visual guide for hands-free Google Maps rides, multi-device responsive optimization across 13 device form factors, disposable email blocking, strict SQL leak masking, and automated pre-build test gates.',
    apkUrl: '/downloads/BetterRoads.apk',
    apkSize: '37.8 MB',
    sections: [
      {
        category: 'Driver & Rider Experience',
        items: [
          {
            title: 'Visual Driver & Rider Guide',
            description:
              'Dedicated illustrated walkthrough for the zero-click Google Maps workflow, vehicle mount compatibility checks, and manual ride controls on both web and app.',
          },
          {
            title: 'Multi-device responsive layout engine',
            description:
              'Optimized reading columns and card heights across 13 canonical device presets, from compact phones (iPhone SE) to foldables (Pixel Fold, Galaxy Fold) and smart displays.',
          },
        ],
      },
      {
        category: 'Security & Quality Gates',
        items: [
          {
            title: 'Anti-leak SQL masking firewall',
            description:
              'Client-side and backend firewalls prevent database exceptions, ORM traces, and postgres codes from ever surfacing to users.',
          },
          {
            title: 'Automated pre-build & pre-deploy gates',
            description:
              '194 unit tests and TypeScript static typechecks must pass before any build or deployment can execute.',
          },
        ],
      },
    ],
  },
  {
    version: '1.5.9',
    tag: 'v1.5.9',
    date: '28 October 2026',
    isLatest: false,
    title: 'Collection-v3 Map Path, Authority Overlay & Nightcrawler',
    summary:
      'Canonical collection-v3 ingest (no dual traveldata write), OSM dual-key map matching, authority road overlay on the public map, Nightcrawler MAP_REFRESH / authority daily jobs, and guest + Google + email OTP only.',
    apkUrl: '/downloads/BetterRoads.apk',
    apkSize: '37.7 MB',
    sections: [
      {
        category: 'Map pipeline',
        items: [
          {
            title: 'Collection-v3 only',
            description:
              'Phone uploads materialize through collection-v3; legacy traveldata is drain-only so retries cannot double-paint the map.',
          },
          {
            title: 'Authority + OSM dual-key',
            description:
              'Segments link to OpenStreetMap ways without rewriting segment_key; dashed authority overlay shows who owns the stretch.',
          },
        ],
      },
      {
        category: 'Ops & privacy',
        items: [
          {
            title: 'Daily authority + map jobs',
            description:
              'Host cron refreshes responsibility directories and road metadata; Nightcrawler MAP_REFRESH keeps dual-key links and freshness SLOs current.',
          },
          {
            title: 'Autopilot opt-in',
            description:
              'Hands-free recording defaults off; enable via betterroads_auto_journey_enabled when you want background journeys.',
          },
        ],
      },
    ],
  },
  {
    version: '1.5.8',
    tag: 'v1.5.8',
    date: '28 October 2026',
    isLatest: false,
    title: 'Autopilot Hands-Free Recording, Uncluttered UI & Sovereign Privacy',
    summary:
      'Autopilot drive detection is now active by default with background location support, the onboarding header is clean and spacious, admin UUID roadblocks are removed for all vehicle classes, and intrusive profile demographics are eliminated to protect contributor privacy.',
    apkUrl: '/downloads/BetterRoads.apk',
    apkSize: '39.6 MB',
    sections: [
      {
        category: 'Zero-Click Autopilot & Sensing',
        items: [
          {
            title: 'Autopilot active by default',
            description:
              'BetterRoads automatically senses when you begin driving (>8 km/h), records road quality in the background, and uploads upon parking without requiring manual start.',
          },
          {
            title: 'Background location permission integration',
            description:
              'Explicit background location requests ensure Android battery optimizations do not terminate recording sessions while the phone is locked.',
          },
          {
            title: 'Universal vehicle access',
            description:
              'Removed administrative UUID restrictions and collection mode toggles; all vehicle types record freely using standard feature extraction.',
          },
        ],
      },
      {
        category: 'User Experience & Sovereign Identity',
        items: [
          {
            title: 'Clean onboarding navigation',
            description:
              'Removed cluttered top-bar social icons next to Sign In, providing clean breathing room and crisp hit targets.',
          },
          {
            title: 'Sovereign privacy & profile refinement',
            description:
              'Eliminated invasive demographic questionnaires (Date of Birth, Gender); streamlined profile to municipal district allocation and algorithmic handles.',
          },
          {
            title: 'Direct dashboard onboarding',
            description:
              'Newly authenticated users immediately enter the interactive map and autopilot dashboard without being trapped in mandatory multi-step profile wizards.',
          },
        ],
      },
    ],
  },
  {
    version: '1.5.7',
    tag: 'v1.5.7',
    date: '28 October 2026',
    isLatest: false,
    title: 'Public Map Bridge, Field GPS Hardening & Border Compliance',
    summary:
      'Collection journeys now update the public map without relying only on dual-upload, urban GPS scoring is more forgiving, auto-stop waits through traffic lights, recording journals are never wiped silently, email OTPs are single-use, and OpenFreeMap borders stay hidden under the official India outline.',
    apkUrl: '/downloads/BetterRoads.apk',
    apkSize: '39.5 MB',
    sections: [
      {
        category: 'Map evidence pipeline',
        items: [
          {
            title: 'Server-side collection → journey materialization',
            description:
              'STANDARD collections that pass quality checks are written into journeys, road segments, events, and snapshots so the public map updates even when the client does not dual-upload traveldata.',
          },
          {
            title: 'Correct replay path coordinates',
            description:
              'Journey path tuples stay [lat, lon, timestamp] for admin replay and quality checks — no more swapped India coordinates.',
          },
        ],
      },
      {
        category: 'Mobile field recording',
        items: [
          {
            title: 'Urban GPS scoring at 35 m',
            description:
              'Scoring accuracy raised from 25 m to 35 m so typical canyon GPS still contributes accepted path distance.',
          },
          {
            title: 'Traffic-light aware auto-stop',
            description:
              'Auto-journey waits about three minutes of near-zero speed before ending a trip, reducing fragmented intersections.',
          },
          {
            title: 'Confirm before discarding journals',
            description:
              'Too-short journeys keep the native recording until you confirm Discard; Start is not blocked after Keep.',
          },
          {
            title: 'Buffered native journal I/O',
            description:
              'Android foreground recording uses buffered sample writes and safer journal reads, with clearer foreground-service start errors.',
          },
        ],
      },
      {
        category: 'Identity & public map chrome',
        items: [
          {
            title: 'Single-use email OTP',
            description:
              'Successful email verify and email-link flows delete the OTP so codes cannot be replayed.',
          },
          {
            title: 'OpenFreeMap border hide',
            description:
              'Website and admin maps hide basemap boundary layers dynamically and keep the Survey-aligned India outline.',
          },
        ],
      },
    ],
  },
  {
    version: '1.5.6',
    tag: 'v1.5.6',
    date: '27 October 2026',
    title: 'Autonomous Journey Detection & Live Telemetry Sync',
    summary:
      'Introduces intelligent auto-journey motion detection that starts and ends journeys based on GPS kinematics without manual tapping, live HUD telemetry streaming, and resilient GPS schema sanitization.',
    apkUrl: '/downloads/BetterRoads.apk',
    apkSize: '39.5 MB',
    sections: [
      {
        category: 'Autonomous Journey Recording',
        items: [
          {
            title: 'Passive Motion Sniffer',
            description:
              'Low-power kinematic monitor detects vehicle movement and automatically begins recording road sensor telemetry without opening the app.',
          },
          {
            title: 'Auto-Stop & Upload',
            description:
              'Smoothly finalizes journeys and syncs evidence when you arrive at your destination, with manual stop override on the dashboard.',
          },
          {
            title: 'GPS Schema Sanitization',
            description:
              'Sanitizes boundary heading/speed anomalies and supports merged multi-window road encounters up to 120 seconds.',
          },
        ],
      },
    ],
  },
  {
    version: '1.5.4',
    tag: 'v1.5.4',
    date: '26 October 2026',
    title: 'Continuous Fixed-Mount Vibration Calibration & Integer GPS Precision',
    summary:
      'Refines the mobile sensor engine with continuous orientation calibration resilient to heavy vehicular vibration (auto-rickshaws, two-wheelers) and ensures integer-millisecond GPS timestamp precision matching ingestion requirements.',
    apkUrl: '/downloads/BetterRoads.apk',
    apkSize: '39.5 MB',
    sections: [
      {
        category: 'Sensor Engine & Ingestion Reliability',
        items: [
          {
            title: 'Continuous Fixed-Mount Calibration',
            description:
              'Fixed mounts now remain calibrated even under sustained heavy vehicle engine vibration, preventing the collection screen from remaining locked in "Calibrating".',
          },
          {
            title: 'Integer GPS Timestamp Writer',
            description:
              'Elapsed millisecond timestamps in sensor arrays are written as whole milliseconds to match backend schema validation and prevent rejected upload cycles.',
          },
        ],
      },
    ],
  },
  {
    version: '1.5.3',
    tag: 'v1.5.3',
    date: '26 October 2026',
    title: 'Mobile Phone OTP, Algorithmic Usernames & Queue Auto-Sync',
    summary:
      'A major update introducing seamless Indian mobile number (+91) OTP authentication, sovereign road-themed algorithmic usernames, cross-account linking, edge ingestion capacity expansion to 50MB, and complete resolution of offline collection queue lockouts.',
    apkUrl: '/downloads/BetterRoads.apk',
    apkSize: '39.5 MB',
    sections: [
      {
        category: 'Authentication & Sovereign Identity',
        items: [
          {
            title: 'Mobile Number OTP Login (+91)',
            description:
              'Indian contributors can now sign in or register in seconds using their 10-digit mobile number with a secure 6-digit verification code. No passwords required.',
          },
          {
            title: 'Algorithmic Road Usernames & Shuffle',
            description:
              'New contributors receive sovereign road-themed handles (e.g. route_pilot_481, metro_ranger_219). Includes a 1-tap "Suggest Handles" generator and real-time availability checks.',
          },
          {
            title: 'Cross-Account Linking',
            description:
              'Contributors can now link their Google account and mobile phone number from their profile settings, allowing multi-channel sign-in.',
          },
          {
            title: 'Sovereign Guest Mode',
            description:
              'Immediate anonymous entry remains fully supported for zero-friction mapping without requiring email or phone.',
          },
        ],
      },
      {
        category: 'Ingestion Pipeline & Offline Reliability',
        items: [
          {
            title: 'Offline Queue Auto-Sync & Tap to Upload',
            description:
              'Resolved the issue where offline journeys became stuck in the upload queue. The app now features automatic background syncing upon network reconnect, and an interactive "Tap to upload now" button.',
          },
          {
            title: '50MB Ingestion Ceiling on Edge Proxies',
            description:
              'Raised Nginx reverse proxy payload ceilings from 1MB to 50MB across both edge anchors, allowing long journeys with dense candidate feature windows to upload without 413 rejections.',
          },
          {
            title: 'Automatic Session Adoption',
            description:
              'Eliminated 409 device conflict rejections on the backend. When a guest contributor logs in, any previously recorded local journeys are automatically re-bound and attributed to their authenticated account.',
          },
        ],
      },
      {
        category: 'Profile & Demographics',
        items: [
          {
            title: 'Age Calculation & Age Brackets',
            description:
              'Date of birth picker now automatically calculates and displays age and civic bracket (e.g., 24 years old, 18–24 bracket).',
          },
          {
            title: 'Strict 3-Choice Gender Chips',
            description:
              'Streamlined demographic input with Male, Female, and Prefer not to say options.',
          },
          {
            title: 'GPS City Auto-Fill',
            description:
              'Reverse geocoding automatically fills the user\'s Indian district/state on first run with searchable manual pickers.',
          },
        ],
      },
    ],
  },
  {
    version: '1.5.2',
    tag: 'v1.5.2',
    date: '26 October 2026',
    title: 'Google Sign-In Client ID Bundling & Auth Hardening',
    summary:
      'Fixed Google ID token acquisition by embedding client IDs directly into the release bundle, along with backend device re-assignment updates.',
    sections: [
      {
        category: 'Authentication',
        items: [
          {
            title: 'Client ID Static Injection',
            description:
              'Embedded Google Web Client ID directly into mobile app bundle configuration, preventing runtime environment variable drops on standalone release builds.',
          },
          {
            title: 'Device Re-Assignment',
            description:
              'Allowed authenticated user sessions to claim device UUIDs cleanly during token exchange.',
          },
        ],
      },
    ],
  },
  {
    version: '1.5.1',
    tag: 'v1.5.1',
    date: '26 October 2026',
    title: 'Google Sign-In Hardening & Session Persistence',
    summary:
      'Hardened Google 1-Tap authentication across release channels and added robust session token caching.',
    sections: [
      {
        category: 'Security & Auth',
        items: [
          {
            title: 'Google Sign-In Scopes',
            description:
              'Standardized Google OAuth scopes for profile and email with offline access token configuration.',
          },
          {
            title: 'SecureStore & Storage Fallbacks',
            description:
              'Cross-platform safe session token storage utilizing Expo SecureStore on Android/iOS with asynchronous storage fallback.',
          },
        ],
      },
    ],
  },
  {
    version: '1.5.0',
    tag: 'v1.5.0',
    date: '24 October 2026',
    title: 'Admin Dashboard Audit & Core Mobile Updates',
    summary:
      'Comprehensive audit of admin dashboard services, contributor management views, and mobile engine maintenance.',
    sections: [
      {
        category: 'Platform & Admin',
        items: [
          {
            title: 'Dashboard Authority Sync',
            description:
              'Enhanced administrative dashboard synchronization with municipal and highway authority rosters.',
          },
          {
            title: 'Mobile Sensor Baseline',
            description:
              'Updated baseline thresholds for high-frequency accelerometer and gyroscope capture.',
          },
        ],
      },
    ],
  },
  {
    version: '1.4.2',
    tag: 'v1.4.2',
    date: '19 October 2026',
    title: 'Mobile Journey Recording Lifecycle Fix',
    summary:
      'Resolved foreground service launch race conditions on Android 14/15 devices during runtime permission prompts.',
    sections: [
      {
        category: 'Mobile Engine',
        items: [
          {
            title: 'Permission Window Focus Fix',
            description:
              'Resolved RoadRecorder.start rejection caused by asynchronous window focus loss during Android runtime location permission dialogs.',
          },
          {
            title: 'Samsung One UI & Overlay Compatibility',
            description:
              'Prevented recording launch interruptions when floating overlays, edge panels, or multi-window modes are active.',
          },
        ],
      },
    ],
  },
  {
    version: '1.3.0',
    tag: 'v1.3.0',
    date: '5 September 2026',
    title: 'Vehicle-Separated Data Collection & Research Toolkit',
    summary:
      'Major milestone shipping the vehicle-separated data collection system (v3), ML research toolkit, and research surfaces on the admin dashboard.',
    sections: [
      {
        category: 'Sensor Engine v3',
        items: [
          {
            title: 'Vehicle-Separated Collection Profiles',
            description:
              'Potholes produce fundamentally different acceleration signatures in cars, bikes, and auto-rickshaws. BetterRoads now records, normalizes, and trains models per vehicle class.',
          },
          {
            title: 'Controlled Research Mode',
            description:
              'Authorized research devices can securely capture raw high-rate sensor windows directly to private storage with cryptographic checksums.',
          },
          {
            title: 'Deterministic Gzip Encoding',
            description:
              'Engine-level compression of sensor delta timestamps with zero identity or personal tracking leakage.',
          },
        ],
      },
      {
        category: 'Road Quality Index',
        items: [
          {
            title: 'Bounded RQI Scoring',
            description:
              'Introduced mathematical 0–100 Road Quality Index (RQI) penalizing road roughness, vibrations, and severe impact anomalies.',
          },
        ],
      },
    ],
  },
  {
    version: '1.0.0',
    tag: 'v1.0.0',
    date: '14 August 2026',
    title: 'Independence Day Launch — Freedom From Potholes',
    summary:
      'The initial public launch of BetterRoads. Transforming smartphones into road condition sensors to build an undeniable, open public map of India’s roads.',
    sections: [
      {
        category: 'Initial Release',
        items: [
          {
            title: 'Crowdsourced Road Sensing',
            description:
              'Real-time motion analysis detecting potholes, speed breakers, and surface roughness as citizens commute.',
          },
          {
            title: 'Sovereign Anonymous Identity',
            description:
              'Anonymous device identity allowing immediate participation with zero surveillance.',
          },
          {
            title: 'Public Evidence Map',
            description:
              'Interactive web map displaying scored road quality and contract evidence across Indian cities.',
          },
        ],
      },
    ],
  },
];
