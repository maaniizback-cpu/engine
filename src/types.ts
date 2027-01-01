export type SceneType =
  | 'map'
  | 'rob_cutaway'
  | 'parchment_board'
  | 'reconstruction'
  | 'split_contrast'
  | 'dossier'
  | 'mini_skit'
  | 'chapter_atlas_bar'
  | 'map_pin_anchor';

export type SceneCategory =
  | 'map'
  | 'rob_board'
  | 'mini_skit'
  | 'chapter_bar'
  | 'map_pin'
  | 'reconstruction'
  | 'board';

export type TransitionStyle =
  | 'cut'
  | 'slide_left'
  | 'slide_right'
  | 'cross_dissolve'
  | 'blur_focus'
  | 'zoom_blur'
  | 'dip_to_dark';

export type RobArmPose =
  | 'rest'
  | 'point_left'
  | 'point_right'
  | 'present'
  | 'thinking'
  | 'holding_scroll';

export interface LipSyncData {
  fps: number;
  frame_count: number;
  speech_end_ms?: number;
  threshold_open_db?: number;
  threshold_wide_db?: number;
  states: number[];
}

export interface YearCue {
  at_ms: number;
  year: string;
  sync_phrase?: string;
}

export type RobPoseName =
  | 'pointing_left'
  | 'pointing_right'
  | 'holding_scroll'
  | 'shocked_o'
  | 'arms_open_shrug'
  | 'smirk'
  | 'thinking'
  | 'arms_wide'
  | 'explaining'
  | 'serious_thoughtful'
  | 'pointing'
  | 'arms_folded';

export type BgmMood =
  | 'hook_tension'
  | 'atlas_pulse'
  | 'crisis_drone'
  | 'resolution_warm';

export type SfxName =
  | 'paper_flip'
  | 'stamp_thud'
  | 'pin_pop'
  | 'ink_draw'
  | 'crack_split'
  | 'date_tick';

export interface NakedVoicePauseCue {
  start_ms: number;
  duration_ms: number;
  label?: string;
}

export interface ChapterAtlasBarConfig {
  /** 1-indexed active chapter number */
  chapter_index: number;
  /** e.g. "CHAPTER 1 OF 6" */
  chapter_label: string;
  title: string;
  year_range?: string;
  chapters: ChapterItem[];
}

export interface MapPinAnchorConfig {
  eyebrow?: string;
  takeaway: string;
  callback?: string;
  year?: string;
  backdrop_map?: MapSceneConfig;
  accent_color?: string;
  sync_phrase?: string;
}

export interface ChapterItem {
  title: string;
  start_ms: number;
}

export interface BgmCue {
  track: BgmMood | string;
  start_ms: number;
  end_ms: number;
  crossfade_s?: number;
  gain_db?: number;
}

export interface SilenceDropCue {
  start_ms: number;
  duration_ms: number;
  label?: string;
}

export interface SfxCue {
  sfx: SfxName | string;
  timestamp_ms: number;
  gain_db?: number;
  label?: string;
}

export type EmpireRevealMode =
  | 'fade'
  | 'radial'
  | 'wipe_east'
  | 'wipe_west'
  | 'wipe_north'
  | 'wipe_south';

export interface EmpireFill {
  name: string;
  /** Natural Earth country names (world-atlas properties.name) */
  countries: string[];
  /** Optional custom [lon, lat] polygon ring clipped to land coastlines */
  polygon?: [number, number][];
  /** Optional multiple custom [lon, lat] polygon rings clipped to land coastlines */
  polygons?: [number, number][][];
  color: string;
  opacity?: number;
  border_color?: string;
  label?: string;
  label_pos?: [number, number];
  label_offset?: [number, number];
  label_angle?: number;
  label_size?: number;
  exclude_alaska?: boolean;
  delay_ms?: number;
  reveal_ms?: number;
  /** Animated conquest/expansion wipe mode */
  reveal_mode?: EmpireRevealMode;
  reveal_duration_ms?: number;
  sync_phrase?: string;
}

export interface MapSphere {
  lon: number;
  lat: number;
  radius_px?: number;
  color: string;
  opacity?: number;
  delay_ms?: number;
  label?: string;
}

export interface BufferZone {
  countries?: string[];
  /** Custom [lon, lat] polygon ring */
  polygon?: [number, number][];
  color?: string;
  label?: string;
  opacity?: number;
  delay_ms?: number;
}

export interface MapRiver {
  points: [number, number][];
  label?: string;
  label_pos?: [number, number];
  label_offset?: [number, number];
  color?: string;
  width?: number;
  delay_ms?: number;
  reveal_ms?: number;
  draw_duration_ms?: number;
  sync_phrase?: string;
}

