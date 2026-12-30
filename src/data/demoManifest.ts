import { TimelineSpec } from '../types';

export const DEMO_TIMELINE: TimelineSpec = {
  episode_id: 'demo',
  title: 'Rob Explains V2 — Editorial Atlas Demo',
  fps: 30,
  width: 1920,
  height: 1080,
  total_duration_ms: 9000,
  bgm_cues: [
    { track: 'hook_tension', start_ms: 0, end_ms: 9000, crossfade_s: 1.5 },
  ],
  sfx_cues: [],
  scenes: [
    {
      id: 'demo_map',
      type: 'map',
      start_ms: 0,
      end_ms: 4500,
      year: '1896',
      headline: 'THE BUFFER GAMBIT',
      transition: 'cross_dissolve',
      map: {
        center: [10.5, 46],
        scale: 1350,
        zoom_from: 1.0,
        zoom_to: 1.12,
        pan_to: [2, -1],
        region_label: 'EUROPE · 1896',
        empires: [
          {
            name: 'France',
            countries: ['France'],
            color: '#234FB5',
            label: 'FRANCE',
            label_pos: [2.2, 46.8],
            reveal_mode: 'radial',
            delay_ms: 200,
          },
          {
            name: 'United Kingdom',
            countries: ['United Kingdom'],
            color: '#A62C22',
            label: 'BRITAIN',
            label_pos: [-2.0, 54.0],
            reveal_mode: 'wipe_south',
            delay_ms: 100,
          },
          {
            name: 'Italy',
            countries: ['Italy'],
            color: '#1E8A5B',
            label: 'ITALY',
            label_pos: [12.5, 42.8],
            reveal_mode: 'wipe_north',
            delay_ms: 600,
          },
        ],
        spheres: [
          {
            lon: 9.8,
            lat: 45.2,
            radius_px: 170,
            color: '#D99B1C',
            opacity: 0.36,
            delay_ms: 400,
          },
        ],
        buffer_zones: [
          {
            countries: ['Switzerland'],
            label: 'BUFFER',
          },
        ],
        rivers: [
          {
            points: [
              [6.2, 46.2],
              [8.0, 48.0],
              [7.2, 50.2],
              [4.5, 51.9],
            ],
          },
        ],
        arrows: [
          {
            points: [
              [-0.1, 51.5],
              [4.5, 48.0],
              [12.5, 41.9],
            ],
            color: '#C8322B',
            label: 'RIVALRY',
            delay_ms: 400,
          },
        ],
        radar_pings: [{ lon: 12.5, lat: 41.9, label: 'ROME' }],
        leader_pins: [{ lon: 2.35, lat: 48.85, name: 'PARIS' }],
        ships: [
          {
            points: [
              [-5.0, 36.2],
              [4.0, 38.2],
              [12.2, 41.5],
            ],
            sprite: 'props/gunboat.png',
            size: 98,
          },
        ],
      },
      rule_stamp: {
        text: 'RULE #1',
        subtext: 'STAND IN THE WAY',
        position: 'top_right',
        delay_ms: 1400,
      },
    },
    {
      id: 'demo_board',
      type: 'parchment_board',
      start_ms: 4500,
      end_ms: 9000,
      year: '1896',
      headline: 'THE PLAYBOOK',
      transition: 'cut',
      parchment_board: {
        variant: 'parchment',
        title: 'HOW SURVIVORS HELD THE LINE',
        subtitle: 'EDITORIAL ATLAS FRAMEWORK',
        rob_side: 'right',
        rob_pose: 'pointing_left',
        items: [
          {
            prop: 'props/treaty_scroll.png',
            title: 'Legal Shield',
            subtitle: 'Rewrite the treaty terms',
            delay_ms: 200,
          },
          {
            prop: 'props/steam_train.png',
            title: 'Iron Railways',
            subtitle: 'Move troops faster than rivals',
            delay_ms: 900,
          },
          {
            prop: 'props/crossed_swords.png',
            title: 'Modern Corps',
            subtitle: 'Match rival firepower quickly',
            delay_ms: 1600,
          },
          {
            prop: 'props/money_pouch.png',
            title: 'Treasury Reform',
            subtitle: 'Fund defense without foreign debt',
            delay_ms: 2300,
          },
        ],
      },
    },
  ],
};
