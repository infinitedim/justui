import type { Locale } from '@/lib/types';

export interface TokenDocsCopy {
  copy: string;
  copied: string;
  copyRole: string;
  copyHex: string;
  copyDart: string;
  copyFailed: string;
  preset: string;
  defaultPreset: string;
  neoPreset: string;
  viewportWidth: string;
  colors: {
    semanticTab: string;
    partsTab: string;
    filterPlaceholder: string;
    filterLabel: string;
    noMatches: string;
    role: string;
    light: string;
    dark: string;
    contrast: string;
    noRule: string;
    part: string;
    groups: {
      surfaces: string;
      textAndControls: string;
      interaction: string;
      status: string;
    };
  };
  typography: {
    sampleLabel: string;
    defaultSample: string;
    tabularNums: string;
    sansHeading: string;
    monoHeading: string;
    numbersLabel: string;
    fluidMode: string;
    staticMode: string;
  };
  spacing: {
    barsLabel: string;
    insetsLabel: string;
    horizontal: string;
    vertical: string;
    contentLabel: string;
    fluidLabel: string;
  };
  radius: {
    gridLabel: string;
    standardLabel: string;
    pillLabel: string;
    circleLabel: string;
    sharpNote: string;
  };
  shadows: {
    gridLabel: string;
    flatLabel: string;
    pressLabel: string;
    pressHint: string;
    pressedState: string;
    restState: string;
  };
  motion: {
    playAll: string;
    replay: string;
    slowMo: string;
    reducedPreview: string;
    durationsLabel: string;
    curvesLabel: string;
    springsLabel: string;
    profilesLabel: string;
    profile: string;
    curveDefault: string;
    curveEnter: string;
    curveExit: string;
    springPhysics: string;
    tierNames: readonly [string, string, string, string, string];
  };
  breakpoints: {
    rulerLabel: string;
    currentViewport: string;
    fluidBand: string;
    markersLabel: string;
    separatorMarker: string;
    sidebarMarker: string;
  };
}