export interface MapArrow {
  points: [number, number][];
  /** Optional multi-waypoint sea/corridor route using smooth Catmull-Rom spline */
  waypoints?: [number, number][];
  smooth_spline?: boolean;
  color?: string;
  stroke_color?: string;
  label?: string;
  /** Quadratic curve bend factor (positive bends one side, negative bends opposite). Default 0.24 */
  curve_bend?: number;
  /** Pixel offset [dx, dy] for the arrow label to prevent collisions */
  label_offset?: [number, number];
  labelOffset?: [number, number];
  delay_ms?: number;
  reveal_ms?: number;
  draw_duration_ms?: number;
  sync_phrase?: string;
}

export interface MapBlockade {
  points: [number, number][];
  color?: string;
  label?: string;
  label_offset?: [number, number];
  delay_ms?: number;
  reveal_ms?: number;
  draw_duration_ms?: number;
  sync_phrase?: string;
}

export interface RadarPing {
  lon: number;
  lat: number;
  label?: string;
  color?: string;
  label_offset?: [number, number];
  labelOffset?: [number, number];
  delay_ms?: number;
  reveal_ms?: number;
  sync_phrase?: string;
}

export interface MapAnnotation {
  lon: number;
  lat: number;
  text: string;
  subtext?: string;
  color?: string;
  delay_ms?: number;
  reveal_ms?: number;
  label_offset?: [number, number];
  leader_offset?: [number, number];
  anchor_pin?: boolean;
  font_size?: number;
  pill?: boolean;
  sync_phrase?: string;
}

export interface MapCameraKeyframe {
  at_ms: number;
  center: [number, number];
  scale?: number;
  zoom?: number;
}

export interface LeaderPin {
  lon: number;
  lat: number;
  name: string;
  portrait?: string;
  flag_color?: string;
  /** Pixel offset [dx, dy] for diamond pin relative to anchor point */
  pin_offset?: [number, number];
  delay_ms?: number;
}

export interface CancelStamp {
  lon: number;
  lat: number;
  delay_ms?: number;
  reveal_ms?: number;
  size?: number;
  label?: string;
  label_offset?: [number, number];
  labelOffset?: [number, number];
}

export interface MapShip {
  points: [number, number][];
  delay_ms?: number;
  label?: string;
  /** Illustrated sprite path (e.g. 'props/gunboat.png') or 'vector' for minimal silhouette */
  sprite?: string;
  size?: number;
}

export interface FlagPole {
  lon: number;
  lat: number;
  label?: string;
  color?: string;
  secondary_color?: string;
  delay_ms?: number;
}

export interface MapSceneConfig {
  /** Center [lon, lat] */
  center: [number, number];
  /** Projection scale (e.g. 900 world, 2400 theater, 5000 battle) */
  scale?: number;
  zoom_from?: number;
  zoom_to?: number;
  /** Pan delta [dlon, dlat] over the scene */
  pan_to?: [number, number];
  /** Optional local relief image under vector overlay */
  relief_plate?: string;
  empires?: EmpireFill[];
  spheres?: MapSphere[];
  buffer_zones?: BufferZone[];
  rivers?: MapRiver[];
  arrows?: MapArrow[];
  blockades?: MapBlockade[];
  radar_pings?: RadarPing[];
  leader_pins?: LeaderPin[];
  cancel_stamps?: CancelStamp[];
  ships?: MapShip[];
  flag_poles?: FlagPole[];
  annotations?: MapAnnotation[];
  camera_keyframes?: MapCameraKeyframe[];
  region_label?: string;
}

export interface ArchivalInsetConfig {
  src: string;
  source_caption: string;
  side: 'left' | 'right';
  tilt_deg?: number;
  delay_ms?: number;
  width?: number;
  focalY?: number;
  sync_phrase?: string;
}

export interface RuleStampConfig {
  text: string;
  subtext?: string;
  position?: 'top_right' | 'center' | 'bottom_left';
  delay_ms?: number;
}

export interface DossierColumn {
  heading: string;
  text: string;
  highlight?: string;
}

export interface DossierCardConfig {
  title: string;
  subtitle?: string;
  body?: string;
  bullets?: string[];
  columns?: [DossierColumn, DossierColumn];
  stamp?: string;
  side?: 'left' | 'right' | 'center';
  delay_ms?: number;
}

export interface ReconstructionConfig {
  src: string;
  media_type?: 'image' | 'video';
  zoom_from?: number;
  zoom_to?: number;
  pan_x?: number;
  pan_y?: number;
  label?: string;
  sepia_grade?: boolean;
}

export type UiIconName =
  | 'shield'
  | 'map'
  | 'gear'
  | 'scroll'
  | 'scales'
  | 'crown'
  | 'swords'
  | 'ship';

export interface RobPoseCue {
  pose: RobPoseName;
  /** Global ms timestamp */
  at_ms?: number;
  /** Scene-local delay ms fallback */
  delay_ms?: number;
  sync_phrase?: string;
}

export interface CutawayPropItem {
  /** Local asset path inside public/, e.g. 'props/snow_mountain.png' */
  src: string;
  size?: number;
  label?: string;
  tilt_deg?: number;
  delay_ms?: number;
}

export interface CutawayPortrait {
  src: string;
  caption?: string;
  tilt_deg?: number;
  delay_ms?: number;
  width?: number;
  sync_phrase?: string;
}

