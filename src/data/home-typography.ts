export const homeFonts = {
  default: { label: '原版字体', family: '' },
  avenir: { label: 'Avenir Next · 几何无衬线', family: '"Avenir Next", Avenir, "Century Gothic", sans-serif' },
  system: { label: 'System UI · 系统无衬线', family: 'system-ui, sans-serif' },
  helvetica: { label: 'Helvetica Neue · 瑞士风格', family: '"Helvetica Neue", Arial, sans-serif' },
  humanist: { label: 'Trebuchet MS · 人文无衬线', family: '"Trebuchet MS", Verdana, sans-serif' },
  georgia: { label: 'Georgia · 编辑感衬线', family: 'Georgia, "Songti SC", SimSun, serif' },
  palatino: { label: 'Palatino · 古典衬线', family: 'Palatino, "Palatino Linotype", "Book Antiqua", "Songti SC", serif' },
  song: { label: '宋体 · 中文衬线', family: '"Songti SC", SimSun, "Noto Serif CJK SC", serif' },
  pingfang: { label: '苹方 · 中文无衬线', family: '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif' },
  mono: { label: 'SF Mono · 等宽', family: '"SFMono-Regular", Consolas, "Liberation Mono", monospace' },
} as const;

export const homeMetalFinishes = {
  none: '关闭',
  silver: '液态银',
  cobalt: '钴蓝',
  amber: '琥珀',
  pearl: '珠光',
} as const;

export type FontId = keyof typeof homeFonts;
export type FinishId = keyof typeof homeMetalFinishes;
export interface TypeSetting { font: FontId; finish: FinishId }

// 修改这里可设置首页的默认字体与材质。font 取 homeFonts 里的键，
// finish 取 homeMetalFinishes 里的键；浏览器保存的个人设置可覆盖默认值。
export const homeTypeGroups = {
  // 首屏大字 “Hi, I'm Eric 👋”；与顶栏头像旁的 “Eric Tong” 独立。
  greeting: { label: '首屏主标题', targets: '#greeting', font: 'default', finish: 'silver' },
  slogan: { label: '英文标语', targets: '.hero .slogan', font: 'default', finish: 'none' },
  tagline: { label: '中文标语', targets: '.hero .tagline', font: 'default', finish: 'none' },
  intro: { label: '个人简介', targets: '.hero .bio', font: 'default', finish: 'none' },
  actions: { label: '首屏按钮与标签', targets: '.hero .actions a span, .hero .interests li', font: 'default', finish: 'pearl' },
  // 左上角头像右侧的 “Eric Tong” 品牌名。只修改文字，不影响头像、菜单或页脚。
  brand: { label: '左上角品牌名（Eric Tong）', targets: 'header .brand-silver', font: 'default', finish: 'silver' },
  // 顶栏 Career / Projects / Blog 等菜单文字，以及 Projects、Blog 的下拉项。
  navigation: { label: '顶栏菜单与下拉菜单', targets: 'header #nav a span', font: 'default', finish: 'none' },
  sections: { label: '栏目标题', targets: '.home-sections .heading h2', font: 'default', finish: 'none' },
  headings: { label: '卡片与条目标题', targets: '.home-sections h3, .home-sections dt', font: 'default', finish: 'none' },
  body: { label: '正文与页脚', targets: '.home-sections p, .home-sections .highlights li, .home-sections dd, footer .wrap span, footer .wrap a', font: 'default', finish: 'none' },
} satisfies Record<string, TypeSetting & { label: string; targets: string }>;

export type TypeGroupId = keyof typeof homeTypeGroups;
export const homeTypeGroupIds = Object.keys(homeTypeGroups) as TypeGroupId[];
