import type { Locale } from '@/lib/types';

export interface GuidesDictionary {
  presetCompare: {
    regionLabel: string;
    defaultTitle: string;
    neoTitle: string;
    pressedToggle: string;
    surfaceHeading: string;
    surfaceBody: string;
    primaryButton: string;
    secondaryButton: string;
    inputLabel: string;
    inputValue: string;
    badgeLabel: string;
    deltasLabel: string;
    borderWidth: string;
    radius: string;
    shadowOffset: string;
    motionFast: string;
    defaultBorder: string;
    neoBorder: string;
    defaultRadius: string;
    neoRadius: string;
    defaultShadow: string;
    neoShadow: string;
    defaultMotion: string;
    neoMotion: string;
  };
  tintPreview: {
    regionLabel: string;
    presetLabel: string;
    warmLabel: string;
    graphiteLabel: string;
    customLabel: string;
    hueLabel: string;
    brightnessLabel: string;
    lightLabel: string;
    darkLabel: string;
    canvasRole: string;
    surfaceRole: string;
    raisedRole: string;
    sunkenRole: string;
    sampleHeading: string;
    sampleBody: string;
    copy: string;
    copied: string;
    copyFailed: string;
    copyCodeLabel: string;
  };
  touchTarget: {
    regionLabel: string;
    toggleLabel: string;
    xsLabel: string;
    smLabel: string;
    iconButtonLabel: string;
    hitAreaNote: string;
    actionSample: string;
    iconActionAria: string;
    visualSize: string;
  };
  formValidation: {
    regionLabel: string;
    stateLabel: string;
    idleLabel: string;
    errorLabel: string;
    validLabel: string;
    emailLabel: string;
    emailPlaceholder: string;
    previewHint: string;
    emailHelper: string;
    emailError: string;
    emailValid: string;
    roleLabel: string;
    roleMember: string;
    roleAdmin: string;
    termsLabel: string;
    termsError: string;
    submitLabel: string;
    announcementLabel: string;
    idleAnnouncement: string;
    errorAnnouncement: string;
    validAnnouncement: string;
  };
}