export interface KineticLine {
  text: string;
  tier: 'setup' | 'highlight' | 'punchline';
  highlight_color?: 'gold' | 'mint';
  delay_ms?: number;
  word_stagger_ms?: number;
  sync_phrase?: string;
}

export interface CutawayIconChip {
  label: string;
  symbol?: string;
  icon?: UiIconName;
  delay_ms?: number;
}

export interface RobCutawayConfig {
  backdrop_type: 'map' | 'image';
  backdrop_map?: MapSceneConfig;
  backdrop_image?: string;
  side: 'left' | 'right' | 'center';
  pose?: RobPoseName;
  pose_cues?: RobPoseCue[];
  /** Legacy fallback headline (mapped to setup tier if kinetic_lines absent) */
  headline?: string;
  /** Legacy fallback punchline (mapped to punchline tier if kinetic_lines absent) */
  punchline?: string;
  /** V2 3-tier word-by-word kinetic text stack */
  kinetic_lines?: KineticLine[];
  /** V2 floating illustrated prop PNGs from assets/props/ */
  props?: CutawayPropItem[];
  /** Optional warm-white-matted historical portrait */
  portrait?: CutawayPortrait;
  /** Legacy field kept only for backwards type compatibility */
  icons?: CutawayIconChip[];
}

export interface BoardFlag {
  colors: string[];
  orientation?: 'vertical' | 'horizontal';
  label?: string;
}

export interface BoardPropItem {
  /** Illustrated prop PNG from assets/props/, e.g. 'props/treaty_scroll.png' */
  prop?: string;
  size?: number;
  flag?: BoardFlag;
  portrait?: string;
  title: string;
  subtitle?: string;
  flourish?: 'underline' | 'arrow_next' | 'dashed_connector' | 'none';
  accent_color?: string;
  /** Global ms timestamp aligned to spoken keyword */
  trigger_ms?: number;
  /** Scene-local delay ms fallback */
  delay_ms?: number;
  sync_phrase?: string;
}

export interface BoardRow {
  number: string;
  heading: string;
  detail?: string;
  badge?: string;
  icon?: UiIconName;
  portrait?: string;
  /** Global ms timestamp aligned to spoken keyword */
  trigger_ms?: number;
  /** Scene-local delay ms fallback */
  delay_ms?: number;
  sync_phrase?: string;
}

export interface ParchmentBoardConfig {
  variant: 'parchment' | 'slate' | 'dark_slate';
  title: string;
  subtitle?: string;
  show_watermark?: boolean;
  rob_side?: 'left' | 'right' | 'none';
  rob_pose?: RobPoseName;
  rob_pose_cues?: RobPoseCue[];
  /** V2 open floating illustrated prop items (zero cards/circles/pills) */
  items?: BoardPropItem[];
  /** Legacy fallback rows (rendered openly with zero cards) */
  rows?: BoardRow[];
}

export interface SplitContrastPanel {
  header: string;
  subheader?: string;
  icon?: 'shield' | 'factory' | 'bank' | 'globe' | 'river' | 'swords';
  body?: string;
  bullets?: string[];
  bullet_delays_ms?: number[];
  panel_delay_ms?: number;
  image?: string;
  accent?: string;
}

export interface SplitContrastConfig {
  left: SplitContrastPanel;
  right: SplitContrastPanel;
  vs_label?: string;
}

export interface TimelineScene {
  id: string;
  type: SceneType;
  category?: SceneCategory;
  start_ms: number;
  end_ms: number;
  chapter?: string;
  year?: string;
  year_cues?: YearCue[];
  headline?: string;
  narration?: string;
  sync_phrase?: string;
  transition?: TransitionStyle;
  map?: MapSceneConfig;
  archival_inset?: ArchivalInsetConfig;
  rule_stamp?: RuleStampConfig;
  dossier?: DossierCardConfig;
  reconstruction?: ReconstructionConfig;
  rob_cutaway?: RobCutawayConfig;
  parchment_board?: ParchmentBoardConfig;
  split_contrast?: SplitContrastConfig;
  chapter_atlas_bar?: ChapterAtlasBarConfig;
  map_pin_anchor?: MapPinAnchorConfig;
}

export interface TimelineSpec {
  episode_id: string;
  title: string;
  fps?: number;
  width?: number;
  height?: number;
  total_duration_ms: number;
  /** Global ms timestamp where the final spoken word ends (locks Rob's mouth closed after) */
  speech_end_ms?: number;
  rms_file?: string;
  lip_sync_file?: string;
  chapters?: ChapterItem[];
  bgm_cues: BgmCue[];
  sfx_cues: SfxCue[];
  silence_drops?: SilenceDropCue[];
  naked_voice_pauses?: NakedVoicePauseCue[];
  scenes: TimelineScene[];
}

export interface VoRmsData {
  fps: number;
  duration_ms?: number;
  threshold: number;
  rms: number[];
  mouth_open: boolean[];
}
