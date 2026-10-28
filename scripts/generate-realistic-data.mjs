#!/usr/bin/env node
/**
 * generate-realistic-data.mjs
 *
 * Generates realistic, theoretically honest road telemetry & municipal contract data
 * for 4 major Indian cities:
 *   - Lucknow (Shaheed Path, Hazratganj/Charbagh, Gomti Nagar Lohia Path)
 *   - Mumbai (Western Express Highway, Bandra-Worli Sea Link, SV Road, Eastern Express Hwy)
 *   - Bengaluru (Outer Ring Road Bellandur-Marathahalli, Hosur Elevated Tollway, Indiranagar)
 *   - Delhi (Ring Road South AIIMS-Ashram, Connaught Place Outer Circle, Outer Ring Road)
 */

import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const sqlFile = resolve(__dirname, 'seed-realistic-data.sql');

function segmentKeyFor(lat, lon) {
  const qLat = (Math.floor(lat / 0.001) * 0.001).toFixed(3);
  const qLon = (Math.floor(lon / 0.001) * 0.001).toFixed(3);
  return `${qLat}:${qLon}`;
}

function cellCenter(key) {
  const [latStr, lonStr] = key.split(':');
  return {
    lat: Number((Number(latStr) + 0.0005).toFixed(6)),
    lon: Number((Number(lonStr) + 0.0005).toFixed(6)),
  };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function distanceM(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Corridor definitions with realistic waypoints and typical road condition profile
const CORRIDORS = [
  // ── LUCKNOW ────────────────────────────────────────────────────────
  {
    city: 'Lucknow',
    roadName: 'Amar Shaheed Path (Elevated Ring Arterial)',
    contractor: 'UP Bridge Corp & Infrastructure Ltd',
    tender: 'LMC/PWD/2026/SP-402',
    budget: 145000000,
    contractStatus: 'active',
    baseRqi: 82, // High-speed modern bypass
    rqiVariance: 6,
    waypoints: [
      [26.7725, 80.8980], // Kanpur Rd junction
      [26.7910, 80.9320], // Medanta Hospital cut
      [26.8045, 80.9650], // Raebareli Rd flyover
      [26.8210, 80.9880], // Sultanpur Rd junction
      [26.8390, 81.0110], // Ekana Stadium
      [26.8580, 81.0260], // Gomti Nagar Extension
    ],
    potholeProbability: 0.03,
    bumpProbability: 0.12, // expansion joints
  },
  {
    city: 'Lucknow',
    roadName: 'Hazratganj to Charbagh Station Corridor',
    contractor: 'Awadh Urban Roads Pvt Ltd',
    tender: 'LMC/HERITAGE/2025/08',
    budget: 62000000,
    contractStatus: 'under-guarantee',
    baseRqi: 66, // Urban heritage core, patchy near junctions
    rqiVariance: 10,
    waypoints: [
      [26.8540, 80.9470], // Hazratganj Chauraha
      [26.8480, 80.9420], // Vidhan Sabha
      [26.8410, 80.9330], // Hussainganj
      [26.8320, 80.9230], // Charbagh Railway Station
    ],
    potholeProbability: 0.15,
    bumpProbability: 0.25,
  },
  {
    city: 'Lucknow',
    roadName: 'Lohia Path & Gomti Nagar Main Arterial',
    contractor: 'UP Bridge Corp & Infrastructure Ltd',
    tender: 'LMC/PWD/2026/LP-11',
    budget: 88000000,
    contractStatus: 'active',
    baseRqi: 76,
    rqiVariance: 7,
    waypoints: [
      [26.8520, 80.9630], // 1090 Chauraha / Samta Mulak
      [26.8565, 80.9820], // Fun Republic Mall
      [26.8610, 80.9990], // Patrakarpuram Crossing
      [26.8640, 81.0140], // Manoj Pandey Chauraha
    ],
    potholeProbability: 0.05,
    bumpProbability: 0.18,
  },

  // ── MUMBAI ─────────────────────────────────────────────────────────
  {
    city: 'Mumbai',
    roadName: 'Western Express Highway (WEH)',
    contractor: 'Western Express Highway Maintenance Corp',
    tender: 'MMRDA/WEH/2025/118',
    budget: 280000000,
    contractStatus: 'under-guarantee',
    baseRqi: 73,
    rqiVariance: 9,
    waypoints: [
      [19.0550, 72.8420], // Bandra Kalanagar
      [19.0830, 72.8520], // Santacruz Domestic Airport
      [19.1150, 72.8540], // Andheri Flyover
      [19.1410, 72.8560], // Jogeshwari
      [19.1620, 72.8580], // Goregaon Hub
    ],
    potholeProbability: 0.08,
    bumpProbability: 0.22,
  },
  {
    city: 'Mumbai',
    roadName: 'Bandra-Worli Sea Link (Rajiv Gandhi Sea Link)',
    contractor: 'Bandra Infrastructure & Marine Const. Ltd',
    tender: 'MSRDC/BWSL/2024/01',
    budget: 520000000,
    contractStatus: 'completed',
    baseRqi: 91, // High grade oceanic tollway
    rqiVariance: 4,
    waypoints: [
      [19.0430, 72.8180], // Bandra Toll Plaza
      [19.0320, 72.8150], // North Cable-Stayed Span
      [19.0220, 72.8140], // South Tower
      [19.0140, 72.8170], // Worli Seaface Entry
    ],
    potholeProbability: 0.01,
    bumpProbability: 0.08,
  },
  {
    city: 'Mumbai',
    roadName: 'Swami Vivekananda Road (SV Road)',
    contractor: 'Bandra Infrastructure & Marine Const. Ltd',
    tender: 'MCGM/ROADS/2026/SV-09',
    budget: 85000000,
    contractStatus: 'active',
    baseRqi: 48, // Heavy wear, frequent utility trenches and potholes
    rqiVariance: 12,
    waypoints: [
      [19.0580, 72.8390], // Bandra Linking Rd Junction
      [19.0700, 72.8375], // Khar Corner
      [19.0820, 72.8390], // Santacruz West
      [19.1020, 72.8410], // Vile Parle
      [19.1200, 72.8440], // Andheri Station West
    ],
    potholeProbability: 0.32,
    bumpProbability: 0.38,
  },

  // ── BENGALURU ──────────────────────────────────────────────────────
  {
    city: 'Bengaluru',
    roadName: 'Outer Ring Road (Silk Board to Marathahalli)',
    contractor: 'Bengaluru City Infra Projects Pvt Ltd',
    tender: 'BBMP/ORR/2026/089',
    budget: 195000000,
    contractStatus: 'active',
    baseRqi: 54, // Severe wear, metro construction cuts, bus bay ruts
    rqiVariance: 14,
    waypoints: [
      [12.9175, 77.6235], // Silk Board
      [12.9250, 77.6480], // HSR Layout 5th Main
      [12.9285, 77.6620], // Agara Lake Flyover
      [12.9350, 77.6740], // Bellandur EcoSpace
      [12.9460, 77.6910], // Kadubeesanahalli
      [12.9560, 77.7010], // Marathahalli Bridge
    ],
    potholeProbability: 0.35,
    bumpProbability: 0.40,
  },
  {
    city: 'Bengaluru',
    roadName: 'Hosur Road Elevated Tollway (Electronic City Expressway)',
    contractor: 'Electronic City Expressway Works Ltd',
    tender: 'NHAI/BLR/2025/HOS-12',
    budget: 110000000,
    contractStatus: 'completed',
    baseRqi: 87, // Elevated smooth surface
    rqiVariance: 5,
    waypoints: [
      [12.9080, 77.6240], // Bommanahalli ramp
      [12.8850, 77.6410], // Kudlu Gate
      [12.8640, 77.6520], // Hosa Road
      [12.8450, 77.6620], // Electronic City Phase 1
    ],
    potholeProbability: 0.02,
    bumpProbability: 0.12,
  },
  {
    city: 'Bengaluru',
    roadName: 'Indiranagar 100 Feet Road',
    contractor: 'Bengaluru City Infra Projects Pvt Ltd',
    tender: 'BBMP/EAST/2025/IND-44',
    budget: 42000000,
    contractStatus: 'under-guarantee',
    baseRqi: 72,
    rqiVariance: 8,
    waypoints: [
      [12.9600, 77.6420], // Old Airport Rd / Domlur flyover
      [12.9680, 77.6425], // 12th Main junction
      [12.9780, 77.6435], // CMH Road Metro
      [12.9850, 77.6440], // Old Madras Road junction
    ],
    potholeProbability: 0.10,
    bumpProbability: 0.28,
  },

  // ── DELHI ──────────────────────────────────────────────────────────
  {
    city: 'Delhi',
    roadName: 'Mahatma Gandhi Ring Road South (Dhaula Kuan to Ashram)',
    contractor: 'Capital Highway Engineering Ltd',
    tender: 'PWD/DEL/2025/RR-04',
    budget: 175000000,
    contractStatus: 'under-guarantee',
    baseRqi: 79,
    rqiVariance: 7,
    waypoints: [
      [28.5920, 77.1650], // Dhaula Kuan
      [28.5830, 77.1780], // Moti Bagh
      [28.5740, 77.1950], // Safdarjung Hospital
      [28.5680, 77.2100], // AIIMS Flyover
      [28.5710, 77.2250], // South Extension
      [28.5705, 77.2430], // Lajpat Nagar
      [28.5710, 77.2590], // Ashram Chowk
    ],
    potholeProbability: 0.06,
    bumpProbability: 0.18,
  },
  {
    city: 'Delhi',
    roadName: 'Connaught Place Outer Circle (Connaught Circus)',
    contractor: 'Capital Highway Engineering Ltd',
    tender: 'NDMC/CIVIC/2025/CP-01',
    budget: 55000000,
    contractStatus: 'completed',
    baseRqi: 83,
    rqiVariance: 5,
    waypoints: [
      [28.6335, 77.2185], // Barakhamba Rd radial
      [28.6315, 77.2215], // Kasturba Gandhi Marg
      [28.6290, 77.2195], // Janpath radial
      [28.6295, 77.2145], // Parliament Street radial
      [28.6320, 77.2125], // Baba Kharak Singh Marg
      [28.6350, 77.2140], // Panchkuian Rd radial
      [28.6360, 77.2170], // Minto Rd radial
      [28.6335, 77.2185], // Complete circle
    ],
    potholeProbability: 0.03,
    bumpProbability: 0.14,
  },
  {
    city: 'Delhi',
    roadName: 'Outer Ring Road (IIT Flyover to Nehru Place)',
    contractor: 'Capital Highway Engineering Ltd',
    tender: 'PWD/DEL/2026/ORR-22',
    budget: 130000000,
    contractStatus: 'active',
    baseRqi: 74,
    rqiVariance: 8,
    waypoints: [
      [28.5440, 77.1950], // IIT Delhi Flyover
      [28.5445, 77.2080], // Hauz Khas
      [28.5450, 77.2180], // Panchsheel Enclave
      [28.5460, 77.2340], // Chirag Delhi Flyover
      [28.5490, 77.2510], // Nehru Place
    ],
    potholeProbability: 0.09,
    bumpProbability: 0.22,
  },
];

const USERS = [
  { id: 1, name: 'Arvind Singh', email: 'arvind.singh@civic.in', phone: '+919876543210', city: 'Lucknow' },
  { id: 2, name: 'Rajesh Nair', email: 'rajesh.nair@mumbairiders.org', phone: '+919876543211', city: 'Mumbai' },
  { id: 3, name: 'Dr. Sunita Rao', email: 'sunita.rao@blrcommute.in', phone: '+919876543212', city: 'Bengaluru' },
  { id: 4, name: 'Aman Verma', email: 'aman.verma@delhicivic.org', phone: '+919876543213', city: 'Delhi' },
];

const DEVICES = [
  { id: 1, userId: 1, model: 'Pixel 8 Pro', uuid: 'dev-lko-pixel8-001' },
  { id: 2, userId: 2, model: 'Samsung Galaxy S24 Ultra', uuid: 'dev-bom-s24-002' },
  { id: 3, userId: 3, model: 'OnePlus 12', uuid: 'dev-blr-op12-003' },
  { id: 4, userId: 4, model: 'iPhone 15 Pro', uuid: 'dev-del-ip15-004' },
];

const CONTRACTORS = [
  { id: 1, name: 'UP Bridge Corp & Infrastructure Ltd', reg: 'UP-PWD-2019-A04', contact: 'M. K. Tripathi', email: 'tripathi@upbridge.gov.in', phone: '+915222234567', addr: 'Setu Bhawan, Madan Mohan Malviya Marg, Lucknow' },
  { id: 2, name: 'Awadh Urban Roads Pvt Ltd', reg: 'LMC-REG-2021-99', contact: 'Suresh Chandra', email: 'contact@awadhroads.com', phone: '+915222345678', addr: 'Vibhuti Khand, Gomti Nagar, Lucknow' },
  { id: 3, name: 'Bandra Infrastructure & Marine Const. Ltd', reg: 'MMRDA-CONT-2018-88', contact: 'Vikram Joshi', email: 'vjoshi@bandrainfra.com', phone: '+912226501234', addr: 'Bandra-Kurla Complex, Bandra East, Mumbai' },
  { id: 4, name: 'Western Express Highway Maintenance Corp', reg: 'MSRDC-2020-04', contact: 'P. N. Patil', email: 'patil@wehmc.in', phone: '+912226804567', addr: 'Western Express Highway, Goregaon East, Mumbai' },
  { id: 5, name: 'Bengaluru City Infra Projects Pvt Ltd', reg: 'BBMP-CLASS1-2017-54', contact: 'K. Venkatesh', email: 'k.venkatesh@blrinfra.co.in', phone: '+918025501234', addr: 'NR Square, Corporation Building, Bengaluru' },
  { id: 6, name: 'Electronic City Expressway Works Ltd', reg: 'NHAI-CONC-2015-19', contact: 'R. K. Swamy', email: 'swamy@ecityexpress.com', phone: '+918028520000', addr: 'Electronic City Phase 1, Hosur Road, Bengaluru' },
  { id: 7, name: 'Capital Highway Engineering Ltd', reg: 'PWD-DEL-SPEC1-2016', contact: 'Harish Goel', email: 'hgoel@capitalinfra.in', phone: '+911123456789', addr: 'Barakhamba Road, Connaught Place, New Delhi' },
];

console.log('Generating realistic civic road evidence for Lucknow, Mumbai, Bengaluru, and Delhi...');

const sqlStatements = [];
sqlStatements.push('BEGIN;');

// Clear existing telemetry to avoid duplicate key violations
sqlStatements.push(`
TRUNCATE TABLE road_events, pothole_hotspots, segment_snapshots, road_segments, journey_raw, journeys, road_contracts, contractors, devices, users RESTART IDENTITY CASCADE;
`);

// 1. Insert Users
for (const u of USERS) {
  const username = u.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const pubId = `pub_${u.city.toLowerCase()}_${u.id}`;
  sqlStatements.push(`
INSERT INTO users (id, name, email, phone, city, public_id, username, public_leaderboard, created_at, updated_at)
VALUES (${u.id}, '${u.name}', '${u.email}', '${u.phone}', '${u.city}', '${pubId}', '${username}', true, NOW() - INTERVAL '30 days', NOW());
`);
}

// 2. Insert Devices
for (const d of DEVICES) {
  sqlStatements.push(`
INSERT INTO devices (id, user_id, device_uuid, platform, model, app_version, first_seen_at, last_seen_at, journey_count)
VALUES (${d.id}, ${d.userId}, '${d.uuid}', 'android', '${d.model}', '1.5.6', NOW() - INTERVAL '28 days', NOW(), 12);
`);
}

// 3. Insert Contractors
for (const c of CONTRACTORS) {
  sqlStatements.push(`
INSERT INTO contractors (id, name, registration_number, contact_name, email, phone, address, created_at, updated_at)
VALUES (${c.id}, '${c.name}', '${c.reg}', '${c.contact}', '${c.email}', '${c.phone}', '${c.addr}', NOW() - INTERVAL '60 days', NOW());
`);
}

// Global collectors
const allSegments = new Map();
const allSnapshots = [];
const allEvents = [];
const allHotspots = [];
const allJourneys = [];
const allRaw = [];
const allContracts = [];

let journeyIdx = 1;
let contractIdx = 1;
let eventIdx = 1;
let hotspotIdx = 1;

// Process each corridor
for (const corridor of CORRIDORS) {
  const cityUser = USERS.find((u) => u.city === corridor.city) || USERS[0];
  const cityDevice = DEVICES.find((d) => d.userId === cityUser.id) || DEVICES[0];
  const contractor = CONTRACTORS.find((c) => c.name === corridor.contractor) || CONTRACTORS[0];

  // Build high-resolution points along corridor waypoints (~100m steps)
  const pathPoints = [];
  for (let i = 0; i < corridor.waypoints.length - 1; i++) {
    const p1 = corridor.waypoints[i];
    const p2 = corridor.waypoints[i + 1];
    const dist = distanceM(p1[0], p1[1], p2[0], p2[1]);
    const steps = Math.max(2, Math.round(dist / 90)); // ~90 meters per step

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const lat = Number(lerp(p1[0], p2[0], t).toFixed(6));
      const lon = Number(lerp(p1[1], p2[1], t).toFixed(6));
      pathPoints.push([lat, lon]);
    }
  }
  // Add final waypoint
  pathPoints.push(corridor.waypoints[corridor.waypoints.length - 1]);

  // Corridor geometry LineString for contracts
  const geojsonLineString = {
    type: 'LineString',
    coordinates: pathPoints.map(([lat, lon]) => [lon, lat]),
  };

  // Add Road Contract
  allContracts.push({
    id: contractIdx++,
    contractorId: contractor.id,
    roadName: corridor.roadName,
    city: corridor.city,
    ward: `${corridor.city} Civic Div`,
    tenderReference: corridor.tender,
    details: `Official road contract for ${corridor.roadName}. Scope includes surface resurfacing, drainage clearance, and continuous bump/pothole monitoring under municipal warranty.`,
    startDate: '2025-04-01',
    endDate: '2026-11-30',
    budget: corridor.budget,
    status: corridor.contractStatus,
    guaranteeUntil: '2027-03-31',
    geometry: JSON.stringify(geojsonLineString),
    published: true,
  });

  // Create a realistic journey along this corridor
  const journeyId = crypto.randomUUID();
  const journeyDurationS = Math.round(pathPoints.length * 9); // ~9 seconds per 90m = ~36 km/h
  const journeyDistanceM = Math.round(pathPoints.length * 90);
  const journeyAvgSpeed = 36.5;
  const journeyStartTime = new Date(Date.now() - (15 * 86400000) + (journeyIdx * 7200000));
  const journeyEndTime = new Date(journeyStartTime.getTime() + journeyDurationS * 1000);

  let journeyEventsCount = 0;
  const rawSegments = [];
  const rawPath = [];

  for (let idx = 0; idx < pathPoints.length - 1; idx++) {
    const ptA = pathPoints[idx];
    const ptB = pathPoints[idx + 1];
    const midLat = Number(((ptA[0] + ptB[0]) / 2).toFixed(6));
    const midLon = Number(((ptA[1] + ptB[1]) / 2).toFixed(6));
    const segKey = segmentKeyFor(midLat, midLon);
    const center = cellCenter(segKey);

    // Realistic RQI with localized dips
    let localRqi = corridor.baseRqi + (Math.sin(idx * 0.4) * corridor.rqiVariance);
    localRqi = Math.max(15, Math.min(98, Math.round(localRqi)));

    // Track segment
    let seg = allSegments.get(segKey);
    if (!seg) {
      seg = {
        segmentKey: segKey,
        centerLat: center.lat,
        centerLon: center.lon,
        geometry: [[ptA[0], ptA[1]], [ptB[0], ptB[1]]],
        currentRqi: localRqi,
        sampleCount: Math.floor(Math.random() * 4) + 2,
        eventCount: 0,
        firstSeenAt: journeyStartTime.toISOString(),
        lastUpdatedAt: journeyEndTime.toISOString(),
      };
      allSegments.set(segKey, seg);
    } else {
      seg.sampleCount += 1;
      seg.currentRqi = Math.round((seg.currentRqi + localRqi) / 2);
    }

    rawSegments.push({
      segmentKey: segKey,
      rqi: localRqi,
      lengthM: 90,
    });

    const pointTime = new Date(journeyStartTime.getTime() + idx * 9000);
    rawPath.push([ptA[0], ptA[1], pointTime.getTime()]);

    // Check for road events
    const rand = Math.random();
    if (rand < corridor.potholeProbability) {
      const eventId = crypto.randomUUID();
      const severity = Number((0.60 + Math.random() * 0.32).toFixed(2));
      seg.eventCount += 1;
      journeyEventsCount += 1;

      // Create hotspot
      let hotspotId = null;
      if (severity > 0.70) {
        hotspotId = `hs-${corridor.city.slice(0, 3).toLowerCase()}-${hotspotIdx++}`;
        allHotspots.push({
          id: hotspotId,
          centerLat: midLat,
          centerLon: midLon,
          segmentKey: segKey,
          firstDetectedAt: new Date(pointTime.getTime() - 86400000 * 5).toISOString(),
          lastDetectedAt: pointTime.toISOString(),
        });
      }

      allEvents.push({
        id: eventId,
        journeyId,
        type: 'POTHOLE',
        severity,
        occurredAt: pointTime.toISOString(),
        lat: midLat,
        lon: midLon,
        speedKmh: Number((28 + Math.random() * 14).toFixed(1)),
        segmentKey: segKey,
        accuracyM: 4.2,
        potholeHotspotId: hotspotId,
      });
    } else if (rand < corridor.potholeProbability + corridor.bumpProbability) {
      const eventId = crypto.randomUUID();
      const isSpeedBreaker = rand < corridor.potholeProbability + 0.08;
      const type = isSpeedBreaker ? 'SPEED_BREAKER' : 'BUMP';
      const severity = Number((0.40 + Math.random() * 0.30).toFixed(2));
      seg.eventCount += 1;
      journeyEventsCount += 1;

      allEvents.push({
        id: eventId,
        journeyId,
        type,
        severity,
        occurredAt: pointTime.toISOString(),
        lat: midLat,
        lon: midLon,
        speedKmh: Number((32 + Math.random() * 18).toFixed(1)),
        segmentKey: segKey,
        accuracyM: 4.8,
        potholeHotspotId: null,
      });
    }
  }

  // Final point in rawPath
  rawPath.push([pathPoints[pathPoints.length - 1][0], pathPoints[pathPoints.length - 1][1], journeyEndTime.getTime()]);

  // Insert Journey
  allJourneys.push({
    id: journeyId,
    userId: cityUser.id,
    deviceId: cityDevice.id,
    startedAt: journeyStartTime.toISOString(),
    endedAt: journeyEndTime.toISOString(),
    distanceM: journeyDistanceM,
    durationS: journeyDurationS,
    avgSpeedKmh: journeyAvgSpeed,
    vehicleType: 'CAR',
    phoneMountPosition: 'DASHBOARD_CRADLE',
    baseFloorRms: 0.18,
    rqiScore: corridor.baseRqi,
    eventCount: journeyEventsCount,
    startLat: pathPoints[0][0],
    startLon: pathPoints[0][1],
    endLat: pathPoints[pathPoints.length - 1][0],
    endLon: pathPoints[pathPoints.length - 1][1],
    qualityStatus: 'APPROVED',
    acceptedAt: journeyEndTime.toISOString(),
    receivedAt: journeyEndTime.toISOString(),
  });

  // Insert Journey Raw
  allRaw.push({
    journeyId,
    payload: JSON.stringify({
      path: rawPath,
      segments: rawSegments,
    }),
  });

  journeyIdx++;
}

// Generate daily snapshots for each segment over past 7 days
const today = new Date();
for (let d = 7; d >= 0; d--) {
  const dayDate = new Date(today.getTime() - d * 86400000);
  const dayStr = dayDate.toISOString().slice(0, 10);

  for (const seg of allSegments.values()) {
    allSnapshots.push({
      segmentKey: seg.segmentKey,
      day: dayStr,
      rqi: seg.currentRqi,
      sampleCount: seg.sampleCount,
      eventCount: seg.eventCount,
    });
  }
}

// 4. Output SQL for Road Contracts
for (const c of allContracts) {
  sqlStatements.push(`
INSERT INTO road_contracts (id, contractor_id, road_name, city, ward, tender_reference, details, start_date, end_date, budget, status, guarantee_until, geometry, published, published_at, created_at, updated_at)
VALUES (${c.id}, ${c.contractorId}, '${c.roadName}', '${c.city}', '${c.ward}', '${c.tenderReference}', '${c.details}', '${c.startDate}', '${c.endDate}', ${c.budget}, '${c.status}', '${c.guaranteeUntil}', '${c.geometry}', true, NOW(), NOW() - INTERVAL '40 days', NOW());
`);
}

// 5. Output SQL for Road Segments
for (const seg of allSegments.values()) {
  const geomJson = JSON.stringify(seg.geometry);
  sqlStatements.push(`
INSERT INTO road_segments (segment_key, center_lat, center_lon, geometry, current_rqi, sample_count, event_count, first_seen_at, last_updated_at)
VALUES ('${seg.segmentKey}', ${seg.centerLat}, ${seg.centerLon}, '${geomJson}'::jsonb, ${seg.currentRqi}, ${seg.sampleCount}, ${seg.eventCount}, '${seg.firstSeenAt}', '${seg.lastUpdatedAt}')
ON CONFLICT (segment_key) DO UPDATE SET current_rqi = EXCLUDED.current_rqi, sample_count = EXCLUDED.sample_count, event_count = EXCLUDED.event_count;
`);
}

// 6. Output SQL for Segment Snapshots
for (const snap of allSnapshots) {
  sqlStatements.push(`
INSERT INTO segment_snapshots (segment_key, day, rqi, sample_count, event_count)
VALUES ('${snap.segmentKey}', '${snap.day}'::date, ${snap.rqi}, ${snap.sampleCount}, ${snap.eventCount})
ON CONFLICT (segment_key, day) DO UPDATE SET rqi = EXCLUDED.rqi, sample_count = EXCLUDED.sample_count, event_count = EXCLUDED.event_count;
`);
}

// 7. Output SQL for Journeys
for (const j of allJourneys) {
  sqlStatements.push(`
INSERT INTO journeys (id, user_id, device_id, started_at, ended_at, distance_m, duration_s, avg_speed_kmh, vehicle_type, phone_mount_position, base_floor_rms, rqi_score, event_count, start_lat, start_lon, end_lat, end_lon, quality_status, accepted_at, received_at)
VALUES ('${j.id}', ${j.userId}, ${j.deviceId}, '${j.startedAt}', '${j.endedAt}', ${j.distanceM}, ${j.durationS}, ${j.avgSpeedKmh}, '${j.vehicleType}', '${j.phoneMountPosition}', ${j.baseFloorRms}, ${j.rqiScore}, ${j.eventCount}, ${j.startLat}, ${j.startLon}, ${j.endLat}, ${j.endLon}, '${j.qualityStatus}', '${j.acceptedAt}', '${j.receivedAt}');
`);
}

// 8. Output SQL for Journey Raw (Replay)
for (const r of allRaw) {
  const escaped = r.payload.replace(/'/g, "''");
  sqlStatements.push(`
INSERT INTO journey_raw (journey_id, payload)
VALUES ('${r.journeyId}', '${escaped}'::jsonb);
`);
}

// 9. Output SQL for Pothole Hotspots
for (const h of allHotspots) {
  sqlStatements.push(`
INSERT INTO pothole_hotspots (id, center_lat, center_lon, segment_key, first_detected_at, last_detected_at)
VALUES ('${h.id}', ${h.centerLat}, ${h.centerLon}, '${h.segmentKey}', '${h.firstDetectedAt}', '${h.lastDetectedAt}')
ON CONFLICT (id) DO NOTHING;
`);
}

// 10. Output SQL for Road Events
for (const e of allEvents) {
  const hsVal = e.potholeHotspotId ? `'${e.potholeHotspotId}'` : 'NULL';
  sqlStatements.push(`
INSERT INTO road_events (id, journey_id, type, severity, occurred_at, lat, lon, speed_kmh, segment_key, accuracy_m, location_quality, pothole_hotspot_id)
VALUES ('${e.id}', '${e.journeyId}', '${e.type}', ${e.severity}, '${e.occurredAt}', ${e.lat}, ${e.lon}, ${e.speedKmh}, '${e.segmentKey}', ${e.accuracyM}, 'HIGH', ${hsVal});
`);
}

// 11. Synchronize serial sequences so future inserts don't collide with seed IDs
sqlStatements.push(`
SELECT setval('users_id_seq', COALESCE((SELECT max(id) FROM users), 1));
SELECT setval('devices_id_seq', COALESCE((SELECT max(id) FROM devices), 1));
SELECT setval('contractors_id_seq', COALESCE((SELECT max(id) FROM contractors), 1));
SELECT setval('road_contracts_id_seq', COALESCE((SELECT max(id) FROM road_contracts), 1));
SELECT setval('segment_snapshots_id_seq', COALESCE((SELECT max(id) FROM segment_snapshots), 1));
`);

sqlStatements.push('COMMIT;');

writeFileSync(sqlFile, sqlStatements.join('\n'), 'utf8');

console.log(`✓ Generated realistic civic data:`);
console.log(`  - Cities: Lucknow, Mumbai, Bengaluru, Delhi`);
console.log(`  - Segments: ${allSegments.size}`);
console.log(`  - Snapshots: ${allSnapshots.length}`);
console.log(`  - Journeys: ${allJourneys.length}`);
console.log(`  - Events: ${allEvents.length}`);
console.log(`  - Hotspots: ${allHotspots.length}`);
console.log(`  - Contracts: ${allContracts.length}`);
console.log(`  - Output: ${sqlFile}`);