export const guidesTranslations = {
  en: {
    presetCompare: {
      regionLabel: 'Preset comparison',
      defaultTitle: 'Default',
      neoTitle: 'Neobrutalism',
      pressedToggle: 'Preview pressed and selected state',
      surfaceHeading: 'Workspace sync',
      surfaceBody: 'Tokens resolve without branching on preset names.',
      primaryButton: 'Apply',
      secondaryButton: 'Reset',
      inputLabel: 'Config path',
      inputValue: 'justui.config.yaml',
      badgeLabel: 'Synced',
      deltasLabel: 'Key token deltas',
      borderWidth: 'borderWidth',
      radius: 'radius.md',
      shadowOffset: 'shadowOffset',
      motionFast: 'defaultMotion.fast',
      defaultBorder: '1.0 dp',
      neoBorder: '2.5 dp',
      defaultRadius: '8.0 dp',
      neoRadius: '0.0 dp',
      defaultShadow: '0.0 dp',
      neoShadow: '4.0, 4.0 dp',
      defaultMotion: '150 ms',
      neoMotion: '100 ms',
    },
    tintPreview: {
      regionLabel: 'Neutral tint preview',
      presetLabel: 'Tint preset',
      warmLabel: 'Warm',
      graphiteLabel: 'Graphite',
      customLabel: 'Custom',
      hueLabel: 'OKLCH hue',
      brightnessLabel: 'Brightness',
      lightLabel: 'Light',
      darkLabel: 'Dark',
      canvasRole: 'canvas',
      surfaceRole: 'surface',
      raisedRole: 'raised',
      sunkenRole: 'sunken',
      sampleHeading: 'Neutral scale sample',
      sampleBody: 'Chroma stays subtle while status roles keep their own hues.',
      copy: 'Copy',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      copyCodeLabel: 'Copy JustTint constructor',
    },
    touchTarget: {
      regionLabel: 'Touch target overlay demo',
      toggleLabel: 'Show 48x48dp hit areas',
      xsLabel: 'xs (28dp)',
      smLabel: 'sm (32dp)',
      iconButtonLabel: 'JustIconButton (32dp)',
      hitAreaNote: 'Dashed box marks the 48x48dp minimum tap target.',
      actionSample: 'Save',
      iconActionAria: 'Close item',
      visualSize: 'Visual',
    },
    formValidation: {
      regionLabel: 'Form validation states demo',
      stateLabel: 'Validation state',
      idleLabel: 'Idle',
      errorLabel: 'Error',
      validLabel: 'Valid',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@example.com',
      previewHint: 'Controlled by the state switcher above.',
      emailHelper: 'Use your team domain for workspace invites.',
      emailError: 'Enter a valid email address with an @ symbol and domain.',
      emailValid: 'Email address format is valid.',
      roleLabel: 'Role',
      roleMember: 'Member',
      roleAdmin: 'Admin',
      termsLabel: 'Accept workspace terms',
      termsError: 'Accept the workspace terms before submitting.',
      submitLabel: 'Create account',
      announcementLabel: 'Screen reader announcement',
      idleAnnouncement: 'Form ready. Enter an email and accept terms.',
      errorAnnouncement:
        'Error: 2 fields need attention. Check email and terms.',
      validAnnouncement: 'Success: form is valid and ready to submit.',
    },
  },
  id: {
    presetCompare: {
      regionLabel: 'Perbandingan preset',
      defaultTitle: 'Default',
      neoTitle: 'Neobrutalism',
      pressedToggle: 'Pratinjau state ditekan dan dipilih',
      surfaceHeading: 'Sinkronisasi workspace',
      surfaceBody: 'Token di-resolve tanpa percabangan nama preset.',
      primaryButton: 'Terapkan',
      secondaryButton: 'Reset',
      inputLabel: 'Path konfigurasi',
      inputValue: 'justui.config.yaml',
      badgeLabel: 'Sinkron',
      deltasLabel: 'Selisih token utama',
      borderWidth: 'borderWidth',
      radius: 'radius.md',
      shadowOffset: 'shadowOffset',
      motionFast: 'defaultMotion.fast',
      defaultBorder: '1.0 dp',
      neoBorder: '2.5 dp',
      defaultRadius: '8.0 dp',
      neoRadius: '0.0 dp',
      defaultShadow: '0.0 dp',
      neoShadow: '4.0, 4.0 dp',
      defaultMotion: '150 ms',
      neoMotion: '100 ms',
    },
    tintPreview: {
      regionLabel: 'Pratinjau tint netral',
      presetLabel: 'Preset tint',
      warmLabel: 'Warm',
      graphiteLabel: 'Graphite',
      customLabel: 'Kustom',
      hueLabel: 'Hue OKLCH',
      brightnessLabel: 'Brightness',
      lightLabel: 'Terang',
      darkLabel: 'Gelap',
      canvasRole: 'canvas',
      surfaceRole: 'surface',
      raisedRole: 'raised',
      sunkenRole: 'sunken',
      sampleHeading: 'Contoh skala netral',
      sampleBody: 'Chroma tetap halus sementara warna status tetap terpisah.',
      copy: 'Salin',
      copied: 'Disalin',
      copyFailed: 'Gagal menyalin',
      copyCodeLabel: 'Salin konstruktor JustTint',
    },
    touchTarget: {
      regionLabel: 'Demo overlay target sentuh',
      toggleLabel: 'Tampilkan area tap 48x48dp',
      xsLabel: 'xs (28dp)',
      smLabel: 'sm (32dp)',
      iconButtonLabel: 'JustIconButton (32dp)',
      hitAreaNote: 'Garis putus-putus menandai area tap minimum 48x48dp.',
      actionSample: 'Simpan',
      iconActionAria: 'Tutup item',
      visualSize: 'Visual',
    },
    formValidation: {
      regionLabel: 'Demo state validasi form',
      stateLabel: 'State validasi',
      idleLabel: 'Idle',
      errorLabel: 'Error',
      validLabel: 'Valid',
      emailLabel: 'Alamat email',
      emailPlaceholder: 'kamu@example.com',
      previewHint: 'Dikontrol oleh pengalih state di atas.',
      emailHelper: 'Gunakan domain tim kamu untuk undangan workspace.',
      emailError:
        'Masukkan alamat email yang valid dengan simbol @ dan domain.',
      emailValid: 'Format alamat email valid.',
      roleLabel: 'Role',
      roleMember: 'Member',
      roleAdmin: 'Admin',
      termsLabel: 'Setujui ketentuan workspace',
      termsError: 'Setujui ketentuan workspace sebelum mengirim form.',
      submitLabel: 'Buat akun',
      announcementLabel: 'Pengumuman pembaca layar',
      idleAnnouncement: 'Form siap. Isi email dan setujui ketentuan.',
      errorAnnouncement:
        'Error: 2 field perlu diperiksa. Cek email dan ketentuan.',
      validAnnouncement: 'Berhasil: form valid dan siap dikirim.',
    },
  },
  cn: {
    presetCompare: {
      regionLabel: '\u9884\u8bbe\u5bf9\u6bd4',
      defaultTitle: '\u9ed8\u8ba4 (Default)',
      neoTitle: '\u65b0\u7c97\u91ce\u4e3b\u4e49 (Neobrutalism)',
      pressedToggle: '\u9884\u89c8\u6309\u4e0b\u4e0e\u9009\u4e2d\u72b6\u6001',
      surfaceHeading: '\u5de5\u4f5c\u533a\u540c\u6b65',
      surfaceBody:
        'Token \u76f4\u63a5\u89e3\u6790\uff0c\u65e0\u9700\u6309\u9884\u8bbe\u540d\u79f0\u5206\u652f\u3002',
      primaryButton: '\u5e94\u7528',
      secondaryButton: '\u91cd\u7f6e',
      inputLabel: '\u914d\u7f6e\u8def\u5f84',
      inputValue: 'justui.config.yaml',
      badgeLabel: '\u5df2\u540c\u6b65',
      deltasLabel: '\u5173\u952e Token \u5dee\u5f02',
      borderWidth: 'borderWidth',
      radius: 'radius.md',
      shadowOffset: 'shadowOffset',
      motionFast: 'defaultMotion.fast',
      defaultBorder: '1.0 dp',
      neoBorder: '2.5 dp',
      defaultRadius: '8.0 dp',
      neoRadius: '0.0 dp',
      defaultShadow: '0.0 dp',
      neoShadow: '4.0, 4.0 dp',
      defaultMotion: '150 ms',
      neoMotion: '100 ms',
    },
    tintPreview: {
      regionLabel: '\u4e2d\u6027\u8272\u8c03\u9884\u89c8',
      presetLabel: '\u8272\u8c03\u9884\u8bbe',
      warmLabel: 'Warm',
      graphiteLabel: 'Graphite',
      customLabel: '\u81ea\u5b9a\u4e49',
      hueLabel: 'OKLCH \u8272\u76f8',
      brightnessLabel: '\u4eae\u5ea6\u6a21\u5f0f',
      lightLabel: '\u6d45\u8272',
      darkLabel: '\u6df1\u8272',
      canvasRole: 'canvas',
      surfaceRole: 'surface',
      raisedRole: 'raised',
      sunkenRole: 'sunken',
      sampleHeading: '\u4e2d\u6027\u8272\u9636\u793a\u4f8b',
      sampleBody:
        '\u8272\u5ea6\u4fdd\u6301\u514b\u5236\uff0c\u72b6\u6001\u89d2\u8272\u4fdd\u7559\u72ec\u7acb\u8272\u76f8\u3002',
      copy: '\u590d\u5236',
      copied: '\u5df2\u590d\u5236',
      copyFailed: '\u590d\u5236\u5931\u8d25',
      copyCodeLabel: '\u590d\u5236 JustTint \u6784\u9020\u51fd\u6570',
    },
    touchTarget: {
      regionLabel: '\u89e6\u63a7\u76ee\u6807\u53e0\u52a0\u6f14\u793a',
      toggleLabel: '\u663e\u793a 48x48dp \u70b9\u51fb\u533a\u57df',
      xsLabel: 'xs (28dp)',
      smLabel: 'sm (32dp)',
      iconButtonLabel: 'JustIconButton (32dp)',
      hitAreaNote:
        '\u865a\u7ebf\u6846\u6807\u8bb0 48x48dp \u6700\u5c0f\u70b9\u51fb\u533a\u57df\u3002',
      actionSample: '\u4fdd\u5b58',
      iconActionAria: '\u5173\u95ed\u9879\u76ee',
      visualSize: '\u89c6\u89c9',
    },
    formValidation: {
      regionLabel: '\u8868\u5355\u9a8c\u8bc1\u72b6\u6001\u6f14\u793a',
      stateLabel: '\u9a8c\u8bc1\u72b6\u6001',
      idleLabel: '\u7a7a\u95f2',
      errorLabel: '\u9519\u8bef',
      validLabel: '\u6709\u6548',
      emailLabel: '\u7535\u5b50\u90ae\u7bb1',
      emailPlaceholder: 'you@example.com',
      previewHint:
        '\u7531\u4e0a\u65b9\u72b6\u6001\u5207\u6362\u5668\u63a7\u5236\u3002',
      emailHelper:
        '\u8bf7\u4f7f\u7528\u56e2\u961f\u57df\u540d\u63a5\u6536\u5de5\u4f5c\u533a\u9080\u8bf7\u3002',
      emailError:
        '\u8bf7\u8f93\u5165\u5305\u542b @ \u548c\u57df\u540d\u7684\u6709\u6548\u90ae\u7bb1\u3002',
      emailValid: '\u90ae\u7bb1\u683c\u5f0f\u6709\u6548\u3002',
      roleLabel: '\u89d2\u8272',
      roleMember: '\u6210\u5458',
      roleAdmin: '\u7ba1\u7406\u5458',
      termsLabel: '\u540c\u610f\u5de5\u4f5c\u533a\u6761\u6b3e',
      termsError:
        '\u63d0\u4ea4\u524d\u8bf7\u5148\u540c\u610f\u5de5\u4f5c\u533a\u6761\u6b3e\u3002',
      submitLabel: '\u521b\u5efa\u8d26\u6237',
      announcementLabel: '\u5c4f\u5e55\u9605\u8bfb\u5668\u64ad\u62a5',
      idleAnnouncement:
        '\u8868\u5355\u5df2\u5c31\u7eea\uff0c\u8bf7\u586b\u5199\u90ae\u7bb1\u5e76\u540c\u610f\u6761\u6b3e\u3002',
      errorAnnouncement:
        '\u9519\u8bef\uff1a2 \u4e2a\u5b57\u6bb5\u9700\u8981\u68c0\u67e5\uff0c\u8bf7\u67e5\u770b\u90ae\u7bb1\u548c\u6761\u6b3e\u3002',
      validAnnouncement:
        '\u6210\u529f\uff1a\u8868\u5355\u6709\u6548\uff0c\u53ef\u4ee5\u63d0\u4ea4\u3002',
    },
  },
} satisfies Record<Locale, GuidesDictionary>;