/** UI copy for interactive Tokens docs previews across en, id, and cn. */
export const tokenDocsTranslations: Record<Locale, TokenDocsCopy> = {
  en: {
    copy: 'Copy',
    copied: 'Copied',
    copyRole: 'Copy role',
    copyHex: 'Copy value',
    copyDart: 'Copy Dart',
    copyFailed: 'Copy failed',
    preset: 'Preset',
    defaultPreset: 'Default',
    neoPreset: 'Neobrutalism',
    viewportWidth: 'Viewport width',
    colors: {
      semanticTab: 'Semantic roles',
      partsTab: 'Preset parts',
      filterPlaceholder: 'Filter roles or hex...',
      filterLabel: 'Filter color tokens',
      noMatches: 'No matching color tokens.',
      role: 'Role',
      light: 'Light',
      dark: 'Dark',
      contrast: 'Lowest paired contrast',
      noRule: 'No declared pairing',
      part: 'Part',
      groups: {
        surfaces: 'Surfaces',
        textAndControls: 'Text & Controls',
        interaction: 'Interaction',
        status: 'Status',
      },
    },
    typography: {
      sampleLabel: 'Sample text',
      defaultSample: 'Warm ink on crisp paper',
      tabularNums: 'Tabular numbers',
      sansHeading: 'Plus Jakarta Sans',
      monoHeading: 'IBM Plex Mono',
      numbersLabel: 'Tabular alignment',
      fluidMode: 'Fluid',
      staticMode: 'Static',
    },
    spacing: {
      barsLabel: 'Visual spacing scale',
      insetsLabel: 'JustSpacing.insets() preview',
      horizontal: 'Horizontal (h)',
      vertical: 'Vertical (v)',
      contentLabel: 'Child content',
      fluidLabel: 'Fluid scale',
    },
    radius: {
      gridLabel: 'Corner radius preview',
      standardLabel: 'Standard container',
      pillLabel: 'Pill',
      circleLabel: 'Circle',
      sharpNote: 'Neobrutalism resolves standard containers to 0px.',
    },
    shadows: {
      gridLabel: 'Elevation preview',
      flatLabel: 'Flat',
      pressLabel: 'Press effect preview',
      pressHint: 'Hold or press to preview resolveShadows + buildPressEffect.',
      pressedState: 'Pressed',
      restState: 'Rest',
    },
    motion: {
      playAll: 'Play all',
      replay: 'Replay',
      slowMo: 'Slow motion (5x)',
      reducedPreview: 'Reduced motion',
      durationsLabel: 'Duration track',
      curvesLabel: 'Easing curves',
      springsLabel: 'Spring comparison',
      profilesLabel: 'Motion profiles',
      profile: 'Profile',
      curveDefault: 'Default',
      curveEnter: 'Enter',
      curveExit: 'Exit',
      springPhysics: 'Spring physics',
      tierNames: ['instant', 'fast', 'normal', 'slow', 'slower'],
    },
    breakpoints: {
      rulerLabel: 'Breakpoint scale ruler',
      currentViewport: 'Current window width',
      fluidBand: 'Fluid interpolation zone (640-1024px)',
      markersLabel: 'Built-in switch thresholds',
      separatorMarker: 'JustSeparator.responsive() flips vertical',
      sidebarMarker: 'JustSidebar collapses',
    },
  },
  id: {
    copy: 'Salin',
    copied: 'Tersalin',
    copyRole: 'Salin role',
    copyHex: 'Salin nilai',
    copyDart: 'Salin Dart',
    copyFailed: 'Gagal menyalin',
    preset: 'Preset',
    defaultPreset: 'Default',
    neoPreset: 'Neobrutalism',
    viewportWidth: 'Lebar viewport',
    colors: {
      semanticTab: 'Role semantik',
      partsTab: 'Part preset',
      filterPlaceholder: 'Filter role atau hex...',
      filterLabel: 'Filter token warna',
      noMatches: 'Tidak ada token warna yang cocok.',
      role: 'Role',
      light: 'Terang',
      dark: 'Gelap',
      contrast: 'Kontras terendah dalam pasangan',
      noRule: 'Tanpa pasangan yang ditetapkan',
      part: 'Part',
      groups: {
        surfaces: 'Surface',
        textAndControls: 'Teks & Kontrol',
        interaction: 'Interaksi',
        status: 'Status',
      },
    },
    typography: {
      sampleLabel: 'Teks contoh',
      defaultSample: 'Tinta hangat di kertas rapi',
      tabularNums: 'Angka tabular',
      sansHeading: 'Plus Jakarta Sans',
      monoHeading: 'IBM Plex Mono',
      numbersLabel: 'Perataan angka',
      fluidMode: 'Fluid',
      staticMode: 'Statis',
    },
    spacing: {
      barsLabel: 'Skala spacing visual',
      insetsLabel: 'Preview JustSpacing.insets()',
      horizontal: 'Horizontal (h)',
      vertical: 'Vertikal (v)',
      contentLabel: 'Konten di dalam',
      fluidLabel: 'Skala fluid',
    },
    radius: {
      gridLabel: 'Preview radius sudut',
      standardLabel: 'Kontainer standar',
      pillLabel: 'Pil',
      circleLabel: 'Lingkaran',
      sharpNote: 'Neobrutalism mengubah kontainer standar ke 0px.',
    },
    shadows: {
      gridLabel: 'Preview elevasi',
      flatLabel: 'Datar',
      pressLabel: 'Preview efek tekan',
      pressHint:
        'Tekan dan tahan untuk melihat resolveShadows + buildPressEffect.',
      pressedState: 'Ditekan',
      restState: 'Diam',
    },
    motion: {
      playAll: 'Putar semua',
      replay: 'Ulangi',
      slowMo: 'Gerak lambat (5x)',
      reducedPreview: 'Kurangi gerak',
      durationsLabel: 'Jalur durasi',
      curvesLabel: 'Kurva easing',
      springsLabel: 'Perbandingan spring',
      profilesLabel: 'Profil motion',
      profile: 'Profil',
      curveDefault: 'Default',
      curveEnter: 'Masuk',
      curveExit: 'Keluar',
      springPhysics: 'Fisika spring',
      tierNames: ['instant', 'fast', 'normal', 'slow', 'slower'],
    },
    breakpoints: {
      rulerLabel: 'Penggaris skala breakpoint',
      currentViewport: 'Lebar jendela saat ini',
      fluidBand: 'Zona interpolasi fluid (640-1024px)',
      markersLabel: 'Ambang perubahan bawaan',
      separatorMarker: 'JustSeparator.responsive() berubah vertikal',
      sidebarMarker: 'JustSidebar menciut',
    },
  },
  cn: {
    copy: '复制',
    copied: '已复制',
    copyRole: '复制角色名',
    copyHex: '复制色值',
    copyDart: '复制 Dart',
    copyFailed: '复制失败',
    preset: '预设',
    defaultPreset: 'Default',
    neoPreset: 'Neobrutalism',
    viewportWidth: '视口宽度',
    colors: {
      semanticTab: '语义角色',
      partsTab: '预设部件',
      filterPlaceholder: '筛选角色或色值...',
      filterLabel: '筛选颜色令牌',
      noMatches: '没有匹配的颜色令牌。',
      role: '角色',
      light: '浅色',
      dark: '深色',
      contrast: '最低配对对比度',
      noRule: '无已定义配对',
      part: '部件',
      groups: {
        surfaces: '表面',
        textAndControls: '文字与控件',
        interaction: '交互',
        status: '状态',
      },
    },
    typography: {
      sampleLabel: '示例文本',
      defaultSample: 'Warm ink on crisp paper',
      tabularNums: '等宽数字',
      sansHeading: 'Plus Jakarta Sans',
      monoHeading: 'IBM Plex Mono',
      numbersLabel: '数字对齐',
      fluidMode: '流式',
      staticMode: '静态',
    },
    spacing: {
      barsLabel: '可视化间距比例',
      insetsLabel: 'JustSpacing.insets() 预览',
      horizontal: '水平 (h)',
      vertical: '垂直 (v)',
      contentLabel: '内部内容',
      fluidLabel: '流式比例',
    },
    radius: {
      gridLabel: '圆角预览',
      standardLabel: '标准容器',
      pillLabel: '胶囊',
      circleLabel: '圆形',
      sharpNote: 'Neobrutalism 会将标准容器圆角解析为 0px。',
    },
    shadows: {
      gridLabel: '层级阴影预览',
      flatLabel: '平面',
      pressLabel: '按压效果预览',
      pressHint: '按住以预览 resolveShadows 与 buildPressEffect。',
      pressedState: '按压中',
      restState: '静止',
    },
    motion: {
      playAll: '全部播放',
      replay: '重播',
      slowMo: '慢动作 (5x)',
      reducedPreview: '减少动态效果',
      durationsLabel: '时长轨道',
      curvesLabel: '缓动曲线',
      springsLabel: '弹簧对比',
      profilesLabel: '动效配置',
      profile: '配置',
      curveDefault: '默认',
      curveEnter: '进入',
      curveExit: '退出',
      springPhysics: '弹簧参数',
      tierNames: ['instant', 'fast', 'normal', 'slow', 'slower'],
    },
    breakpoints: {
      rulerLabel: '断点比例标尺',
      currentViewport: '当前窗口宽度',
      fluidBand: '流式插值区间 (640-1024px)',
      markersLabel: '内置切换阈值',
      separatorMarker: 'JustSeparator.responsive() 切换为垂直',
      sidebarMarker: 'JustSidebar 自动折叠',
    },
  },
};
